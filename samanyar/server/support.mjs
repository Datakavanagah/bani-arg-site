import {randomUUID} from 'node:crypto';
import {can} from './organization.mjs';

const levels=['کم','متوسط','زیاد','بحرانی'];
const valid=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n;
const agent=u=>u.deputies.includes('technology')&&can(u,'technology','edit')&&u.role!=='viewer';
const mine=u=>can(u,'inbox','create')&&u.role!=='viewer';
export function support(app,db){
  db.exec('CREATE TABLE IF NOT EXISTS response_policy(org TEXT PRIMARY KEY,version INTEGER NOT NULL,minutes TEXT NOT NULL) STRICT');
  function policy(org){
    const row=db.prepare('SELECT * FROM response_policy WHERE org=?').get(org);
    return row?{version:row.version,minutes:JSON.parse(row.minutes)}:{version:0,minutes:[1440,480,120,30]};
  }
  app.get('/api/response-policy',(req,res)=>{
    const u=res.locals.user;
    if(!agent(u))return res.sendStatus(403);
    res.json(policy(u.org));
  });
  app.post('/api/response-policy',(req,res)=>{
    const u=res.locals.user,{minutes,version}=req.body;
    if(!agent(u)||u.role!=='ceo')return res.sendStatus(403);
    if(!Array.isArray(minutes)||minutes.length!==4||!minutes.every((m,i)=>Number.isInteger(m)&&m>0&&m<=43200&&(!i||m<=minutes[i-1])))return res.sendStatus(400);
    if(version!==policy(u.org).version)return res.sendStatus(409);
    db.prepare('INSERT OR REPLACE INTO response_policy VALUES(?,?,?)').run(u.org,version+1,JSON.stringify(minutes));
    res.sendStatus(204);
  });
  const read=db.prepare("SELECT * FROM operations WHERE org=? AND deputy='technology' AND kind='support' AND author=? ORDER BY rowid DESC");
  app.get('/api/support',(req,res)=>{
    const u=res.locals.user;
    if(!mine(u))return res.sendStatus(403);
    res.json(read.all(u.org,u.id).map(r=>({
      id:r.id,title:r.title,deadline:r.deadline,step:r.step,version:r.version,
      level:JSON.parse(r.fields).level,body:JSON.parse(r.fields).action,
      sla:JSON.parse(r.history).filter(h=>h.sla).at(-1)?.sla,
      thread:JSON.parse(r.history).filter(h=>h.public).map(({actor,note,at})=>({actor,note,at}))
    })));
  });
  app.post('/api/support',(req,res)=>{
    const u=res.locals.user,{title,level,body}=req.body;
    if(!mine(u))return res.sendStatus(403);
    if(!valid(title,150)||!valid(body,1500)||!levels.includes(level))return res.sendStatus(400);
    const id=randomUUID(),at=Date.now();
    const deadline=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(at+[5,3,1,0][levels.indexOf(level)]*86400000);
    db.prepare("INSERT INTO operations(id,org,deputy,kind,title,deadline,author,fields,step,version,history,project) VALUES(?,?,'technology','support',?,?,?,?,0,1,?,'')")
      .run(id,u.org,title.trim(),deadline,u.id,JSON.stringify({party:u.id,level,action:body.trim()}),JSON.stringify([{actor:u.id,at,step:0,note:'ثبت از کارتابل',sla:{due:at+policy(u.org).minutes[levels.indexOf(level)]*60000}}]));
    res.status(201).json({id});
  });
  app.post('/api/support/:id',(req,res)=>{
    const u=res.locals.user,{action,note,version}=req.body;
    const r=db.prepare("SELECT * FROM operations WHERE org=? AND id=? AND deputy='technology' AND kind='support'").get(u.org,req.params.id);
    if(!r)return res.sendStatus(404);
    const owner=mine(u)&&r.author===u.id;
    if(!owner&&!agent(u))return res.sendStatus(403);
    if(version!==r.version||r.step<0)return res.sendStatus(409);
    if(!valid(note,1000))return res.sendStatus(400);
    let step=r.step;
    if(action==='reopen'&&owner&&step===2)step=1;
    else if(action==='resolve'&&agent(u)&&can(u,'technology','approve')&&step===1)step=2;
    else if(action==='take'&&agent(u)&&step===0)step=1;
    else if(action!=='reply'||step===2)return res.sendStatus(400);
    const history=JSON.parse(r.history);
    const at=Date.now(),sla=history.filter(h=>h.sla).at(-1)?.sla;
    if(sla&&!sla.first&&agent(u)&&u.id!==r.author&&action!=='reopen')sla.first=at;
    const restart=action==='reopen'?{sla:{due:at+policy(u.org).minutes[levels.indexOf(JSON.parse(r.fields).level)]*60000}}:{};
    history.push({actor:u.id,at,step,note:note.trim(),public:true,action,...restart});
    const result=db.prepare('UPDATE operations SET history=?,step=?,version=version+1 WHERE org=? AND id=? AND version=?').run(JSON.stringify(history),step,u.org,r.id,version);
    res.sendStatus(result.changes?204:409);
  });
}
