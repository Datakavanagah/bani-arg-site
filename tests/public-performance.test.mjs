import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
const root=new URL('../dist/client/',import.meta.url);
test('public image variants stay within their delivery budgets',async()=>{
  for(const [path,budget] of [['assets/hero-panorama-640.webp',45_000],['assets/hero-panorama-1024.webp',100_000],['assets/hero-panorama-1536.webp',190_000],['assets/bani-arg-logo-light-small.webp',45_000],['assets/partner-fukatis-small.webp',50_000],['assets/favicon-small.png',15_000]]){
    const result=await stat(new URL(path,root));assert.ok(result.size<budget,`${path}: ${result.size} >= ${budget}`);
  }
});
test('homepage has an eager responsive hero and no blocking loader or duplicate motion engine',async()=>{
  const html=await readFile(new URL('index.html',root),'utf8');
  assert.match(html,/srcset="assets\/hero-panorama-640.webp/);assert.match(html,/fetchpriority="high"/);
  assert.doesNotMatch(html,/<html[^>]+is-loading|id="site-loader"|fonts.googleapis.com|src="assets\/motion-system.js/);
  assert.doesNotMatch(html,/preload="metadata"/);
  const script=await readFile(new URL('script.js',root),'utf8');
  assert.doesNotMatch(script,/projectGrid.innerHTML = Array.from|insightGrid.innerHTML = Array.from/);
});
test('new visit video is streamable with metadata before media data',async()=>{
  const bytes=await readFile(new URL('assets/saman-bank-maskan-visit-1405-09-18.mp4',root));
  const atoms=[];let offset=0;
  while(offset+8<=bytes.length){let size=bytes.readUInt32BE(offset);const type=bytes.toString('ascii',offset+4,offset+8);if(size===1)size=Number(bytes.readBigUInt64BE(offset+8));if(size===0)size=bytes.length-offset;assert.ok(size>=8 && offset+size<=bytes.length);atoms.push(type);offset+=size;}
  assert.equal(offset,bytes.length);assert.ok(atoms.indexOf('moov')>=0 && atoms.indexOf('moov')<atoms.indexOf('mdat'));
});
