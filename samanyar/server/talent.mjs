import {randomUUID} from 'node:crypto';
import {can} from './organization.mjs';
const valid=(s,n=100)=>typeof s==='string'&&s.trim()&&s.length<=n;
const period=s=>typeof s==='string'&&/^14\d{2}\/(0[1-9]|1[0-2])$/.test(s);
const int=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max;

export function talent(app,db,{audit,atomic,month,rows}){
 db.exec('CREATE TABLE IF NOT EXISTS talent(id TEXT PRIMARY KEY,org TEXT NOT NULL,kind TEXT NOT NULL,member TEXT NOT NULL,state TEXT NOT NULL,payload TEXT NOT NULL) STRICT; CREATE INDEX IF NOT EXISTS talent_org ON talent(org,member)');
 const staff=u=>db.prepare(`SELECT m.id,m.unit,p.fullName FROM members m JOIN personnel h ON h.member=m.id AND h.org=m.org LEFT JOIN staff_profiles p ON p.member=m.id WHERE m.org=? AND m.active=1`).all(u.org);
 const all=u=>db.prepare('SELECT * FROM talent WHERE org=? ORDER BY rowid DESC').all(u.org).map(({payload,...r})=>({...r,...JSON.parse(payload)}));
 const lead=u=>u.role==='unit_manager'&&can(u,'inbox','approve');
 app.get('/api/talent',(req,res)=>{
 const u=res.locals.user,admin=u.role==='ceo';
 if(!u.sections.includes('hr'))return res.sendStatus(403);
 const people=staff(u).filter(m=>admin||m.id===u.id||lead(u)&&m.unit===u.unit);
 const items=all(u).filter(r=>admin||r.kind!=='hire'&&(r.member===u.id?['approved','assigned','submitted','complete'].includes(r.state):lead(u)&&r.unit===u.unit&&people.some(m=>m.id===r.member)));
 const activity=admin?people.flatMap(p=>rows(db,u.org,p.id).filter(r=>r.state==='approved').flatMap(r=>r.hr.days.map(d=>({unit:p.unit,ref:month(d),kind:r.hr.kind,extra:r.hr.extra,night:r.hr.night??0})))):[];
 res.json({activity,people,items,admin,units:admin?db.prepare('SELECT name FROM org_nodes WHERE org=?').all(u.org).map(x=>x.name):[],manage:admin||lead(u)});
 });
 app.post('/api/talent',(req,res)=>{
 const u=res.locals.user,b=req.body,admin=u.role==='ceo';
 if(!u.sections.includes('hr'))return res.sendStatus(403);
 const people=staff(u),list=all(u),now=Date.now();
 const person=people.find(m=>m.id===b.member);
 const manages=m=>m&&m.id!==u.id&&(admin||lead(u)&&m.unit===u.unit);
 if(b.action==='create'){
 const {kind,title,ref}=b;
 if(!valid(title)||!period(ref))return res.sendStatus(400);
 const d={title:title.trim(),ref,by:u.id,at:now,unit:person?.unit,history:[]};
 let state='draft';
 if(kind==='hire'){
 if(!admin)return res.sendStatus(403);
 if(!valid(b.candidate)||!valid(b.unit)||!db.prepare('SELECT 1 FROM org_nodes WHERE org=? AND name=?').get(u.org,b.unit))return res.sendStatus(400);
 Object.assign(d,{candidate:b.candidate.trim(),unit:b.unit});state='applied';
 }else{
 if(!manages(person))return res.sendStatus(403);
 if(kind==='review'){
 if(!int(b.cap,1e11)||!Array.isArray(b.metrics)||!b.metrics.length||b.metrics.length>12)return res.sendStatus(400);
 let sum=0,score=0;
 d.metrics=[];
 for(const k of b.metrics){
 if(!k||!valid(k.label)||!int(k.weight,100)||!k.weight||!Number.isFinite(k.target)||k.target<=0||!Number.isFinite(k.actual)||k.actual<0)return res.sendStatus(400);
 sum+=k.weight;score+=k.weight*Math.min(1,k.actual/k.target);
 d.metrics.push({label:k.label,weight:k.weight,target:k.target,actual:k.actual});
 }
 if(sum!==100)return res.sendStatus(400);
 if(list.some(x=>x.kind===kind&&x.member===person.id&&x.ref===ref&&x.state!=='rejected'))return res.sendStatus(409);
 d.score=Math.round(score*100)/100;d.cap=b.cap;d.amount=Math.round(d.score*b.cap/100);
 }else if(kind==='course'){
 if(!int(b.hours,1000)||!b.hours||!valid(b.provider))return res.sendStatus(400);
 Object.assign(d,{hours:b.hours,provider:b.provider});state='assigned';
 }else return res.sendStatus(400);
 }
 const id=randomUUID();
 atomic(()=>{db.prepare('INSERT INTO talent VALUES(?,?,?,?,?,?)').run(id,u.org,kind,kind==='hire'?'':person.id,state,JSON.stringify(d));audit(u,'ثبت سرمایه انسانی',id)});
 return res.sendStatus(204);
 }
 const r=list.find(x=>x.id===b.id);
 if(!r)return res.sendStatus(404);
 const m=people.find(x=>x.id===r.member);
 const {action}=b;
 if(!valid(b.note,400))return res.sendStatus(400);
 const {id,org,kind,member,state,...d}=r;
 let next,award;
 if(kind==='review'){
 if(!admin||member===u.id)return res.sendStatus(403);
 if(state!=='draft'||!['approve','reject'].includes(action))return res.sendStatus(409);
 next=action==='approve'?'approved':'rejected';
 if(next==='approved'){
 const p=db.prepare('SELECT code FROM personnel WHERE org=? AND member=?').get(org,member);
 if(!m||m.unit!==r.unit||!p||db.prepare("SELECT 1 FROM operations WHERE org=? AND kind='payroll' AND step=2 AND json_extract(fields,'$.party')=? AND json_extract(fields,'$.ref')=?").get(org,p.code,r.ref))return res.sendStatus(409);
 if(r.amount)award={kind:'performance',ref:r.ref,serial:'KPI-'+id,note:r.title,amount:r.amount,at:now,actor:u.id};
 }
 }else if(kind==='course'){
 if(member===u.id&&state==='assigned'&&action==='submit')next='submitted';
 else if(manages(m)&&state==='submitted'&&['complete','return'].includes(action)){
 next=action==='complete'?'complete':'assigned';
 if(next==='complete'){if(!int(b.grade,100))return res.sendStatus(400);d.grade=b.grade}
 }else return res.sendStatus(403);
 }else{
 if(!admin)return res.sendStatus(403);
 const flow={applied:'interview',interview:'offer',offer:'hired'};
 if(!flow[state]||action!==flow[state]&&action!=='rejected')return res.sendStatus(409);
 next=action;
 if(next==='hired'){
 if(!person||person.unit!==r.unit||list.some(x=>x.linked===person.id))return res.sendStatus(409);
 d.linked=person.id;
 }
 }
 d.history.push({by:u.id,at:now,state:next,note:b.note});
 atomic(()=>{
 db.prepare('UPDATE talent SET state=?,payload=? WHERE org=? AND id=?').run(next,JSON.stringify(d),org,id);
 if(award)db.prepare("INSERT INTO employment VALUES(?,?,?,'approved',?)").run(id,org,member,JSON.stringify(award));
 audit(u,'سرمایه انسانی '+next,id);
 });
 res.sendStatus(204);
 });
}
