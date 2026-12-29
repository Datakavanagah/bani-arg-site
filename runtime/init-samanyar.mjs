import {existsSync,mkdirSync,writeFileSync,readFileSync,statSync} from 'node:fs';
import {dirname,isAbsolute,join,relative,sep} from 'node:path';
import {randomBytes,randomUUID,scryptSync} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {demo} from '../samanyar/server/demo.mjs';
export function initializeSamanyar(file,keyFile,credentialsFile){
 if(![file,keyFile,credentialsFile].every(isAbsolute))throw Error('absolute_private_paths_required');
 if(existsSync(file))return false;
 mkdirSync(dirname(file),{recursive:true,mode:0o700});mkdirSync(dirname(keyFile),{recursive:true,mode:0o700});mkdirSync(dirname(credentialsFile),{recursive:true,mode:0o700});
 if(existsSync(credentialsFile))throw Error('initial_credentials_already_exist');
 if(existsSync(keyFile)&&readFileSync(keyFile).length!==32)throw Error('invalid_backup_key');
 const password=randomBytes(24).toString('base64url'),username='baniarg-admin';
 // Reserve file names exclusively. Never overwrite an existing database or secret.
 if(!existsSync(keyFile))writeFileSync(keyFile,randomBytes(32),{flag:'wx',mode:0o600});
 writeFileSync(credentialsFile,'Samanyar initial administrator\nUsername: '+username+'\nPassword: '+password+'\nURL: https://bamarak.com/app/\nChange the initial password after sign-in. Keep this file private.\n',{flag:'wx',mode:0o600});
 writeFileSync(file,'',{flag:'wx',mode:0o600});
 const service=demo(file,{empty:true,production:true});service.server.emit('close');
 const db=new DatabaseSync(file);try{
  const salt=randomUUID();db.exec('BEGIN IMMEDIATE');
  db.prepare('INSERT INTO organizations VALUES(?,?)').run('baniarg','بانی ارگ مشاغل');
  db.prepare("INSERT INTO members(id,org,role,unit,active) VALUES(?,?,'ceo','مدیریت',1)").run(username,'baniarg');
  db.prepare('INSERT INTO credentials VALUES(?,?,?)').run(username,salt,scryptSync(password,salt,64));
  db.exec('COMMIT');
 }finally{db.close();}
 return true;
}
