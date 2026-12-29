import {DatabaseSync} from 'node:sqlite';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {mkdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
const dir=resolve(process.argv[3]||join(homedir(),'.samanyar-backups'));
mkdirSync(dir,{recursive:true,mode:0o700});
const target=join(dir,Date.now()+'-'+randomUUID()+'.sqlite');
const db=new DatabaseSync(process.argv[2]||join(homedir(),'.samanyar-projects-demo.sqlite'),{readOnly:true});
try{db.prepare('VACUUM INTO ?').run(target)}finally{db.close()}
const copy=new DatabaseSync(target);
try{
  copy.exec('DELETE FROM sessions; VACUUM');
  if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Integrity check failed');
  console.log(target);
}finally{copy.close()}
