import {randomUUID} from 'node:crypto';
import {can} from './organization.mjs';
import {span} from './shifts.mjs';

const valid=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n;
const channels=['sms','email','webhook','attendance','accounting'];
export function localBridge(){
 const port=Number(process.env.SAMANYAR_BRIDGE_PORT);
 if(!Number.isInteger(port)||port<1||port>65535)return {};
 const enabled=(process.env.SAMANYAR_CHANNELS||'').split(',');
 return Object.fromEntries(channels.filter(c=>enabled.includes(c)).map(c=>[c,async payload=>{
  const response=await fetch('http://127.0.0.1:'+port+'/v1/'+c,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','Idempotency-Key':payload.id},body:JSON.stringify(payload),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Bridge unavailable');
  return response.json();
 }]));
}
export function connect(app,db,bridge={},provider){
 db.exec(`CREATE TABLE IF NOT EXISTS comm_jobs(
 id TEXT PRIMARY KEY,org TEXT NOT NULL,actor TEXT NOT NULL,channel TEXT NOT NULL,recipient TEXT NOT NULL,body TEXT NOT NULL,
 state TEXT NOT NULL,at INTEGER NOT NULL,receipt TEXT NOT NULL DEFAULT '',seen INTEGER NOT NULL DEFAULT 0) STRICT;
 CREATE INDEX IF NOT EXISTS comm_org ON comm_jobs(org,actor,at);
 CREATE TABLE IF NOT EXISTS comm_drafts(org TEXT,actor TEXT,id TEXT,body TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(org,actor,id)) STRICT;`);
 db.prepare("UPDATE comm_jobs SET state='failed' WHERE state='sending'").run();
 const member=(u,id)=>db.prepare('SELECT m.id,m.unit,p.phone,p.email FROM members m LEFT JOIN staff_profiles p ON p.member=m.id WHERE m.org=? AND m.id=? AND m.active=1').get(u.org,id);
 const admin=u=>u.role==='ceo';
 const send=u=>u.role!=='viewer'&&can(u,'inbox','create');
 const allowed=(u,m)=>m&&(admin(u)||u.unit===m.unit);
 app.get('/api/connect',(req,res)=>{
  const u=res.locals.user;
  const people=send(u)?db.prepare('SELECT m.id,m.unit,p.fullName FROM members m LEFT JOIN staff_profiles p ON p.member=m.id WHERE m.org=? AND m.active=1 AND (? OR m.unit=?) ORDER BY m.id').all(u.org,+admin(u),u.unit):[];
  const items=db.prepare("SELECT * FROM comm_jobs WHERE org=? AND (actor=? OR (channel='internal' AND recipient=?)) ORDER BY at DESC LIMIT 100").all(u.org,u.id,u.id);
  const drafts=db.prepare('SELECT id,body,at FROM comm_drafts WHERE org=? AND actor=? ORDER BY at DESC LIMIT 50').all(u.org,u.id);
  res.json({people,items,drafts,send:send(u),provider:provider?.id||'internal',channels:admin(u)?channels.filter(c=>typeof bridge[c]==='function'):[]});
 });
 app.post('/api/connect',async(req,res)=>{
  const u=res.locals.user,{action,id,body,channel,recipient=''}=req.body??{};
  if(action==='draft'){
   if(!valid(id,64)||!valid(body,1500))return res.sendStatus(400);
   db.prepare('INSERT OR IGNORE INTO comm_drafts VALUES(?,?,?,?,?)').run(u.org,u.id,id,body.trim(),Date.now());
   return res.sendStatus(204);
  }
  if(action==='discard'){
   if(!valid(id,64))return res.sendStatus(400);
   db.prepare('DELETE FROM comm_drafts WHERE org=? AND actor=? AND id=?').run(u.org,u.id,id);
   return res.sendStatus(204);
  }
  if(action==='seen'){
   if(!valid(id,64))return res.sendStatus(400);
   db.prepare("UPDATE comm_jobs SET seen=1 WHERE org=? AND recipient=? AND id=? AND channel='internal'").run(u.org,u.id,id);
   return res.sendStatus(204);
  }
  if(!send(u))return res.sendStatus(403);
  if(action==='queue'){
   if(!['internal','sms','email','webhook','accounting'].includes(channel)||!valid(body,1500)||typeof recipient!=='string')return res.sendStatus(400);
   if(channel!=='internal'&&!admin(u))return res.sendStatus(403);
   const target=['webhook','accounting'].includes(channel)?'':recipient;
   if(!['webhook','accounting'].includes(channel)&&!allowed(u,member(u,target)))return res.sendStatus(403);
   const job=randomUUID();
   db.prepare('INSERT INTO comm_jobs(id,org,actor,channel,recipient,body,state,at) VALUES(?,?,?,?,?,?,?,?)').run(job,u.org,u.id,channel,target,channel==='accounting'?'DEMO-001':body.trim(),channel==='internal'?'delivered':'queued',Date.now());
   return res.status(201).json({id:job});
  }
  if(!admin(u))return res.sendStatus(403);
  if(action==='pull'){
   if(!bridge.attendance)return res.sendStatus(503);
   const job=randomUUID();
   try{
    const {rows}=await bridge.attendance({org:u.org,id:job});
    if(!Array.isArray(rows)||rows.length>100)return res.sendStatus(422);
    const batch=[];
    for(const r of rows){
     if(!r||!valid(r.code,40)||typeof r.start!=='string'||!/^\d{4}-\d\d-\d\d$/.test(r.start)||!Number.isFinite(Date.parse(r.start))||new Date(r.start).toISOString().slice(0,10)!==r.start||!(span(r.entry,r.exit)>0))return res.sendStatus(422);
     const p=db.prepare('SELECT member FROM personnel WHERE org=? AND code=? AND start<=?').get(u.org,r.code,r.start);
     if(!p)return res.sendStatus(422);
     batch.push([u.org,p.member,r.start,r.entry,r.exit]);
    }
    let added=0;
    db.exec('BEGIN IMMEDIATE');
    try{
     const insert=db.prepare('INSERT OR IGNORE INTO punches VALUES(?,?,?,?,?)');
     for(const values of batch)added+=insert.run(...values).changes;
     db.prepare("INSERT INTO comm_jobs(id,org,actor,channel,recipient,body,state,at) VALUES(?,?,?,'attendance','',?,'delivered',?)").run(job,u.org,u.id,'تردد جدید · '+added,Date.now());
     db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e}
    return res.json({added});
   }catch{return res.sendStatus(502)}
  }
  if(!valid(id,64))return res.sendStatus(400);
  const row=db.prepare('SELECT * FROM comm_jobs WHERE id=? AND org=? AND actor=?').get(id,u.org,u.id);
  if(!row||!['queued','failed'].includes(row.state))return res.sendStatus(409);
  if(action==='cancel'){
   db.prepare("UPDATE comm_jobs SET state='cancelled' WHERE id=?").run(id);
   return res.sendStatus(204);
  }
  if(action!=='dispatch'||!bridge[row.channel])return res.sendStatus(503);
  const person=member(u,row.recipient);
  const to=row.channel==='sms'?person?.phone:row.channel==='email'?person?.email:'';
  if(['email','sms'].includes(row.channel)&&(!to||/[\r\n]/.test(to)))return res.sendStatus(422);
  db.prepare("UPDATE comm_jobs SET state='sending' WHERE id=?").run(id);
  try{
   const payload=row.channel==='accounting'?{demo:true,reference:'DEMO-001',amount:1000}:{to,body:row.body};
   const result=await bridge[row.channel]({id,org:u.org,...payload});
   if(!valid(result?.receipt,120))throw Error();
   db.prepare("UPDATE comm_jobs SET state='accepted',receipt=? WHERE id=?").run(result.receipt,id);
   return res.sendStatus(204);
  }catch{
   db.prepare("UPDATE comm_jobs SET state='failed' WHERE id=?").run(id);
   return res.sendStatus(502);
  }
 });
}
