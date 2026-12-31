import express from 'express';
import {createHash} from 'node:crypto';
import {access,can,contacts} from './organization.mjs';
import {revision} from './documentVersions.mjs';
import {visible,downloaded,record} from './lifecycle.mjs';
import {signatures} from './signatures.mjs';

export function requireSign(db,doc,rev,member){
 db.prepare('INSERT OR IGNORE INTO doc_requests VALUES(?,?,?,?,0,NULL)').run(doc,rev,member,Date.now());
}
const hash=file=>createHash('sha256').update(file).digest('hex');
const valid=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n;
export function papers(app,db){
 db.exec(`CREATE TABLE IF NOT EXISTS doc_requests(doc TEXT REFERENCES documents(id),rev INTEGER,member TEXT,at INTEGER,signed INTEGER,proof TEXT,PRIMARY KEY(doc,rev,member)) STRICT;
 CREATE INDEX IF NOT EXISTS requests_user ON doc_requests(member,signed);
 CREATE TABLE IF NOT EXISTS papers(id INTEGER PRIMARY KEY AUTOINCREMENT,org TEXT,author TEXT,at INTEGER,meeting TEXT,detail TEXT,filename TEXT,file BLOB) STRICT;
 CREATE TABLE IF NOT EXISTS paper_people(id INTEGER REFERENCES papers(id),member TEXT,attendance TEXT,opened INTEGER,download INTEGER,signed INTEGER,proof TEXT,PRIMARY KEY(id,member)) STRICT;
 CREATE TABLE IF NOT EXISTS paper_files(paper INTEGER REFERENCES papers(id),idx INTEGER,bytes BLOB NOT NULL,PRIMARY KEY(paper,idx)) STRICT;
 CREATE TABLE IF NOT EXISTS paper_drafts(member TEXT,kind TEXT,rev INTEGER,data TEXT,PRIMARY KEY(member,kind)) STRICT;
 CREATE TABLE IF NOT EXISTS minute_writers(meeting TEXT PRIMARY KEY REFERENCES meetings(id) ON DELETE CASCADE,member TEXT,at INTEGER) STRICT;
 CREATE INDEX IF NOT EXISTS paper_user ON paper_people(member,id);`);
 const {unlockBytes}=signatures(db);
 const allowed=(u,p)=>can(u,p.meeting?'meetings':'inbox','read');
 const rows=u=>db.prepare(`SELECT p.id,p.author,p.at,p.meeting,p.detail,p.filename,r.attendance,r.signed FROM papers p JOIN paper_people r ON p.id=r.id WHERE p.org=? AND r.member=? ORDER BY p.id DESC`).all(u.org,u.id).filter(p=>allowed(u,p));
 const unsigned=db.prepare('SELECT member FROM paper_people WHERE id=? AND signed=0');
 function turn(id,detail){
  if(!detail.order)return;
  const remaining=new Set(unsigned.all(id).map(row=>row.member));
  return detail.order.find(member=>remaining.has(member));
 }
 const draft=db.prepare('SELECT rev,data FROM paper_drafts WHERE member=? AND kind=?');
 const writer="(owner=? OR ?='ceo' OR id IN (SELECT meeting FROM minute_writers WHERE member=?))";
 const active=(u,id)=>db.prepare('SELECT * FROM documents WHERE id=? AND '+visible(u)).get(id,u.org,u.id,u.id);
 app.locals.paperNotices=u=>{
  const list=[];
  if(can(u,'documents','read')){
   const docs=db.prepare(`SELECT id,owner,created FROM documents WHERE ${visible(u)}`).all(u.org,u.id,u.id);
   const pending=db.prepare('SELECT at FROM doc_requests WHERE member=? AND doc=? AND rev=? AND signed=0');
   const approval=db.prepare("SELECT seq FROM doc_control WHERE doc=? AND reviewer=? AND state='review' AND expires>=tehran_day()");
   for(const {id,owner,created} of docs){
    const rev=revision(db,id),r=pending.get(u.id,id,rev),c=approval.get(id,u.id);
    if(r||c)list.push({id:'doc-'+id+'-'+rev+'-'+(c?.seq||0),document:id,level:'فوری',at:r?.at||db.prepare('SELECT MAX(at) at FROM doc_events WHERE doc=?').get(id).at,body:'سند شماره DOC-'+id.slice(0,8)+' نیازمند امضای شماست.'});
    else if(owner!==u.id&&!db.prepare('SELECT 1 FROM doc_requests WHERE doc=? AND member=? AND rev=?').get(id,u.id,rev)){
      const at=db.prepare("SELECT MAX(at) at FROM doc_events WHERE doc=? AND rev=? AND (action=? OR action='انتشار برای دریافت‌کنندگان' OR action='ثبت نسخه')").get(id,rev,'اشتراک با '+u.id).at||created;
      list.push({id:'shared-'+id+'-'+at,at,document:id,body:'سند شماره DOC-'+id.slice(0,8)+' با شما به اشتراک گذاشته شد.'});
    }
   }
  }
  for(const p of rows(u)){
   const detail=JSON.parse(p.detail),next=turn(p.id,detail);
   const need=detail.required&&!p.signed&&(!next||next===u.id);
   const late=need&&detail.due&&detail.due<Date.now();
   if(p.signed||next&&!need)continue;
   if(p.author===u.id&&!need)continue;
   list.push({id:'paper-'+p.id+(late?'-late':need?'-sign':''),paper:p.id,level:need?'فوری':'عادی',at:late?detail.due:p.at,body:(late?'مهلت امضا گذشته است · ':'')+(p.attendance==='غایب'?'غیبت در جلسه · ':'')+(p.meeting?'صورت‌جلسه':'گزارش رسمی')+' شماره '+p.id+(need?' نیازمند امضای شماست.':' دریافت شد.')});
  }
  if(can(u,'meetings','edit'))for(const m of db.prepare('SELECT w.meeting,w.at FROM minute_writers w JOIN meetings m ON m.id=w.meeting WHERE m.org=? AND w.member=? AND NOT EXISTS(SELECT 1 FROM papers p WHERE p.meeting=m.id AND p.at>=w.at)').all(u.org,u.id)){
   list.push({id:'scribe-'+m.meeting+'-'+m.at,meeting:m.meeting,at:m.at,level:'عادی',body:'ثبت صورت‌جلسه به شما واگذار شد.'});
  }
  return list;
 };
 app.post('/api/doc-sign',(req,res)=>{
  const u=res.locals.user,{doc,rev,password,reviewed}=req.body;
  if(typeof doc!=='string'||!can(u,'documents','download'))return res.sendStatus(403);
  const d=active(u,doc);
  if(!d||rev!==revision(db,doc)||!db.prepare('SELECT 1 FROM doc_requests WHERE doc=? AND rev=? AND member=? AND signed=0').get(doc,rev,u.id))return res.sendStatus(409);
  if(reviewed!==true||!downloaded(db,u,doc,rev))return res.sendStatus(412);
  const sign=unlockBytes(u,password);
  if(typeof sign!=='function')return res.sendStatus(sign);
  const at=Date.now(),proof=sign(Buffer.from(JSON.stringify([u.org,doc,rev,d.title,d.description,d.classification,hash(d.content),u.id,at])));
  db.prepare('UPDATE doc_requests SET signed=?,proof=? WHERE doc=? AND rev=? AND member=?').run(at,JSON.stringify(proof),doc,rev,u.id);
  record(db,u,doc,rev,'امضای مطالعه سند');
  res.sendStatus(204);
 });
 function summary(u){
  return rows(u).map(({detail,...p})=>{
   const d=JSON.parse(detail);
   return {...p,title:d.title,required:d.required,due:d.due,next:turn(p.id,d)};
  });
 }
 app.get('/api/papers/queue',(req,res)=>{
  const u=res.locals.user;
  const documents=can(u,'documents','read')?db.prepare(`SELECT id,title,owner,
   (SELECT expires FROM doc_control WHERE doc=id AND state='review') AS expires
   FROM documents WHERE ${visible(u)} AND (
     EXISTS(SELECT 1 FROM doc_requests r WHERE r.doc=documents.id AND r.member=? AND r.signed=0
      AND r.rev=coalesce((SELECT max(rev) FROM document_versions WHERE doc=documents.id),1))
     OR EXISTS(SELECT 1 FROM doc_control WHERE doc=documents.id AND reviewer=? AND state='review' AND expires>=tehran_day())
   )`).all(u.org,u.id,u.id,u.id,u.id).map(d=>({...d,lifecycle:{pending:true,expires:d.expires}})):[];
  res.json({documents,items:summary(u).filter(p=>p.required&&!p.signed&&(!p.next||p.next===u.id))});
 });
 app.get('/api/papers',(req,res)=>{
  const u=res.locals.user;
  const meetings=can(u,'meetings','edit')?db.prepare('SELECT id,title,day,participants FROM meetings WHERE org=? AND '+writer+' ORDER BY day DESC').all(u.org,u.id,u.role,u.id).map(m=>({...m,participants:JSON.parse(m.participants)})):[];
  const drafts={};
  for(const kind of ['report','minutes']){
   if(!can(u,kind==='minutes'?'meetings':'inbox',kind==='minutes'?'edit':'create'))continue;
   const d=draft.get(u.id,kind);
   if(d)drafts[kind]={rev:d.rev,data:JSON.parse(d.data)};
  }
  res.json({meetings,drafts,items:summary(u)});
 });
 app.post('/api/papers/draft',express.json({limit:'220kb'}),(req,res)=>{
  const u=res.locals.user,{kind,rev,data}=req.body;
  if(!['report','minutes'].includes(kind)||!Number.isSafeInteger(rev))return res.sendStatus(400);
  if(u.role==='viewer'||!can(u,kind==='minutes'?'meetings':'inbox',kind==='minutes'?'edit':'create'))return res.sendStatus(403);
  if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>!['title','body','header','fields','footer'].includes(k)||typeof data[k]!=='string'))return res.sendStatus(400);
  if((draft.get(u.id,kind)?.rev??0)!==rev)return res.sendStatus(409);
  db.prepare('INSERT OR REPLACE INTO paper_drafts VALUES(?,?,?,?)').run(u.id,kind,rev+1,JSON.stringify(data));
  res.json({rev:rev+1});
 });
 app.post('/api/papers/writer',(req,res)=>{
  const u=res.locals.user,{meeting,member}=req.body;
  if(typeof meeting!=='string'||typeof member!=='string'||u.role==='viewer'||!can(u,'meetings','edit'))return res.sendStatus(403);
  const m=db.prepare("SELECT participants FROM meetings WHERE id=? AND org=? AND (owner=? OR ?='ceo')").get(meeting,u.org,u.id,u.role);
  if(!m||member&&!JSON.parse(m.participants).includes(member))return res.sendStatus(403);
  if(member){
   const person=db.prepare('SELECT id,org,role,unit FROM members WHERE org=? AND id=? AND active=1').get(u.org,member);
   if(!person||person.role==='viewer'||!can(access(db,person,['meetings'],[]),'meetings','edit'))return res.sendStatus(422);
  }
  if(member)db.prepare('INSERT OR REPLACE INTO minute_writers VALUES(?,?,?)').run(meeting,member,Date.now());
  else db.prepare('DELETE FROM minute_writers WHERE meeting=?').run(meeting);
  res.sendStatus(204);
 });
 app.post('/api/papers',express.json({limit:'7mb'}),(req,res)=>{
  const u=res.locals.user,{meeting='',members=[],absent=[],title,body,header,footer,fields='',filename='',content='',required}=req.body;
  if(u.role==='viewer'||!can(u,meeting?'meetings':'inbox',meeting?'edit':'create'))return res.sendStatus(403);
  if(!valid(title,180)||!valid(body,30000)||!valid(header,240)||!valid(footer,400)||typeof fields!=='string'||fields.length>2000||typeof meeting!=='string'||!Array.isArray(absent)||!Array.isArray(members)||typeof content!=='string'||typeof filename!=='string')return res.sendStatus(400);
  const file=Buffer.from(content,'base64');
  if(file.length>5242880||file.toString('base64')!==content||!!file.length!==!!filename||filename.length>180)return res.sendStatus(400);
  const {extra=[],days=0,sequential=false,draftRev}=req.body;
  const kind=meeting?'minutes':'report';
  if(draftRev!==undefined&&draftRev!==(draft.get(u.id,kind)?.rev??0))return res.sendStatus(409);
  if(!Array.isArray(extra)||extra.length>4||(extra.length&&!filename)||!Number.isInteger(days)||days<0||days>365)return res.sendStatus(400);
  const files=[];
  let total=file.length;
  for(const item of extra){
   if(!valid(item?.filename,180)||!valid(item.content,7000000))return res.sendStatus(400);
   const bytes=Buffer.from(item.content,'base64');
   total+=bytes.length;
   if(total>5242880||bytes.toString('base64')!==item.content)return res.sendStatus(400);
   files.push({filename:item.filename,bytes});
  }
  let recipients,session='';
  if(meeting){
   const m=db.prepare('SELECT * FROM meetings WHERE org=? AND id=? AND '+writer).get(u.org,meeting,u.id,u.role,u.id);
   if(!m)return res.sendStatus(403);
   recipients=JSON.parse(m.participants);
   if(absent.some(x=>!recipients.includes(x)))return res.sendStatus(400);
   session=m.title+' · '+m.day;
  }else{
   const scope=new Set(contacts(db,u).map(p=>p.id));
   if(!members.length||members.length>100||members.some(x=>!scope.has(x)))return res.sendStatus(403);
   recipients=members;
  }
  const needs=!!meeting||required===true;
  const detail=JSON.stringify({header,title,body,footer,fields,required:needs,session,
    due:needs&&days?Date.now()+days*86400000:0,
    order:!meeting&&needs&&sequential===true?[u.id,...new Set(recipients)]:undefined,
    extra:files.map(f=>({filename:f.filename,digest:hash(f.bytes)}))});
  db.exec('BEGIN IMMEDIATE');
  try{
   const id=db.prepare('INSERT INTO papers(org,author,at,meeting,detail,filename,file) VALUES(?,?,?,?,?,?,?)').run(u.org,u.id,Date.now(),meeting,detail,filename,file).lastInsertRowid;
   if(draftRev!==undefined)db.prepare('DELETE FROM paper_drafts WHERE member=? AND kind=? AND rev=?').run(u.id,kind,draftRev);
   files.forEach((f,i)=>db.prepare('INSERT INTO paper_files VALUES(?,?,?)').run(id,i+1,f.bytes));
   const add=db.prepare('INSERT INTO paper_people VALUES(?,?,?,0,0,0,NULL)');
   for(const member of new Set([...recipients,u.id]))add.run(id,member,meeting&&recipients.includes(member)?absent.includes(member)?'غایب':'حاضر':'');
   db.exec('COMMIT');
   res.status(201).json({id});
  }catch(e){db.exec('ROLLBACK');throw e}
 });
 app.post('/api/papers/:id',(req,res)=>{
  const u=res.locals.user,{action,password,reviewed}=req.body;
  const p=db.prepare('SELECT p.*,r.opened,r.download,r.signed FROM papers p JOIN paper_people r ON p.id=r.id WHERE p.id=? AND org=? AND r.member=?').get(req.params.id,u.org,u.id);
  if(!p||!allowed(u,p))return res.sendStatus(404);
  const detail=JSON.parse(p.detail);
  const audience=db.prepare('SELECT member,attendance,signed FROM paper_people WHERE id=? ORDER BY member').all(p.id);
  if(action==='open'){
   db.prepare('UPDATE paper_people SET opened=1 WHERE id=? AND member=?').run(p.id,u.id);
   return res.json({...detail,next:turn(p.id,detail),id:p.id,at:p.at,author:p.author,filename:p.filename,audience,signed:p.signed});
  }
  if(action==='file'&&p.filename){
   const idx=req.body.index??0;
   if(!Number.isInteger(idx)||idx<0||idx>(detail.extra?.length||0))return res.sendStatus(400);
   const bytes=idx?db.prepare('SELECT bytes FROM paper_files WHERE paper=? AND idx=?').get(p.id,idx)?.bytes:p.file;
   if(!bytes||(idx&&hash(bytes)!==detail.extra[idx-1].digest))return res.sendStatus(409);
   db.prepare('UPDATE paper_people SET download=download|? WHERE id=? AND member=?').run(1<<idx,p.id,u.id);
   return res.attachment('attachment.bin').send(Buffer.from(bytes));
  }
  if(action!=='sign'||!detail.required||p.signed)return res.sendStatus(409);
  const next=turn(p.id,detail);
  if(next&&next!==u.id)return res.sendStatus(409);
  const mask=(1<<(1+(detail.extra?.length||0)))-1;
  if(!p.opened||reviewed!==true||(p.filename&&p.download!==mask))return res.sendStatus(412);
  const sign=unlockBytes(u,password);
  if(typeof sign!=='function')return res.sendStatus(sign);
  const at=Date.now(),proof=sign(Buffer.from(JSON.stringify([u.org,p.id,p.author,p.at,p.meeting,p.detail,p.filename,hash(p.file),audience.map(r=>[r.member,r.attendance]),u.id,at])));
  db.prepare('UPDATE paper_people SET signed=?,proof=? WHERE id=? AND member=?').run(at,JSON.stringify(proof),p.id,u.id);
  res.sendStatus(204);
 });
}
