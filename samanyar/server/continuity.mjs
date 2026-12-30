import {access,can} from './organization.mjs';
import {attachable,record} from './lifecycle.mjs';
import {revision} from './documentVersions.mjs';

export function continuity(app,db,{atomic,audit}){
 const member=(org,id)=>db.prepare('SELECT id,org,unit,role,active FROM members WHERE org=? AND id=?').get(org,id);
 function inventory(org,id){
  const tasks=db.prepare(`SELECT w.id,w.version,m.participants FROM work w LEFT JOIN meetings m ON m.id=w.meeting
    WHERE w.org=? AND w.assignee=? AND w.progress<100 AND w.id NOT IN (SELECT id FROM archived_work)`).all(org,id);
  const projects=[];
  for(const p of db.prepare('SELECT id,version,details FROM projects WHERE org=?').all(org)){
   const details=JSON.parse(p.details),open=details.tasks.filter(t=>t.assigneeId===id&&t.status!=='تکمیل‌شده');
   if(open.length)projects.push({...p,details,open});
  }
  const docs=db.prepare('SELECT id,classification FROM documents WHERE org=? AND owner=?').all(org,id)
   .map(d=>({...d,rev:revision(db,d.id),eligible:d.classification==='عادی'&&attachable(db,d.id)}));
  return {tasks,projects,docs};
 }
 app.get('/api/users/:id/continuity',(req,res)=>{
  const {org}=res.locals.user,id=req.params.id;
  if(!member(org,id))return res.sendStatus(404);
  const {tasks,projects,docs}=inventory(org,id);
  res.json({tasks:tasks.length,projects:projects.reduce((n,p)=>n+p.open.length,0),docs});
 });
 app.post('/api/users/:id/continuity',(req,res)=>{
  const u=res.locals.user,id=req.params.id,{next,work=false,docs=[],reason}=req.body??{};
  if(typeof next!=='string'||next===id||!Array.isArray(docs)||docs.length>100||(!docs.length&&work!==true)||typeof reason!=='string'||!reason.trim()||reason.length>250)return res.sendStatus(400);
  const from=member(u.org,id),to=member(u.org,next);
  if(!from||!to?.active||to.role==='viewer'||(to.role!=='ceo'&&to.unit!==from.unit))return res.sendStatus(403);
  const rights=access(db,to,['documents','meetings'],[]);
  const {tasks,projects,docs:owned}=inventory(u.org,id);
  if(docs.length&&(!can(rights,'documents','download')||docs.some(d=>!owned.some(o=>o.eligible&&d?.id===o.id&&d.rev===o.rev))))return res.sendStatus(409);
  if(work&&(!can(rights,'meetings','edit')||tasks.some(t=>t.participants&&!JSON.parse(t.participants).includes(next))))return res.sendStatus(409);
  atomic(()=>{
   if(work){
    for(const t of tasks){
     db.prepare('UPDATE work SET assignee=?, version=version+1 WHERE org=? AND id=?').run(next,u.org,t.id);
     audit(u,'انتقال وظیفه',t.id+' · '+next);
    }
    for(const p of projects){
     for(const t of p.open){t.assignee=next;t.assigneeId=next}
     db.prepare('UPDATE projects SET details=?,version=version+1 WHERE org=? AND id=?').run(JSON.stringify(p.details),u.org,p.id);
     audit(u,'انتقال کارهای پروژه',p.id+' · '+next);
    }
   }
   for(const d of docs){
    db.prepare('INSERT OR IGNORE INTO recipients VALUES(?,?)').run(d.id,next);
    record(db,u,d.id,d.rev,'اشتراک با '+next);
   }
   audit(u,'تحویل مسئولیت',id+' ← '+next+' · '+docs.length+' سند · '+reason.trim());
  });
  res.sendStatus(204);
 });
 app.get('/api/users/activity',(req,res)=>{
  const {actor='',q='',before=''}=req.query;
  if(typeof actor!=='string'||typeof q!=='string'||typeof before!=='string'||q.length>100||actor.length>40||!/^\d{0,16}$/.test(before))return res.sendStatus(400);
  res.json(db.prepare(`SELECT rowid AS seq,actor,action,target,at FROM events
   WHERE org=? AND rowid<? AND (?='' OR actor=?) AND (instr(action,?) OR instr(target,?) OR ?='')
   ORDER BY rowid DESC LIMIT 51`).all(res.locals.user.org,Number(before)||Number.MAX_SAFE_INTEGER,actor,actor,q,q,q));
 });
}
