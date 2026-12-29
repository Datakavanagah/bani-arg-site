import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,readFile,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {createServer} from 'node:http';import {once} from 'node:events';import {DatabaseSync} from 'node:sqlite';
import {createSamanyarMount} from '../runtime/samanyar-mount.mjs';
test('Samanyar /app uses independent empty database, scoped assets and cookie, and survives restart', {timeout:30000}, async()=>{
 const dir=await mkdtemp(join(tmpdir(),'bani-samanyar-'));let mount,server;
 try{
 mount=await createSamanyarMount({DATA_DIR:dir,SAMANYAR_PUBLIC_ORIGIN:'https://bamarak.com'});assert.equal(mount.state,'ready');
 server=createServer((req,res)=>{if(!mount.handle(req,res)){res.statusCode=404;res.end('main site');}});server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 const get=(p,o={})=>fetch(base+p,{redirect:'manual',...o});
 let r=await get('/app');assert.equal(r.status,308);assert.equal(r.headers.get('location'),'/app/');
 r=await get('/app/desk');assert.equal(r.status,200);assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');const html=await r.text();assert.match(html,/\/app\/assets\//);assert.match(html,/noindex/);const script=html.match(/src="([^"]+\.js)"/)[1];assert.equal((await get(script)).status,200);
 const manifest=await(await get('/app/manifest.webmanifest')).json();assert.equal(manifest.scope,'/app/');assert.equal(manifest.start_url,'/app/desk');
 assert.equal((await get('/app/api/session')).status,401);assert.equal((await get('/app/api/sample/session')).status,404);assert.equal((await get('/app/demo/')).status,404);
 const secrets=await readFile(join(dir,'samanyar','initial-admin.txt'),'utf8'),password=secrets.match(/Password: (.+)/)[1];
 const login=await get('/app/api/login',{method:'POST',headers:{origin:'https://bamarak.com','content-type':'application/json','x-samanyar':'projects'},body:JSON.stringify({username:'baniarg-admin',password})});assert.equal(login.status,204);const cookie=login.headers.get('set-cookie');assert.match(cookie,/Path=\/app\/api/);assert.match(cookie,/Secure/);const headers={cookie:cookie.split(';')[0],'X-Account':'baniarg-admin'};
 const session=await(await get('/app/api/session',{headers})).json();assert.equal(session.id,'baniarg-admin');assert.equal(session.role,'ceo');assert.equal((await get('/api/session',{headers})).status,404);
 const denied=await get('/app/api/login',{method:'POST',headers:{origin:'https://evil.test','content-type':'application/json','x-samanyar':'projects'},body:'{}'});assert.equal(denied.status,403);
 assert.equal((await get('/app/server/demo.mjs')).headers.get('content-type').includes('javascript'),false);
 const logout=await get('/app/api/logout',{method:'POST',headers:{...headers,origin:'https://bamarak.com','content-type':'application/json','x-samanyar':'projects'},body:'{}'});assert.equal(logout.status,204);assert.equal((await get('/app/api/session',{headers})).status,401);
 const db=new DatabaseSync(join(dir,'samanyar','company.sqlite'),{readOnly:true});try{assert.equal(db.prepare('SELECT COUNT(*) n FROM organizations').get().n,1);assert.equal(db.prepare('SELECT COUNT(*) n FROM members').get().n,1);assert.equal(db.prepare('SELECT COUNT(*) n FROM projects').get().n,0);assert.equal(Object.values(db.prepare('PRAGMA quick_check').get())[0],'ok');}finally{db.close();}
 await mount.close();mount=await createSamanyarMount({DATA_DIR:dir});assert.equal(mount.state,'ready');assert.equal(await readFile(join(dir,'samanyar','initial-admin.txt'),'utf8'),secrets);
 }finally{if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await mount?.close();await rm(dir,{recursive:true,force:true});}
});
test('Samanyar setup failure only affects /app and never creates an ephemeral database',async()=>{
 const mount=await createSamanyarMount({});assert.equal(mount.state,'setup_required');let server=createServer((req,res)=>{if(!mount.handle(req,res))res.end('main healthy');});server.listen(0,'127.0.0.1');await once(server,'listening');try{const base='http://127.0.0.1:'+server.address().port;assert.equal(await(await fetch(base+'/')).text(),'main healthy');const r=await fetch(base+'/app/api/session');assert.equal(r.status,503);assert.equal((await r.json()).error,'samanyar_setup_required');}finally{await new Promise(r=>server.close(r));await mount.close();}
});
