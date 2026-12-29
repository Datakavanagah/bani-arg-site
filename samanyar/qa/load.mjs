import {demo} from '../server/demo.mjs';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const dir=mkdtempSync(join(tmpdir(),'samanyar-load-'));
const {server,passwords}=demo(join(dir,'fixture.sqlite'));
const users=['ceoA','leadA','expertA','managerA','viewerA','managerB'];
const sessions=new Map();
try{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port+'/api/';
  async function send(user,path,body){
    const res=await fetch(base+path,{method:body?'POST':'GET',signal:AbortSignal.timeout(10000),
      headers:{'Content-Type':'application/json','X-Samanyar':'projects','X-Account':user,cookie:sessions.get(user)||''},
      body:body?JSON.stringify(body):undefined});
    if(path==='login'&&res.ok)sessions.set(user,res.headers.get('set-cookie').split(';')[0]);
    const raw=await res.text();
    assert.ok(res.ok,path+' '+res.status);
    return raw?JSON.parse(raw):null;
  }
  for(const user of users)await send(user,'login',{username:user,password:passwords[user]});
  for(let i=0;i<100;i++)await send('managerA','projects',{title:'Load '+i,manager:'QA',budgetTotal:5,location:'City',deputyKey:'technical'});
  const stages=[];
  for(const concurrency of [8,32,64,100]){
    const times=[],failures={},writes=new Set();
    const start=performance.now(),count=concurrency*30;
    await Promise.all(Array.from({length:concurrency},async(_,worker)=>{
      for(let j=0;j<30;j++){
        const i=worker*30+j,user=users[(worker+j)%users.length];
        const path=['session','agenda','organization','office','notices','projects','session','office','agenda','projects'][(worker+j)%10];
        const at=performance.now();
        try{
          if(i%5===0){
            const r=await send(i%2?'managerA':'ceoA','projects',{title:'Write '+concurrency+'-'+i,manager:'QA',budgetTotal:10,location:'City',deputyKey:'technical'});
            assert.ok(r.id);writes.add(r.id);
          }else{
            const actor=path==='projects'&&!['ceoA','managerA','managerB','viewerA'].includes(user)?'managerA':user;
            const r=await send(actor,path);
            if(path==='session')assert.equal(r.id,actor);
            if(path==='projects')assert.ok(r.every(p=>actor==='managerB'?p.id==='p2':p.id!=='p2'));
          }
        }catch(e){const key=e.message.slice(0,70);failures[key]=(failures[key]||0)+1}
        times.push(performance.now()-at);
      }
    }));
    const elapsed=performance.now()-start;
    const saved=new Set((await send('managerA','projects')).map(p=>p.id));
    if(!Object.keys(failures).length)assert.equal(writes.size,count/5);
    assert.ok([...writes].every(id=>saved.has(id)));
    times.sort((a,b)=>a-b);
    const pct=p=>Math.round(times[Math.ceil(count*p)-1]);
    const result={concurrency,count,writes:writes.size,rps:Math.round(count*1000/elapsed),p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1),failures};
    console.log(JSON.stringify(result));stages.push(result);
    if(Object.keys(failures).length)break;
  }
  assert.ok(stages.every(s=>!Object.keys(s.failures).length));
}finally{
  await new Promise(resolve=>server.close(resolve));
  rmSync(dir,{recursive:true,force:true});
}
