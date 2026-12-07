import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../dist/client/shahrak/register/registration-ui.js',import.meta.url),'utf8');
function setup(){
  const element=()=>({dataset:{},children:[],attributes:{},hidden:false,value:0,append(...nodes){this.children.push(...nodes);},setAttribute(key,value){this.attributes[key]=value;},getAttribute(key){return this.attributes[key]??null;},removeAttribute(key){delete this.attributes[key];},addEventListener(){}});
  const host=element(),input=element();input.id='aiinv_file_nid';input.files=[{name:'document.png',size:200,type:'image/png'}];input.closest=()=>host;
  let request;
  class XHR{constructor(){request=this;this.upload={};}open(method,url){this.method=method;this.url=url;}send(data){this.data=data;}}
  const context={window:{},document:{querySelectorAll:()=>[input],querySelector:()=>null,createElement:element},Intl,Map,Promise,Response,XMLHttpRequest:XHR};
  vm.runInNewContext(source,context);
  return {ui:context.window.SamanRegistrationUI,input,panel:host.children[0],request:()=>request};
}
test('selected files stay ready, not uploaded; invalid size/type explains failure',()=>{
  const {ui,input,panel}=setup();
  assert.equal(ui.validate([input.id]),true);assert.equal(panel.dataset.state,'ready');assert.match(panel.children[0].textContent,/هنوز آپلود نشده/);assert.equal(panel.children[1].hidden,true);
  input.files=[{name:'x.png',size:6*1024*1024,type:'image/png'}];assert.equal(ui.validate([input.id]),false);assert.match(panel.children[0].textContent,/۵ مگابایت/);
  input.files=[{name:'x.exe',size:50,type:'application/octet-stream'}];assert.equal(ui.validate([input.id]),false);assert.match(panel.children[0].textContent,/فرمت فایل/);
});
test('actual aggregate upload progress waits for server confirmation before green tick',async()=>{
  const {ui,input,panel,request}=setup();
  const pending=ui.send('/api/fukatis/register',new FormData(),[input.id]);const xhr=request();
  assert.equal(xhr.method,'POST');assert.equal(input.disabled,true);
  xhr.upload.onprogress({lengthComputable:true,loaded:50,total:100});assert.equal(panel.children[1].value,50);assert.equal(panel.dataset.state,'uploading');
  xhr.upload.onload();assert.equal(panel.dataset.state,'processing');assert.doesNotMatch(panel.children[0].textContent,/✓/);
  xhr.status=200;xhr.responseText='{"ok":true}';xhr.onload();xhr.onloadend();
  const response=await pending;assert.equal((await response.json()).ok,true);assert.equal(input.disabled,false);
  assert.equal(panel.dataset.state,'processing');ui.success([input.id]);assert.equal(panel.dataset.state,'success');assert.match(panel.children[0].textContent,/✓/);
});
test('HTTP rejection remains pending until caller displays server reason',async()=>{
  const {ui,input,panel,request}=setup();const pending=ui.send('/api/fukatis/register',new FormData(),[input.id]);
  const xhr=request();xhr.status=400;xhr.responseText='{"ok":false,"error":"invalid_document_content"}';xhr.onload();xhr.onloadend();
  const response=await pending;assert.equal(response.ok,false);ui.fail([input.id],'محتوای مدرک معتبر نیست');assert.equal(panel.dataset.state,'error');assert.match(panel.children[0].textContent,/محتوای مدرک/);
});
test('network failure and timeout reject and unlock file input',async()=>{
  for(const [event,message] of [['onerror','request_failed'],['ontimeout','upload_timeout'],['onabort','upload_aborted']]){
    const {ui,input,request}=setup();const pending=ui.send('/api/fukatis/register',new FormData(),[input.id]);const xhr=request();xhr[event]();xhr.onloadend();
    await assert.rejects(pending,{message});assert.equal(input.disabled,false);
  }
});
