import {gateway} from '../server/gateway.mjs';
import {demo} from '../server/demo.mjs';
import {once} from 'node:events';
import {request} from 'node:https';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const cert=readFileSync(process.argv[2]),key=readFileSync(process.argv[3]);
const {server,passwords}=demo(':memory:');
server.listen(0,'127.0.0.1');
await once(server,'listening');
const web=gateway({cert,key},server.address().port);
try{
  web.listen(0,'127.0.0.1');
  await once(web,'listening');
  async function check(path,body,cookie=''){
    const req=request({host:'127.0.0.1',port:web.address().port,path,ca:cert,agent:false,
      method:body?'POST':'GET',headers:{cookie,'content-type':'application/json','x-samanyar':'projects','x-account':'managerA'}});
    req.end(JSON.stringify(body));
    const [res]=await once(req,'response');
    for await(const chunk of res){}
    assert.equal(res.statusCode,body?204:200,path);
    return res.headers;
  }
  await check('/password');
  const h=await check('/api/login',{username:'managerA',password:passwords.managerA});
  const cookie=h['set-cookie'][0];
  assert.match(cookie,/; Secure/i);
  await check('/api/projects',undefined,cookie.split(';')[0]);
  await check('/manifest.webmanifest');
  await check('/sw.js');
  const stream=request({host:'127.0.0.1',port:web.address().port,path:'/api/notices/live?actor=managerA',ca:cert,agent:false,
    headers:{cookie:cookie.split(';')[0]},signal:AbortSignal.timeout(5000)});
  stream.end();
  const [res]=await once(stream,'response');
  assert.match(res.headers['content-type'],/event-stream/);
  const [chunk]=await once(res,'data');
  assert.match(String(chunk),/ready/);
  res.destroy();
  console.log('HTTPS, login, Secure session, projects, PWA and SSE OK');
}finally{web.close();server.close()}

