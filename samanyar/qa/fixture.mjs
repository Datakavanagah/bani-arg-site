import {chromium} from 'playwright-core';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {demo} from '../server/demo.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
export async function fixture(port,route,test,options={}){
const {server,passwords}=demo(':memory:',options);
const sample=demo(':memory:',{sample:true}).server;
async function listen(s){
  s.listen(0,'127.0.0.1');
  await once(s,'listening');
  return 'http://127.0.0.1:'+s.address().port;
}
const errors=[];
let site,browser;
try{
  const target=await listen(server), fixture=await listen(sample);
  site=await preview({root,configFile:false,build:{outDir:process.env.QA_DIST||"dist"},preview:{host:'127.0.0.1',port,strictPort:true,
    proxy:{'/api/sample':{target:fixture,rewrite:s=>s.replace('/api/sample','/api')},'/api':target}}});
  const base='http://127.0.0.1:'+port;
  browser=await chromium.launch({channel:process.env.QA_BROWSER||'chrome',headless:true});
  async function page(){
    const p=await browser.newPage({viewport:{width:768,height:940}});
    p.setDefaultTimeout(10000);
    p.on('pageerror',e=>errors.push([p.url(),e.message]));
    return p;
  }
  async function login(name){
    const p=await page();
    await p.goto(base+'/login',{waitUntil:'domcontentloaded'});
    await p.locator('[name=username]').fill(name);
    await p.locator('[name=password]').fill(passwords[name]);
    await p.locator('[name=password]').press('Enter');
    await p.locator('aside').first().waitFor({state:'attached'});
    const user=await (await p.request.get(base+'/api/session')).json();
    assert.equal(user.id,name);
    await p.goto(base+route,{waitUntil:'domcontentloaded'});
    await p.locator('aside').first().waitFor({state:'attached'});
    return p;
  }
  await test({login,errors,base,page,passwords});
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();
  await site?.close();
  server.close();sample.close();
}
}
