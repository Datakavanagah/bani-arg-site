import {digits} from '../src/finance.mjs';
function national(s){
 if(!/^\d{10}$/.test(s)||new Set(s).size===1)return false;
 const n=[...s.slice(0,9)].reduce((v,x,i)=>v+Number(x)*(10-i),0)%11;
 return Number(s[9])===(n<2?n:11-n);
}
export function registerExports(app,db){
 db.exec(`CREATE TABLE IF NOT EXISTS export_identity(
 org TEXT NOT NULL,party TEXT NOT NULL,national TEXT NOT NULL,insurance TEXT,actor TEXT NOT NULL,
 PRIMARY KEY(org,party),UNIQUE(org,national),UNIQUE(org,insurance)) STRICT;
 CREATE TABLE IF NOT EXISTS export_mapping(
 org TEXT NOT NULL,kind TEXT NOT NULL,layout TEXT NOT NULL,actor TEXT NOT NULL,PRIMARY KEY(org,kind)) STRICT;`);
 app.use('/api/pay-files',(req,res,next)=>{
   const u=res.locals.user;
   if(!u.deputies.includes('finance')||!['ceo','unit_manager'].includes(u.role))return res.sendStatus(403);
   if(req.get('X-Account')!==u.id)return res.sendStatus(401);
   next();
 });
 app.get('/api/pay-files/:year/:month',(req,res)=>{
   const u=res.locals.user,period=req.params.year+'/'+req.params.month;
   if(!/^1405\/(0[1-9]|1[012])$/.test(period))return res.sendStatus(400);
   const rows=db.prepare("SELECT fields,step FROM operations WHERE org=? AND kind='payroll' AND step>=0 AND json_extract(fields,'$.ref')=? ORDER BY json_extract(fields,'$.party')").all(u.org,period);
   const identity=db.prepare('SELECT national,insurance FROM export_identity WHERE org=? AND party=?');
   const staff=rows.map(({fields,step})=>{
     const {party,pay,result}=JSON.parse(fields);
     const f=identity.get(u.org,party);
     if(step!==2||!pay||!result)return {party,blocked:true,...f};
     const {gross,earned,benefits,insurance,company,extra,net,tax,deductions,insured}=result;
     const {worked,base,food,housing,family,seniority,bonus,other,eid,noncash}=pay;
     return {party,...f,worked,base,gross,earned,benefits,premium:insurance,company,extra,net,tax,deductions,insured,food,housing,family,seniority,bonus,other,eid:eid??0,noncash:noncash??0};
   });
   const layouts=Object.fromEntries(db.prepare('SELECT kind,layout FROM export_mapping WHERE org=?').all(u.org).map(x=>[x.kind,JSON.parse(x.layout)]));
   res.json({staff,layouts});
 });
 app.post('/api/pay-files/identity',(req,res)=>{
   const u=res.locals.user,{party}=req.body;
   if(typeof party!=='string'||typeof req.body.national!=='string'||typeof req.body.insurance!=='string')return res.sendStatus(400);
   const id=digits(req.body.national.trim()),insurance=digits(req.body.insurance.trim())||null;
   if(!national(id)||(insurance&&!/^\d{8,10}$/.test(insurance)))return res.sendStatus(400);
   if(!db.prepare("SELECT 1 FROM operations WHERE org=? AND kind='payroll' AND json_extract(fields,'$.party')=?").get(u.org,party))return res.sendStatus(404);
   try{
    db.prepare(`INSERT INTO export_identity VALUES (?,?,?,?,?) ON CONFLICT(org,party) DO UPDATE SET national=excluded.national,insurance=excluded.insurance,actor=excluded.actor`).run(u.org,party,id,insurance,u.id);
   }catch(e){if(e.errcode===2067)return res.sendStatus(409);throw e}
   res.sendStatus(204);
 });
 app.post('/api/pay-files/layout',(req,res)=>{
   const u=res.locals.user,{kind,layout}=req.body;
   if(!['tax','sso'].includes(kind)||!Array.isArray(layout)||layout.length!==2||layout.some(x=>
    !x||typeof x.signature!=='string'||!/^[-a-zA-Z0-9_:,.]{1,2500}$/.test(x.signature)||!Array.isArray(x.mapping)||x.mapping.length>250||
    x.mapping.some(k=>typeof k!=='string'||!/^\w{1,32}$/.test(k))))return res.sendStatus(400);
   db.prepare('INSERT OR REPLACE INTO export_mapping VALUES(?,?,?,?)').run(u.org,kind,JSON.stringify(layout),u.id);
   res.sendStatus(204);
 });
}
