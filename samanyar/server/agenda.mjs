import {randomUUID} from 'node:crypto';

const text=(v,max)=>typeof v==='string' && !!v.trim() && v.length<=max;
const date=v=>typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v;
const manager=u=>['ceo','unit_manager','project_manager'].includes(u.role);
const stages=['انجام‌نشده','در حال انجام','بازبینی','تکمیل‌شده'];

export function directory(db,u){
  return db.prepare(`SELECT id,unit,role FROM members WHERE org=? AND active=1
    AND (?='ceo' OR unit=?) ORDER BY id`).all(u.org,u.role,u.unit);
}

export function agenda(app,db){
  db.exec(`
    CREATE TABLE IF NOT EXISTS meetings(
      id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
      owner TEXT NOT NULL REFERENCES members(id), title TEXT NOT NULL,
      day TEXT NOT NULL, time TEXT NOT NULL, place TEXT NOT NULL, agenda TEXT NOT NULL,
      participants TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS meeting_length(id TEXT PRIMARY KEY REFERENCES meetings(id) ON DELETE CASCADE, minutes INTEGER NOT NULL) STRICT;
    CREATE INDEX IF NOT EXISTS meeting_org ON meetings(org,day);
    CREATE TABLE IF NOT EXISTS work(
      id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
      owner TEXT NOT NULL REFERENCES members(id), assignee TEXT NOT NULL REFERENCES members(id),
      meeting TEXT REFERENCES meetings(id), title TEXT NOT NULL, deadline TEXT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0 CHECK(progress BETWEEN 0 AND 100),
      version INTEGER NOT NULL DEFAULT 1, history TEXT NOT NULL DEFAULT '[]') STRICT;
    CREATE TABLE IF NOT EXISTS archived_work(id TEXT PRIMARY KEY REFERENCES work(id) ON DELETE CASCADE,actor TEXT NOT NULL,at INTEGER NOT NULL) STRICT;
    CREATE INDEX IF NOT EXISTS work_org ON work(org,assignee);
  `);
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
  const duration=id=>db.prepare('SELECT minutes FROM meeting_length WHERE id=?').get(id)?.minutes??60;
  const audit=(u,action,id)=>db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(u.org,u.id,action,id,Date.now());
  const canManage=(u,row)=>u.role==='ceo'||row.owner===u.id;
  app.get('/api/agenda',(req,res)=>{
    const u=res.locals.user;
    const people=manager(u)?directory(db,u):[];
    const meetings=db.prepare(`SELECT * FROM meetings WHERE org=? AND
      (?='ceo' OR EXISTS(SELECT 1 FROM json_each(participants) WHERE value=?)) ORDER BY day,time`)
      .all(u.org,u.role,u.id).map(m=>({...m,scribe:db.prepare('SELECT member FROM minute_writers WHERE meeting=?').get(m.id)?.member,participants:JSON.parse(m.participants),manage:canManage(u,m)}));
    const work=db.prepare(`SELECT * FROM work WHERE org=? AND id NOT IN (SELECT id FROM archived_work) AND
      (?='ceo' OR owner=? OR assignee=? OR meeting IN
      (SELECT id FROM meetings WHERE org=? AND EXISTS(SELECT 1 FROM json_each(participants) WHERE value=?)))
      ORDER BY deadline`).all(u.org,u.role,u.id,u.id,u.org,u.id)
      .map(w=>({...w,history:JSON.parse(w.history),edit:u.role!=='viewer'&&(canManage(u,w)||u.id===w.assignee)}));
    const tasks=[];
    for(const p of db.prepare('SELECT id,title,details,version FROM projects WHERE org=?').all(u.org)){
      for(const t of JSON.parse(p.details).tasks)if(t.assigneeId===u.id)
        tasks.push({...t,project:p.id,projectTitle:p.title,version:p.version});
    }
    const config=db.prepare('SELECT config FROM work_calendar WHERE org=?').get(u.org);
    const calendar=config?JSON.parse(config.config):{enabled:false,off:[],holidays:[]};
    const leaves=[];
    if(u.sections.includes('hr')){
      const all=u.role==='ceo';
      const records=db.prepare("SELECT author,json_extract(payload,'$.hr') hr FROM correspondence WHERE org=? AND (author=? OR ?=1) AND json_extract(payload,'$.state')='approved' AND json_extract(payload,'$.hr.kind') IN (1,2,4)").all(u.org,u.id,+all);
      for(const row of records){
        const h=JSON.parse(row.hr);
        for(const day of h.days)leaves.push({day,author:row.author,slot:h.kind===4?h.entry+' – '+h.exit:''});
      }
    }
    for(const m of meetings)m.duration=duration(m.id);
    const archived=u.role==='ceo'?db.prepare('SELECT w.id,w.title,w.version,w.assignee,a.at FROM work w JOIN archived_work a ON w.id=a.id WHERE w.org=? ORDER BY a.at DESC').all(u.org):[];
    res.json({people,meetings,work,tasks,calendar,leaves,archived});
  });

  function busy(org,day,time,length){
    const from=minutes(time), ids=new Set();
    for(const m of db.prepare('SELECT id,time,participants FROM meetings WHERE org=? AND day=?').all(org,day)){
      const start=minutes(m.time);
      if(start<from+length&&start+duration(m.id)>from)for(const id of JSON.parse(m.participants))ids.add(id);
    }
    for(const row of db.prepare("SELECT author,json_extract(payload,'$.hr') hr FROM correspondence WHERE org=? AND json_extract(payload,'$.state')='approved' AND json_extract(payload,'$.hr.kind') IN (1,2,4)").all(org)){
      const h=JSON.parse(row.hr);
      if(h.days?.includes(day)&&(h.kind!==4||!h.entry||!h.exit||minutes(h.entry)<from+length&&minutes(h.exit)>from))ids.add(row.author);
    }
    return ids;
  }
  function validSlot(day,time,length){
    return date(day)&&typeof time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(time)&&Number.isInteger(length)&&length>=5&&length<=480&&minutes(time)+length<=1440;
  }
  app.post('/api/agenda/availability',(req,res)=>{
    const u=res.locals.user,{day,time,duration}=req.body;
    if(!manager(u))return res.sendStatus(403);
    if(!validSlot(day,time,duration))return res.sendStatus(400);
    const taken=busy(u.org,day,time,duration);
    res.json(directory(db,u).filter(p=>!taken.has(p.id)).map(p=>p.id));
  });
  app.post('/api/agenda/meetings',(req,res)=>{
    const u=res.locals.user;
    if(!manager(u))return res.sendStatus(403);
    const {title,day,time,place,agenda,participants}=req.body;
    if(!text(title,150)||!date(day)||!text(time,5)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||
       !text(place,150)||!text(agenda,1500)||!Array.isArray(participants))return res.sendStatus(400);
    const ids=new Set(directory(db,u).map(p=>p.id));
    if(!participants.every(id=>ids.has(id)))return res.sendStatus(403);
    const {duration:length=60,count=1,interval=7}=req.body;
    if(!validSlot(day,time,length)||![1,7,14].includes(interval)||!Number.isInteger(count)||count<1||count>12)return res.sendStatus(400);
    const attendees=[...new Set([u.id,...participants])];
    const series=Array.from({length:count},(_,i)=>({id:randomUUID(),day:new Date(Date.parse(day)+i*interval*86400000).toISOString().slice(0,10)}));
    db.exec('BEGIN IMMEDIATE');
    try{
      for(const slot of series){
        const taken=busy(u.org,slot.day,time,length);
        if(attendees.some(a=>taken.has(a))){db.exec('ROLLBACK');return res.sendStatus(417)}
        db.prepare('INSERT INTO meetings VALUES(?,?,?,?,?,?,?,?,?)').run(slot.id,u.org,u.id,title.trim(),slot.day,time,place,agenda,JSON.stringify(attendees));
        db.prepare('INSERT INTO meeting_length VALUES(?,?)').run(slot.id,length);
        audit(u,'ثبت جلسه',slot.id);
      }
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error}
    res.status(201).json({id:series[0].id,count});
  });

  app.post('/api/agenda/work',(req,res)=>{
    const u=res.locals.user;
    if(!manager(u))return res.sendStatus(403);
    const {title,deadline,assignee,meeting=null}=req.body;
    if(!text(title,300)||!date(deadline)||!text(assignee,40))return res.sendStatus(400);
    if(!directory(db,u).some(p=>p.id===assignee&&p.role!=='viewer'))return res.sendStatus(403);
    if(meeting!==null){
      if(!text(meeting,40))return res.sendStatus(400);
      const m=db.prepare('SELECT * FROM meetings WHERE org=? AND id=?').get(u.org,meeting);
      if(!m)return res.sendStatus(404);
      if(!canManage(u,m)||!JSON.parse(m.participants).includes(assignee))return res.sendStatus(403);
      if(deadline<m.day)return res.sendStatus(400);
    }
    const id=randomUUID();
    db.prepare('INSERT INTO work(id,org,owner,assignee,meeting,title,deadline) VALUES(?,?,?,?,?,?,?)')
      .run(id,u.org,u.id,assignee,meeting,title.trim(),deadline);
    audit(u,meeting?'ثبت مصوبه':'واگذاری وظیفه',id);
    res.status(201).json({id});
  });

  app.post('/api/agenda/work/:id',(req,res)=>{
    const u=res.locals.user;
    const row=db.prepare('SELECT * FROM work WHERE org=? AND id=?').get(u.org,req.params.id);
    if(!row)return res.sendStatus(404);
    const archived=db.prepare('SELECT 1 FROM archived_work WHERE id=?').get(row.id);
    if(req.body.action!==undefined){
      if(u.role!=='ceo')return res.sendStatus(403);
      const {action,title,deadline,assignee,version}=req.body;
      if(!['edit','archive','restore'].includes(action))return res.sendStatus(400);
      if(version!==row.version||!!archived!==(action==='restore'))return res.sendStatus(409);
      if(action==='edit'){
        if(!text(title,300)||!date(deadline)||!text(assignee,40))return res.sendStatus(400);
        if(!directory(db,u).some(p=>p.id===assignee&&p.role!=='viewer'))return res.sendStatus(403);
        if(row.meeting){
          const m=db.prepare('SELECT day,participants FROM meetings WHERE org=? AND id=?').get(u.org,row.meeting);
          if(!m||!JSON.parse(m.participants).includes(assignee))return res.sendStatus(403);
          if(deadline<m.day)return res.sendStatus(400);
        }
      }
      db.exec('BEGIN IMMEDIATE');
      try{
        const result=db.prepare('UPDATE work SET title=?,assignee=?,deadline=?,version=version+1 WHERE org=? AND id=? AND version=?')
          .run(...(action==='edit'?[title.trim(),assignee,deadline]:[row.title,row.assignee,row.deadline]),u.org,row.id,version);
        if(!result.changes){db.exec('ROLLBACK');return res.sendStatus(409)}
        if(action==='archive')db.prepare('INSERT INTO archived_work VALUES(?,?,?)').run(row.id,u.id,Date.now());
        if(action==='restore')db.prepare('DELETE FROM archived_work WHERE id=?').run(row.id);
        audit(u,{edit:'ویرایش وظیفه',archive:'حذف وظیفه',restore:'بازیابی وظیفه'}[action],row.id);
        db.exec('COMMIT');
      }catch(err){db.exec('ROLLBACK');throw err}
      return res.sendStatus(204);
    }
    if(archived)return res.sendStatus(404);
    if(u.role==='viewer'||(!canManage(u,row)&&row.assignee!==u.id))return res.sendStatus(403);
    const {progress,version,note=''}=req.body;
    if(!Number.isInteger(progress)||progress<0||progress>100||typeof note!=='string'||note.length>500)return res.sendStatus(400);
    if(version!==row.version)return res.sendStatus(409);
    const history=JSON.parse(row.history);
    history.push({actor:u.id,at:Date.now(),progress,note:note.trim()});
    const result=db.prepare('UPDATE work SET progress=?,history=?,version=version+1 WHERE id=? AND org=? AND version=?')
      .run(progress,JSON.stringify(history),row.id,u.org,version);
    if(!result.changes)return res.sendStatus(409);
    audit(u,'ثبت پیشرفت',row.id);
    res.sendStatus(204);
  });

  app.post('/api/agenda/projects/:id',(req,res)=>{
    const u=res.locals.user;
    const p=db.prepare('SELECT * FROM projects WHERE org=? AND id=?').get(u.org,req.params.id);
    if(!p)return res.sendStatus(404);
    const data=JSON.parse(p.details);
    const {id,status,version}=req.body;
    const task=data.tasks.find(t=>t.id===id);
    if(!task||task.assigneeId!==u.id||u.role==='viewer')return res.sendStatus(403);
    if(!stages.includes(status))return res.sendStatus(400);
    if(version!==p.version||!db.prepare('UPDATE projects SET details=?,version=version+1 WHERE org=? AND id=? AND version=?')
      .run(JSON.stringify({...data,tasks:data.tasks.map(t=>t===task?{...t,status}:t)}),u.org,p.id,version).changes)return res.sendStatus(409);
    audit(u,'تغییر وضعیت وظیفه پروژه',id);
    res.sendStatus(204);
  });
}
