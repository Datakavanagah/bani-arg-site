import {existsSync,readFileSync,mkdirSync} from 'node:fs';
import {resolve,relative,isAbsolute,join,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {request as proxyRequest} from 'node:http';
import {once} from 'node:events';
export async function createSamanyarMount(env=process.env){
 let internal,state='not_configured';const publicOrigin=env.SAMANYAR_PUBLIC_ORIGIN||'https://bamarak.com';
 try{
  const origin=new URL(publicOrigin);if(origin.origin!==publicOrigin||!(origin.protocol==='https:'||(env.NODE_ENV==='development'&&['localhost','127.0.0.1'].includes(origin.hostname))))throw Error('invalid_origin');
  if(env.SAMANYAR_ENABLED!=='false'){
   if(!existsSync(new URL('../samanyar/dist/index.html',import.meta.url)))throw Error('samanyar_build_required');
   if(!env.DATA_DIR||!isAbsolute(env.DATA_DIR))throw Error('persistent_data_dir_required');
   const privateRoot=join(env.DATA_DIR,'samanyar');
   const file=env.SAMANYAR_DATABASE||join(privateRoot,'company.sqlite'),backupDir=env.SAMANYAR_BACKUP_DIR||join(privateRoot,'backups'),keyFile=env.SAMANYAR_BACKUP_KEY_FILE||join(privateRoot,'vault.key'),credentialsFile=join(privateRoot,'initial-admin.txt');
   for(const p of [file,backupDir,keyFile,credentialsFile]){
    if(!isAbsolute(p))throw Error('private_path_required');
    for(const root of [fileURLToPath(new URL('../dist/client/',import.meta.url)),fileURLToPath(new URL('../samanyar/dist/',import.meta.url))]){const rel=relative(root,resolve(p));if(rel===''||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('private_path_required');}
   }
   if(resolve(file)===resolve(env.SQLITE_PATH||join(env.DATA_DIR,'bani-arg.sqlite')))throw Error('separate_database_required');
   // The sub-service's existing backup implementation reads these private process settings.
   process.env.SAMANYAR_BACKUP_DIR=backupDir;process.env.SAMANYAR_BACKUP_KEY_FILE=keyFile;
   if(!existsSync(file)){const {initializeSamanyar}=await import('./init-samanyar.mjs');initializeSamanyar(file,keyFile,credentialsFile);}
   if(!existsSync(keyFile)||readFileSync(keyFile).length!==32)throw Error('backup_key_required');mkdirSync(backupDir,{recursive:true});
   const db=new DatabaseSync(file,{readOnly:true});try{if(Object.values(db.prepare('PRAGMA quick_check').get())[0]!=='ok'||!db.prepare("SELECT 1 FROM members m JOIN credentials c ON m.id=c.member WHERE m.role='ceo' AND m.active=1").get())throw Error('approved_database_required');}finally{db.close();}
   const {demo}=await import('../samanyar/server/demo.mjs');const {localBridge}=await import('../samanyar/server/connect.mjs');
   internal=demo(file,{hosted:true,requireMfa:true,empty:true,production:true,automatic:true,publicOrigin,cookiePath:'/app/api',bridge:localBridge()}).server;
   internal.listen(0,'127.0.0.1');await once(internal,'listening');state='ready';
  }
 }catch{console.error('samanyar_setup_required');state='setup_required';if(internal)internal.close();internal=undefined;}
 return {state,handle(req,res){
  const url=new URL(req.url,'http://local');if(url.pathname!=='/app'&&!url.pathname.startsWith('/app/'))return false;
  res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(url.pathname==='/app'){res.writeHead(308,{Location:'/app/'+url.search});res.end();return true;}
  if(!internal){res.statusCode=503;res.setHeader('Retry-After','300');if(url.pathname.startsWith('/app/api/')){res.setHeader('Content-Type','application/json; charset=utf-8');res.end('{"ok":false,"error":"samanyar_setup_required"}');}else{res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>سامان‌یار</title><body style="font-family:Tahoma;max-width:560px;margin:12vh auto;padding:24px;line-height:2;color:#16344d;background:#f4f7fb"><h1>سامان‌یار</h1><p>سامانه در حال آماده‌سازی است. برای راه‌اندازی، تنظیمات سرور باید تکمیل شوند.</p><a href="/">بازگشت به سایت بانی ارگ</a></body></html>');}return true;}
  if(req.headers.origin&&req.headers.origin!==publicOrigin){res.writeHead(403);res.end('Forbidden');return true;}
  const headers={...req.headers,host:new URL(publicOrigin).host,'x-forwarded-proto':new URL(publicOrigin).protocol.slice(0,-1)};for(const k of ['x-forwarded-host','x-forwarded-for','x-forwarded-port','forwarded'])delete headers[k];
  headers['x-samanyar-peer']=req.socket.remoteAddress||'';
  headers.cookie=String(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('samanyar_sid=')).join('; ');
  const upstream=proxyRequest({hostname:'127.0.0.1',port:internal.address().port,path:url.pathname.slice(4)+url.search,method:req.method,headers},response=>{const out={...response.headers,'x-robots-tag':'noindex, nofollow','cache-control':'no-store'};delete out['service-worker-allowed'];res.writeHead(response.statusCode,out);response.pipe(res);});
  upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502,{'Content-Type':'application/json'});res.end('{"ok":false,"error":"samanyar_unavailable"}');});req.on('aborted',()=>upstream.destroy());res.on('close',()=>upstream.destroy());req.pipe(upstream);return true;
 },async close(){if(internal){internal.closeAllConnections();await new Promise(r=>internal.close(r));}}};
}
