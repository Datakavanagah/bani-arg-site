import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID,scryptSync} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,rmSync} from 'node:fs';
import {replaceRoster} from './replace-roster.mjs';
import {demo} from './demo.mjs';

test('roster replacement is atomic, scoped and preserves history',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'roster-')),file=join(dir,'local.sqlite');
 const {server,passwords}=demo(file);
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(async()=>{server.close();await once(server,'close');rmSync(dir,{recursive:true,force:true})});
 const url='http://127.0.0.1:'+server.address().port+'/api/';
 const login=(username,password)=>fetch(url+'login',{method:'POST',headers:{'Content-Type':'application/json','X-Samanyar':'projects'},body:JSON.stringify({username,password})});
 const old=await login('ceoA',passwords.ceoA);
 const secrets=[];
 const rows=['مدیریت','معاونت فناوری','معاونت فناوری','منابع انسانی','دبیرخانه','معاونت فنی','معاونت حقوقی','معاونت اداری و مالی','معاونت بازرگانی'].map((unit,i)=>{
  const salt=randomUUID(),value=randomUUID();secrets.push(value);
  return {id:'staff'+i,name:'test',unit,salt,digest:scryptSync(value,salt,64).toString('hex')};
 });
 assert.throws(()=>replaceRoster(file,'a',rows.map((r,i)=>i===8?{...r,id:rows[0].id}:r)));
 const session=r=>fetch(url+'session',{headers:{cookie:r.headers.get('set-cookie').split(';')[0]}});
 assert.equal((await session(old)).status,200);
 replaceRoster(file,'a',rows);
 assert.equal((await session(old)).status,401);
 assert.equal((await login('ceoA',passwords.ceoA)).status,401);
 assert.equal((await login('ceoB',passwords.ceoB)).status,204);
 for(const [i,r] of rows.entries()){
  const res=await login(r.id,secrets[i]);assert.equal(res.status,204);
  const user=await (await session(res)).json();
  assert.equal(user.role,i===0?'ceo':'expert');
  assert.equal(user.unit,r.unit);
 }
 const db=new DatabaseSync(file);
 try{assert.equal(db.prepare("SELECT count(*) n FROM members WHERE org='a' AND active=1").get().n,9);
 assert.equal(db.prepare("SELECT active FROM members WHERE id='ceoA'").get().active,0)}finally{db.close()}
});
