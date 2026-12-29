import test from 'node:test';
import assert from 'node:assert/strict';
import {TOTP,Secret} from 'otpauth';
import {once} from 'node:events';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {demo} from './demo.mjs';

test('factor setup, challenge, recovery, monitoring, encrypted restore',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'samanyar-rehearsal-')),file=join(dir,'source.sqlite');
 const {server,passwords}=demo(file);
 t.after(async()=>{await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true})});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port+'/api/';
 let cookie='';
 async function call(path,body,status=200){
  const res=await fetch(base+path,{method:body?'POST':'GET',headers:{cookie,'Content-Type':'application/json','X-Samanyar':'projects'},body:body?JSON.stringify(body):undefined});
  assert.equal(res.status,status,path);
  if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];
  if(status===200)return res.json();
 }
 const username='expertA',password=passwords[username];
 await call('login',{username,password},204);
 await call('health-panel',null,403);
 const setup=await call('factor',{action:'start',password});
 const otp=new TOTP({secret:Secret.fromBase32(setup.key)});
 const token=otp.generate();
 const {codes}=await call('factor',{action:'confirm',token});
 assert.equal(codes.length,8);
 cookie='';
 await call('login',{username,password},428);
 await call('login',{username,password,token},422);
 await call('login',{username,password,token:codes[0]},204);
 assert.equal((await call('factor')).remaining,7);
 await call('login',{username,password,token:codes[0]},422);
 const vault=fileURLToPath(new URL('./vault.mjs',import.meta.url));
 const run=(...args)=>execFileSync(process.execPath,[vault,...args],{env:{...process.env,SAMANYAR_BACKUP_DIR:join(dir,'backups'),SAMANYAR_BACKUP_KEY_FILE:join(dir,'key')},encoding:'utf8',stdio:'pipe'}).trim();
 const archive=run('snapshot',file),dest=join(dir,'restored.sqlite');
 run('restore',archive,dest);
 const restored=new DatabaseSync(dest,{readOnly:true});
 try{
  assert.equal(restored.prepare('SELECT count(*) n FROM sessions').get().n,0);
  assert.equal(restored.prepare('SELECT count(*) n FROM factors').get().n,1);
  assert.equal(restored.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 }finally{restored.close()}
 assert.throws(()=>run('restore',archive,dest));
 const bytes=readFileSync(archive);bytes[bytes.length-1]^=1;writeFileSync(archive,bytes);
 assert.throws(()=>run('restore',archive,join(dir,'bad.sqlite')));
 await call('factor',{action:'disable',password,token:codes[1]});
 await call('login',{username,password},204);
 await call('login',{username:'ceoA',password:passwords.ceoA},204);
 assert.ok((await call('health-panel')).count>0);
});
