import {DatabaseSync} from 'node:sqlite';
import {existsSync,readFileSync} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ensureUnit} from './organization.mjs';

const units={technical:'معاونت فنی',legal:'معاونت حقوقی',finance:'معاونت اداری و مالی',technology:'معاونت فناوری',commercial:'معاونت بازرگانی'};
export function replaceRoster(file,org,accounts){
 if(!existsSync(file)||!Array.isArray(accounts)||accounts.length!==9)throw Error('Invalid roster or database');
 const expected=['مدیریت','دبیرخانه','منابع انسانی','معاونت فناوری',...Object.values(units)];
 for(const a of accounts){
  if(!/^[a-z][a-z0-9.-]{2,39}$/.test(a.id)||!expected.includes(a.unit)||typeof a.name!=='string'||!a.name.trim()||a.name.length>100||!/^[-0-9a-f]{36}$/.test(a.salt)||!/^([a-f0-9]{128})$/.test(a.digest))throw Error('Invalid record');
  expected.splice(expected.indexOf(a.unit),1);
 }
 if(expected.length||new Set(accounts.map(a=>a.salt)).size!==9)throw Error('Incomplete roster');
 const db=new DatabaseSync(file);
 try{
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; BEGIN IMMEDIATE');
  const old=db.prepare('SELECT id,role FROM members WHERE org=? AND active=1').all(org);
  if(!old.some(m=>m.role==='ceo'))throw Error('Organization not initialized');
  for(const a of accounts){
   if(db.prepare('SELECT 1 FROM members WHERE id=? COLLATE NOCASE').get(a.id))throw Error('Account already exists');
   const role=a.unit==='مدیریت'?'ceo':'expert';
   ensureUnit(db,org,a.unit,units);
   db.prepare('INSERT INTO members(id,org,unit,role) VALUES(?,?,?,?)').run(a.id,org,a.unit,role);
   db.prepare('INSERT INTO credentials VALUES(?,?,?)').run(a.id,a.salt,Buffer.from(a.digest,'hex'));
   db.prepare('INSERT INTO staff_profiles VALUES(?,?,?,?,?)').run(a.id,a.name,role==='ceo'?'مدیرعامل':'','','');
   if(role!=='ceo')db.prepare("INSERT INTO communication_units SELECT ?,id FROM org_nodes WHERE org=? AND name IN (?, 'مدیریت')").run(a.id,org,a.unit);
  }
  for(const m of old){
   db.prepare('UPDATE members SET active=0 WHERE id=?').run(m.id);
   db.prepare('DELETE FROM sessions WHERE member=?').run(m.id);
   db.prepare('DELETE FROM cover WHERE leader=? OR substitute=?').run(m.id,m.id);
  }
  db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(org,'system','جایگزینی فهرست کارکنان',String(old.length),Date.now());
  db.exec('COMMIT');
 }finally{db.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const root=process.env.DATA_DIR;
 if(!root||!isAbsolute(root)||process.argv[2]!=='--replace-baniarg')throw Error('Provide DATA_DIR and --replace-baniarg');
 const dir=join(root,'samanyar'),file=process.env.SAMANYAR_DATABASE||join(dir,'company.sqlite');
 process.env.SAMANYAR_BACKUP_DIR||=join(dir,'backups');
 process.env.SAMANYAR_BACKUP_KEY_FILE||=join(dir,'vault.key');
 if(!isAbsolute(file)||!existsSync(file)||!existsSync(process.env.SAMANYAR_BACKUP_KEY_FILE))throw Error('Check database and vault paths');
 const roster=JSON.parse(readFileSync(0,'utf8').trim());
 const {snapshot}=await import('./vault.mjs');
 await snapshot(file);
 replaceRoster(file,'baniarg',roster);
 console.log('Roster replaced after snapshot. Active accounts: 9');
}
