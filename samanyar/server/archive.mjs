import {fork} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {can} from './organization.mjs';
import {revision} from './documentVersions.mjs';
import {record} from './lifecycle.mjs';

const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/ك/g,'ک').replace(/[ىي]/g,'ی')
  .replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15)).replace(/[\u064b-\u065f\u200e\u200f]/g,'').replace(/[\s\u200c]+/g,' ').trim();
let running=0;
function processFile(data){
  return new Promise((resolve,reject)=>{
    const task=fork(new URL('./extract.mjs',import.meta.url),[],{serialization:'advanced',execArgv:['--max-old-space-size=384'],timeout:120000});
    task.once('error',reject);
    task.once('exit',()=>reject(Error('worker exited')));
    task.once('message',result=>{task.kill();resolve(result)});
    task.send(data);
  });
}
export function archive(app,db,visible){
  db.exec(`CREATE TABLE IF NOT EXISTS archive_folders(id TEXT PRIMARY KEY,org TEXT,member TEXT,parent TEXT,name TEXT,UNIQUE(org,member,parent,name)) STRICT;
    CREATE TABLE IF NOT EXISTS archive_links(member TEXT,doc TEXT REFERENCES documents(id),folder TEXT REFERENCES archive_folders(id),PRIMARY KEY(member,doc)) STRICT;
    CREATE TABLE IF NOT EXISTS archive_text(doc TEXT PRIMARY KEY REFERENCES documents(id),rev INTEGER,body TEXT,source TEXT) STRICT;`);
  const folders=u=>db.prepare('SELECT id,parent,name FROM archive_folders WHERE org=? AND member=? ORDER BY name').all(u.org,u.id);
  const find=(u,id,cols='id')=>db.prepare('SELECT '+cols+' FROM documents WHERE id=? AND '+visible(u)).get(id,u.org,u.id,u.id);
  app.post('/api/archive',(req,res)=>{
    const u=res.locals.user,{action,id,parent='',name,doc}=req.body??{};
    if(u.role==='viewer'||!can(u,'documents','create'))return res.sendStatus(403);
    const list=folders(u);
    if(typeof parent!=='string'||(parent&&!list.some(f=>f.id===parent)))return res.sendStatus(404);
    if(action==='file'){
      if(typeof doc!=='string'||!find(u,doc))return res.sendStatus(404);
      if(parent)db.prepare('INSERT OR REPLACE INTO archive_links VALUES(?,?,?)').run(u.id,doc,parent);
      else db.prepare('DELETE FROM archive_links WHERE member=? AND doc=?').run(u.id,doc);
    }else{
      if(action!=='add'&&!list.some(f=>f.id===id))return res.sendStatus(404);
      if(action==='remove'){
        if(list.some(f=>f.parent===id)||db.prepare('SELECT 1 FROM archive_links WHERE folder=?').get(id))return res.sendStatus(409);
        db.prepare('DELETE FROM archive_folders WHERE id=?').run(id);
      }else{
        if(!['add','edit'].includes(action)||typeof name!=='string'||!name.trim()||name.length>60||name.includes('/'))return res.sendStatus(400);
        if(list.some(f=>f.parent===parent&&f.name===name.trim()&&(action==='add'||f.id!==id)))return res.sendStatus(409);
        if(action==='add'&&list.length>=200)return res.sendStatus(400);
        for(let p=parent;p;p=list.find(f=>f.id===p).parent)if(action==='edit'&&p===id)return res.sendStatus(400);
        if(action==='add')db.prepare('INSERT INTO archive_folders VALUES(?,?,?,?,?)').run(randomUUID(),u.org,u.id,parent,name.trim());
        else db.prepare('UPDATE archive_folders SET name=?,parent=? WHERE id=?').run(name.trim(),parent,id);
      }
    }
    res.sendStatus(204);
  });
  app.post('/api/archive/read',async(req,res)=>{
    const u=res.locals.user,{action,doc,page,base,q}=req.body??{};
    if(!can(u,'documents','download'))return res.sendStatus(403);
    res.set('Cache-Control','no-store');
    if(action==='digest'){
      if(!u.sections.includes('assistant')||typeof doc!=='string'||!find(u,doc))return res.sendStatus(403);
      if(revision(db,doc)!==base)return res.sendStatus(409);
      const text=db.prepare('SELECT body FROM archive_text WHERE doc=? AND rev=?').get(doc,base)?.body;
      if(!text)return res.sendStatus(404);
      const sentences=text.split(/[.؟!\n]+/).map(x=>x.trim()).filter(x=>x.length>10);
      const key=sentences.filter(x=>/مهلت|تعهد|مصوب|موظف|مسئول|موعد|مبلغ/.test(x));
      record(db,u,doc,base,'خلاصه متن');
      return res.json({summary:[...new Set([sentences[0],...key,...sentences])].filter(Boolean).slice(0,4).map(x=>x.slice(0,260)).join(' • ')||text.slice(0,700)});
    }
    if(action==='search'){
      if(typeof q!=='string'||q.length>180||!normalize(q))return res.sendStatus(400);
      const hits=db.prepare(`SELECT doc,rev FROM archive_text WHERE instr(body,?)>0 AND doc IN (SELECT id FROM documents WHERE ${visible(u)})`).all(normalize(q),u.org,u.id,u.id);
      return res.json(hits);
    }
    if(typeof doc!=='string'||!['index','preview'].includes(action))return res.sendStatus(400);
    if(action==='index'&&(u.role==='viewer'||!can(u,'documents','create')))return res.sendStatus(403);
    if(action==='preview'&&(!Number.isInteger(page)||page<1))return res.sendStatus(400);
    if(running>=2)return res.sendStatus(429);
    const file=find(u,doc,'owner,filename,content');
    if(!file)return res.sendStatus(404);
    if(action==='index'&&file.owner!==u.id)return res.sendStatus(403);
    if(revision(db,doc)!==base)return res.sendStatus(409);
    running++;
    try{
      const result=await processFile({...file,page:action==='preview'?page:0});
      if(!find(u,doc)||revision(db,doc)!==base)return res.sendStatus(409);
      if(result.error)return res.sendStatus(422);
      if(action==='preview'){
        record(db,u,doc,base,'پیش‌نمایش صفحه '+page);
        return res.json(result);
      }
      const body=normalize(result.text);
      if(!body)return res.sendStatus(422);
      db.prepare('INSERT OR REPLACE INTO archive_text VALUES(?,?,?,?)').run(doc,base,body,result.source);
      res.json({source:result.source});
    }catch{res.sendStatus(422)}finally{running--}
  });
  return {folders,decorate(u,d){
    d.archive=db.prepare('SELECT folder FROM archive_links WHERE member=? AND doc=?').get(u.id,d.id)?.folder;
    if(can(u,'documents','download'))d.indexSource=db.prepare('SELECT source FROM archive_text WHERE doc=?').get(d.id)?.source;
  }};
}
