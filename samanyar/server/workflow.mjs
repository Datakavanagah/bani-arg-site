import {continuity} from './continuity.mjs';
import {randomUUID,scryptSync,timingSafeEqual} from 'node:crypto';

export function migrate(db,{sample=true}={}){
  if(db.prepare('PRAGMA table_info(members)').all().some(c=>c.name==='unit'))return;
  db.exec(`
    PRAGMA foreign_keys=OFF;
    BEGIN IMMEDIATE;
    CREATE TABLE expanded(id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
      role TEXT NOT NULL CHECK(role IN ('viewer','project_manager','expert','unit_manager','ceo')),
      unit TEXT NOT NULL DEFAULT 'عملیات',active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))) STRICT;
    INSERT INTO expanded(id,org,role) SELECT id,org,role FROM members;
    DROP TABLE members;
    ALTER TABLE expanded RENAME TO members;
    ${sample?"INSERT INTO members(id,org,role) VALUES ('ceoA','a','ceo'),('expertA','a','expert'),('leadA','a','unit_manager'),('ceoB','b','ceo');":''}
    CREATE TABLE tickets(id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),unit TEXT NOT NULL,
      author TEXT NOT NULL REFERENCES members(id),title TEXT NOT NULL,body TEXT NOT NULL,
      stage TEXT NOT NULL,history TEXT NOT NULL) STRICT;
    CREATE INDEX ticket_org ON tickets(org,unit);
    CREATE TABLE events(org TEXT NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,at INTEGER NOT NULL) STRICT;
    COMMIT;
    PRAGMA foreign_keys=ON;
  `);
}

