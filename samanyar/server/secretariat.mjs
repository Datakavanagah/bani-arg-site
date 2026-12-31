import {projectSignals} from '../src/projectSignals.mjs';
import {randomUUID} from 'node:crypto';
import {access,can} from './organization.mjs';
const date=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const short=(v,n)=>typeof v==='string'&&v.length<=n;
const levels=['عادی','محرمانه','خیلی محرمانه'];
const day=86400000;
export function deadline(at,days,calendar){
 if(!calendar.enabled)return at+days*day;
 const cursor=new Date(new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(at));
 let elapsed=0;
 while(days>0){
   elapsed++;
   cursor.setUTCDate(cursor.getUTCDate()+1);
   if(!calendar.off.includes(cursor.getUTCDay())&&!calendar.holidays.includes(cursor.toISOString().slice(0,10)))days--;
 }
 return at+elapsed*day;
}

export function secretariat(app,db,{audit,atomic,visible,targets,get}){
 db.exec(`CREATE TABLE IF NOT EXISTS work_calendar(org TEXT PRIMARY KEY,version INTEGER NOT NULL,config TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS notice_settings(member TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,config TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS notice_later(member TEXT,id TEXT,until INTEGER,PRIMARY KEY(member,id)) STRICT;
 CREATE TABLE IF NOT EXISTS notice_level(id TEXT PRIMARY KEY,level TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS bulletins(id TEXT PRIMARY KEY,org TEXT NOT NULL,node TEXT NOT NULL,author TEXT NOT NULL,body TEXT NOT NULL,at INTEGER NOT NULL,expires INTEGER NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS notice_reads(org TEXT,member TEXT,id TEXT,at INTEGER NOT NULL,PRIMARY KEY(org,member,id)) STRICT;
 CREATE TABLE IF NOT EXISTS copy_receipts(org TEXT,member TEXT,letter TEXT,at INTEGER NOT NULL,PRIMARY KEY(org,member,letter)) STRICT;
 CREATE TABLE IF NOT EXISTS filed_letters(org TEXT,member TEXT,letter TEXT,PRIMARY KEY(org,member,letter)) STRICT;`);
 function calendar(org){
   const row=db.prepare('SELECT * FROM work_calendar WHERE org=?').get(org);
   return row?{...JSON.parse(row.config),version:row.version}:{version:0,enabled:false,off:[5],holidays:[]};
 }
 app.post('/api/calendar',(req,res)=>{
   const u=res.locals.user;
   if(u.role!=='ceo')return res.sendStatus(403);
   const {off,enabled,holidays,version}=req.body;
   if(typeof enabled!=='boolean'||!Array.isArray(off)||off.length>6||!off.every(d=>Number.isInteger(d)&&d>=0&&d<=6)||!Array.isArray(holidays)||holidays.length>366||!holidays.every(date))return res.sendStatus(400);
   if(calendar(u.org).version!==version)return res.sendStatus(409);
   atomic(()=>{
    db.prepare('INSERT OR REPLACE INTO work_calendar VALUES(?,?,?)').run(u.org,version+1,JSON.stringify({off:[...new Set(off)],holidays:[...new Set(holidays)].sort(),enabled}));
    audit(u,'تنظیم تقویم کاری',String(version+1));
   });
   res.sendStatus(204);
 });
 function register(u,body,doc){
   const {classification='عادی',cc=[],reference='',letterDate='',folder=''}=body;
   if(!levels.includes(classification)||!Array.isArray(cc)||cc.length>20||new Set(cc).size!==cc.length||!short(reference,80)||!short(folder,60)||letterDate!==''&&!date(letterDate))return;
   if(classification===levels[2]&&cc.length)return;
   if(doc&&levels.indexOf(classification)<levels.indexOf(db.prepare('SELECT classification FROM documents WHERE org=? AND id=?').get(u.org,doc.id)?.classification))return;
   for(const id of cc){
     if(!short(id,40)||id===u.id)return;
     const m=db.prepare("SELECT id,org,unit,role FROM members WHERE org=? AND id=? AND active=1 AND role!='viewer'").get(u.org,id);
     if(!m||u.role!=='ceo'&&m.unit!==u.unit||!can(access(db,m,['inbox'],[]),'inbox','read'))return;
   }
   return {classification,cc,reference:reference.trim(),letterDate,folder:folder.trim()};
 }
 const copy=(u,f)=>f.state==='approved'&&f.registry?.cc.includes(u.id);
 function decorate(u,f){
   const receipts=db.prepare('SELECT member,at FROM copy_receipts WHERE org=? AND letter=?').all(u.org,f.id);
   return {copied:!!copy(u,f),receipts:f.author===u.id?receipts:receipts.filter(r=>r.member===u.id),filed:!!db.prepare('SELECT 1 FROM filed_letters WHERE org=? AND member=? AND letter=?').get(u.org,u.id,f.id)};
 }
 app.post('/api/registry/:id',(req,res)=>{
   const u=res.locals.user,f=get(u.org,req.params.id);
   if(!can(u,'inbox','read')||!f||!visible(u,f))return res.sendStatus(404);
   const {action}=req.body;
   if(action==='receipt'&&copy(u,f)){
     atomic(()=>{
       const result=db.prepare('INSERT OR IGNORE INTO copy_receipts VALUES(?,?,?,?)').run(u.org,u.id,f.id,Date.now());
       if(result.changes)audit(u,'تأیید دریافت رونوشت',f.number);
     });
   }else if(action==='file'&&['approved','rejected','withdrawn'].includes(f.state)){
     db.prepare('INSERT OR IGNORE INTO filed_letters VALUES(?,?,?)').run(u.org,u.id,f.id);
   }else if(action==='restore')db.prepare('DELETE FROM filed_letters WHERE org=? AND member=? AND letter=?').run(u.org,u.id,f.id);
   else return res.sendStatus(400);
   res.sendStatus(204);
 });
 const levelsAllowed=['فوری','عادی','اطلاع‌رسانی'];
 const preferences=u=>JSON.parse(db.prepare('SELECT config FROM notice_settings WHERE member=?').get(u.id)?.config||'null')??{from:'',to:'',minutes:15,levels:levelsAllowed};
 // Keep a reminder separate from the signed case and its optimistic version.
 db.exec(`CREATE TABLE IF NOT EXISTS flow_reminders(
   org TEXT NOT NULL, flow TEXT NOT NULL, stage TEXT NOT NULL, sent INTEGER NOT NULL,
   PRIMARY KEY(org,flow)
 ) STRICT`);
 const readReminder=db.prepare('SELECT sent FROM flow_reminders WHERE org=? AND flow=? AND stage=?');
 const stage=f=>JSON.stringify([f.index,f.stageStarted,f.due,f.steps[f.index]]);
 function reminder(org,f){
   if(f.state!=='waiting')return null;
   const sent=readReminder.get(org,f.id,stage(f))?.sent;
   return sent?{sent,next:sent+day}:null;
 }
 function remind(org,f){
   db.prepare('INSERT OR REPLACE INTO flow_reminders(org,flow,stage,sent) VALUES(?,?,?,?)')
     .run(org,f.id,stage(f),Date.now());
 }
 function list(u){
   const now=Date.now();
   const notices=db.prepare(`SELECT b.id,b.body,b.at,b.author,p.level FROM bulletins b LEFT JOIN notice_level p ON p.id=b.id LEFT JOIN org_nodes n ON b.node=n.id AND b.org=n.org
    WHERE b.org=? AND b.expires>? AND (b.node='' OR n.name=? OR b.author=?)`).all(u.org,now,u.unit,u.id);
   if(can(u,'inbox','read')){
    for(const row of db.prepare('SELECT id FROM correspondence WHERE org=?').all(u.org)){
     const f=get(u.org,row.id);
     if(!visible(u,f))continue;
     const last=f.log.at(-1),isCopy=copy(u,f);
     if(!isCopy&&f.author!==u.id&&!targets(u,f)&&!(u.role==='ceo'&&f.notice))continue;
     const title=f.registry&&f.registry.classification!=='عادی'?'مکاتبه محرمانه':f.title;
     const follow=targets(u,f)&&reminder(u.org,f);
     if(follow)notices.push({id:'follow-'+f.id+'-'+follow.sent,letter:f.id,
       level:f.priority==='فوری'?'فوری':'عادی',at:follow.sent,
       body:'پیگیری فرستنده · '+f.number+' · '+title+(f.steps[f.index].signed?' · نیازمند امضای شما':'')});
     if(!isCopy&&last.actor===u.id)continue;
     const label=isCopy?'رونوشت جدید':targets(u,f)&&f.steps?.[f.index]?.signed?'نیازمند امضای شما':targets(u,f)?f.notice||'برای اقدام':last.action;
     notices.push({id:f.id+'-'+f.version,letter:f.id,level:f.priority==='فوری'?'فوری':'عادی',at:last.at,body:label+' · '+f.number+' · '+title});
    }
   }
   if(can(u,'projects','read')){
     for(const p of db.prepare("SELECT id,title,details,version FROM projects WHERE org=? AND id NOT IN ('p1','p2') AND json_extract(details,'$.status') IS NOT 'تکمیل‌شده'").all(u.org)){
       const reasons=projectSignals(JSON.parse(p.details),new Date(now));
       if(reasons.length)notices.push({id:'risk-'+p.id+'-'+p.version+'-'+reasons.length,project:p.id,at:Math.floor(now/86400000)*86400000,body:'هشدار پروژه · '+p.title+' · '+reasons.join('، ')});
     }
   }
   if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='comm_jobs'").get()){
     const mail=db.prepare("SELECT id,actor,at FROM comm_jobs WHERE org=? AND recipient=? AND channel='internal' AND seen=0 ORDER BY at DESC LIMIT 100").all(u.org,u.id);
     for(const m of mail)notices.push({id:'msg-'+m.id,mail:true,at:m.at,body:'پیام داخلی از '+m.actor});
   }
   const prefs=preferences(u);
   if(prefs.minutes&&can(u,'meetings','read')){
     const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(now);
     for(const m of db.prepare('SELECT * FROM meetings WHERE org=? AND day>=? AND day<=? AND EXISTS(SELECT 1 FROM json_each(participants) WHERE value=?)').all(u.org,today,new Date(now+2*day).toISOString().slice(0,10),u.id)){
       const start=Date.parse(m.day+'T'+m.time+':00+03:30'),at=start-prefs.minutes*60000;
       if(at<=now&&now<start)notices.push({id:'meeting-'+m.id,meeting:m.id,level:'عادی',at,body:'جلسه '+m.time+' · '+m.title});
     }
   }
   const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
   const {from,to}=prefs;
   const quiet=from<to?time>=from&&time<to:from>to&&(time>=from||time<to);
   const later=new Map(db.prepare('SELECT id,until FROM notice_later WHERE member=?').all(u.id).map(r=>[r.id,r.until]));
   const read=new Set(db.prepare('SELECT id FROM notice_reads WHERE org=? AND member=?').all(u.org,u.id).map(r=>r.id));
   notices.push(...(app.locals.healthNotices?.(u)??[]));
   notices.push(...(app.locals.paperNotices?.(u)??[]));
   return notices.map(n=>{
     const level=n.level||(n.project?'فوری':n.mail?'عادی':'اطلاع‌رسانی');
     const until=later.get(n.id)||0;
     return {...n,level,at:Math.max(n.at,until),muted:quiet||!prefs.levels.includes(level),until,read:read.has(n.id)};
   }).sort((a,b)=>b.at-a.at);
 }
 app.locals.noticeList=list;
 app.get('/api/notices',(req,res)=>{
   const u=res.locals.user;
   const audience=u.role==='ceo'?Object.fromEntries(db.prepare("SELECT n.id,count(m.id) total FROM org_nodes n LEFT JOIN members m ON m.unit=n.name AND m.org=n.org AND m.active=1 WHERE n.org=? GROUP BY n.id").all(u.org).map(n=>[n.id,n.total])):undefined;
   if(audience)audience.all=db.prepare('SELECT count(*) total FROM members WHERE org=? AND active=1').get(u.org).total;
   res.json({items:list(u),preferences:preferences(u),audience,calendar:calendar(u.org)});
 });
 app.post('/api/notices',(req,res)=>{
   const u=res.locals.user,{action,node,body,days,id}=req.body;
   if(action==='preferences'){
     const {minutes,levels,from,to}=req.body;
     if(![0,5,15,30,60,1440].includes(minutes)||!Array.isArray(levels)||levels.length>3||!levels.every(l=>levelsAllowed.includes(l))||
       !((from===''&&to==='')||[from,to].every(t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t))))return res.sendStatus(400);
     db.prepare('INSERT OR REPLACE INTO notice_settings VALUES(?,?)').run(u.id,JSON.stringify({minutes,levels,from,to}));
   }else if(action==='later'){
     if(!list(u).some(n=>n.id===id))return res.sendStatus(404);
     atomic(()=>{
       db.prepare('DELETE FROM notice_reads WHERE org=? AND member=? AND id=?').run(u.org,u.id,id);
       db.prepare('INSERT OR REPLACE INTO notice_later VALUES(?,?,?)').run(u.id,id,Date.now()+15*60000);
     });
   }else if(action==='read'){
     const items=list(u).filter(n=>!n.read&&(id==='all'||id===n.id));
     const mark=db.prepare('INSERT OR IGNORE INTO notice_reads VALUES(?,?,?,?)');
     atomic(()=>{for(const n of items)mark.run(u.org,u.id,n.id,Date.now())});
   }else if(action==='publish'){
     if(u.role!=='ceo')return res.sendStatus(403);
     if(!short(body,500)||!body.trim()||!Number.isInteger(days)||days<1||days>365||!short(node,60)||node&&!db.prepare('SELECT 1 FROM org_nodes WHERE org=? AND id=?').get(u.org,node))return res.sendStatus(400);
     const level=req.body.level??'اطلاع‌رسانی';
     if(!levelsAllowed.includes(level))return res.sendStatus(400);
     const now=Date.now(),key=randomUUID();
     atomic(()=>{
      db.prepare('INSERT INTO bulletins VALUES(?,?,?,?,?,?,?)').run(key,u.org,node,u.id,body.trim(),now,now+days*day);
      db.prepare('INSERT INTO notice_level VALUES(?,?)').run(key,level);
      audit(u,'انتشار اطلاعیه',key);
     });
   }else if(action==='expire'&&u.role==='ceo'&&short(id,60)){
     atomic(()=>{
       if(db.prepare('UPDATE bulletins SET expires=? WHERE org=? AND id=? AND author=?').run(Date.now(),u.org,id,u.id).changes)audit(u,'پایان اطلاعیه',id);
     });
   }else return res.sendStatus(400);
   res.sendStatus(204);
 });
 return {calendar,register,copy,decorate,reminder,remind};
}
