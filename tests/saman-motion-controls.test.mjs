import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const heroSource=await readFile(new URL('../dist/client/shahrak/assets/saman-hero-live.js',import.meta.url),'utf8');
const pointerSource=await readFile(new URL('../dist/client/shahrak/assets/saman-pointer.js',import.meta.url),'utf8');
function node(){const classes=new Set();return{children:[],attributes:{},events:{},style:{values:{},setProperty(k,v){this.values[k]=v;}},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle(k,on){if(on)classes.add(k);else classes.delete(k);}},setAttribute(k,v){this.attributes[k]=v;},append(...items){this.children.push(...items);},prepend(item){this.children.unshift(item);},addEventListener(k,fn){this.events[k]=fn;},querySelector:()=>null,getBoundingClientRect:()=>({left:10,top:20,width:200,height:100})};}
function heroSetup(reduced=false){
  const hero=node(),motion={matches:reduced,addEventListener:(_,fn)=>{motion.change=fn;}},document={hidden:false,events:{},querySelector:()=>hero,createElement:node,createElementNS:node,addEventListener(k,fn){this.events[k]=fn;}};
  let observe;class IO{constructor(fn){observe=fn;}observe(){}}
  const window={IntersectionObserver:IO,events:{},addEventListener(k,fn){this.events[k]=fn;}};
  vm.runInNewContext(heroSource,{document,window,IntersectionObserver:IO,matchMedia:()=>motion});
  return{hero,motion,document,toggle:hero.children.at(-1),visible:value=>observe([{isIntersecting:value}])};
}
test('hero pauses offscreen, in hidden tabs and via accessible manual control',()=>{
  const state=heroSetup();state.visible(true);assert.equal(state.hero.classList.contains('is-live'),true);
  state.toggle.events.click();assert.equal(state.hero.classList.contains('is-live'),false);assert.equal(state.toggle.attributes['aria-pressed'],'true');
  state.toggle.events.click();assert.equal(state.hero.classList.contains('is-live'),true);
  state.document.hidden=true;state.document.events.visibilitychange();assert.equal(state.hero.classList.contains('is-live'),false);
  state.document.hidden=false;state.document.events.visibilitychange();state.visible(false);assert.equal(state.hero.classList.contains('is-live'),false);
});
test('reduced motion is respected initially and after a preference change',()=>{
  const state=heroSetup(true);state.visible(true);assert.equal(state.hero.classList.contains('is-live'),false);assert.equal(state.toggle.hidden,true);
  state.motion.matches=false;state.motion.change();assert.equal(state.hero.classList.contains('is-live'),true);
  state.motion.matches=true;state.motion.change();assert.equal(state.hero.classList.contains('is-live'),false);
});
test('pointer highlight schedules only on movement and cancels pending frame when leaving',()=>{
  const card=node(),allowed={matches:true,addEventListener(){}},frames=new Map();let sequence=0;
  vm.runInNewContext(pointerSource,{matchMedia:()=>allowed,document:{querySelectorAll:()=>[card],createElement:node},window:{addEventListener(){}},requestAnimationFrame:fn=>{frames.set(++sequence,fn);return sequence;},cancelAnimationFrame:id=>frames.delete(id)});
  assert.equal(frames.size,0);card.events.pointerenter({pointerType:'mouse'});card.events.pointermove({clientX:60,clientY:45});card.events.pointermove({clientX:70,clientY:55});assert.equal(frames.size,1);
  [...frames.values()][0]();frames.clear();assert.equal(card.style.values['--saman-pointer-x'],'60px');assert.equal(card.style.values['--saman-pointer-y'],'35px');
  card.events.pointermove({clientX:90,clientY:60});card.events.pointerleave();assert.equal(frames.size,0);assert.equal(card.classList.contains('is-pointer-active'),false);
});
test('coarse pointer or reduced-motion does not install mouse effects',()=>{
  let touched=false;
  vm.runInNewContext(pointerSource,{matchMedia:()=>({matches:false}),document:{querySelectorAll:()=>{touched=true;return[];}}});assert.equal(touched,false);
});
