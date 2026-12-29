import {randomUUID} from 'node:crypto';
import {can} from './organization.mjs';
import {digits} from '../src/finance.mjs';
const date=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const month=d=>new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'2-digit',timeZone:'Asia/Tehran'}).formatToParts(new Date(d)).filter(p=>['month','year'].includes(p.type)).reverse().map(p=>p.value).join('/');
import {shifts,span,night,clock} from './shifts.mjs';
const types=['حضور','مرخصی باحقوق','مرخصی بدون حقوق','مأموریت','مرخصی ساعتی'];
const rows=(db,org,id)=>db.prepare("SELECT payload FROM correspondence WHERE org=? AND author=? AND json_extract(payload,'$.hr') IS NOT NULL ORDER BY rowid DESC").all(org,id).map(r=>JSON.parse(r.payload));
const profile=(db,org,id)=>db.prepare('SELECT * FROM personnel WHERE org=? AND member=?').get(org,id);
export function work(db,org,code,period){
 const p=db.prepare('SELECT * FROM personnel WHERE org=? AND code=?').get(org,code);
 if(!p)return;
 const counts=[0,0,0,0];let minutes=0,overtime=0,nightMinutes=0,weighted=0,leave=0;
 for(const f of rows(db,org,p.member)){
  if(f.state!=='approved')continue;
  for(const d of f.hr.days)if(month(d)===period){
   if(f.hr.kind===4){leave+=f.hr.minutes;continue}
 nightMinutes+=f.hr.night??0;weighted+=(f.hr.night??0)*(f.hr.rate??0);
 counts[f.hr.kind]++;minutes+=f.hr.minutes;overtime+=f.hr.extra;
  }
 }
 return {...(nightMinutes||leave?{nightMinutes,weighted,leave}:{}),period,code,counts,minutes,worked:counts[0]+counts[1]+counts[3],overtime:Math.round(overtime/60*100)/100};
}
import {employment,entries} from './employment.mjs';
import {talent} from './talent.mjs';
export function hr(app,db,{store,eligible,audit,atomic,calendar}){
 db.exec('CREATE TABLE IF NOT EXISTS personnel(org TEXT,member TEXT,code TEXT,start TEXT,contract TEXT,shift INTEGER,version INTEGER,PRIMARY KEY(org,member),UNIQUE(org,code)) STRICT');
 employment(app,db,{profile,rows,month,date,atomic,audit});
 talent(app,db,{audit,atomic,month,rows});
 const sh=shifts(app,db,{audit,atomic,date,month,rows,profile});
 const authorize=u=>u.sections.includes('hr');
 app.get('/api/hr',(req,res)=>{
 const u=res.locals.user;if(!authorize(u))return res.sendStatus(403);
 const admin=u.role==='ceo';
 const people=db.prepare('SELECT m.id,m.unit,p.fullName,p.position FROM members m LEFT JOIN staff_profiles p ON p.member=m.id WHERE m.org=? AND (m.id=? OR ?=1)').all(u.org,u.id,+admin);
 const list=people.map(m=>({...m,employment:entries(db,u.org,m.id).filter(r=>admin||r.state==='approved'),...sh.info(profile(db,u.org,m.id)),profile:profile(db,u.org,m.id),records:rows(db,u.org,m.id).map(f=>({...f.hr,state:f.state,number:f.number,id:f.id}))}));
 res.json({list,types,admin});
 });
 app.get('/api/work',(req,res)=>{
 const u=res.locals.user;
 if(!u.deputies.includes('finance')||!can(u,'payroll','read'))return res.sendStatus(403);
 if(typeof req.query.code!=='string'||typeof req.query.period!=='string')return res.sendStatus(400);
 res.json(work(db,u.org,digits(req.query.code.trim()),digits(req.query.period.trim()))??null);
 });
 app.post('/api/hr',(req,res)=>{
 const u=res.locals.user,b=req.body;
 if(!authorize(u))return res.sendStatus(403);
 if(b.action==='profile'){
 if(u.role!=='ceo')return res.sendStatus(403);
 const {member,start,contract,shift,version}=b;
 const code=typeof b.code==='string'?digits(b.code.trim()):'';
 if(!/^[a-zA-Z0-9_-]{1,40}$/.test(code)||!date(start)||typeof contract!=='string'||!contract.trim()||contract.length>80||!Number.isInteger(shift)||shift<1||shift>1440||typeof member!=='string'||!db.prepare('SELECT 1 FROM members WHERE org=? AND id=?').get(u.org,member))return res.sendStatus(400);
 const old=profile(db,u.org,member);
 if((old?.version??0)!==version||old&&(old.code!==code||old.start!==start)||db.prepare('SELECT 1 FROM personnel WHERE org=? AND code=? AND member<>?').get(u.org,code,member))return res.sendStatus(409);
 atomic(()=>{db.prepare('INSERT OR REPLACE INTO personnel VALUES(?,?,?,?,?,?,?)').run(u.org,member,code,start,contract,shift,version+1);audit(u,'پرونده پرسنلی',member)});
 return res.sendStatus(204);
 }
 const p=profile(db,u.org,u.id);
 if(!p||!can(u,'inbox','create')||u.role==='viewer')return res.sendStatus(403);
 const {kind,start,end,note}=b;
 if(!Number.isInteger(kind)||!types[kind]||!date(start)||!date(end)||start<p.start||end<start||Date.parse(end)-Date.parse(start)>365*86400000||typeof note!=='string'||!note.trim()||note.length>500)return res.sendStatus(400);
 const cal=calendar(u.org),days=[];
 for(let t=Date.parse(start);t<=Date.parse(end);t+=86400000){
 const d=new Date(t),key=d.toISOString().slice(0,10);
 if(!cal.enabled||kind===0||kind===3||!cal.off.includes(d.getUTCDay())&&!cal.holidays.includes(key))days.push(key);
 }
 if(!days.length)return res.sendStatus(400);
 let minutes=0;
 if(kind===0||kind===4){
 const time=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x)?+x.slice(0,2)*60+ +x.slice(3):NaN;
 minutes=span(b.entry,b.exit);
 const now=new Date(),today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(now);
 const finish=new Date(Date.parse(start)+(time(b.exit)<time(b.entry)?86400000:0)).toISOString().slice(0,10);
 if(start!==end||kind===0&&(finish>today||finish===today&&b.exit>new Intl.DateTimeFormat('sv-SE',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tehran'}).format(now))||!(minutes>0))return res.sendStatus(400);
 }
 const shift=sh.plan(p,start),limit=sh.duration(p,start);
 const from=Date.parse(start)/60000+clock(b.entry);
 if(kind===4){
 const previous=new Date(Date.parse(start)-86400000).toISOString().slice(0,10);
 const prev=sh.plan(p,previous);
 const within=(s,d)=>{if(!s)return false;const begin=Date.parse(d)/60000+clock(s.entry);return from>=begin&&from+minutes<=begin+span(s.entry,s.exit)};
 if(minutes>limit&&!shift||shift&&!within(shift,start)&&!within(prev,previous))return res.sendStatus(400);
 const reserved=sh.active(u.org,u.id).filter(f=>f.hr.kind===4&&f.hr.start===start).reduce((n,f)=>n+f.hr.minutes,0);
 if(reserved+minutes>limit)return res.sendStatus(409);
}
 for(const {hr:h} of sh.active(u.org,u.id)){
 const timed=[0,4].includes(kind)&&h.from!=null;
 if(timed&&from<h.from+h.minutes&&h.from<from+minutes)return res.sendStatus(409);
 if(h.days.some(d=>days.includes(d))&&!(timed&&(kind===4||h.kind===4)))return res.sendStatus(409);
 }
 const cost={};
 if(kind===1||kind===4){
 const totals={};
 for(const d of days){const y=month(d).slice(0,4);cost[d]=kind===4?minutes:sh.duration(p,d);totals[y]=(totals[y]??0)+cost[d]}
 for(const [year,n] of Object.entries(totals)){const a=sh.balance(p,year);if(a.quota!=null&&a.used+a.pending+n>a.quota)return res.sendStatus(409)}
 }
 const imported=kind===0&&!!db.prepare('SELECT 1 FROM punches WHERE org=? AND member=? AND start=? AND entry=? AND exit=?').get(u.org,u.id,start,b.entry,b.exit);
 const node=db.prepare('SELECT id FROM org_nodes WHERE org=? AND name=?').get(u.org,u.unit);
 const step={target:'own',node:node?.id,label:'تأیید مدیر واحد',days:2,min:0};
 if(!node||!eligible(u.org,step,u.id)){step.target='ceo';step.label='تأیید مدیرعامل'}
 if(!eligible(u.org,step,u.id))return res.sendStatus(422);
 const hr={kind,start,end,days,minutes,cost,imported,shift:shift?.label,rate:shift?.rate??0,night:kind===0?night(b.entry,minutes):0,extra:kind===0?Math.max(0,minutes-limit):0,...(minutes?{from,entry:b.entry,exit:b.exit}:{})};
 const title=types[kind]+' · '+start+' تا '+end;
 store(u,{id:randomUUID(),hr,unit:u.unit,author:u.id,organization:u.name,title,body:note,party:u.unit,priority:'عادی',value:0,form:'personnel',formVersion:1,category:'درخواست',name:'منابع انسانی',registry:{classification:'محرمانه',cc:[],reference:'',folder:'پرسنلی',letterDate:''},fields:[{label:'روزها'},{label:'ساعت ورود و خروج'},{label:'اضافه‌کار به دقیقه'}],answers:[days.join('، '),minutes?b.entry+' تا '+b.exit+(imported?' · دستگاه':'')+' · '+(hr.shift??'پایه')+' · شب‌کاری '+hr.night+' دقیقه':'—',String(hr.extra)],steps:[step],state:'waiting',index:0,log:[]},'ثبت','');
 res.sendStatus(204);
 });
}
