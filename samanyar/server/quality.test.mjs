import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtempSync,copyFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {demo} from './demo.mjs';

test('concurrent edits, account isolation and restoring a session-free snapshot',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'samanyar-qa-'));
  const servers=[];
  t.after(async()=>{
    for(const server of servers)if(server.listening)await new Promise(resolve=>server.close(resolve));
    rmSync(dir,{recursive:true,force:true});
  });
  async function start(file){
    const {server,passwords}=demo(file);
    servers.push(server);
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port+'/api/';
    async function request(cookie,path,body,account){
      const response=await fetch(base+path,{
        method:body?(path.startsWith('projects/')?'PATCH':'POST'):'GET',
        headers:{cookie,'content-type':'application/json','x-samanyar':'projects',...(account?{'x-account':account}:{})},
        body:body?JSON.stringify(body):undefined
      });
      const value=await response.text();
      assert.equal(response.headers.get('cache-control'),'no-store');
      assert.equal(response.headers.get('x-content-type-options'),'nosniff');
      assert.equal(response.headers.get('referrer-policy'),'no-referrer');
      assert.equal(response.headers.has('x-powered-by'),false);
      if(path==='login'&&response.ok){
        const flags=response.headers.get('set-cookie').split(';').slice(1).map(s=>s.trim());
        assert.ok(flags.includes('HttpOnly')&&flags.includes('SameSite=Strict')&&flags.includes('Path=/api'));
      }
      return {code:response.status,data:response.headers.get('content-type')?.includes('json')?JSON.parse(value):null,cookie:response.headers.get('set-cookie')?.split(';')[0]};
    }
    async function login(username,password=passwords[username]){
      const r=await request('','login',{username,password});
      assert.equal(r.code,204);assert.ok(r.cookie);return r.cookie;
    }
    return {request,login,passwords};
  }
  const file=join(dir,'source.sqlite');
  const source=await start(file);
  const {request,login}=source;
  const [manager,ceo,viewer,external]=await Promise.all(['managerA','ceoA','viewerA','managerB'].map(name=>login(name)));
  const update=(cookie,progress)=>request(cookie,'projects/p1',{action:'progress',version:1,progress});
  assert.equal((await request('','projects')).code,401);
  assert.equal((await request(viewer,'session',undefined,'ceoA')).code,401);
  assert.equal((await update(viewer,13)).code,403);
  assert.equal((await update(external,14)).code,404);
  const attempts=await Promise.all([update(manager,61),update(ceo,62)]);
  assert.deepEqual(attempts.map(r=>r.code).sort(),[200,409]);
  const expected=attempts[0].code===200?61:62;
  const reads=await Promise.all(Array.from({length:24},(_,i)=>request([manager,ceo,viewer,external][i%4],'projects')));
  reads.forEach((r,i)=>{
    assert.equal(r.code,200);
    const project=r.data.find(p=>p.id==='p1');
    if(i%4===3)assert.equal(project,undefined);
    else {assert.equal(project.version,2);assert.equal(project.progress,expected)}
  });
  const backup=execFileSync(process.execPath,[fileURLToPath(new URL('./backup.mjs',import.meta.url)),file,dir],{encoding:'utf8'}).trim();
  const restored=join(dir,'restored.sqlite');
  copyFileSync(backup,restored);
  const db=new DatabaseSync(restored,{readOnly:true});
  try{
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
    assert.equal(db.prepare('SELECT count(*) n FROM sessions').get().n,0);
  }finally{db.close()}
  const other=await start(restored);
  assert.equal((await other.request(manager,'session')).code,401);
  const renewed=await other.login('managerA',source.passwords.managerA);
  assert.equal((await other.request(renewed,'projects')).data[0].progress,expected);
});
