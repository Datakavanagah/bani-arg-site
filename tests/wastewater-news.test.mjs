import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
test('wastewater news migration is additive, repeatable and preserves editorial changes',async()=>{
 const db=new DatabaseSync(':memory:');try{
 const files=(await readdir(new URL('../drizzle/',import.meta.url))).filter(x=>x.endsWith('.sql')).sort();for(const f of files)db.exec((await readFile(new URL('../drizzle/'+f,import.meta.url),'utf8')).replaceAll('--> statement-breakpoint',''));
 const query="SELECT * FROM posts WHERE source_key='arak-wastewater-investment-1405-09-23'",row=db.prepare(query).get();assert.ok(row);assert.equal(row.status,'published');assert.equal(row.content_type,'news');assert.equal(row.published_at,'2026-12-14 08:00:00');assert.match(row.title,/پتروسویل/);assert.match(row.body,/نتایج مورد انتظار/);
 const count=db.prepare('SELECT COUNT(*) n FROM posts').get().n;const migration=await readFile(new URL('../drizzle/0025_arak_wastewater_news.sql',import.meta.url),'utf8');db.prepare('UPDATE posts SET title=? WHERE id=?').run('ویرایش مدیر',row.id);db.exec(migration);assert.equal(db.prepare(query).get().title,'ویرایش مدیر');assert.equal(db.prepare('SELECT COUNT(*) n FROM posts').get().n,count);
 const bytes=await readFile(new URL('../dist/client'+row.image_key,import.meta.url));assert.equal(bytes.subarray(8,12).toString(),'WEBP');assert.ok(bytes.length<180000);
 }finally{db.close();}
});