import {organization,adminData,ensureUnit,validPermissions,savePermissions} from './organization.mjs';
import {flows} from './flows.mjs';
export function workflow(app,db,units){
  const hasText=(x,max)=>typeof x==='string'&&x.trim()&&x.length<=max;
  const passwordOK=x=>hasText(x,128)&&x.trim().length>=10;
  const audit=(u,action,target)=>db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(u.org,u.id,action,target,Date.now());
  function atomic(fn){
    db.exec('BEGIN IMMEDIATE');
    try{fn();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
  }
  function password(id,value){
    db.prepare('UPDATE signing_keys SET secret=NULL WHERE member=?').run(id);
    const salt=randomUUID();
    db.prepare('INSERT OR REPLACE INTO credentials VALUES(?,?,?)').run(id,salt,scryptSync(value,salt,64));
    db.prepare('DELETE FROM sessions WHERE member=?').run(id);
  }
  organization(app,db,units,{audit,atomic,password,passwordOK});
  app.locals.tickFlows=flows(app,db,{audit,atomic});
  app.post('/api/password',(req,res)=>{
    const u=res.locals.user;
    const {old,value}=req.body;
    if(!passwordOK(value)||!hasText(old,256)||old===value)return res.sendStatus(400);
    const row=db.prepare('SELECT * FROM credentials WHERE member=?').get(u.id);
    if(!timingSafeEqual(row.digest,scryptSync(old,row.salt,64)))return res.sendStatus(403);
    atomic(()=>{password(u.id,value);audit(u,'تغییر رمز',u.id)});
    res.sendStatus(204);
  });
  app.use('/api/users',(req,res,next)=>res.locals.user.role==='ceo'?next():res.sendStatus(403));
  continuity(app,db,{atomic,audit});
  app.get('/api/users',(req,res)=>{
    const {org}=res.locals.user;
    res.json({...adminData(db,org),
      events:db.prepare('SELECT * FROM events WHERE org=? ORDER BY rowid DESC LIMIT 30').all(org)});
  });
  app.post('/api/users',(req,res)=>{
    const u=res.locals.user;
    const {id,unit,role,value,roles=[]}=req.body;
    if(!validPermissions(db,u.org,req.body))return res.sendStatus(400);
    if(!Array.isArray(roles)||roles.some(r=>typeof r!=='string'||!db.prepare('SELECT 1 FROM org_roles WHERE org=? AND id=?').get(u.org,r)))return res.sendStatus(400);
    if(typeof id!=='string'||!(/^[a-zA-Z][a-zA-Z0-9._-]{2,39}$/).test(id)||!hasText(unit,60)||
       !['expert','unit_manager','project_manager','viewer'].includes(role)||!passwordOK(value))return res.sendStatus(400);
    if(db.prepare('SELECT 1 FROM members WHERE id=? COLLATE NOCASE').get(id))return res.sendStatus(409);
    atomic(()=>{
      db.prepare('INSERT INTO members(id,org,role,unit) VALUES(?,?,?,?)').run(id,u.org,role,unit.trim());
      ensureUnit(db,u.org,unit.trim(),units);
      savePermissions(db,id,req.body);
      for(const r of new Set(roles))db.prepare('INSERT INTO staff_roles VALUES(?,?)').run(id,r);
      password(id,value);audit(u,'ایجاد حساب',id);
    });
    res.sendStatus(201);
  });
  app.post('/api/users/:id',(req,res)=>{
    const u=res.locals.user,id=req.params.id;
    if(!db.prepare("SELECT 1 FROM members WHERE org=? AND id=? AND role!='ceo'").get(u.org,id))return res.sendStatus(404);
    const {action,value}=req.body;
    if(!['enable','disable','reset','revoke'].includes(action)||(action==='reset'&&!passwordOK(value)))return res.sendStatus(400);
    atomic(()=>{
      if(action==='disable')db.prepare('DELETE FROM cover WHERE leader=? OR substitute=?').run(id,id);
      if(action==='reset')password(id,value);
      if(action==='enable'||action==='disable')db.prepare('UPDATE members SET active=? WHERE id=?').run(Number(action==='enable'),id);
      db.prepare('DELETE FROM sessions WHERE member=?').run(id);
      audit(u,{enable:'فعال‌سازی',disable:'غیرفعال‌سازی',reset:'تعیین رمز',revoke:'خروج از نشست‌ها'}[action],id);
    });
    res.sendStatus(204);
  });
  app.get('/api/inbox',(req,res)=>{
    const u=res.locals.user;
    const rows=db.prepare(`SELECT * FROM tickets WHERE org=? AND
      (author=? OR (?='unit_manager' AND unit=?) OR (?='ceo' AND stage!='review')) ORDER BY rowid DESC`)
      .all(u.org,u.id,u.acting.some(c=>c.scope!=='flows')?'unit_manager':u.role,u.unit,u.role);
    res.json(rows.map(r=>({...r,history:JSON.parse(r.history)})));
  });
  app.post('/api/inbox',(req,res)=>{
    if(db.prepare('SELECT 1 FROM routes WHERE org=? AND enabled=1').get(res.locals.user.org))return res.sendStatus(409);
    const u=res.locals.user;
    if(!['expert','project_manager'].includes(u.role))return res.sendStatus(403);
    const {title,body}=req.body;
    if(!hasText(title,120)||!hasText(body,1500))return res.sendStatus(400);
    if(!db.prepare("SELECT 1 FROM members WHERE org=? AND unit=? AND active=1 AND role='unit_manager'").get(u.org,u.unit))return res.sendStatus(422);
    const id=randomUUID();
    atomic(()=>{
      db.prepare('INSERT INTO tickets VALUES(?,?,?,?,?,?,?,?)').run(id,u.org,u.unit,u.id,title.trim(),body.trim(),'review',
        JSON.stringify([{actor:u.id,stage:'review',at:Date.now()}]));
      audit(u,'ثبت درخواست',id);
    });
    res.status(201).json({id});
  });
  app.post('/api/inbox/:id',(req,res)=>{
    const u=res.locals.user;
    const row=db.prepare('SELECT * FROM tickets WHERE org=? AND id=?').get(u.org,req.params.id);
    if(!row)return res.sendStatus(404);
    const {decision,note}=req.body;
    const review=(u.role==='unit_manager'||u.acting.some(c=>c.scope!=='flows'))&&row.unit===u.unit&&row.author!==u.id;
    if(!review&&u.role!=='ceo')return res.sendStatus(403);
    if(row.stage!==(review?'review':'final'))return res.sendStatus(409);
    if(!['accept','reject'].includes(decision)||!hasText(note,500))return res.sendStatus(400);
    const stage=decision==='reject'?'rejected':review?'final':'approved';
    const history=JSON.parse(row.history);
    history.push({actor:u.id,stage,note:note.trim(),at:Date.now()});
    atomic(()=>{
      db.prepare('UPDATE tickets SET stage=?,history=? WHERE id=? AND org=? AND stage=?').run(stage,JSON.stringify(history),row.id,u.org,row.stage);
      audit(u,{approved:'تأیید نهایی',rejected:'رد درخواست',final:'ارجاع به مدیرعامل'}[stage],row.id);
    });
    res.sendStatus(204);
  });
}
