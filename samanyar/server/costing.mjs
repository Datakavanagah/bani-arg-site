import {randomUUID} from 'node:crypto';
import {can} from './organization.mjs';
import {closed} from './books.mjs';
import {bind} from './chart.mjs';
const text=v=>typeof v==='string'&&v.trim()&&v.length<=100;
const money=v=>Number.isSafeInteger(v)&&v>=0&&v<=1e12;
const date=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const day=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(t);
const permitted=u=>u.role!=='viewer'&&u.deputies.includes('finance')&&can(u,'finance','read')&&u.sections.includes('projects');
const manager=u=>['ceo','unit_manager'].includes(u.role)&&can(u,'finance','approve');
const defaults={'هزینه تعمیرات':'cost','سود فروش دارایی':'income','زیان فروش دارایی':'cost','سود تسعیر ارز':'income','زیان تسعیر ارز':'cost','فروش':'income','درآمد پیمان':'income','هزینه پیمان':'cost','بهای تمام‌شده فروش':'cost','هزینه حقوق و مزایا':'cost','هزینه بیمه کارفرما':'cost','هزینه مصرف کالا':'cost','هزینه استهلاک':'cost','زیان اسقاط':'cost','کسری انبار':'cost','ضایعات تولید':'cost','سربار تولید':'cost','اضافات انبار':'income','انحراف قیمت خرید':'cost'};
function accounts(db,org){
 return Object.fromEntries([...Object.entries(defaults),...load(db,org,'classification').map(r=>[r.account,r.side])]);
}
function lines(row){
 const f=row.fields,value=Math.round(f.amount*1e6);
 return f.lines??[{account:f.party,debit:value,credit:0},{account:f.ref,debit:0,credit:value}];
}
const load=(db,org,kind)=>db.prepare('SELECT * FROM project_book WHERE org=? AND kind=? ORDER BY rowid DESC').all(org,kind).map(r=>({...JSON.parse(r.payload),id:r.id,state:r.state}));
export function costingData(db,u,records){
 if(!permitted(u))return;
 const read=k=>load(db,u.org,k);
 const journals=new Map(records.filter(r=>r.deputy==='finance'&&r.kind==='accounting'&&r.step===2).map(r=>[r.id,r]));
 const allocations=read('share').filter(a=>journals.has(a.journal));
 const activity=[];
 for(const a of allocations){
 if(a.state!=='posted')continue;
 const r=journals.get(a.journal),l=lines(r)[a.index];
 const factor=(a.side==='income'?l.credit-l.debit:l.debit-l.credit)<0?-1:1;
 for(const p of a.parts)activity.push({...p,amount:factor*p.amount,side:a.side,date:r.fields.assetDate||r.fields.fxDate||day(r.history.find(h=>h.step===2).at),journal:r.id,title:r.title,account:l.account});
 }
 return {classes:accounts(db,u.org),centers:read('center'),contracts:read('contract'),claims:read('claim'),allocations,activity,approve:manager(u),create:can(u,'finance','create')};
}
export function costing(app,db){
 db.exec(`CREATE TABLE IF NOT EXISTS project_book(id TEXT PRIMARY KEY,org TEXT,kind TEXT,state TEXT,payload TEXT) STRICT;
 CREATE INDEX IF NOT EXISTS project_scope ON project_book(org,kind);`);
 app.post('/api/costing',(req,res)=>{
 const u=res.locals.user,b=req.body,org=u.org,at=Date.now();
 if(!permitted(u))return res.sendStatus(403);
 const read=k=>load(db,org,k);
 const center=id=>read('center').find(c=>c.id===id);
 const project=id=>text(id)&&db.prepare('SELECT 1 FROM projects WHERE org=? AND id=?').get(org,id);
 const save=(kind,state,data,id=randomUUID())=>{
 db.prepare('INSERT INTO project_book VALUES(?,?,?,?,?)').run(id,org,kind,state,JSON.stringify({...data,by:u.id,at}));
 return id;
 };
 function commit(label,fn){
 let id;
 db.exec('BEGIN IMMEDIATE');
 try{
 id=fn();
 db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(org,u.id,label,id,at);
 db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e}
 return res.status(201).json({id});
 }
 function journal(id){
 if(!text(id))return;
 const r=db.prepare("SELECT * FROM operations WHERE org=? AND id=? AND deputy='finance' AND kind='accounting' AND step=2").get(org,id);
 if(!r)return;
 r.fields=JSON.parse(r.fields);r.history=JSON.parse(r.history);
 if(r.fields.fiscal||r.fields.sourceKind==='audit'&&!r.fields.replacement||db.prepare("SELECT 1 FROM audit_cases WHERE org=? AND json_extract(data,'$.target')=? AND json_extract(data,'$.state')!='rejected'").get(org,id))return;
 if(['payroll','industrial'].includes(r.fields.sourceKind)&&(!can(u,'payroll','read')||!['ceo','unit_manager'].includes(u.role)))return;
 return r;
 }
 if(b.action==='classify'){
 if(!manager(u))return res.sendStatus(403);
 const r=journal(b.journal);
 if(!r||!Number.isInteger(b.index)||!lines(r)[b.index]||!['income','cost','exclude'].includes(b.side))return res.sendStatus(400);
 const account=lines(r)[b.index].account;
 if(Object.hasOwn(accounts(db,org),account))return res.sendStatus(409);
 return commit('طبقه‌بندی حساب پروژه',()=>save('classification','posted',{account,side:b.side}));
 }
 if(b.action==='center'){
 if(!manager(u))return res.sendStatus(403);
 if(!text(b.code)||!text(b.name)||b.parent!==''&&!center(b.parent))return res.sendStatus(400);
 if(read('center').some(c=>c.code===b.code.trim()||c.name===b.name.trim()))return res.sendStatus(409);
 return commit('مرکز هزینه',()=>save('center','active',{name:b.name.trim(),code:b.code.trim(),parent:b.parent}));
 }
 if(['contract','claim','share'].includes(b.action)&&!can(u,'finance','create'))return res.sendStatus(403);
 if(b.action==='contract'){
 const {code,party,title,side,start,end,limit}=b;
 if(![code,party,title].every(text)||!project(b.project)||!center(b.center)||!['income','cost'].includes(side)||!date(start)||!date(end)||start>end||!money(limit)||!limit)return res.sendStatus(400);
 if(read('contract').some(c=>c.code===code.trim()))return res.sendStatus(409);
 return commit('ثبت پیمان',()=>save('contract','draft',{code:code.trim(),party,title,side,start,end,limit,center:b.center,project:b.project}));
 }
 if(b.action==='claim'){
 const c=read('contract').find(c=>c.id===b.contract&&c.state==='posted');
 const {serial,work,adjust,retention,advance,insurance,tax,until}=b;
 if(!c||!text(serial)||!date(until)||until<c.start||until>c.end||![work,retention,advance,insurance,tax].every(money)||!money(Math.abs(adjust))||!Number.isSafeInteger(adjust)||!work)return res.sendStatus(400);
 const gross=work+adjust,net=gross+tax-retention-advance-insurance;
 if(!money(gross)||!gross||!money(net)||retention+advance+insurance>gross)return res.sendStatus(400);
 const prior=read('claim').filter(r=>r.contract===c.id&&r.state!=='rejected');
 if(prior.some(r=>r.serial===serial.trim()||r.until>=until||r.state==='draft')||gross+prior.reduce((a,r)=>a+r.gross,0)>c.limit)return res.sendStatus(409);
 return commit('ثبت صورت‌وضعیت',()=>save('claim','draft',{contract:c.id,serial:serial.trim(),until,work,adjust,retention,advance,insurance,tax,gross,net}));
 }
 if(b.action==='share'){
 const {index,parts,side}=b,r=journal(b.journal);
 if(!r)return res.sendStatus(404);
 if(r.fields.sourceKind==='claim'||!Number.isInteger(index)||!lines(r)[index]||!['income','cost','overhead'].includes(side)||!Array.isArray(parts)||!parts.length||parts.length>30)return res.sendStatus(400);
 if(read('share').some(a=>a.journal===r.id&&a.index===index&&a.state!=='rejected'))return res.sendStatus(409);
 const l=lines(r)[index];
 if(r.fields.sourceKind==='industrial'&&l.credit)return res.sendStatus(409);
 const absorbed=db.prepare("SELECT data FROM industrial WHERE org=? AND kind='order'").all(org).flatMap(x=>JSON.parse(x.data).allocations||[]).filter(a=>a.journal===r.id&&a.index===index).reduce((n,a)=>n+a.amount,0);
 const total=(l.debit||l.credit)-absorbed;
 if(total<=0)return res.sendStatus(409);
 if(accounts(db,org)[l.account]!== (side==='income'?'income':'cost'))return res.sendStatus(400);
 if(parts.some(p=>!p||!project(p.project)||!center(p.center)||!Number.isInteger(p.weight)||p.weight<=0||p.weight>1000000)||new Set(parts.map(p=>p.project+':'+p.center)).size!==parts.length)return res.sendStatus(400);
 const sum=parts.reduce((n,p)=>n+p.weight,0);
 let cumulative=0,used=0;
 const split=parts.map(({project,center,weight})=>{
 cumulative+=weight;
 const target=Number(BigInt(total)*BigInt(cumulative)/BigInt(sum));
 const amount=target-used;used=target;
 return {project,center,weight,amount};
 });
 if(split.some(p=>!p.amount))return res.sendStatus(400);
 return commit('پیشنهاد تسهیم',()=>save('share','draft',{journal:r.id,index,side,parts:split}));
 }
 if(!manager(u))return res.sendStatus(403);
 if(!['approve','reject'].includes(b.action)||!['contract','share','claim'].includes(b.kind))return res.sendStatus(400);
 const d=read(b.kind).find(r=>r.id===b.id);
 if(!d)return res.sendStatus(404);
 if(d.state!=='draft')return res.sendStatus(409);
 const approve=b.action==='approve';
 if(b.kind==='share'){
 const r=journal(d.journal);if(!r)return res.sendStatus(404);
 if(approve&&closed(db,org,r.fields.assetDate?Date.parse(r.fields.assetDate):r.fields.fxDate?Date.parse(r.fields.fxDate):r.history.find(h=>h.step===2).at))return res.sendStatus(423);
 }
 let post;
 if(b.kind==='claim'&&approve){
 if(closed(db,org,at))return res.sendStatus(423);
 const c=read('contract').find(c=>c.id===d.contract),income=c.side==='income';
 const raw=[];
 const add=(account,v)=>{if(v)raw.push({account,debit:Math.max(v,0),credit:Math.max(-v,0)})};
 add(income?'درآمد پیمان':'هزینه پیمان',income?-d.gross:d.gross);
 add(income?'حساب‌های دریافتنی':'حساب‌های پرداختنی',income?d.net:-d.net);
 add(income?'سپرده دریافتنی':'سپرده پرداختنی',income?d.retention:-d.retention);
 add(income?'کسور بیمه دریافتنی':'کسور بیمه پرداختنی',income?d.insurance:-d.insurance);
 add(income?'پیش‌دریافت پیمان':'پیش‌پرداخت پیمان',income?d.advance:-d.advance);
 add(income?'ارزش افزوده فروش':'ارزش افزوده خرید',income?-d.tax:d.tax);
 const coded=bind(db,org,raw,true);
 if(!coded)return res.sendStatus(424);
 if(coded.reduce((n,l)=>n+l.debit-l.credit,0)!==0)return res.sendStatus(400);
 const id=randomUUID();
 const fields={party:coded.find(l=>l.debit).account,ref:coded.find(l=>l.credit).account,amount:(d.gross+d.tax)/1e6,lines:coded,source:d.id,sourceKind:'claim',contract:c.code};
 post=()=>{
 d.journal=id;
 db.prepare("INSERT INTO operations(id,org,deputy,kind,title,deadline,author,fields,step,version,history,project,origin) VALUES(?,?,'finance','accounting',?,?,?,?,2,1,?,?,?)").run(id,org,'پیمان '+c.code+' · صورت‌وضعیت '+d.serial,day(at),u.id,JSON.stringify(fields),JSON.stringify([{step:2,actor:u.id,at,note:c.party}]),c.project,d.id);
 save('share','posted',{journal:id,index:0,side:c.side,parts:[{center:c.center,project:c.project,amount:d.gross,weight:1}]});
 };
 }
 return commit(approve?'تصویب پروژه‌ای':'رد پروژه‌ای',()=>{
 if(post)post();
 db.prepare('UPDATE project_book SET state=?,payload=? WHERE id=? AND org=?').run(approve?'posted':'rejected',JSON.stringify({...d,reviewer:u.id,reviewed:at}),d.id,org);
 return d.id;
 });
 });
}
