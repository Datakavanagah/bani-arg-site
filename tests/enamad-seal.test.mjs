import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';

test('all public seals and dynamic news templates use matching current Enamad links and images',async()=>{
  const root=new URL('../dist/client/',import.meta.url);
  const paths=(await readdir(root,{recursive:true})).filter(path=>path.endsWith('.html')).map(path=>new URL(path.replaceAll('\\','/'),root));
  paths.push(new URL('../dist/server/index.js',import.meta.url));
  let count=0;
  for(const path of paths){
    const text=await readFile(path,'utf8');
    for(const [seal] of text.matchAll(/<a\b[^>]*href="https:\/\/trustseal\.enamad\.ir\/\?[^\"]*"[^>]*>[\s\S]*?<\/a>/g)){
      count++;
      const link=seal.match(/^<a[^>]*>/)[0],image=seal.match(/<img[^>]*>/)?.[0];assert.ok(image,`${path}: image missing`);
      for(const [tag,attribute,pathname] of [[link,'href','/'],[image,'src','/logo.aspx']]){
        const url=new URL(tag.match(new RegExp(`${attribute}="([^\"]+)"`))[1].replaceAll('&amp;','&'));
        assert.equal(url.pathname,pathname);assert.equal(url.searchParams.get('id'),'9208864');assert.equal(url.searchParams.get('Code'),'9BzjDmpCb1Cs2CbWFFKLmxX6tBukwHnp');
        assert.match(tag,/referrerpolicy="origin"/);
      }
      assert.match(link,/target="_blank"/);assert.match(link,/rel="noopener"/);assert.doesNotMatch(link,/noreferrer/);
      assert.match(image,/code="9BzjDmpCb1Cs2CbWFFKLmxX6tBukwHnp"/);
    }
  }
  assert.ok(count>=14,`Expected public and city seals, found ${count}`);
});
