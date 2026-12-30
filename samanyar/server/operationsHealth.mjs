import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {statfsSync,statSync,readdirSync,existsSync} from 'node:fs';
import {dirname,basename,join,resolve} from 'node:path';
import {folder as fallbackFolder,keyPath as fallbackKey} from './vault.mjs';

export function health(app,db,file,enabled){
 const folder=resolve(process.env.SAMANYAR_BACKUP_DIR||fallbackFolder);
 const keyPath=resolve(process.env.SAMANYAR_BACKUP_KEY_FILE||fallbackKey);
 const start=Date.now(),times=[];
 let count=0,errors=0,inflight=0,peak=0,lastFailure=0,running=false,latest=0;
 const hours=Number(process.env.SAMANYAR_BACKUP_HOURS||24);
 if(enabled&&(!Number.isInteger(hours)||hours<1||hours>168))throw Error('Invalid SAMANYAR_BACKUP_HOURS');
 app.use((req,res,next)=>{
  if(req.path==='/api/notices/live')return next();
  const at=performance.now();
  peak=Math.max(peak,++inflight);
  res.once('close',()=>{
   inflight--;times[count++%1000]=performance.now()-at;
   if(!res.writableFinished||res.statusCode>=500)errors++;
  });
  next();
 });
 let low=false,freeMB=null,verified='',archive='',lastManual=0,unavailable=false;
 const now=Date.now;
 const enough=()=>{
  try{
   const available=[dirname(file),existsSync(folder)?folder:dirname(folder)].map(path=>{
    const stat=statfsSync(path);
    return stat.bavail*stat.bsize;
   });
   const free=Math.min(...available);
   freeMB=Math.floor(free/1048576);
   const margin=2*statSync(file).size+100*1048576;
   low=free<Math.max(1024*1048576,margin);
   unavailable=false;
   return free>margin;
  }catch{unavailable=true;freeMB=null;return false}
 };
 const singleOrg=()=>db.prepare('SELECT count(*) n FROM organizations').get().n===1;
 const issues=()=>!enabled?[]:[
  ...(low?['فضای آزاد دیسک کم است']:[]),
  ...(unavailable?['بررسی فضای ذخیره‌سازی ممکن نشد']:[]),
  ...(lastFailure?['ساخت یا آزمون بازیابی پشتیبان ناموفق بود']:[]),
  ...(latest&&now()-latest>hours*3600000+1800000?['زمان پشتیبان‌گیری گذشته است']:[])
 ];
 let activeAlert='',sentAt=0,sending=false,alertFailed=false,changedAt=0;
 const hook=process.env.SAMANYAR_ALERT_WEBHOOK;
 function notify(){
  const messages=issues(),key=messages.join(' · ');
  if(key!==activeAlert){activeAlert=key;changedAt=now();sentAt=0;alertFailed=false}
  if(!hook||sending||!key||now()-sentAt<(alertFailed?900000:21600000))return;
  sending=true;sentAt=now();
  Promise.resolve().then(async()=>{
   if(new URL(hook).protocol!=='https:')throw Error();
   const response=await fetch(hook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({service:'samanyar',at:new Date().toISOString(),messages}),signal:AbortSignal.timeout(8000),redirect:'error'});
   await response.body?.cancel();
   if(!response.ok)throw Error();
   alertFailed=false;
  }).catch(()=>{alertFailed=true;console.error('Samanyar alert delivery failed')}).finally(()=>{sending=false});
 }
 app.locals.healthNotices=u=>u.role==='ceo'&&activeAlert?[{id:'health-'+changedAt,at:changedAt,body:activeAlert,level:'فوری'}]:[];
 const tool=fileURLToPath(new URL('./vault.mjs',import.meta.url));
 function launch(mode,target){
  if(!enabled||running)return false;
  if(!existsSync(keyPath)||!enough()){lastFailure=now();notify();return false}
  running=true;
  execFile(process.execPath,[tool,mode,target],{windowsHide:true,timeout:1800000},(err,stdout)=>{
   running=false;
   try{
    if(err)throw err;
    const result=mode==='snapshot'?stdout.trim():target;
    if(dirname(result)!==folder||!/^central-\d+-[a-f0-9-]+\.smb$/.test(basename(result)))throw Error();
    latest=statSync(result).mtimeMs;archive=result;verified=result;lastFailure=0;
   }catch{lastFailure=now();console.error('Samanyar backup or restore check failed')}
   enough();notify();
  });
  return true;
 }
 function check(){
  if(running)return;
  enough();
  try{
   if(!existsSync(keyPath)||statSync(keyPath).size!==32)throw Error();
   if(archive&&(!existsSync(archive)||statSync(archive).mtimeMs!==latest)){archive='';verified='';latest=0}
   if(!archive&&existsSync(folder)){
    const name=readdirSync(folder).filter(n=>/^central-\d+-[a-f0-9-]+\.smb$/.test(n)).sort().at(-1);
    if(name){archive=join(folder,name);latest=statSync(archive).mtimeMs}
   }
   if(now()-lastFailure>900000){
    if(!latest||now()-latest>=hours*3600000||lastFailure)launch('snapshot',file);
    else if(!verified)launch('verify',archive);
   }
  }catch{lastFailure=now()}
  notify();
 }
 if(enabled)app.locals.startBackup=()=>{const timer=setInterval(check,60000);timer.unref();app.locals.stopBackup=()=>clearInterval(timer);check()};
 return ()=>{
  app.post('/api/health-panel/backup',(req,res)=>{
   const u=res.locals.user;
   if(u.role!=='ceo'||!enabled||!singleOrg())return res.sendStatus(403);
   if(running||now()-lastManual<300000)return res.sendStatus(429);
   if(!launch('snapshot',file))return res.sendStatus(503);
   lastManual=now();
   db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(u.org,u.id,'درخواست پشتیبان دستی','',lastManual);
   res.json({started:true});
  });
  app.get('/api/health-panel/archive',(req,res)=>{
   const u=res.locals.user;
   if(u.role!=='ceo'||!enabled||!singleOrg()||!db.prepare('SELECT 1 FROM factors WHERE member=?').get(u.id))return res.sendStatus(403);
   if(!verified||verified!==archive||!existsSync(verified)||statSync(verified).mtimeMs!==latest)return res.sendStatus(409);
   db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(u.org,u.id,'درخواست دریافت نسخه رمزگذاری‌شده','',now());
   res.download(verified,basename(verified),{cacheControl:false});
  });
  app.get('/api/health-panel',(req,res)=>{
   if(res.locals.user.role!=='ceo')return res.sendStatus(403);
   const sorted=[...times].sort((a,b)=>a-b);
   res.json({freeMB,issues:issues(),verified:!!verified&&archive===verified,manual:enabled&&singleOrg(),alertConfigured:!!hook,alertFailed,
    start,count,peak,errors,p95:Math.round(sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]||0),memory:Math.round(process.memoryUsage().rss/1048576),enabled,running,latest,hours,lastFailure,
     sessions:db.prepare('SELECT count(DISTINCT member) n FROM sessions JOIN members ON members.id=member WHERE org=? AND expiry>?').get(res.locals.user.org,Date.now()).n});
  });
 };
}
