import {assetNames,period,due,depreciation} from '../src/assets.mjs';
import {allowedAsset,advanced,assetRequest,assetLines,replayAsset,monthEnd} from './assets.mjs';
import {valuation} from './valuation.mjs';
import {randomUUID} from 'node:crypto';
import {bind} from './chart.mjs';
import {closed} from './books.mjs';
import {can} from './organization.mjs';
const names={...assetNames,buy:'خرید',issue:'حواله مصرف',move:'انتقال انبار',assign:'تحویل اموال',depreciate:'استهلاک',retire:'اسقاط'};
const text=(v,n=100)=>typeof v==='string'&&v.trim()&&v.length<=n;
const integer=(n,max)=>Number.isSafeInteger(n)&&n>0&&n<=max;
export function supply(app,db,{store,eligible,audit,atomic}){
 db.exec(`CREATE TABLE IF NOT EXISTS supply_catalog(id TEXT PRIMARY KEY,org TEXT,kind TEXT,code TEXT,name TEXT,detail TEXT,minimum INTEGER,life INTEGER,UNIQUE(org,kind,code)) STRICT;
 CREATE TABLE IF NOT EXISTS supply_events(id TEXT PRIMARY KEY,org TEXT,request TEXT UNIQUE,actor TEXT,at INTEGER,receipt TEXT,details TEXT,UNIQUE(org,receipt)) STRICT;
 CREATE INDEX IF NOT EXISTS supply_org ON supply_events(org);`);
 const snapshot=org=>stockSnapshot(db,org);
 const members=org=>db.prepare('SELECT id,unit FROM members WHERE org=? AND active=1').all(org);
 const requests=org=>db.prepare("SELECT id,payload FROM correspondence WHERE org=? AND json_extract(payload,'$.supply') IS NOT NULL ORDER BY rowid DESC").all(org).map(x=>JSON.parse(x.payload));
 function approval(u){
   const org=u.org;
   const node=db.prepare('SELECT id FROM org_nodes WHERE org=? AND name=?').get(org,u.unit);
   const local={target:'own',node:node?.id,label:'تأیید مدیر واحد',days:2};
   const ceo={target:'ceo',label:'تأیید مدیرعامل',days:2};
   const steps=[...(node&&eligible(org,local,u.id)?[local]:[]),...(eligible(org,ceo,u.id)?[ceo]:[])];
   const alternatives=steps.length||u.role!=='ceo'?[]:db.prepare("SELECT id,unit FROM members WHERE org=? AND active=1 AND role='unit_manager'").all(org)
    .filter(p=>eligible(org,{target:'person',person:p.id},u.id));
   return {steps,alternatives};
 }
 const enabled=u=>u.role!=='viewer'&&can(u,'supply','read');
 app.get('/api/supply',(req,res)=>{
 const u=res.locals.user;if(!enabled(u))return res.sendStatus(403);
 const {catalog,lots,events}=snapshot(u.org);
 const manage=can(u,'supply','edit'),execute=can(u,'supply','approve'),staff=manage||execute;
 const orders=requests(u.org).filter(f=>staff||f.author===u.id).map(f=>({id:f.id,title:f.title,state:f.state,author:f.author,number:f.number,...f.supply,receipt:events.find(e=>e.request===f.id)?.receipt}));
 const journals=staff&&u.deputies.includes('finance')&&can(u,'finance','read')?Object.fromEntries(db.prepare("SELECT origin,id FROM operations WHERE org=? AND json_extract(fields,'$.sourceKind')='supply'").all(u.org).map(r=>[r.origin,r.id])):{};
 const {steps,alternatives}=approval(u);
 res.json({needsApprover:!steps.length,alternatives,journals,assetApprove:allowedAsset(u),month:period(Date.now()),catalog:staff?catalog:catalog.map(c=>({...c,detail:''})),lots:staff?lots:[],events:staff?events.reverse():[],orders,people:staff?members(u.org):[],manage,execute,create:can(u,'supply','create')&&can(u,'inbox','create')});
 });
 app.post('/api/supply',(req,res)=>{
 const u=res.locals.user,b=req.body,org=u.org;
 if(!enabled(u))return res.sendStatus(403);
 if(b.action==='catalog'){
 if(!can(u,'supply','edit'))return res.sendStatus(403);
 const {kind,code,name,detail,minimum,life}=b;
 if(!['vendor','warehouse','stock','asset'].includes(kind)||!text(code,40)||!text(name)||typeof detail!=='string'||detail.length>200||kind==='stock'&&minimum!==0&&!integer(minimum,1e7)||kind==='asset'&&!integer(life,1200))return res.sendStatus(400);
 if(db.prepare('SELECT 1 FROM supply_catalog WHERE org=? AND kind=? AND code=?').get(org,kind,code.trim()))return res.sendStatus(409);
 atomic(()=>{db.prepare('INSERT INTO supply_catalog VALUES(?,?,?,?,?,?,?,?)').run(randomUUID(),org,kind,code.trim(),name.trim(),detail,kind==='stock'?minimum:0,kind==='asset'?life:0);audit(u,'تعریف کالا و تدارکات',code.trim())});
 return res.sendStatus(204);
 }
 const {catalog,lots,events,price}=snapshot(org);
 const find=(id,...kinds)=>catalog.find(c=>c.id===id&&kinds.includes(c.kind));
 const available=d=>{
 if(d.type==='buy')return !d.tag||!lots.some(l=>l.tag===d.tag);
 if(d.type==='batch')return d.items.every(x=>lots.some(l=>l.id===x.lot&&l.version===x.version&&due(l,d.ref)&&depreciation(l)===x.amount));
 const l=lots.find(l=>l.id===d.lot);
 if(d.type==='depreciate'&&(!l||!due(l,d.ref)||d.ref>period(Date.now())||!l.ref&&d.ref<period(l.acquired)||d.amount!==depreciation(l)))return false;
 return l&&l.qty>0&&l.version===d.version&&(d.type!=='issue'||price(l,d.qty)===d.amount)&&(d.type!=='assign'||members(org).some(m=>m.id===d.owner));
 };
 if(b.action==='execute'){
 if(!can(u,'supply','approve'))return res.sendStatus(403);
 const f=requests(org).find(x=>x.id===b.request);
 if(!f)return res.sendStatus(404);
 if(!text(b.receipt,80))return res.sendStatus(400);
 const d=f.supply,receipt=b.receipt.trim();
 if(advanced.includes(d.type)&&!allowedAsset(u))return res.sendStatus(403);
 if(f.state!=='approved'||events.some(e=>e.request===f.id||e.receipt===receipt)||!available(d))return res.sendStatus(409);
 const at=Date.now(),id=randomUUID();
 const lines=[];
 const line=(account,debit,credit)=>{if(debit||credit)lines.push({account,debit,credit})};
 if(d.type==='buy'){
 line(d.life?'دارایی ثابت':'موجودی کالا',d.amount,0);
 line('بستانکاران · '+find(d.vendor,'vendor').code,0,d.amount);
 }else if(d.type==='issue'){
 line('هزینه مصرف کالا',d.amount,0);line('موجودی کالا',0,d.amount);
 }else if(d.type==='depreciate'){
 line('هزینه استهلاک',d.amount,0);line('استهلاک انباشته',0,d.amount);
 }else if(d.type==='retire'){
 line('زیان اسقاط',d.amount,0);line('استهلاک انباشته',d.price-d.amount,0);line('دارایی ثابت',0,d.price);
 }
 assetLines(d,line);
 const coded=bind(db,org,lines,true);
 if(!coded)return res.sendStatus(424);
 const monthly=d.type==='batch'||d.type==='depreciate';
 const effective=monthly&&period(at)!==d.ref?monthEnd(d.ref):at;
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(effective);
 if((lines.length||d.type==='batch'||d.type==='depreciate')&&(closed(db,org,at)||closed(db,org,effective)))return res.sendStatus(423);
 if(monthly){
 const first=db.prepare('SELECT min(start) AS start FROM fiscal_years WHERE org=?').get(org).start;
 if(first&&day<first)return res.sendStatus(409);
 }
 atomic(()=>{
 db.prepare('INSERT INTO supply_events VALUES(?,?,?,?,?,?,?)').run(id,org,f.id,u.id,at,receipt,JSON.stringify(d));
 if(lines.length){
 const fields={party:lines[0].account,ref:lines.at(-1).account,amount:lines.reduce((s,l)=>s+l.debit,0)/1e6,lines:coded,source:id,sourceKind:'supply'};
 if(effective!==at)fields.assetDate=day;
 db.prepare("INSERT INTO operations(id,org,deputy,kind,title,deadline,author,fields,step,version,history,project,origin) VALUES(?,?,'finance','accounting',?,?,?,?,2,1,?,'',?)").run(randomUUID(),org,'سند انبار · '+names[d.type]+' · '+receipt+' · '+f.number,day,u.id,JSON.stringify(fields),JSON.stringify([{actor:u.id,at,step:2,note:f.title}]),id);
 }
 audit(u,'اجرای '+names[d.type],receipt);
 });
 return res.sendStatus(204);
 }
 if(!can(u,'supply','create')||!can(u,'inbox','create'))return res.sendStatus(403);
 if(!Object.hasOwn(names,b.type)||!text(b.note,500))return res.sendStatus(400);
 const d={type:b.type},fields=[],answers=[];
 const add=(label,value)=>{fields.push({label,type:'text'});answers.push(String(value))};
 if(b.type==='buy'){
 const item=find(b.item,'stock','asset'),vendor=find(b.vendor,'vendor'),warehouse=find(b.warehouse,'warehouse');
 if(!item||!vendor||!warehouse||!integer(b.qty,1e7)||!integer(b.price,1e11)||b.qty*b.price>1e14||item.life&&(b.qty!==1||!text(b.tag,50)||b.price<item.life))return res.sendStatus(400);
 Object.assign(d,{item:item.id,vendor:vendor.id,warehouse:warehouse.id,qty:b.qty,price:b.price,amount:b.qty*b.price,life:item.life,tag:item.life?b.tag.trim():''});
 if(!available(d))return res.sendStatus(409);
 add('تأمین‌کننده',vendor.code+' · '+vendor.name);add('تعداد',d.qty);add('فی',d.price);
 }else{
 if(!can(u,'supply','edit')&&!can(u,'supply','approve'))return res.sendStatus(403);
 const l=lots.find(l=>l.id===b.lot&&l.qty>0);
 if(!l)return res.sendStatus(409);
 Object.assign(d,{item:l.item,warehouse:l.warehouse,lot:l.id,price:l.price,tag:l.tag,qty:l.qty,version:l.version,amount:0});
 add('رسید مبنا',events.find(e=>e.id===l.id).receipt);
 if(b.type==='move'){
 const to=find(b.to,'warehouse');if(!to||to.id===l.warehouse)return res.sendStatus(400);
 d.to=to.id;add('مقصد کل محموله',to.name);
 }else if(b.type==='issue'){
 if(l.life||!integer(b.qty,l.qty))return res.sendStatus(400);
 d.qty=b.qty;d.amount=price(l,b.qty);add('تعداد',b.qty);
 }else{
 if(!l.life)return res.sendStatus(400);
 if(advanced.includes(b.type)){
 if(!assetRequest(b,d,l,lots,add))return res.sendStatus(400);
 }else if(b.type==='assign'){
 if(!members(org).some(m=>m.id===b.owner))return res.sendStatus(400);
 d.owner=b.owner;add('تحویل‌گیرنده',b.owner);
 }else if(b.type==='depreciate'){
 if(l.months>=l.life||typeof b.ref!=='string'||!/^14\d{2}\/(0[1-9]|1[0-2])$/.test(b.ref)||b.ref<=l.ref)return res.sendStatus(400);
 if(!due(l,b.ref)||b.ref>period(Date.now())||!l.ref&&b.ref<period(l.acquired))return res.sendStatus(400);
 d.ref=b.ref;d.amount=depreciation(l);add('دوره',d.ref);
 }else d.amount=l.book;
 }
 }
 const item=find(d.item,'stock','asset');
 add('انبار',find(d.warehouse,'warehouse').name);add('کد',item.code);if(d.tag)add('پلاک',d.tag);
 const {steps,alternatives}=approval(u);
 if(b.type==='buy'&&!steps.length&&alternatives.some(p=>p.id===b.approver))steps.push({target:'person',person:b.approver,label:'تأیید مستقل خرید',days:2});
 if(!steps.length)return res.sendStatus(422);
 const f={id:randomUUID(),supply:d,author:u.id,unit:u.unit,organization:u.name,title:names[d.type]+' · '+item.name,body:b.note,party:u.unit,priority:'عادی',value:d.amount,form:'supply',formVersion:1,category:'درخواست',name:'انبار و تدارکات',fields,answers,steps,state:'waiting',index:0,log:[]};
 store(u,f,'ثبت','');res.status(201).json({id:f.id});
 });
}
export function stockSnapshot(db,org){
 const catalog=db.prepare('SELECT * FROM supply_catalog WHERE org=? ORDER BY name').all(org);
 const events=db.prepare('SELECT rowid AS seq,* FROM supply_events WHERE org=? ORDER BY rowid').all(org).map(e=>({...e,...JSON.parse(e.details),details:undefined}));
 const lots=new Map();
 for(const e of events){
 if(e.type==='batch'){for(const x of e.items){const a=lots.get(x.lot);a.version++;a.months++;a.book-=x.amount;a.ref=e.ref}continue}
 if(['buy','output','surplus'].includes(e.type))lots.set(e.id,{acquired:e.at,value:e.amount,id:e.id,item:e.item,warehouse:e.warehouse,qty:e.qty,price:e.price,tag:e.tag,life:e.life,owner:'',months:0,book:e.price,ref:'',version:1});
 else{
 const l=lots.get(e.lot);
 l.version++;replayAsset(l,e);
 if(['issue','sale','purchaseReturn','consume','shortage'].includes(e.type)){l.qty-=e.qty;l.value-=e.amount} if(e.type==='saleReturn'){l.qty+=e.qty;l.value+=e.amount}
 if(e.type==='move')l.warehouse=e.to;
 if(e.type==='assign')l.owner=e.owner;
 if(e.type==='depreciate'){l.months++;l.book-=e.amount;l.ref=e.ref}
 if(e.type==='retire'){l.qty=0;l.book=0}
 }
 }
 const list=[...lots.values()];return {catalog,events,lots:list,...valuation(db,org,events,list)};
 }
