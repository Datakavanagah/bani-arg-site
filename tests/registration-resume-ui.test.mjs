import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../dist/client/shahrak/register/register.js',import.meta.url),'utf8');
function harness(saved,response) {
  const nodes=new Map(),storage=new Map(saved ? [['bani-arg-registration-flow',JSON.stringify(saved)]] : []),calls=[];
  function node(selector) {
    if(!nodes.has(selector))nodes.set(selector,{dataset:{step:'1'},style:{},value:'',files:[],textContent:'',className:'',
      addEventListener(){},setAttribute(){},getAttribute(){return null},getContext(){return {}},after(link){this.next=link},
      getBoundingClientRect(){return {width:300,height:150}},querySelector(){return null}});
    return nodes.get(selector);
  }
  const context={document:{querySelector:node,querySelectorAll:()=>[],createElement:()=>({})},
    sessionStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},
    fetch:async(path,options)=>{calls.push({path,options});return path.endsWith('/properties') ? {ok:true,json:async()=>({data:[]})} : response;},
    Intl,Date,JSON,Number,String,Promise,setTimeout:()=>1,clearTimeout(){},addEventListener(){},
    SamanRegistrationUI:{properties(){}},scrollTo(){}};
  context.window=context;vm.runInNewContext(source,context);
  return {node,storage,calls};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('refresh restores the authoritative server step, not an outdated saved step',async()=>{
  const ui=harness({token:'test-token',step:2,expires_at:Date.now()+60_000},{ok:true,json:async()=>({ok:true,step:3})});
  await flush();
  assert.equal(ui.node('.aiinv-flow').dataset.step,'3');
  assert.equal(JSON.parse(ui.storage.get('bani-arg-registration-flow')).step,3);
  assert.equal(ui.calls.filter(call=>call.path.endsWith('/resume')).length,1);
  assert.equal(ui.node('#aiinv_step1_submit').disabled,false);
});
test('expired server token offers login recovery and removes only continuation storage',async()=>{
  const ui=harness({token:'expired-token',step:3,expires_at:Date.now()+60_000},{ok:false,json:async()=>({error:'invalid_registration_token'})});
  await flush();
  assert.equal(ui.storage.has('bani-arg-registration-flow'),false);
  assert.equal(ui.node('.aiinv-flow').dataset.step,'1');
  assert.equal(ui.node('#aiinv_step1_submit').next.href,'../login/');
});
test('completed flow restores the receipt and clears temporary continuation',async()=>{
  const ui=harness({token:'test-token',step:3,expires_at:Date.now()+60_000},{ok:true,json:async()=>({ok:true,step:4,tracking_code:'TEST-TRACK',username:'test-user',phone:'test-phone',property_label:'test-property'})});
  await flush();
  assert.equal(ui.node('.aiinv-flow').dataset.step,'4');assert.equal(ui.node('#aiinv_track').textContent,'TEST-TRACK');
  assert.equal(ui.storage.has('bani-arg-registration-flow'),false);
});
test('new visitor does not request resume or store passwords and documents',async()=>{
  const ui=harness(null);await flush();assert.equal(ui.calls.length,1);assert.equal(ui.storage.size,0);
});

const loginSource=await readFile(new URL('../dist/client/shahrak/login/login.js',import.meta.url),'utf8');
function loginHarness(result,{storageFails=false,session={authenticated:false}}={}){
  const nodes=new Map(),storage=new Map(),routes=[];
  const node=selector=>{if(!nodes.has(selector))nodes.set(selector,{value:'test-only',textContent:'',handlers:{},addEventListener(event,handler){this.handlers[event]=handler},querySelector(){return node('submit')},reset(){}});return nodes.get(selector)};
  const context={document:{querySelector:node},location:{replace:path=>routes.push(path),search:''},URLSearchParams,
    sessionStorage:{setItem:(key,value)=>{if(storageFails)throw new Error('disabled');storage.set(key,value)}},
    fetch:async(path)=>({ok:true,json:async()=>path.endsWith('/admin-session')?{authenticated:false}:path.endsWith('/session')?session:result}),
    Date,JSON,String,Promise,setTimeout:()=>1,clearTimeout(){}};
  context.window=context;
  context.samanHuman={token:async()=> 'mock',message:()=>undefined};
  vm.runInNewContext(loginSource,context);return {node,storage,routes};
}
test('successful incomplete-account login stores only continuation and opens registration',async()=>{
  const ui=loginHarness({role:'registration',token:'test-token',step:2});await flush();
  await ui.node('#aiinv_login_form').handlers.submit.call(ui.node('#aiinv_login_form'),{preventDefault(){}});
  assert.deepEqual(ui.routes,['../register/']);
  const saved=JSON.parse(ui.storage.get('bani-arg-registration-flow'));assert.equal(saved.token,'test-token');assert.equal(saved.step,2);
  assert.deepEqual(Object.keys(saved).sort(),['expires_at','step','token']);
});
test('blocked browser storage explains failure instead of redirecting to a new empty flow',async()=>{
  const ui=loginHarness({role:'registration',token:'test-token',step:3},{storageFails:true});await flush();
  await ui.node('#aiinv_login_form').handlers.submit.call(ui.node('#aiinv_login_form'),{preventDefault(){}});
  assert.equal(ui.routes.length,0);assert.match(ui.node('.aiinv-toast').textContent,/ذخیره/);
});
test('completed user goes to profile and existing incomplete session goes to registration',async()=>{
  const ui=loginHarness({role:'user'});await flush();
  await ui.node('#aiinv_login_form').handlers.submit.call(ui.node('#aiinv_login_form'),{preventDefault(){}});
  assert.deepEqual(ui.routes,['../profile/']);
  const returning=loginHarness(null,{session:{authenticated:true,continuation:{token:'test-token',step:3}}});await flush();
  assert.deepEqual(returning.routes,['../register/']);
});
