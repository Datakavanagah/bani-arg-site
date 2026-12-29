export function closed(db,org,at){
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(at);
 return !!db.prepare('SELECT 1 FROM fiscal_years WHERE org=? AND start<=? AND finish>=? AND locked=1').get(org,day,day)||!!db.prepare('SELECT 1 FROM book_locks WHERE org=? AND start<=? AND finish>=? AND active=1').get(org,day,day);
}
import {fiscal} from './fiscal.mjs';
import {initChart,getChart} from './chart.mjs';
export function books(app,db){
 initChart(app,db);
 fiscal(app,db);
 db.exec(`CREATE TABLE IF NOT EXISTS chart(org TEXT,code TEXT,name TEXT,parent TEXT,PRIMARY KEY(org,code),UNIQUE(org,name)) STRICT;
 CREATE TABLE IF NOT EXISTS book_locks(org TEXT,start TEXT,finish TEXT,active INTEGER,PRIMARY KEY(org,start,finish)) STRICT;`);
 app.post('/api/books',(req,res)=>{
 const u=res.locals.user,b=req.body;
 if(u.role!=='ceo')return res.sendStatus(403);
 const {code,name,parent,start,finish}=b;
 const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 let q,args;
 if(b.action==='account'){
 if(typeof code!=='string'||!/^\d{1,20}$/.test(code)||typeof name!=='string'||!name.trim()||name.length>120||typeof parent!=='string')return res.sendStatus(400);
 if(parent&&(!code.startsWith(parent)||!db.prepare('SELECT 1 FROM chart WHERE org=? AND code=?').get(u.org,parent)))return res.sendStatus(400);
 q='INSERT OR IGNORE INTO chart VALUES(?,?,?,?)';args=[u.org,code,name.trim(),parent];
 }else{
 if(!valid(start)||!valid(finish)||finish<start||!['close','open'].includes(b.action))return res.sendStatus(400);
 if(b.action==='close'){
 if(db.prepare('SELECT 1 FROM book_locks WHERE org=? AND active=1 AND start<=? AND finish>=?').get(u.org,finish,start))return res.sendStatus(409);
 q='INSERT OR REPLACE INTO book_locks VALUES(?,?,?,1)';
 }else q='UPDATE book_locks SET active=0 WHERE org=? AND start=? AND finish=? AND active=1';
 args=[u.org,start,finish];
 }
 db.exec('BEGIN IMMEDIATE');
 try{
 if(!db.prepare(q).run(...args).changes){db.exec('ROLLBACK');return res.sendStatus(409)}
 db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(u.org,u.id,'دفاتر · '+b.action,args.slice(1).join(' '),Date.now());
 db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e}
 res.sendStatus(204);
 });
}
export function settings(db,org){
 return {...getChart(db,org),chart:db.prepare('SELECT code,name,parent FROM chart WHERE org=? ORDER BY code').all(org),locks:db.prepare('SELECT start,finish FROM book_locks WHERE org=? AND active=1 ORDER BY start').all(org)};
}
