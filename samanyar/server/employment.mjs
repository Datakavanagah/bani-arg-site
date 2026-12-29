import {randomUUID} from 'node:crypto';
import {can} from './organization.mjs';
import {digits} from '../src/finance.mjs';
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e11;
const period=v=>typeof v==='string'&&/^14\d{2}\/(0[1-9]|1[0-2])$/.test(v);
export function entries(db,org,id){
 return db.prepare('SELECT id,state,data FROM employment WHERE org=? AND member=? ORDER BY rowid DESC').all(org,id).map(r=>({...JSON.parse(r.data),id:r.id,state:r.state}));
}
export function amounts(db,org,code,ref){
 const p=db.prepare('SELECT member FROM personnel WHERE org=? AND code=?').get(org,code);
 if(!p||!period(ref))return;
 const list=entries(db,org,p.member).filter(r=>r.state==='approved');
 const last=list.filter(r=>r.base&&r.ref<=ref&&(r.kind!=='contract'||r.until>=ref)).sort((a,b)=>b.start.localeCompare(a.start)||Number(b.kind==='order')-Number(a.kind==='order'))[0];
 const a={code,ref,base:last?.base??0,eid:0,travel:0,termination:0,debt:0,ids:last?[last.id]:[]};
 for(const r of list.filter(r=>r.ref===ref&&!r.base)){
 a.ids.push(r.id);
 if(r.kind==='performance')a.performance=(a.performance??0)+r.amount;
 if(r.kind==='eid')a.eid+=r.amount;
 if(r.kind==='travel')a.travel+=r.amount;
 if(r.kind==='service'||r.kind==='exit')a.termination+=r.amount;
 if(r.kind==='exit')a.debt+=r.debt;
 }
 return a.ids.length?a:undefined;
}
export function validPay(db,org,code,ref,p){
 const a=amounts(db,org,code,ref);
 return a&&JSON.stringify(a)===JSON.stringify(p.employment)&&(!a.base||a.base===p.base)&&p.bonus>=a.eid+(a.performance??0)&&p.other>=a.travel+a.termination&&p.otherDeduction>=a.debt&&(!ref.startsWith('1405/')||p.eid===a.eid&&p.travel===a.travel&&p.termination===a.termination);
}
export function employment(app,db,{profile,rows,month,date,atomic,audit}){
 db.exec("CREATE TABLE IF NOT EXISTS employment(id TEXT PRIMARY KEY,org TEXT,member TEXT,state TEXT,data TEXT) STRICT");
 app.get('/api/employment',(req,res)=>{
 const u=res.locals.user;
 if(!u.deputies.includes('finance')||!can(u,'payroll','read'))return res.sendStatus(403);
 const {code,ref}=req.query;
 if(typeof code!=='string'||typeof ref!=='string')return res.sendStatus(400);
 res.json(amounts(db,u.org,digits(code.trim()),digits(ref.trim()))??null);
 });
 app.post('/api/employment',(req,res)=>{
 const u=res.locals.user,b=req.body;
 if(u.role!=='ceo')return res.sendStatus(403);
 const p=typeof b.member==='string'&&profile(db,u.org,b.member);
 if(!p)return res.sendStatus(400);
 const all=entries(db,u.org,p.member);
 if(b.action==='approve'||b.action==='cancel'){
 const r=all.find(x=>x.id===b.id);
 if(!r||r.state!=='draft')return res.sendStatus(409);
 if(b.action==='approve'&&db.prepare("SELECT 1 FROM operations WHERE org=? AND kind='payroll' AND step=2 AND json_extract(fields,'$.party')=? AND json_extract(fields,'$.ref')=?").get(u.org,p.code,r.ref))return res.sendStatus(409);
 atomic(()=>{db.prepare('UPDATE employment SET state=? WHERE id=? AND org=?').run(b.action==='approve'?'approved':'cancelled',r.id,u.org);audit(u,b.action==='approve'?'تصویب سند پرسنلی':'لغو پیش‌نویس',r.id)});
 return res.sendStatus(204);
 }
 const {kind,start,end,base,ref,note,serial}=b;
 if(typeof note!=='string'||!note.trim()||note.length>400||typeof serial!=='string'||!serial.trim()||serial.length>60)return res.sendStatus(400);
 const list=all.filter(r=>r.state!=='cancelled');
 if(list.some(r=>r.serial===serial.trim()))return res.sendStatus(409);
 const r={kind,serial:serial.trim(),note,at:Date.now(),actor:u.id,ref};
 if(kind==='contract'||kind==='order'){
 if(!date(start)||start<p.start||!money(base)||!base)return res.sendStatus(400);
 Object.assign(r,{start,base,ref:month(start)});
 if(kind==='contract'){
 if(!date(end)||end<start)return res.sendStatus(400);
 if(list.some(x=>x.kind===kind&&x.start<=end&&x.end>=start))return res.sendStatus(409);
 Object.assign(r,{end,until:month(end)});
 }else if(list.some(x=>x.kind===kind&&x.start===start))return res.sendStatus(409);
 }else{
 if(!period(ref))return res.sendStatus(400);
 if(kind==='travel'){
 const mission=rows(db,u.org,p.member).find(x=>x.id===b.mission&&x.hr.kind===3&&x.state==='approved');
 if(!mission||![b.daily,b.transport,b.hotel,b.advance].every(money))return res.sendStatus(400);
 if(list.some(x=>x.mission===mission.id))return res.sendStatus(409);
 const days=mission.hr.days.length;
 Object.assign(r,{mission:mission.id,number:mission.number,days,daily:b.daily,hotel:b.hotel,transport:b.transport,advance:b.advance,amount:days*b.daily+b.hotel+b.transport-b.advance});
 }else if(['eid','service','exit'].includes(kind)){
 if(kind==='service'&&list.some(x=>x.kind==='exit'))return res.sendStatus(409);
 const {days,yearDays,wage,minimum,paid}=b;
 if(![365,366].includes(yearDays)||!Number.isInteger(days)||days<1||days>36500||!money(wage)||!wage||!money(paid))return res.sendStatus(400);
 if(list.some(x=>x.kind===kind&&(kind==='eid'?x.ref.slice(0,4)===ref.slice(0,4):kind==='exit'||x.ref===ref)))return res.sendStatus(409);
 Object.assign(r,{wage,days,yearDays,paid});
 if(kind==='eid'){
 if(!money(minimum)||!minimum||days>yearDays)return res.sendStatus(400);
 r.minimum=minimum;r.amount=Math.round(Math.min(wage*60,minimum*90)*days/yearDays)-paid;
 }else{
 r.amount=Math.round(wage*30*days/yearDays)-paid;
 if(kind==='exit'){
 if(!date(end)||end<p.start||month(end)>ref||!money(b.leave)||!money(b.debt))return res.sendStatus(400);
 Object.assign(r,{end,leave:b.leave,debt:b.debt});const prior=list.filter(x=>x.kind==='service');
 if(prior.some(x=>x.state!=='approved'||x.ref>ref))return res.sendStatus(409);
 r.prior=prior.reduce((n,x)=>n+x.amount,0);r.amount+=b.leave-r.prior;
 }
 }
 }else return res.sendStatus(400);
 if(!money(r.amount))return res.sendStatus(400);
 }
 const id=randomUUID();
 atomic(()=>{db.prepare("INSERT INTO employment VALUES(?,?,?,'draft',?)").run(id,u.org,p.member,JSON.stringify(r));audit(u,'پیش‌نویس پرسنلی',id)});
 res.sendStatus(204);
 });
}
