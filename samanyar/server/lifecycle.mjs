import {createHash,verify} from 'node:crypto';
import {access,can} from './organization.mjs';
import {signatures} from './signatures.mjs';
import {revision,attachedFile} from './documentVersions.mjs';

const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(Date.now());
const hash=data=>createHash('sha256').update(data).digest('hex');
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export const visible=u=>`org=? AND (owner=? OR id IN (
  SELECT doc FROM (
    SELECT r.doc,r.member FROM recipients r LEFT JOIN doc_control c ON c.doc=r.doc
    WHERE c.doc IS NULL OR (c.state='published' AND c.expires>=tehran_day())
    ${can(u,'documents','approve')&&can(u,'documents','download')?"UNION ALL SELECT doc,reviewer FROM doc_control WHERE state='review' AND expires>=tehran_day()":''}
  ) WHERE member=?))`;
export function downloaded(db,u,doc,rev){
  return db.prepare("SELECT 1 FROM doc_events WHERE org=? AND doc=? AND rev=? AND actor=? AND action='دانلود'").get(u.org,doc,rev,u.id);
}
export function record(db,u,id,rev,action){
  db.prepare('INSERT INTO doc_events(org,doc,rev,actor,action,at) VALUES(?,?,?,?,?,?)').run(u.org,id,rev,u.id,action,Date.now());
}
export function attachable(db,id){
  const c=db.prepare('SELECT state,expires FROM doc_control WHERE doc=?').get(id);
  return !c||c.state==='published'&&c.expires>=today();
}
export function newDraft(db,u,id,rev){
  db.prepare("UPDATE doc_control SET state='draft',reviewer='',expires='',note='',seq=seq+1 WHERE doc=?").run(id);
  record(db,u,id,rev,'ثبت نسخه');
}
function payload(d,rev,c,file,at){
  return Buffer.from(JSON.stringify(['samanyar-document-v1',d.org,d.id,rev,d.owner,d.title,d.classification,
    d.folder,d.description,file.filename,hash(file.content),c.reviewer,c.expires,at]));
}
// A configured certificate provider must implement sign and verify against the same canonical bytes.
export function lifecycle(app,db,provider){
  db.function('tehran_day',today);
  db.exec(`CREATE TABLE IF NOT EXISTS doc_control(doc TEXT PRIMARY KEY REFERENCES documents(id),
    state TEXT NOT NULL,reviewer TEXT NOT NULL,expires TEXT NOT NULL,note TEXT NOT NULL,seq INTEGER NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS doc_proofs(doc TEXT REFERENCES documents(id),rev INTEGER,reviewer TEXT,expires TEXT,
      at INTEGER,provider TEXT,proof TEXT,PRIMARY KEY(doc,rev)) STRICT;
    CREATE TABLE IF NOT EXISTS doc_events(seq INTEGER PRIMARY KEY,org TEXT,doc TEXT REFERENCES documents(id),
      rev INTEGER,actor TEXT,action TEXT,at INTEGER) STRICT;
    CREATE INDEX IF NOT EXISTS doc_event_lookup ON doc_events(doc,seq);`);
  const {unlockBytes}=signatures(db);
  const control=id=>db.prepare('SELECT * FROM doc_control WHERE doc=?').get(id);
  const state=c=>c?.expires&&c.expires<today()&&c.state!=='archived'?'expired':c?.state??'normal';
  const proof=(id,rev)=>db.prepare('SELECT * FROM doc_proofs WHERE doc=? AND rev=?').get(id,rev);
  function check(d,rev){
    const row=proof(d.id,rev);
    if(!row)return {valid:false};
    const file=attachedFile(db,d.org,{id:d.id,rev});
    if(!file)return {valid:false};
    const bytes=payload(d,rev,row,file,row.at);
    const info={at:row.at,reviewer:row.reviewer,expires:row.expires,provider:row.provider,digest:hash(file.content)};
    try{
      const data=JSON.parse(row.proof);
      if(row.provider!=='internal')return {...info,valid:provider?.id===row.provider&&provider.verify(bytes,data,row.reviewer,d.org)===true};
      const key=db.prepare('SELECT public FROM signing_keys WHERE org=? AND member=? AND generation=?').get(d.org,row.reviewer,data.generation);
      return {...info,valid:!!key&&verify(null,bytes,key.public,Buffer.from(data.value,'base64')),fingerprint:key?hash(key.public):''};
    }catch{return {...info,valid:false}}
  }
  app.post('/api/lifecycle',(req,res)=>{
    res.set('Cache-Control','no-store');
    const u=res.locals.user,{doc,action,base,seq,reviewer,expires,password,note,before}=req.body??{};
    if(typeof doc!=='string'||!Number.isSafeInteger(base))return res.sendStatus(400);
    const d=db.prepare('SELECT id,owner,org,title,folder,classification,description FROM documents WHERE id=? AND '+visible(u)).get(doc,u.org,u.id,u.id);
    if(!d)return res.sendStatus(404);
    const owner=d.owner===u.id,rev=revision(db,doc),c=control(doc);
    if(action==='verify'){
      if(!can(u,'documents','download')||(!owner&&base!==rev))return res.sendStatus(403);
      if(!proof(doc,base))return res.sendStatus(404);
      return res.json(check(d,base));
    }
    if(rev!==base)return res.sendStatus(409);
    if(action==='view'||action==='events'){
      if(action==='view')record(db,u,doc,rev,'مشاهده مشخصات');
      if(!owner)return action==='view'?res.json([]):res.sendStatus(403);
      return res.json(db.prepare('SELECT seq,actor,at,action,rev FROM doc_events WHERE org=? AND doc=? AND seq<? ORDER BY seq DESC LIMIT 30')
        .all(u.org,doc,Number.isSafeInteger(before)?before:Number.MAX_SAFE_INTEGER));
    }
    if(u.role==='viewer')return res.sendStatus(403);
    if((c?.seq??0)!==seq)return res.sendStatus(409);
    let next={reviewer:'',expires:'',...c,note:''},label,signature;
    if(action==='approve'||action==='reject'){
      if(owner||c?.reviewer!==u.id||state(c)!=='review'||!can(u,'documents','approve')||!can(u,'documents','download'))return res.sendStatus(403);
      if(action==='reject'){
        if(typeof note!=='string'||!note.trim()||note.length>400)return res.sendStatus(400);
        next.state='returned';next.note=note.trim();label='برگشت برای اصلاح';
      }else{
        if(req.body.reviewed!==true||!downloaded(db,u,doc,rev))return res.sendStatus(412);
        const at=Date.now(),bytes=payload(d,rev,c,attachedFile(db,u.org,{id:doc,rev}),at);
        let data;
        if(provider){
          data=provider.sign(bytes,u,req.body.credential);
          if(!provider.id||provider.id==='internal'||provider.verify(bytes,data,u.id,u.org)!==true)return res.sendStatus(422);
        }else{
          const signer=unlockBytes(u,password);
          if(typeof signer!=='function')return res.sendStatus(signer);
          data=signer(bytes);
        }
        signature=[doc,rev,u.id,c.expires,at,provider?.id??'internal',JSON.stringify(data)];
        next.state='approved';label='امضا و تأیید';
      }
    }else{
      if(!owner||!can(u,'documents','create'))return res.sendStatus(403);
      if(action==='submit'){
        if(!can(u,'documents','share'))return res.sendStatus(403);
        if(c&&!['draft','returned'].includes(c.state))return res.sendStatus(409);
        if(!validDate(expires)||expires<today()||typeof reviewer!=='string'||reviewer===u.id)return res.sendStatus(400);
        const m=db.prepare('SELECT id,org,role,unit FROM members WHERE id=? AND org=? AND active=1').get(reviewer,u.org);
        const person=m&&access(db,m,['documents'],[]);
        if(!person||!can(person,'documents','approve')||!can(person,'documents','download'))return res.sendStatus(422);
        next={state:'review',reviewer,expires,note:''};label='ارسال برای تأیید به '+reviewer;
      }else if(action==='cancel'&&c?.state==='review'){
        next={state:'draft',reviewer:'',expires:'',note:''};label='لغو درخواست تأیید';
      }else if(action==='publish'&&state(c)==='approved'){
        if(!can(u,'documents','share'))return res.sendStatus(403);
        const result=check(d,rev);
        if(!result.valid||result.expires!==c.expires||result.reviewer!==c.reviewer)return res.sendStatus(409);
        next.state='published';label='انتشار برای دریافت‌کنندگان';
      }else if(action==='archive'&&c?.state!=='archived'){
        next.state='archived';label='خروج از دسترس و بایگانی';
      }else return res.sendStatus(409);
    }
    db.exec('BEGIN IMMEDIATE');
    try{
      if(signature)db.prepare('INSERT INTO doc_proofs VALUES(?,?,?,?,?,?,?)').run(...signature);
      db.prepare('INSERT OR REPLACE INTO doc_control VALUES(?,?,?,?,?,?)').run(doc,next.state,next.reviewer,next.expires,next.note,seq+1);
      record(db,u,doc,rev,label);
      db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e}
    res.sendStatus(204);
  });
  return (u,d)=>{
    const c=control(d.id);
    d.lifecycle={state:state(c),seq:c?.seq??0,expires:c?.expires,reviewer:c?.reviewer,note:c?.note,
      dueSoon:!!c?.expires&&c.expires>=today()&&Date.parse(c.expires)-Date.parse(today())<=7*86400000};
    const signed=new Set(db.prepare('SELECT rev FROM doc_proofs WHERE doc=?').all(d.id).map(r=>r.rev));
    for(const v of d.versions)v.signed=signed.has(v.rev);
  };
}
