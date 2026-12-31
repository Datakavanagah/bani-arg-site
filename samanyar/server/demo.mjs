import {papers} from './papers.mjs';
import {push} from './push.mjs';
import {studio} from './studio.mjs';
import {live} from './live.mjs';
import {copilot} from './copilot.mjs';
import {health} from './operationsHealth.mjs';
import {factors,deferred} from './factors.mjs';
import {connect,localBridge} from './connect.mjs';
import {seed,enter} from './sample.mjs';
import {initOrganization,access,authorize} from './organization.mjs';
import {registerExports} from './exports.mjs';
import {office} from './office.mjs';
import {agenda,directory} from './agenda.mjs';
import {migrate,workflow} from './workflow.mjs';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

export function demo(file,{hosted=false,requireMfa=false,pushSender,ai,automatic=false,certificateProvider,bridge,sample=false,empty=false,production=false,publicOrigin="https://app.bamarak.com",cookiePath="/api"}={}) {
  if(sample&&file!==':memory:')throw Error('Sample requires memory');
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA busy_timeout=5000;
    PRAGMA synchronous=FULL;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS organizations(id TEXT PRIMARY KEY, name TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS members(id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
      role TEXT NOT NULL CHECK(role IN ('viewer','project_manager'))) STRICT;
    CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),
      title TEXT NOT NULL, progress INTEGER NOT NULL CHECK(progress BETWEEN 0 AND 100)) STRICT;
    CREATE INDEX IF NOT EXISTS projects_org ON projects(org);
    BEGIN;
    ${production?'':"INSERT OR IGNORE INTO organizations VALUES ('a','سازمان نمونه الف'),('b','سازمان نمونه ب'); INSERT OR IGNORE INTO members(id,org,role) VALUES ('managerA','a','project_manager'),('viewerA','a','viewer'),('managerB','b','project_manager');"}
    ${empty?"":"INSERT OR IGNORE INTO projects(id,org,title,progress) VALUES ('p1','a','کتابخانه نمونه',30),('p2','b','سالن نمونه',60);"}
    COMMIT;
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS credentials(member TEXT PRIMARY KEY REFERENCES members(id),salt TEXT NOT NULL,digest BLOB NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id), expiry INTEGER NOT NULL) STRICT;
  `);
  if (!db.prepare('PRAGMA table_info(projects)').all().some(c=>c.name==='details'))
    db.exec("ALTER TABLE projects ADD COLUMN details TEXT; ALTER TABLE projects ADD COLUMN version INTEGER NOT NULL DEFAULT 1");
  for (const p of db.prepare('SELECT * FROM projects WHERE details IS NULL').all()) {
    const data=details('technical','مدیر نمونه',50000,'تهران');
    data.tasks.push({id:randomUUID(),title:'بررسی برنامه اجرایی',assignee:data.manager,dueDate:data.endDate,status:'انجام‌نشده',priority:'بالا'});
    db.prepare('UPDATE projects SET details=? WHERE id=?').run(JSON.stringify(data),p.id);
  }
  migrate(db,{sample:!production});
  initOrganization(db,units);
  const passwords={};
  for (const {id} of db.prepare('SELECT id FROM members WHERE id NOT IN (SELECT member FROM credentials)').all()) {
    const salt=randomUUID();
    passwords[id]=randomBytes(15).toString('base64url');
    db.prepare('INSERT INTO credentials VALUES (?,?,?)').run(id,salt,scryptSync(passwords[id],salt,64));
  }
  const app=express();
  app.disable('x-powered-by');
  const registerHealth=health(app,db,file,automatic&&!sample&&file!==':memory:');
  if(hosted){
    const root=fileURLToPath(new URL('../dist/',import.meta.url));
    app.set('trust proxy','loopback');
    app.use((req,res,next)=>{
      res.set({'Content-Security-Policy':"frame-ancestors 'self'; base-uri 'self'; form-action 'self'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
      if(req.path==='/health')return next();
      if(req.hostname!==new URL(publicOrigin).hostname||(new URL(publicOrigin).protocol==='https:'&&!req.secure))return res.sendStatus(421);
      if(/^\/(demo|preview|classic|api\/sample)(\/|$)/i.test(req.path))return res.sendStatus(404);
      next();
    });
    app.use(express.static(root,{index:false,redirect:false}));
    app.get(/.*/,(req,res,next)=>/^\/(api|health)(\/|$)/i.test(req.path)?next():res.sendFile(join(root,'index.html')));
  }
  const sandbox=empty&&!hosted?demo(':memory:',{sample:true}):null;
  if(sandbox)app.use('/api/sample',(req,res)=>{req.url='/api'+req.url;sandbox.server.emit('request',req,res)});
  const attempts=new Map();
  const cookie=sample?'samanyar_sample':'samanyar_sid';
  const options={httpOnly:true,sameSite:'strict',secure:hosted||process.env.SAMANYAR_HTTPS==='1',path:sample?'/api/sample':cookiePath};
  const ttl=8*3600000;
  app.use((req,res,next)=>{
    res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
    if(req.method!=='GET' && (!req.is('application/json') || req.get('X-Samanyar')!=='projects'))
      return res.sendStatus(415);
    next();
  });
  const small=express.json({limit:'16kb'});
  app.post('/api/flows/forms',express.json({limit:'96kb'}));
  app.use((req,res,next)=>['/api/papers','/api/papers/draft'].includes(req.path)||/^\/api\/documents(?:\/[^/]+\/versions)?$/.test(req.path)?next():small(req,res,next));
  app.get('/health',(req,res)=>res.json({ok:true}));
  const sessionKey=req=>createHash('sha256').update(req.headers.cookie?.match(new RegExp('(?:^|; *)'+cookie+'=([a-f0-9]{64})(?:;|$)'))?.[1]||'').digest('hex');
  let verifyFactor;
  if(sample)app.post('/api/enter',enter(db,cookie,options,ttl,sessionKey));
  app.post('/api/login',async(req,res,next)=>{
    try {
      const {username,password}=req.body;
      if(typeof username!=='string'||typeof password!=='string'||!password||password.length>256) return res.sendStatus(400);
      const now=Date.now();
      let aggregate=attempts.get(req.ip);
      if(!aggregate||aggregate.until<=now)attempts.set(req.ip,aggregate={until:now+60000,count:0});
      if(++aggregate.count>150)return res.sendStatus(429);
      const rateKey=req.ip+'|'+username.trim().slice(0,40);
      if(attempts.size>500)for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
      let rate=attempts.get(rateKey);
      if(!rate||rate.until<=now) attempts.set(rateKey,rate={until:now+60000,count:0});
      if(++rate.count>15) return res.sendStatus(429);
      const row=db.prepare('SELECT * FROM credentials WHERE member=?').get(username.trim());
      const key=await derive(password,row?.salt||'dummy',64);
      if(!row||!timingSafeEqual(row.digest,key)||!db.prepare("SELECT 1 FROM members JOIN credentials ON member=id WHERE id=? AND active=1 AND salt=?").get(row.member,row.salt)) return res.sendStatus(401);
      const check=verifyFactor(row.member,req.body.token);
      if(check)return res.sendStatus(check);
      attempts.delete(rateKey);
      const token=randomBytes(32).toString('hex');
      db.prepare('DELETE FROM sessions WHERE hash=? OR expiry<=?').run(sessionKey(req),now);
      db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(createHash('sha256').update(token).digest('hex'),row.member,now+ttl);
      const ua=req.get('user-agent')||'';
      const device=/Android/.test(ua)?'Android':/iPhone|iPad/.test(ua)?'iOS':/Windows/.test(ua)?'Windows':/Macintosh/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'—';
      const ip=production&&cookiePath==='/app/api'?req.get('x-samanyar-peer'):req.socket.remoteAddress;
      const browser=/Edg\//.test(req.get('user-agent'))?'Edge':req.get('user-agent')?.match(/Firefox|Chrome|Safari/)?.[0]??'—';
      const entry=db.prepare('INSERT INTO member_logins(member,at,browser) VALUES(?,?,?)').run(row.member,now,browser);
      db.prepare('INSERT INTO login_devices VALUES(?,?,?,?,?,?)').run(entry.lastInsertRowid,createHash('sha256').update(token).digest('hex'),device,ip||'',now,now+ttl);
      db.prepare('DELETE FROM member_logins WHERE member=? AND id NOT IN (SELECT id FROM member_logins WHERE member=? ORDER BY id DESC LIMIT 10) AND id NOT IN (SELECT d.login FROM login_devices d JOIN sessions s ON d.sid=s.hash)').run(row.member,row.member);
      db.prepare("INSERT INTO events SELECT org,id,'ورود به حساب',?,? FROM members WHERE id=?").run(browser+' / '+device,now,row.member);
      res.cookie(cookie,token,{...options,maxAge:ttl}).sendStatus(204);
    } catch(e){next(e)}
  });
  app.post('/api/logout',(req,res)=>{
    db.prepare("INSERT INTO events SELECT org,id,'خروج از حساب','',? FROM members JOIN sessions ON member=id WHERE hash=? AND expiry>?").run(Date.now(),sessionKey(req),Date.now());
    db.prepare('DELETE FROM sessions WHERE hash=?').run(sessionKey(req));
    res.clearCookie(cookie,options).sendStatus(204);
  });
  function resolveUser(hash){
    const user=db.prepare(`SELECT m.id,m.org,m.role,m.unit,o.name FROM sessions s JOIN members m ON m.id=s.member
      JOIN organizations o ON o.id=m.org WHERE m.active=1 AND s.hash=? AND s.expiry>?`).get(hash,Date.now());
    if(!user)return;
    const sections=['desk','meetings','password'];
    if(user.role!=='viewer')sections.push('inbox');
    if(['ceo','project_manager','viewer'].includes(user.role))sections.push('projects');
    if(user.role==='ceo')sections.push('users','ceo');
    const deputies=Object.keys(units).filter(k=>user.role==='ceo'||[units[k],k,units[k].replace('معاونت ','')].includes(user.unit));
    sections.push('documents','assistant',...deputies);
    if(['ceo','unit_manager','project_manager'].includes(user.role))sections.push('reports');
    return access(db,user,sections,deputies);
  }
  app.use('/api',(req,res,next)=>{
    const user=resolveUser(sessionKey(req))
    if(!user||(req.get('X-Account')&&req.get('X-Account')!==user.id))return res.sendStatus(401)
    db.prepare('UPDATE login_devices SET last=? WHERE sid=? AND last<?').run(Date.now(),sessionKey(req),Date.now()-60000);
    res.locals.user=user;
    const sensitive=user.role==='ceo'||user.deputies.includes('finance')||user.rights.includes('payroll.read')||['معاونت مالی','معاونت اداری و مالی'].includes(user.unit);
    res.locals.required=!!requireMfa&&sensitive&&!sample;
    if(res.locals.required&&!db.prepare('SELECT 1 FROM factors WHERE member=?').get(user.id)&&!deferred(db,user.id,sessionKey(req))){
      if(req.path==='/session'&&req.method==='GET')return res.json({id:user.id,role:user.role,enroll:true});
      if(req.path!=='/factor')return res.sendStatus(428);
    }
    next();
  });
  db.exec(`CREATE TABLE IF NOT EXISTS member_logins(
    id INTEGER PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    at INTEGER NOT NULL, browser TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS member_display(
    member TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
    accent TEXT NOT NULL, sidebar TEXT NOT NULL, density TEXT NOT NULL
  ) STRICT`);
  db.exec('CREATE TABLE IF NOT EXISTS login_devices(login INTEGER PRIMARY KEY REFERENCES member_logins(id) ON DELETE CASCADE,sid TEXT UNIQUE,device TEXT,ip TEXT,last INTEGER,expires INTEGER) STRICT');
  app.post('/api/session/end',(req,res)=>{
    const id=req.body?.id;
    if(!Number.isSafeInteger(id))return res.sendStatus(400);
    const result=db.prepare(`DELETE FROM sessions WHERE member=? AND hash<>? AND hash=(SELECT sid FROM login_devices WHERE login=?)`).run(res.locals.user.id,sessionKey(req),id);
    res.sendStatus(result.changes?204:404);
  });
  const tickPush=sample?undefined:push(app,db,sessionKey,resolveUser,pushSender);
  const preferences=studio(app,db);
  app.get('/api/session',(req,res)=>{
    const user=res.locals.user;
    const display=db.prepare('SELECT accent,sidebar,density FROM member_display WHERE member=?').get(user.id);
    const logins=db.prepare('SELECT l.id,l.at,l.browser,d.device,d.ip,d.last,d.expires,coalesce(d.sid=?,0) AS current,coalesce(s.expiry>?,0) AS active FROM member_logins l LEFT JOIN login_devices d ON d.login=l.id LEFT JOIN sessions s ON s.hash=d.sid AND s.member=l.member WHERE l.member=? ORDER BY active DESC,l.id DESC').all(sessionKey(req),Date.now(),user.id);
    res.json({...user,display,logins,studio:preferences(user)});
  });
  app.post('/api/display',(req,res)=>{
    const {accent,sidebar,density}=req.body??{};
    const {id}=res.locals.user;
    if(req.get('X-Account')!==id)return res.sendStatus(401);
    if(!['indigo','teal','emerald','amber','rose'].includes(accent) ||
       !['dark','glass','light'].includes(sidebar) ||
       !['compact','comfortable'].includes(density))return res.sendStatus(400);
    db.prepare(`INSERT INTO member_display VALUES(?,?,?,?) ON CONFLICT(member)
      DO UPDATE SET accent=excluded.accent,sidebar=excluded.sidebar,density=excluded.density`).run(id,accent,sidebar,density);
    res.sendStatus(204);
  });
  app.use('/api',authorize);
  if(!sample)copilot(app,db,units,ai??(empty?undefined:{}));
  if(!sample)live(app);
  registerHealth();
  verifyFactor=factors(app,db,sessionKey,sample);
  db.exec(`PRAGMA busy_timeout=5000;
  CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expiry);
  CREATE INDEX IF NOT EXISTS session_member ON sessions(member);
  CREATE INDEX IF NOT EXISTS member_log_history ON member_logins(member,id DESC);
  CREATE INDEX IF NOT EXISTS member_org_unit ON members(org,unit,active);`);
  app.post('/api/logout-others',(req,res)=>{
    db.prepare('DELETE FROM sessions WHERE member=? AND hash<>?').run(res.locals.user.id,sessionKey(req));
    res.sendStatus(204);
  });
  workflow(app,db,units);
  agenda(app,db);
  office(app,db,certificateProvider);
  papers(app,db);
  connect(app,db,sample?{}:bridge,certificateProvider);
  registerExports(app,db);
  db.exec(`CREATE INDEX IF NOT EXISTS comm_incoming ON comm_jobs(org,recipient,channel,seen,at);
   CREATE INDEX IF NOT EXISTS flow_author ON correspondence(org,author);
   CREATE INDEX IF NOT EXISTS op_due ON operations(org,deputy,kind,step,deadline);
   PRAGMA optimize;`);
  app.use('/api/projects',(req,res,next)=>{
    const role=res.locals.user.role;
    if(res.locals.user.sections.includes('projects') && (role!=='viewer'||req.method==='GET'))return next();
    res.sendStatus(403);
  });
  app.get('/api/projects',(req,res)=>res.json(db.prepare('SELECT * FROM projects WHERE org=? ORDER BY rowid DESC').all(res.locals.user.org).map(project)));
  app.post('/api/projects',(req,res)=>{
    const {title,deputyKey,manager,budgetTotal,location}=req.body;
    if(![title,manager,location].every(valid)||!Object.hasOwn(units,deputyKey)||typeof deputyKey!=='string'||
      !Number.isSafeInteger(budgetTotal)||budgetTotal<=0) return res.sendStatus(400);
    const id=randomUUID();
    const data=details(deputyKey,manager,budgetTotal,location);
    const row=db.prepare('INSERT INTO projects(id,org,title,progress,details) VALUES (?,?,?,0,?) RETURNING *')
      .get(id,res.locals.user.org,title.trim(),JSON.stringify(data));
    res.status(201).json(project(row));
  });
  app.patch('/api/projects/:id',(req,res)=>{
    const {org}=res.locals.user;
    const row=db.prepare('SELECT * FROM projects WHERE id=? AND org=?').get(req.params.id,org);
    if(!row) return res.sendStatus(404);
    const {version,action,status,id,title,assignee,progress}=req.body;
    if(version!==row.version) return res.sendStatus(409);
    const data=JSON.parse(row.details);
    if(action==='status' && ['در حال اجرا','عقب‌افتاده','تکمیل‌شده','توقف موقت'].includes(status)) data.status=status;
    else if(action==='task' && valid(title)&&valid(assignee)){
      if(!directory(db,res.locals.user).some(p=>p.id===assignee&&p.role!=='viewer'))return res.sendStatus(403);
      data.tasks.push({id:randomUUID(),title,assignee,assigneeId:assignee,status:'انجام‌نشده',priority:'بالا',dueDate:data.endDate});
    }
    else if(action==='move' && ['انجام‌نشده','در حال انجام','بازبینی','تکمیل‌شده'].includes(status)){
      const task=data.tasks.find(t=>t.id===id);
      if(!task) return res.sendStatus(404);
      task.status=status;
    } else if(action==='milestone'){
      const ms=data.milestones.find(m=>m.id===id);
      if(!ms) return res.sendStatus(404);
      ms.completed=!ms.completed;
      ms.progress=ms.completed?100:0;
      row.progress=Math.round(data.milestones.reduce((sum,m)=>sum+m.progress,0)/data.milestones.length);
    } else if(action==='progress'&&Number.isInteger(progress)&&progress>=0&&progress<=100) row.progress=progress;
    else return res.sendStatus(400);
    const updated=db.prepare('UPDATE projects SET progress=?,details=?,version=version+1 WHERE org=? AND id=? AND version=? RETURNING *')
      .get(row.progress,JSON.stringify(data),org,row.id,version);
    if(!updated) return res.sendStatus(409);
    res.json(project(updated));
  });
  app.use((err,req,res,next)=>res.sendStatus(err.status||500));
  if(sample)seed(db,details);
  const server=createServer(app);
  const tickFlows=app.locals.tickFlows;
  const sweep=()=>{try{tickFlows()}catch(e){console.error('Workflow timer failed',e.message)}};
  server.once('listening',()=>{sweep();app.locals.startBackup?.()});
  const timer=setInterval(sweep,60000);
  timer.unref();
  server.once('close',()=>{clearInterval(timer);app.locals.stopPush?.();app.locals.stopBackup?.();sandbox?.server.close();db.close()});
  return {server,passwords,tickFlows,tickPush};
}

import express from 'express';
import {randomUUID,createHash,timingSafeEqual,scrypt,scryptSync} from 'node:crypto';
import {promisify} from 'node:util';
import {writeFileSync} from 'node:fs';
const derive=promisify(scrypt);
const valid=x=>typeof x==='string' && x.trim().length>0 && x.length<=200;
const units={technical:'معاونت فنی',legal:'معاونت حقوقی',finance:'معاونت اداری و مالی',technology:'معاونت فناوری',commercial:'معاونت بازرگانی'};
function project({id,title,progress,version,details}){
  return {...JSON.parse(details),id,title,code:'PRJ-'+id.slice(0,8),progress,version};
}
function details(deputyKey,manager,budgetTotal,location){
  const date=new Intl.DateTimeFormat('fa-IR',{dateStyle:'short'});
  const startDate=date.format(new Date()),endDate=date.format(Date.now()+90*86400000);
  return {deputyKey,deputyTitle:units[deputyKey],manager,budgetTotal,budgetSpent:0,location,startDate,endDate,
    description:'',status:'در حال اجرا',team:[{name:manager,role:'مدیر پروژه'}],tasks:[],files:[],reports:[],risks:[],
    milestones:['آغاز','اجرای عملیات','تحویل'].map((title,i)=>({id:randomUUID(),title,completed:false,progress:0,dueDate:date.format(Date.now()+i*45*86400000)}))};
}
export async function startCentral(){
  const providerFile=process.env.SAMANYAR_CERT_PROVIDER;
  const certificateProvider=providerFile?(await import(pathToFileURL(providerFile).href)).default:undefined;
  if(providerFile&&(!certificateProvider?.id||certificateProvider.id==='internal'||typeof certificateProvider.sign!=='function'||typeof certificateProvider.verify!=='function'))throw Error('Invalid certificate provider');
  const {server,passwords}=demo(join(homedir(),'.samanyar-projects-demo.sqlite'),{empty:true,automatic:true,bridge:localBridge(),certificateProvider});
  if(Object.keys(passwords).length) writeFileSync(join(homedir(),'Samanyar-workflow-accounts.txt'),Object.entries(passwords).map(([id,p])=>id+'    '+p).join('\n'),{mode:0o600,flag:'wx'});
  await new Promise((resolve,reject)=>server.once('error',reject).listen(4310,'127.0.0.1',resolve));
  console.log('Local projects API on 4310');
  return server;
}


if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await startCentral();
