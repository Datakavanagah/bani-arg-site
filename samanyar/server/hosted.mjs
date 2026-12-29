import {existsSync,statSync,accessSync} from 'node:fs';
import {isAbsolute} from 'node:path';
import {DatabaseSync} from 'node:sqlite';

import {demo} from './demo.mjs';
import {localBridge} from './connect.mjs';

const file=process.env.SAMANYAR_DATABASE||'';
if(!isAbsolute(file)||!existsSync(file)||!statSync(file).isFile())throw Error('Restore the approved central database to a persistent absolute path before startup.');
const port=Number(process.env.PORT||4310);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('PORT must be 1024-65535');
accessSync(new URL('../dist/index.html',import.meta.url));
const db=new DatabaseSync(file,{readOnly:true});
try{
 if(!db.prepare("SELECT 1 FROM members m JOIN credentials c ON m.id=c.member WHERE m.role='ceo' AND m.active=1").get())throw Error('No active administrator in this database');
 if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Database check failed');
}finally{db.close()}
const {server}=demo(file,{hosted:true,empty:true,automatic:true,bridge:localBridge()});
server.listen(port,'127.0.0.1',()=>console.log('Samanyar behind local HTTPS proxy on port '+port));
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{server.close();server.closeAllConnections()});
