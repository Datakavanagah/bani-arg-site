import {regimes} from '../src/tax1405.mjs';
import {digits} from '../src/finance.mjs';
const valid=s=>typeof s==='string'&&s.trim()&&s.length<=120;
const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12;
export function cases(db,org,party){
 const list=db.prepare('SELECT * FROM tax_cases WHERE org=? AND year=1405 AND (? IS NULL OR party=?) ORDER BY id').all(org,party??null,party??null);
 return list.map(r=>({...JSON.parse(r.payload),id:r.id,party:r.party,actor:r.actor,at:r.at}));
}
export function sources(events){
 const revoked=new Set(events.filter(e=>e.type==='void').map(e=>e.target));
 return events.filter(e=>e.type==='income'&&!revoked.has(e.id));
}
export function taxCases(app,db,paid){
 db.exec(`CREATE TABLE IF NOT EXISTS tax_cases(id INTEGER PRIMARY KEY,org TEXT NOT NULL,party TEXT NOT NULL,year INTEGER NOT NULL,actor TEXT NOT NULL,at INTEGER NOT NULL,payload TEXT NOT NULL) STRICT;
 CREATE INDEX IF NOT EXISTS tax_person ON tax_cases(org,party,year);`);
 app.post('/api/tax-cases',(req,res)=>{
   const u=res.locals.user;
   if(!u.deputies.includes('finance')||!['ceo','unit_manager'].includes(u.role))return res.sendStatus(403);
   const {party,type,reference}=req.body;
   if(!valid(party)||!valid(reference))return res.sendStatus(400);
   const own=paid(db,u.org,party);
   if(!own.length&&!db.prepare("SELECT 1 FROM operations WHERE org=? AND kind='payroll' AND step IN(0,1) AND json_extract(fields,'$.party')=? AND json_extract(fields,'$.ref') LIKE '1405/%'").get(u.org,party))return res.sendStatus(404);
   const events=cases(db,u.org,party),active=sources(events);
   const payload={type,reference:reference.trim()};
   const refunds=events.filter(e=>e.type==='refund');
   const last=refunds.at(-1);
   const inProgress=last&&['prepared','submitted','approved'].includes(last.stage);
   if(type==='income'){
     if(inProgress)return res.sendStatus(409);
     const {employer,ref,gross,insurance,tax,eid,noncash,additional,regime}=req.body;
     if(!valid(employer)||!valid(ref)||!/^1405\/(0[1-9]|1[0-2])$/.test(ref)||typeof regime!=='string'||!Object.hasOwn(regimes,regime)||
       ![gross,insurance,tax,eid,noncash,additional].every(amount)||!gross||insurance+tax>gross||eid+noncash+additional>gross)return res.sendStatus(400);
     const key=digits(employer.trim()).toLowerCase();
     if(active.some(e=>e.employer===key&&e.ref===ref))return res.sendStatus(409);
     Object.assign(payload,{external:true,employer:key,ref,result:{gross,insurance,tax},pay:{eid,noncash,additional,regime}});
   }else if(type==='void'){
     if(inProgress||!active.some(e=>e.id===req.body.target))return res.sendStatus(409);
     payload.target=req.body.target;
   }else if(type==='refund'){
     const {stage,revision,value,previous}=req.body;
     const audit=db.prepare('SELECT * FROM annual_tax WHERE org=? AND party=? AND year=1405 ORDER BY revision DESC LIMIT 1').get(u.org,party);
     if(!audit||revision!==audit.revision||previous!==(last?.id??0))return res.sendStatus(409);
     const snapshot=JSON.parse(audit.snapshot);
     const old=refunds.filter(r=>['received','offset'].includes(r.stage)).reduce((n,r)=>n+r.value,0);
     const remaining=snapshot.paid-audit.assessment-old;
     const allowed={prepared:['submitted','cancelled'],submitted:['approved','rejected'],approved:['received','offset']};
     if(!amount(value)||!value||value>remaining||!(inProgress?allowed[last.stage]:['prepared']).includes(stage)||
       (inProgress&&value>last.value)||snapshot.count!==own.length+active.length||
       (snapshot.sources??[]).join()!==active.map(e=>e.id).join())return res.sendStatus(409);
     Object.assign(payload,{stage,revision,value});
   }else return res.sendStatus(400);
   db.prepare('INSERT INTO tax_cases(org,party,year,actor,at,payload) VALUES(?,?,1405,?,?,?)').run(u.org,party,u.id,Date.now(),JSON.stringify(payload));
   res.sendStatus(204);
 });
}
