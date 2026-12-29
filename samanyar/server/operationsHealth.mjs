import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {statSync,readdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {folder,keyPath} from './vault.mjs';

export function health(app,db,file,enabled){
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
 function save(){
  if(!enabled||running)return false;
  running=true;
  execFile(process.execPath,[fileURLToPath(new URL('./vault.mjs',import.meta.url)),'snapshot',file],{windowsHide:true,timeout:1800000},err=>{
   running=false;
   if(err){lastFailure=Date.now();console.error('Automatic backup failed');return}
   latest=Date.now();lastFailure=0;
  });
  return true;
 }
 function check(){
  try{
   if(!latest&&existsSync(folder)){
    const archives=readdirSync(folder).filter(n=>/^central-\d+-[a-f0-9-]+\.smb$/.test(n)).sort();
    if(archives.length){
     if(!existsSync(keyPath)){lastFailure=Date.now();return}
     latest=statSync(join(folder,archives.at(-1))).mtimeMs;
    }
   }
   if(Date.now()-latest>=hours*3600000&&Date.now()-lastFailure>900000)save();
  }catch{lastFailure=Date.now()}
 }
 if(enabled)app.locals.startBackup=()=>{const timer=setInterval(check,60000);timer.unref();app.locals.stopBackup=()=>clearInterval(timer);check()}
 return ()=>{
  app.get('/api/health-panel',(req,res)=>{
   if(res.locals.user.role!=='ceo')return res.sendStatus(403);
   const sorted=[...times].sort((a,b)=>a-b);
   res.json({start,count,peak,errors,p95:Math.round(sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]||0),memory:Math.round(process.memoryUsage().rss/1048576),enabled,running,latest,hours,lastFailure,
     sessions:db.prepare('SELECT count(DISTINCT member) n FROM sessions JOIN members ON members.id=member WHERE org=? AND expiry>?').get(res.locals.user.org,Date.now()).n});
  });
 };
}
