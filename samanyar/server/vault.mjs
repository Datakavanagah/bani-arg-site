import {DatabaseSync} from 'node:sqlite';
import {randomBytes,randomUUID,createCipheriv,createDecipheriv} from 'node:crypto';
import {join,resolve,dirname} from 'node:path';
import {homedir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createReadStream,createWriteStream,mkdirSync,readFileSync,writeFileSync,existsSync,unlinkSync,renameSync,openSync,closeSync,readSync,statSync,copyFileSync,constants} from 'node:fs';
import {pipeline} from 'node:stream/promises';

export const folder=resolve(process.env.SAMANYAR_BACKUP_DIR||join(homedir(),'.samanyar-backups'));
export const keyPath=resolve(process.env.SAMANYAR_BACKUP_KEY_FILE||join(homedir(),'.samanyar-vault.key'));
const magic=Buffer.from('SAMANYAR1');
function key(create=false){
 if(create&&!existsSync(keyPath))writeFileSync(keyPath,randomBytes(32),{mode:0o600,flag:'wx'});
 const value=readFileSync(keyPath);
 if(value.length!==32)throw Error('Invalid vault key');
 return value;
}
function validate(path,clean){
 const db=new DatabaseSync(path);
 try{
  if(clean)db.exec('PRAGMA secure_delete=ON; DELETE FROM sessions; VACUUM');
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').get()||db.prepare('SELECT 1 FROM sessions LIMIT 1').get())throw Error('Invalid snapshot');
 }finally{db.close()}
}
export async function snapshot(file){
 mkdirSync(folder,{recursive:true,mode:0o700});
 const name='central-'+Date.now()+'-'+randomUUID();
 const temp=join(folder,name+'.tmp'),out=join(folder,name+'.smb');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(true),iv);
 cipher.setAAD(magic);
 try{
  const db=new DatabaseSync(file,{readOnly:true});
  try{db.exec('PRAGMA busy_timeout=10000');db.prepare('VACUUM INTO ?').run(temp)}finally{db.close()}
  validate(temp,true);
  writeFileSync(out+'.part',Buffer.concat([magic,iv]),{mode:0o600,flag:'wx'});
  await pipeline(createReadStream(temp),cipher,createWriteStream(out+'.part',{flags:'a'}));
  writeFileSync(out+'.part',cipher.getAuthTag(),{flag:'a'});
  unlinkSync(temp);
  await verifyArchive(out+'.part');
  renameSync(out+'.part',out);
  return out;
 }finally{for(const p of [temp,out+'.part'])if(existsSync(p))unlinkSync(p)}
}
export function restore(file,destination){
 return decryptAndCheck(file,destination);
}
export function verifyArchive(file){
 return decryptAndCheck(file,null);
}
async function decryptAndCheck(file,destination){
 if(destination!==null&&existsSync(destination))throw Error('Use a new destination');
 const temp=join(destination===null?folder:dirname(destination),randomUUID()+'.restore');
 const header=Buffer.alloc(magic.length+12),tag=Buffer.alloc(16),size=statSync(file).size;
 const fd=openSync(file,'r');
 try{readSync(fd,header,0,header.length,0);readSync(fd,tag,0,16,size-16)}finally{closeSync(fd)}
 if(!header.subarray(0,magic.length).equals(magic))throw Error('Unknown file');
 const decipher=createDecipheriv('aes-256-gcm',key(),header.subarray(magic.length));
 decipher.setAAD(magic);decipher.setAuthTag(tag);
 try{
  await pipeline(createReadStream(file,{start:header.length,end:size-17}),decipher,createWriteStream(temp,{mode:0o600,flags:'wx'}));
  validate(temp,false);
  if(destination!==null)copyFileSync(temp,destination,constants.COPYFILE_EXCL);
 }finally{if(existsSync(temp))unlinkSync(temp)}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [, ,action,file,target]=process.argv;
 if(action==='snapshot')console.log(await snapshot(file));
 else if(action==='verify')await verifyArchive(file);
 else if(action==='restore')await restore(file,target);
 else throw Error('Use snapshot <source> or restore <archive> <new-file>');
}
