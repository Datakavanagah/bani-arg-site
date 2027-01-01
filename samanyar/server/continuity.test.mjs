import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,readFileSync,rmSync,renameSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {TOTP,Secret} from 'otpauth';
import {demo} from './demo.mjs';
import {initializeSamanyar} from '../../runtime/init-samanyar.mjs';

async function harness(t,file,options){
 const {server,passwords}=demo(file,options);
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port+'/api/';
 const cookies={};
 async function call(actor,path,body,status=200){
  const res=await fetch(base+path,{method:body?'POST':'GET',headers:{cookie:cookies[actor]||'','Content-Type':'application/json','X-Samanyar':'projects'},body:body?JSON.stringify(body):undefined});
  assert.equal(res.status,status,path);
  if(res.headers.has('set-cookie'))cookies[actor]=res.headers.get('set-cookie').split(';')[0];
  if(res.headers.get('content-type')?.includes('json'))return res.json();
  return res;
 }
 return {call,passwords,close:async()=>{server.close();await once(server,'close')}};
}

test('handover preserves documents, excludes confidential records and records the decision',async t=>{
 const {call,passwords,close}=await harness(t,':memory:',{});t.after(close);
 for(const username of ['expertA','leadA','ceoA'])await call(username,'login',{username,password:passwords[username]},204);
 const url='users/expertA/continuity';
 await call('expertA',url,null,403);
 await call('ceoA','agenda/work',{title:'پیگیری',deadline:'2030-01-01',assignee:'expertA'},201);
 for(const classification of ['عادی','محرمانه']){
  await call('expertA','documents',{title:'آزمایش',folder:'آیین‌نامه‌ها',classification,description:'',filename:'doc.txt',content:'YWJj'},204);
 }
 const info=await call('ceoA',url);
 assert.equal(info.tasks,1);
 const body={reason:'انتقال',next:'leadA',work:true,docs:info.docs};
 await call('ceoA',url,body,409);
 assert.equal((await call('ceoA',url)).tasks,1);
 body.docs=info.docs.filter(d=>d.eligible);
 await call('ceoA',url,{...body,next:'managerB'},403);
 await call('ceoA',url,body,204);
 assert.equal((await call('ceoA',url)).tasks,0);
 const docs=(await call('leadA','office')).documents;
 assert.equal(docs.length,1);assert.equal(docs[0].owner,'expertA');
 assert.equal((await call('ceoA','users/activity?actor=ceoA&q='+encodeURIComponent('تحویل'))).length,1);
});

test('mandatory factor, manual encrypted backup, restore check and missing key warning',async t=>{
 const root=mkdtempSync(join(tmpdir(),'sy-phase1-')),file=join(root,'company.sqlite'),key=join(root,'vault.key'),admin=join(root,'initial.txt');
 process.env.SAMANYAR_BACKUP_DIR=join(root,'backups');
 process.env.SAMANYAR_BACKUP_KEY_FILE=key;
 delete process.env.SAMANYAR_ALERT_WEBHOOK;
 initializeSamanyar(file,key,admin);
 const opts={production:true,empty:true,requireMfa:true,automatic:true};
 const {call,close}=await harness(t,file,opts);
 t.after(async()=>{await close();rmSync(root,{recursive:true,force:true})});
 const username='baniarg-admin',password=readFileSync(admin,'utf8').match(/Password: (\S+)/)[1];
 const send=(...args)=>call(username,...args);
 await send('login',{username,password},204);
 assert.equal((await send('session')).enroll,true);
 await send('office',null,428);
 const setup=await send('factor',{action:'start',password});
 const token=new TOTP({secret:Secret.fromBase32(setup.key)}).generate();
 const {codes}=await send('factor',{action:'confirm',token});
 await send('factor',{action:'disable',password,token:codes[1]},403);
 const latest=async()=>{
  for(let i=0;i<100;i++){
   const state=await send('health-panel');
   if(!state.running)return state;
   await wait(100);
  }
  throw Error('backup timeout');
 };
 assert.equal((await latest()).verified,true);
 await send('health-panel/backup',{});
 await send('health-panel/backup',{},429);
 assert.equal((await latest()).verified,true);
 const archive=await send('health-panel/archive');
 assert.equal(Buffer.from(await archive.arrayBuffer()).subarray(0,9).toString(),'SAMANYAR1');
 const finance='finance-test';
 await send('users',{id:finance,role:'expert',value:password,unit:'معاونت اداری و مالی'},201);
 await call(finance,'login',{username:finance,password},204);
 assert.equal((await call(finance,'session')).enroll,true);
 await call(finance,'office',null,428);
 await send('logout',{},204);
 await send('login',{username,password},428);
 await send('login',{username,password,token:codes[0]},204);
 renameSync(key,key+'.moved');
 const original=globalThis.fetch,alerts=[];
 process.env.SAMANYAR_ALERT_WEBHOOK='https://alerts.invalid/synthetic';
 globalThis.fetch=(input,options)=>input===process.env.SAMANYAR_ALERT_WEBHOOK
   ?(alerts.push(JSON.parse(options.body)),Promise.resolve(new Response(null,{status:204})))
   :original(input,options);
 const fresh=await harness(t,file,opts);
 try{
   await fresh.call(username,'login',{username,password,token:codes[2]},204);
   assert.ok((await fresh.call(username,'health-panel')).lastFailure);
   assert.ok((await fresh.call(username,'notices')).items.some(n=>n.id.startsWith('health-')));
   assert.equal(alerts.length,1);
   assert.deepEqual(Object.keys(alerts[0]),['service','at','messages']);
 }finally{globalThis.fetch=original;delete process.env.SAMANYAR_ALERT_WEBHOOK;await fresh.close()}
});

test('initial enrollment can be postponed on fifteen distinct logins only',async t=>{
 const {call,passwords,close}=await harness(t,':memory:',{requireMfa:true});
 t.after(close);
 const username='ceoA',password=passwords[username];
 const send=(...args)=>call(username,...args);
 // Space separate visits apart without changing production throttles.
 const realNow=Date.now;
 let elapsed=0;
 t.mock.method(Date,'now',()=>realNow()+elapsed);
 for(let i=15;i>0;i--){
  await send('login',{username,password},204);
  assert.equal((await send('session')).enroll,true);
  assert.equal((await send('factor')).deferrals,i);
  await send('office',null,428);
  assert.equal((await send('factor',{action:'defer'})).deferrals,i-1);
  if(i===15||i===1)assert.equal((await send('factor',{action:'defer'})).deferrals,i-1);
  await send('office');
  assert.ok(!(await send('session')).enroll);
  await send('logout',{},204);
  elapsed+=16*60*1000;
 }
 await send('login',{username,password},204);
 assert.equal((await send('factor')).deferrals,0);
 await send('factor',{action:'defer'},409);
 await send('office',null,428);
 const setup=await send('factor',{action:'start',password});
 const token=new TOTP({secret:Secret.fromBase32(setup.key)}).generate();
 await send('factor',{action:'confirm',token});
 await send('factor',{action:'defer'},403);
 await send('logout',{},204);
 await send('login',{username,password},428);
});
