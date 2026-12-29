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
  const minutes=Number(process.argv[2]||30);
  assert.ok(Number.isInteger(minutes)&&minutes>0&&minutes<=1440);
  const started=performance.now(),writes=new Set();
  let total=0,errors=0;
  const long=minutes>60;
  for(let minute=1;minute<=minutes;minute++){
    if(minute>1&&(minute-1)%360===0)for(const user of users)await send(user,'login',{username:user,password:passwords[user]});
    const samples=[],deadline=started+minute*60000;
    let batch=0;
    while(performance.now()<deadline){
      const start=performance.now(),size=long?(batch%30===0?100:12):(batch%10===0?100:24);
      await Promise.all(Array.from({length:size},async(_,index)=>{
        const id=total++,user=users[id%users.length],at=performance.now();
        try{
          if(index===0&&(long?batch===0&&minute%5===1:batch%5===0)){
            const r=await send('managerA','projects',{title:'QA '+id,manager:'QA',budgetTotal:10,location:'City',deputyKey:'technical'});
            assert.ok(r.id&&!writes.has(r.id));writes.add(r.id);
          }else if(index===1){
            await send(user,'display',{accent:'teal',sidebar:'dark',density:'compact'});
          }else{
            const path=['session','agenda','notices','office','organization','projects'][(id+batch)%6];
            const actor=path==='projects'&&!['ceoA','managerA','managerB','viewerA'].includes(user)?'managerA':user;
            const r=await send(actor,path);
            if(path==='session')assert.equal(r.id,actor);
            if(path==='projects')assert.ok(r.every(p=>actor==='managerB'?p.id==='p2':p.id!=='p2'));
          }
        }catch(e){if(++errors<6)console.error(e.message.slice(0,100))}
        samples.push(performance.now()-at);
      }));
      batch++;
      await new Promise(resolve=>setTimeout(resolve,Math.max(0,(long?2000:500)-(performance.now()-start))));
    }
    const saved=new Set((await send('managerA','projects')).map(p=>p.id));
    assert.ok([...writes].every(id=>saved.has(id)));
    samples.sort((a,b)=>a-b);
    console.log(JSON.stringify({minute,total,errors,writes:writes.size,p95:Math.round(samples[Math.floor(samples.length*.95)]),max:Math.round(samples.at(-1)),rssMB:Math.round(process.memoryUsage().rss/1048576)}));
    assert.equal(errors,0);
    samples.length=0;
  }
}finally{
  await new Promise(resolve=>server.close(resolve));
  rmSync(dir,{recursive:true,force:true});
}

