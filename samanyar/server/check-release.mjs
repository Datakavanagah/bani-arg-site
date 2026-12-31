import {demo} from './demo.mjs';
import {once} from 'node:events';
import {accessSync,readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {fileURLToPath} from 'node:url';
const root=new URL('../dist/',import.meta.url);
for(const file of ['src/assets/images/login_architecture_1796927579231.jpg','src/assets/images/ceo_avatar_1796927579488.jpg','sw.js','manifest.webmanifest','offline.html','index.html','samanyar-192.png','samanyar-512.png'])accessSync(new URL(file,root));
const html=readFileSync(new URL('index.html',root),'utf8');
assert.ok(html.includes('/app/samanyar-brand-64.png'));
for(const size of [64,160]){
 const png=readFileSync(new URL('samanyar-brand-'+size+'.png',root));
 assert.equal(png.readUInt32BE(16),size);
 assert.equal(png.readUInt32BE(20),size);
 assert.equal(png[25],6,'Brand PNG should retain the alpha channel');
 assert.ok(png.length<50000,'Brand asset exceeds the mobile budget');
}
for(const [,file] of html.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g))accessSync(new URL(file,root));
const {server,passwords}=demo(':memory:',{ai:{}});
try{
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port;
 const call=(path,options)=>fetch(url+path,{signal:AbortSignal.timeout(8000),...options});
 assert.equal((await call('/api/session')).status,401);
 const login=await call('/api/login',{method:'POST',headers:{'Content-Type':'application/json','X-Samanyar':'projects'},body:JSON.stringify({username:'ceoA',password:passwords.ceoA})});
 assert.equal(login.status,204);
 const cookie=login.headers.get('set-cookie').split(';')[0];
 for(const path of ['session','organization','projects','office','agenda','notices','flows','health-panel']){
  assert.equal((await call('/api/'+path,{headers:{cookie,'X-Account':'ceoA'}})).status,200,path);
 }
 console.log('Release check OK: static assets, isolated database, login, APIs',fileURLToPath(root));
}finally{server.close();server.closeAllConnections()}
