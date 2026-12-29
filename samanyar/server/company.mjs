import {existsSync,statfsSync,statSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {startCentral} from './demo.mjs';
import {snapshot} from './vault.mjs';
const config=JSON.parse(readFileSync(new URL('../company.json',import.meta.url),'utf8').replace(/^\uFEFF/,''));
for(const k of ['SAMANYAR_LAN_IP','SAMANYAR_NAME','SAMANYAR_CERT','SAMANYAR_KEY']){
 if(config[k])process.env[k]=config[k];
}
process.env.SAMANYAR_HTTPS='1';
execFileSync(process.execPath,[fileURLToPath(new URL('./lan.mjs',import.meta.url)),'--check'],{stdio:'inherit',windowsHide:true});
const file=join(homedir(),'.samanyar-projects-demo.sqlite');
const available=statfsSync(homedir());
const existing=existsSync(file);
if(available.bavail*available.bsize<Math.max(1024**3,existing?statSync(file).size*3:0))throw Error('Insufficient free space on the database volume');
for(const [port,host] of [[4310,'127.0.0.1'],[8443,process.env.SAMANYAR_LAN_IP]]){
 const check=createServer();check.listen(port,host);await once(check,'listening');await new Promise(r=>check.close(r));
}
if(!existing&&existsSync(join(homedir(),'Samanyar-workflow-accounts.txt')))throw Error('Account file exists without database. Verify restore and account.');
if(!existing&&!process.argv.includes('--new'))throw Error('No central database under this account. Restore first or explicitly use --new.');
if(process.argv.includes('--new')&&existing)throw Error('Existing database found. Use normal start.');
if(!process.argv.includes('--check')){
 if(existing)await snapshot(file);
 const api=await startCentral();
 try{await import('./lan.mjs')}catch(e){api.close();throw e}
}else console.log('Preflight OK. Database unchanged.');
