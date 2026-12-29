import {demo} from '../server/demo.mjs';
import {once} from 'node:events';
import {request} from 'node:http';
import assert from 'node:assert/strict';
const {server,passwords}=demo(':memory:',{hosted:true,empty:true,ai:{}});
server.listen(0,'127.0.0.1');
await once(server,'listening');
async function check(path,status,extra={},body){
 const req=request({host:'127.0.0.1',port:server.address().port,path,method:body?'POST':'GET',headers:{Host:'app.bamarak.com','X-Forwarded-Proto':'https','X-Samanyar':'projects','Content-Type':'application/json',...extra}});
 req.end(JSON.stringify(body));
 const [res]=await once(req,'response');
 let text='';for await(const chunk of res)text+=chunk;
 assert.equal(res.statusCode,status,path);
 return {text,headers:res.headers};
}
try{
 await check('/',421,{Host:'bamarak.com'});
 await check('/',421,{'X-Forwarded-Proto':'http'});
 for(const path of ['/demo/','/preview/ceo','/api/sample/session'])await check(path,404);
 for(const path of ['/','/login','/desk','/organization','/settings'])assert.match((await check(path,200)).text,/id="root"/);
 assert.match((await check('/samanyar-brand.png',200)).headers['content-type'],/image\/png/);
 const login=await check('/api/login',204,{},{username:'ceoA',password:passwords.ceoA});
 const cookie=login.headers['set-cookie'][0];
 assert.match(cookie,/; Secure/);
 const headers={cookie:cookie.split(';')[0],'X-Account':'ceoA'};
 assert.equal(JSON.parse((await check('/api/session',200,headers)).text).id,'ceoA');
 await check('/api/organization',200,headers);
 await check('/api/copilot',200,headers);
 console.log('Host routing, TLS proxy, logo, cookie, organization, assistant and demo separation OK');
}finally{server.close();server.closeAllConnections()}
