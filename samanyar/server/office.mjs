import {requireSign} from './papers.mjs';
import {crm,crmData} from './crm.mjs';
import {can,contacts} from './organization.mjs';
import {specialties,operations} from './specialties.mjs';
import {randomUUID} from 'node:crypto';
import express from 'express';
import {revision} from './documentVersions.mjs';
import {archive} from './archive.mjs';
import {lifecycle,visible,record,newDraft} from './lifecycle.mjs';

const folders=['آیین‌نامه‌ها','قراردادهای نمونه','مستندات فنی','صورت‌جلسات هیئت‌مدیره','گزارش‌های مالی'];
const valid=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n;
export function office(app,db,certificateProvider){
  specialties(app,db);crm(app,db);
  db.exec(`CREATE TABLE IF NOT EXISTS contract_links(
    contract TEXT NOT NULL REFERENCES operations(id) ON DELETE CASCADE,
    document TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    PRIMARY KEY(contract,document)
  ) STRICT`);
  db.exec(`
    CREATE TABLE IF NOT EXISTS activities(
      id TEXT PRIMARY KEY, org TEXT NOT NULL, deputy TEXT NOT NULL, title TEXT NOT NULL,
      author TEXT NOT NULL, created INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0) STRICT;
    CREATE TABLE IF NOT EXISTS documents(
      id TEXT PRIMARY KEY, org TEXT NOT NULL, owner TEXT NOT NULL, title TEXT NOT NULL, folder TEXT NOT NULL,
      classification TEXT NOT NULL, description TEXT NOT NULL, created INTEGER NOT NULL, filename TEXT NOT NULL, content BLOB NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS recipients(
      doc TEXT REFERENCES documents(id), member TEXT REFERENCES members(id), PRIMARY KEY(doc,member)) STRICT;
    CREATE INDEX IF NOT EXISTS doc_org ON documents(org,owner);
    CREATE TABLE IF NOT EXISTS document_versions(
      doc TEXT REFERENCES documents(id),rev INTEGER NOT NULL,created INTEGER NOT NULL,
      filename TEXT NOT NULL,note TEXT NOT NULL,content BLOB,PRIMARY KEY(doc,rev)) STRICT;
    CREATE INDEX IF NOT EXISTS act_org ON activities(org,deputy);
  `);
  const decorate=lifecycle(app,db,certificateProvider);
  const tree=archive(app,db,visible);
  db.exec('CREATE TABLE IF NOT EXISTS bi_views(org TEXT,member TEXT,name TEXT,layout TEXT NOT NULL,PRIMARY KEY(org,member,name)) STRICT');
  const reporting=u=>u.sections.includes('ceo')||can(u,'reports','read');
  app.post('/api/bi/views',(req,res)=>{
    const u=res.locals.user,{name,layout,remove}=req.body??{};
    if(!reporting(u)||u.role==='viewer')return res.sendStatus(403);
    if(typeof name!=='string'||!name.trim()||name.length>60)return res.sendStatus(400);
    const key=[u.org,u.id,name.trim()];
    if(remove===true)db.prepare('DELETE FROM bi_views WHERE org=? AND member=? AND name=?').run(...key);
    else{
      if(!layout||!['source','unit','owner','state','from','to','group'].every(k=>typeof layout[k]==='string'&&layout[k].length<=120)||
        !['unit','owner','source','state'].includes(layout.group)||!Array.isArray(layout.columns)||!layout.columns.length||layout.columns.length>6||!layout.columns.every(c=>['title','source','unit','owner','state','day'].includes(c)))return res.sendStatus(400);
      db.prepare('INSERT OR REPLACE INTO bi_views VALUES(?,?,?,?)').run(...key,JSON.stringify(layout));
    }
    res.sendStatus(204);
  });
  app.get('/api/office',(req,res)=>{
    const u=res.locals.user;
    const activities=db.prepare('SELECT * FROM activities WHERE org=? ORDER BY created DESC').all(u.org).filter(a=>u.deputies.includes(a.deputy));
    const documents=!can(u,'documents','read')?[]:db.prepare(`SELECT id,owner,title,folder,classification,description,created,filename,length(content) AS bytes FROM documents WHERE ${visible(u)} ORDER BY created DESC`).all(u.org,u.id,u.id);
    const shares=db.prepare('SELECT member FROM recipients WHERE doc=?');
    for(const d of documents){
      tree.decorate(u,d);
      const history=db.prepare('SELECT rev,created,filename,note FROM document_versions WHERE doc=? ORDER BY rev DESC LIMIT ?').all(d.id,d.owner===u.id?-1:1);
      if(!history.length)history.push({rev:1,created:d.created,filename:d.filename,note:'ثبت اولیه'});
      const versions=history.map(v=>({rev:v.rev,filename:v.filename,version:v.rev.toLocaleString('fa-IR'),
        date:new Date(v.created).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'}),editor:d.owner,note:d.owner===u.id?v.note:'نسخه جاری'}));
      Object.assign(d,{updatedAt:versions[0].date,category:d.folder,version:versions[0].version,code:'DOC-'+d.id.slice(0,8),
        size:Math.ceil(d.bytes/1024).toLocaleString('fa-IR')+' کیلوبایت',
        sharedWith:d.owner===u.id?shares.all(d.id).map(r=>r.member):[u.id],
        versions});
      decorate(u,d);
      const requests=db.prepare('SELECT member,signed FROM doc_requests WHERE doc=? AND rev=?').all(d.id,versions[0].rev);
      d.lifecycle.requests=requests.filter(r=>u.id===d.owner||r.member===u.id);
      d.lifecycle.pending=requests.some(r=>r.member===u.id&&!r.signed);
    }
    const data=operations(db,u);
    if(can(u,'documents','read')&&u.sections.includes('documents')){
      const visibleIds=new Set(documents.map(d=>d.id));
      const links=db.prepare('SELECT document FROM contract_links WHERE contract=?');
      for(const row of data.records)if(row.kind==='contracts')
        row.links=links.all(row.id).map(r=>r.document).filter(id=>visibleIds.has(id));
    }
    res.json({provider:certificateProvider?.id,views:reporting(u)?db.prepare('SELECT name,layout FROM bi_views WHERE org=? AND member=? ORDER BY name').all(u.org,u.id).map(v=>({name:v.name,layout:JSON.parse(v.layout)})):[],activities,crm:crmData(db,u),documentControl:true,folders:can(u,'documents','read')?tree.folders(u):[],documents:u.sections.includes('documents')?documents:[],...data});
  });
  app.post('/api/activities',(req,res)=>{
    const u=res.locals.user,{deputy,title}=req.body;
    if(!u.deputies.includes(deputy)||!can(u,deputy,'create')||u.role==='viewer')return res.sendStatus(403);
    if(!valid(title,200))return res.sendStatus(400);
    db.prepare('INSERT INTO activities(id,org,deputy,title,author,created) VALUES(?,?,?,?,?,?)').run(randomUUID(),u.org,deputy,title.trim(),u.id,Date.now());
    res.sendStatus(204);
  });
  app.post('/api/activities/:id',(req,res)=>{
    const u=res.locals.user;
    const row=db.prepare('SELECT * FROM activities WHERE org=? AND id=?').get(u.org,req.params.id);
    if(!row||!u.deputies.includes(row.deputy))return res.sendStatus(404);
    if(!can(u,row.deputy,'edit')||u.role==='viewer')return res.sendStatus(403);
    if(row.author!==u.id&&!['ceo','unit_manager'].includes(u.role))return res.sendStatus(403);
    if(typeof req.body.done!=='boolean')return res.sendStatus(400);
    db.prepare('UPDATE activities SET done=? WHERE id=?').run(Number(req.body.done),row.id);
    res.sendStatus(204);
  });
  app.post('/api/documents',express.json({limit:'7mb'}),(req,res)=>{
    const u=res.locals.user;
    if(u.role==='viewer')return res.sendStatus(403);
    const {title,folder,classification,description,filename,content,archiveId=''}=req.body;
    if(typeof archiveId!=='string')return res.sendStatus(400);
    if(archiveId){
      if(!can(u,'documents','create'))return res.sendStatus(403);
      if(!tree.folders(u).some(f=>f.id===archiveId))return res.sendStatus(404);
    }
    if(!valid(title,180)||!folders.includes(folder)||!['عادی','محرمانه'].includes(classification)||
      typeof description!=='string'||description.length>2000||!valid(filename,200)||!valid(content,7000000))return res.sendStatus(400);
    const bytes=Buffer.from(content,'base64');
    if(!bytes.length||bytes.length>5242880||bytes.toString('base64')!==content)return res.sendStatus(400);
    const recipients=req.body.members??[];
    if(!Array.isArray(recipients)||recipients.length>100)return res.sendStatus(400);
    if(recipients.length||req.body.managed===true){
      if(!can(u,'documents','share')||(req.body.managed===true&&!can(u,'documents','download')))return res.sendStatus(403);
      const ids=new Set(contacts(db,u).map(p=>p.id));
      if(recipients.some(id=>!ids.has(id)))return res.sendStatus(403);
    }
    const id=randomUUID();
    db.exec('BEGIN IMMEDIATE');
    try{
      db.prepare('INSERT INTO documents VALUES(?,?,?,?,?,?,?,?,?,?)').run(id,u.org,u.id,title.trim(),folder,classification,description,Date.now(),filename,bytes);
      if(archiveId)db.prepare('INSERT INTO archive_links(member,doc,folder) VALUES(?,?,?)').run(u.id,id,archiveId);
      if(req.body.managed===true)requireSign(db,id,1,u.id);
      for(const member of new Set(recipients)){
        db.prepare('INSERT INTO recipients VALUES(?,?)').run(id,member);
        if(req.body.managed===true)requireSign(db,id,1,member);
      }
      record(db,u,id,1,'ثبت اولیه');
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error}
    res.sendStatus(204);
  });
  app.post('/api/documents/:id/versions',express.json({limit:'7mb'}),(req,res)=>{
    const u=res.locals.user,id=req.params.id;
    if(u.role==='viewer'||!can(u,'documents','create'))return res.sendStatus(403);
    const {base,restore,filename,content,note}=req.body??{};
    if(!Number.isSafeInteger(base))return res.sendStatus(400);
    let file;
    if(restore!=null){
      if(!can(u,'documents','download'))return res.sendStatus(403);
      if(!Number.isSafeInteger(restore)||restore<1||restore>=base)return res.sendStatus(400);
    }else{
      if(!valid(filename,200)||!valid(note,300)||!valid(content,7000000))return res.sendStatus(400);
      const bytes=Buffer.from(content,'base64');
      if(!bytes.length||bytes.length>5242880||bytes.toString('base64')!==content)return res.sendStatus(400);
      file={filename,content:bytes};
    }
    db.exec('BEGIN IMMEDIATE');
    try{
      const old=db.prepare('SELECT * FROM documents WHERE org=? AND owner=? AND id=?').get(u.org,u.id,id);
      if(!old||revision(db,id)!==base){db.exec('ROLLBACK');return res.sendStatus(old?409:404)}
      if(restore!=null)file=db.prepare('SELECT filename,content FROM document_versions WHERE doc=? AND rev=?').get(id,restore);
      if(!file?.content){db.exec('ROLLBACK');return res.sendStatus(404)}
      if(base===1)db.prepare("INSERT INTO document_versions VALUES(?,1,?,?,'ثبت اولیه',?)").run(id,old.created,old.filename,old.content);
      else db.prepare('UPDATE document_versions SET content=? WHERE doc=? AND rev=?').run(old.content,id,base);
      db.prepare('INSERT INTO document_versions VALUES(?,?,?,?,?,NULL)').run(id,base+1,Date.now(),file.filename,
        restore!=null?'بازیابی نسخه '+restore.toLocaleString('fa-IR'):note.trim());
      db.prepare('UPDATE documents SET filename=?,content=? WHERE id=?').run(file.filename,file.content,id);
      db.prepare('DELETE FROM archive_text WHERE doc=?').run(id);
      if(db.prepare('SELECT 1 FROM doc_requests WHERE doc=? AND rev=?').get(id,base)){
        requireSign(db,id,base+1,u.id);
        for(const r of db.prepare('SELECT member FROM recipients WHERE doc=?').all(id))requireSign(db,id,base+1,r.member);
      }
      newDraft(db,u,id,base+1);
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error}
    res.sendStatus(204);
  });
  app.get('/api/documents/:id/versions/:rev',(req,res)=>{
    const u=res.locals.user;
    const row=db.prepare(`SELECT v.content FROM document_versions v JOIN documents d ON d.id=v.doc
      WHERE d.org=? AND d.owner=? AND d.id=? AND v.rev=?`).get(u.org,u.id,req.params.id,req.params.rev);
    if(!row?.content)return res.sendStatus(404);
    record(db,u,req.params.id,Number(req.params.rev),'دانلود نسخه قبلی');
    res.attachment('document.bin').send(Buffer.from(row.content));
  });
  app.post('/api/documents/:id/share',(req,res)=>{
    const u=res.locals.user,{member,revoke}=req.body;
    if(!db.prepare('SELECT 1 FROM documents WHERE org=? AND id=? AND owner=?').get(u.org,req.params.id,u.id))return res.sendStatus(403);
    if(req.body.releaseDraft===true){
      const doc=req.params.id;
      if(!can(u,'documents','create')||!can(u,'documents','download'))return res.sendStatus(403);
      db.exec('BEGIN IMMEDIATE');
      try{
        const rev=revision(db,doc);
        if(req.body.rev!==rev||!db.prepare("DELETE FROM doc_control WHERE doc=? AND state='draft' AND seq=0").run(doc).changes){
          db.exec('ROLLBACK');return res.sendStatus(409);
        }
        requireSign(db,doc,rev,u.id);
        for(const {member} of db.prepare('SELECT member FROM recipients WHERE doc=?').all(doc))requireSign(db,doc,rev,member);
        record(db,u,doc,rev,'ارسال پیش‌نویس برای امضای مطالعه');
        db.exec('COMMIT');
      }catch(e){db.exec('ROLLBACK');throw e}
      return res.sendStatus(204);
    }
    if(revoke===true){
      if(!valid(member,40)||member===u.id)return res.sendStatus(400);
      db.prepare('DELETE FROM doc_requests WHERE doc=? AND member=? AND signed=0').run(req.params.id,member);
      db.prepare('DELETE FROM recipients WHERE doc=? AND member=?').run(req.params.id,member);
      db.prepare('DELETE FROM archive_links WHERE doc=? AND member=?').run(req.params.id,member);
    }
    else {
      const list=req.body.members??[member];
      if(!Array.isArray(list)||!list.length||list.length>100||list.some(id=>!valid(id,40)||id===u.id))return res.sendStatus(400);
      const scoped=new Set(contacts(db,u).map(p=>p.id));
      if(list.some(id=>!scoped.has(id)))return res.sendStatus(400);
      const insert=db.prepare('INSERT OR IGNORE INTO recipients VALUES(?,?)');
      db.exec('BEGIN IMMEDIATE');
      try{
        const doc=req.params.id,rev=revision(db,doc);
        const need=req.body.requireSign===true||db.prepare('SELECT 1 FROM doc_requests WHERE doc=? AND rev=?').get(doc,rev);
        if(need)requireSign(db,doc,rev,u.id);
        for(const target of new Set(list)){
          if(insert.run(doc,target).changes)record(db,u,doc,rev,'اشتراک با '+target);
          if(need)requireSign(db,doc,rev,target);
        }
        db.exec('COMMIT');
      }catch(e){db.exec('ROLLBACK');throw e}
    }
    res.sendStatus(204);
  });
  app.get('/api/documents/:id',(req,res)=>{
    const u=res.locals.user;
    const row=db.prepare('SELECT content FROM documents WHERE id=? AND '+visible(u)).get(req.params.id,u.org,u.id,u.id);
    if(!row)return res.sendStatus(404);
    record(db,u,req.params.id,revision(db,req.params.id),'دانلود');
    res.attachment('document.bin').send(Buffer.from(row.content));
  });
}
