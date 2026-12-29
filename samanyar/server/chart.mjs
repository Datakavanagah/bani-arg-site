import {can} from './organization.mjs';
import {digits} from '../src/finance.mjs';
const types=['person','vendor','customer','bank','project','other'];
const valid=s=>typeof s==='string'&&s.trim()&&s.length<=120;
const number=s=>typeof s==='string'&&/^\d{1,20}$/.test(s);
export function initChart(app,db){
 db.exec(`CREATE TABLE IF NOT EXISTS strict_chart(org TEXT PRIMARY KEY) STRICT;
 CREATE TABLE IF NOT EXISTS accounts(org TEXT,code TEXT,name TEXT,parent TEXT,level INTEGER,nature TEXT,policy TEXT,types TEXT,active INTEGER,PRIMARY KEY(org,code),UNIQUE(org,level,name)) STRICT;
 CREATE TABLE IF NOT EXISTS dimensions(org TEXT,code TEXT,name TEXT,kind TEXT,active INTEGER,PRIMARY KEY(org,code),UNIQUE(org,kind,name)) STRICT;
 CREATE TABLE IF NOT EXISTS account_links(org TEXT,label TEXT,code TEXT,detail TEXT,PRIMARY KEY(org,label)) STRICT;`);
 app.post('/api/chart',(req,res)=>{
 const u=res.locals.user,b=req.body,org=u.org;
 if(u.role!=='ceo'&&!(u.role==='unit_manager'&&u.deputies.includes('finance')&&can(u,'finance','approve')&&can(u,'finance','edit')))return res.sendStatus(403);
 const {nodes,details,links}=getChart(db,org);
 if(b.action==='activate'){
 if(!nodes.some(n=>n.level===3&&n.active))return res.sendStatus(400);
 db.prepare('INSERT OR IGNORE INTO strict_chart VALUES(?)').run(org);
 db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(org,u.id,'الزام کدینگ','فعال',Date.now());
 return res.sendStatus(204);
 }
 if(b.action==='seed'){
 if(nodes.length)return res.sendStatus(409);
 const insert=db.prepare("INSERT INTO accounts VALUES(?,?,?,?,?,?,'none','[]',1)");
 db.exec('BEGIN IMMEDIATE');
 try{
 for(const [code,name,nature,children] of [
 ['1','دارایی‌ها','debit',['موجودی کالا','دارایی ثابت','مساعده کارکنان','وام کارکنان','بانک','صندوق','حساب‌های دریافتنی','استهلاک انباشته','سپرده دریافتنی','کسور بیمه دریافتنی','پیش‌پرداخت پیمان','ارزش افزوده خرید','حساب‌های دریافتنی ارزی','موجودی ارز']],
 ['2','بدهی‌ها','credit',['حق بیمه پرداختنی','مالیات حقوق پرداختنی','سایر کسورات پرداختنی','حقوق پرداختنی','حساب‌های پرداختنی','سپرده پرداختنی','کسور بیمه پرداختنی','پیش‌دریافت پیمان','ارزش افزوده فروش','حساب‌های پرداختنی ارزی']],
 ['3','حقوق مالکانه','credit',['سرمایه','سود و زیان انباشته']],['4','درآمدها','credit',['فروش','درآمد پیمان','اضافات انبار','سود تسعیر ارز','سود فروش دارایی']],
 ['5','هزینه‌ها','debit',['هزینه حقوق و مزایا','هزینه بیمه کارفرما','هزینه مصرف کالا','هزینه استهلاک','زیان اسقاط','هزینه پیمان','بهای تمام‌شده فروش','کسری انبار','ضایعات تولید','انحراف قیمت خرید','سربار تولید','زیان تسعیر ارز','هزینه تعمیرات','زیان فروش دارایی']],
 ['9','واسط‌ها','both',['مزایای غیرنقدی تحویل‌شده','حساب واسط خزانه']]]){
 insert.run(org,code,name,'',1,nature);
 children.forEach((v,i)=>{
 const parent=code+String(i+1).padStart(2,'0'),normal=v==='استهلاک انباشته'?'credit':nature;
 insert.run(org,parent,'کل '+v,code,2,normal);
 insert.run(org,parent+'01',v,parent,3,normal);
 });
 }
 db.prepare("UPDATE accounts SET policy='optional',types=? WHERE org=? AND level=3 AND name IN ('حساب‌های پرداختنی','حساب‌های دریافتنی','بانک','حقوق پرداختنی')").run(JSON.stringify(types),org);
 db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(org,u.id,'الگوی کدینگ','ایجاد',Date.now());
 db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e}
 return res.sendStatus(204);
 }
 const code=typeof b.code==='string'?digits(b.code.trim()):'';
 if(!number(code))return res.sendStatus(400);
 const name=valid(b.name)?digits(b.name.trim()):'';
 const node=nodes.find(n=>n.code===code);
 let sql,args;
 if(b.action==='node'){
 const parent=nodes.find(n=>n.code===b.parent);
 if(!name||!['debit','credit','both'].includes(b.nature)||b.parent!==''&&(!parent?.active||parent.level===3||!code.startsWith(parent.code)))return res.sendStatus(400);
 const level=parent?parent.level+1:1;
 const policy=level===3?b.policy:'none';
 if(!['none','optional','required'].includes(policy))return res.sendStatus(400);
 const allowed=policy==='none'?[]:b.types;
 if(!Array.isArray(allowed)||!allowed.length&&policy!=='none'||allowed.some(t=>!types.includes(t)))return res.sendStatus(400);
 if(level===3&&links.some(l=>l.label===name&&l.code!==code))return res.sendStatus(409);
 sql='INSERT OR IGNORE INTO accounts VALUES(?,?,?,?,?,?,?,?,1)';
 args=[org,code,name,b.parent,level,b.nature,policy,JSON.stringify([...new Set(allowed)])];
 }else if(b.action==='detail'){
 if(!name||!types.includes(b.kind))return res.sendStatus(400);
 sql='INSERT OR IGNORE INTO dimensions VALUES(?,?,?,?,1)';args=[org,code,name,b.kind];
 }else if(b.action==='link'){
 if(!name||!match(nodes,details,code,b.detail)||nodes.some(n=>n.level===3&&n.name===name&&n.code!==code))return res.sendStatus(400);
 sql='INSERT OR IGNORE INTO account_links VALUES(?,?,?,?)';args=[org,name,code,b.detail];
 }else if(b.action==='toggle'){
 const dim=b.dimension===true;
 const current=dim?details.find(d=>d.code===code):node;
 if(!current)return res.sendStatus(404);
 if(!dim&&(current.active?nodes.some(n=>n.parent===code&&n.active):current.parent&&!nodes.some(n=>n.code===current.parent&&n.active)))return res.sendStatus(409);
 sql='UPDATE '+(dim?'dimensions':'accounts')+' SET active=? WHERE org=? AND code=? AND active=?';args=[+!current.active,org,code,b.active];
 }else return res.sendStatus(400);
 db.exec('BEGIN IMMEDIATE');
 try{
 if(!db.prepare(sql).run(...args).changes){db.exec('ROLLBACK');return res.sendStatus(409)}
 db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(org,u.id,'کدینگ · '+b.action,code+' '+name,Date.now());
 db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e}
 res.sendStatus(204);
 });
}
export function getChart(db,org){
 const read=table=>db.prepare('SELECT * FROM '+table+' WHERE org=? ORDER BY code').all(org);
 return {strict:!!db.prepare('SELECT 1 FROM strict_chart WHERE org=?').get(org),nodes:read('accounts').map(n=>({...n,types:JSON.parse(n.types)})),details:read('dimensions'),links:read('account_links')};
}
function match(nodes,details,code,detail){
 const n=nodes.find(n=>n.level===3&&n.code===code&&n.active);
 if(!n||typeof detail!=='string')return false;
 if(!detail)return n.policy!=='required';
 return n.policy!=='none'&&details.some(d=>d.active&&d.code===detail&&n.types.includes(d.kind));
}
export function bind(db,org,lines,auto=false){
 const {nodes,details,links,strict}=getChart(db,org);
 const output=[];
 for(const line of lines){
 const label=digits(line.account.trim());
 const link=links.find(l=>l.label===label);
 const code=line.code||link?.code||nodes.find(n=>n.name===label&&n.level===3)?.code;
 const detail=line.code?line.detail??'':link?.detail??'';
 if(!code){
 if(strict||line.detail)return;
 output.push({...line});continue;
 }
 if(!match(nodes,details,code,detail))return;
 const n=nodes.find(n=>n.code===code);
 if(line.code&&label!==n.name&&!auto)return;
 output.push({account:n.name,code,detail,debit:line.debit,credit:line.credit,...(auto?{sourceAccount:line.account}:{})});
 }
 return output;
}
