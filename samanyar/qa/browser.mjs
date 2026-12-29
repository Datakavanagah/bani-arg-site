import {chromium} from 'playwright-core';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {demo} from '../server/demo.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const {server,passwords}=demo(':memory:');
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
  site=await preview({root,configFile:false,preview:{host:'127.0.0.1',port:4537,strictPort:true,
    proxy:{'/api/sample':{target:fixture,rewrite:s=>s.replace('/api/sample','/api')},'/api':target}}});
  const base='http://127.0.0.1:4537';
  browser=await chromium.launch({channel:process.env.QA_BROWSER||'chrome',headless:true});
  async function page(){
    const p=await browser.newPage({viewport:{width:768,height:940}});
    p.setDefaultTimeout(10000);
    p.on('pageerror',e=>errors.push([p.url(),e.message]));
    return p;
  }
  for(const name of ['ceoA','leadA','managerA','expertA','viewerA','managerB']){
    const p=await page();
    await p.goto(base+'/login');
    await p.locator('input[name=username]').fill(name);
    await p.locator('input[name=password]').fill(passwords[name]);
    await p.locator('input[name=password]').press('Enter');
    await p.locator('aside').first().waitFor({state:'attached'});
    const session=await (await p.request.get(base+'/api/session')).json();
    assert.equal(session.id,name);
    await p.goto(base+'/users');
    const allowed=session.sections.includes('users');
    assert.equal(allowed,name==='ceoA');
    if(allowed)await p.locator('main button[aria-haspopup=dialog]').first().waitFor();
    else await p.getByText('این بخش برای حساب شما در دسترس نیست.').first().waitFor();
    await p.goto(base+'/settings');
    await p.getByText('کهربایی لوکس',{exact:false}).first().click();
    await p.locator('div[data-accent=amber]').waitFor();
    await p.reload();
    await p.locator('div[data-accent=amber]').waitFor();
    console.log('account passed',session.role);
    await p.close();
  }
  const p=await page();
  const visit=async path=>{
    await p.goto(base+'/preview/'+path,{waitUntil:'domcontentloaded'});
    await p.locator('aside').first().waitFor({state:'attached'});
    await p.getByText('در حال بارگذاری بخش…',{exact:true}).waitFor({state:'hidden'});
  };
  await visit('guide');
  const links=p.locator('main article a');
  await links.first().waitFor();
  const urls=[...new Set(await links.evaluateAll(as=>as.map(a=>a.href)))];
  assert.ok(urls.length>=59);
  for(const url of urls){
    await visit(url.split('/preview/')[1]);
    for(const width of [360,768,1440]){
      await p.setViewportSize({width,height:900});
      await p.waitForTimeout(100);
      const bad=await p.evaluate(()=>[...document.querySelectorAll('header button,main button,main input,main a,main select')].find(x=>{
        const r=x.getBoundingClientRect();
        if(!r.width||r.left>=-1&&r.right<=innerWidth+1)return false;
        for(let e=x.parentElement;e&&e!==document.body;e=e.parentElement)
          if(['auto','scroll'].includes(getComputedStyle(e).overflowX))return false;
        return true;
      })?.outerHTML.slice(0,120));
      if(bad)errors.push([url,width,bad]);
    }
    const text=await p.locator('main').first().innerText();
    if(text.includes('برای حساب شما در دسترس نیست')||text.length<55)errors.push([url,'route']);
  }
  console.log('screen checks',urls.length*3);
  await visit('deputies/legal/contracts');
  for(const width of [320,360,768,1280]){
    await p.setViewportSize({width,height:850});
    await p.locator('header button[title*="شخصی"]').first().click();
    const box=await p.locator('header .w-72').first().boundingBox();
    assert.ok(box&&box.x>=0&&box.x+box.width<=width);
    await p.keyboard.press('Escape');
  }
  for(const [path,selector] of [['deputies/legal/contracts','main tbody tr'],['meetings','main button[aria-haspopup=dialog]'],['inbox','main button[aria-haspopup=dialog]']]){
    await visit(path);
    await p.locator(selector).first().click();
    const drawer=p.locator('[role=dialog] > div').first();
    await drawer.waitFor();
    await p.waitForTimeout(430);
    assert.ok(Math.abs((await drawer.boundingBox()).x)<1);
    await p.keyboard.press('Escape');
    await drawer.waitFor({state:'hidden'});
  }
  await visit('deputies/technical/projects');
  await p.locator('main tbody tr td').first().click();
  await p.waitForURL('**/preview/projects/*');
  assert.deepEqual(errors,[]);
  console.log('browser QA passed');
}finally{
  await browser?.close();
  await site?.close();
  server.close();sample.close();
}

