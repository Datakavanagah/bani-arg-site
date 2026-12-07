import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../dist/client/shahrak/assets/site-runtime.js',import.meta.url),'utf8');
function setup(){
  const style=()=>({values:{},setProperty(key,value){this.values[key]=String(value);}});
  const root={style:style()},body={style:style(),dataset:{}},title={dataset:{siteKey:'hero_title'},textContent:'original'},wrap={style:{}};
  let resolveFetch,listener;const ready=[];const parent={postMessage:message=>ready.push(message)};
  const context={window:{parent,addEventListener:(type,fn)=>{listener=fn;}},document:{documentElement:root,body,querySelectorAll:selector=>selector==='[data-site-key]'?[title]:selector==='.aiinv-wrap'?[wrap]:[],querySelector:()=>null},location:{origin:'http://local.test'},fetch:()=>new Promise(resolve=>{resolveFetch=resolve;})};
  vm.runInNewContext(source,context);
  return{root,body,title,wrap,ready,apply:context.window.FukatisSiteConfig.apply,get:context.window.FukatisSiteConfig.get,message:config=>listener({origin:'http://local.test',source:parent,data:{type:'fukatis-customizer-preview',config}}),foreign:config=>listener({origin:'https://other.example',source:parent,data:{type:'fukatis-customizer-preview',config}}),finish:config=>resolveFetch({json:async()=>({ok:true,config})})};
}
test('appearance reaches body tokens and new landing aliases with bounded dimensions',()=>{
  const state=setup();state.apply({appearance:{primary:'#7c3aed',text:'#123456',container:2000,radius:100,font_scale:200},content:{hero_title:'updated'}});
  assert.equal(state.body.style.values['--ui-accent'],'#7c3aed');assert.equal(state.root.style.values['--blue'],'#7c3aed');assert.equal(state.body.style.values['--ink'],'#123456');assert.equal(state.root.style.values['--site-container'],'1440px');assert.equal(state.root.style.values['--site-radius'],'30px');assert.equal(state.root.style.values['--site-font-scale'],'1.15');assert.equal(state.title.textContent,'updated');
});
test('late published config cannot overwrite active customizer preview',async()=>{
  const state=setup();state.message({content:{hero_title:'preview'}});state.finish({content:{hero_title:'published'}});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(state.title.textContent,'preview');assert.equal(state.ready[0].type,'fukatis-customizer-ready');
});
test('customized navigation copy preserves its decorative icon wrapper',()=>{
  const state=setup(),label={textContent:'original label'};
  state.title.querySelector=selector=>selector==='.saman-link-label'?label:null;
  state.apply({content:{hero_title:'updated label'}});
  assert.equal(label.textContent,'updated label');
  assert.equal(state.title.textContent,'original');
});
test('cross-origin preview is ignored and normal public config still applies',async()=>{
  const state=setup();state.foreign({content:{hero_title:'untrusted'}});assert.equal(state.title.textContent,'original');state.finish({content:{hero_title:'published'}});await new Promise(resolve=>setImmediate(resolve));assert.equal(state.title.textContent,'published');
});
