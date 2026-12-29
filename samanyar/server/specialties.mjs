import {support} from './support.mjs';
import {can} from './organization.mjs';
import {taxCases,cases,sources} from './taxCases.mjs';
import {annual} from '../src/tax1405.mjs';
import {postJournal} from './posting.mjs';
import {normalizeFinance,digits} from '../src/finance.mjs';
import {randomUUID} from 'node:crypto';

const flow=['ثبت اولیه','در بررسی','تأیید شده'];
const spec=(fields,steps=flow)=>({fields,steps});
const payment=['ثبت اولیه','در انتظار پرداخت','پرداخت شده'];
const sale=['سرنخ','مذاکره','پیشنهاد قیمت','برنده'];
const units={
  technical:{
    site:spec({party:'سرپرست کارگاه',ref:'تاریخ گزارش',planned:'برنامه تجمعی (٪)',percent:'پیشرفت واقعی تجمعی',workers:'تعداد نفرات',hours:'جمع نفرساعت',weather:['صاف','ابری','بارش','طوفان'],action:'مانع یا اقدام بعدی'},['پیش‌نویس','بررسی دفتر فنی','تأیید نهایی']),
    projects:spec({party:'مسئول اجرا',percent:'پیشرفت',amount:'بودجه'},['برنامه‌ریزی','در اجرا','تحویل شده']),
    office:spec({party:'پیمانکار',ref:'شماره صورت‌وضعیت',amount:'مبلغ صورت‌وضعیت'}),
    design:spec({party:'طراح',ref:'شماره نقشه و ویرایش'},['پیش‌نویس','کنترل محاسبات','ابلاغ شده']),
    estimation:spec({party:'واحد اندازه‌گیری',quantity:'مقدار',rate:'نرخ واحد'}),
    procurement:spec({party:'تأمین‌کننده',quantity:'تعداد',rate:'قیمت واحد'},['درخواست','سفارش','تحویل شده']),
    hse:spec({party:'محل بازرسی',level:['کم','متوسط','زیاد','بحرانی'],action:'اقدام اصلاحی'},['شناسایی','رفع خطر','مختومه'])
  },
  legal:{
    contracts:spec({party:'طرف قرارداد',ref:'شماره قرارداد',amount:'ارزش قرارداد'},['پیش‌نویس','بررسی حقوقی','فعال','خاتمه یافته']),
    cases:spec({party:'طرف پرونده',ref:'شعبه و کلاسه',action:'اقدام بعدی'},['مفتوح','رسیدگی','مختومه']),
    realestate:spec({party:'مالک',ref:'پلاک ثبتی',action:'وضعیت سند'}),
    guarantees:spec({party:'ضامن',ref:'شماره ضمانت‌نامه',amount:'مبلغ تضمین'},['ثبت اولیه','معتبر','آزاد شده']),
    meetings:spec({party:'حاضرین',action:'دستور جلسه'},['برنامه‌ریزی','برگزار شده','صورت‌جلسه نهایی']),
    advisors:spec({party:'مشاور',ref:'تخصص',amount:'حق مشاوره'})
  },
  technology:{
    it:spec({party:'مالک سرویس',ref:'نسخه',percent:'دسترس‌پذیری'},['راه‌اندازی','آزمایش','تحویل شده']),
    ai:spec({party:'مسئول مدل',ref:'کاربرد',percent:'دقت ارزیابی'},['پیشنهاد','آزمایش','بهره‌برداری']),
    analytics:spec({party:'منبع داده',ref:'شاخص',action:'نتیجه تحلیل'}),
    infrastructure:spec({party:'محل تجهیز',ref:'کد دارایی',percent:'ظرفیت مصرفی'},['بازرسی','سرویس','آماده']),
    support:spec({party:'درخواست‌دهنده',level:['کم','متوسط','زیاد','بحرانی'],action:'شرح مشکل'},['جدید','در حال رفع','رفع شده']),
    pr:spec({party:'رسانه',ref:'مخاطب'},['پیش‌نویس','بازبینی','منتشر شده'])
  },
  commercial:{
    market:spec({party:'بازار هدف',ref:'کانال جذب',amount:'هزینه کمپین'}),
    sales:spec({party:'خریدار',ref:'کد فروش',amount:'ارزش فروش'},sale),
    clients:spec({party:'نماینده مشتری',ref:'راه تماس',action:'پیگیری بعدی'},['جدید','در پیگیری','تثبیت شده']),
    opportunities:spec({party:'مشتری',amount:'ارزش فرصت',percent:'احتمال موفقیت'},sale),
    domestic:spec({party:'سرمایه‌گذار',amount:'سرمایه',percent:'بازده مورد انتظار'}),
    foreign:spec({party:'سرمایه‌گذار',ref:'کشور و ارز مبنا',amount:'معادل سرمایه',percent:'بازده مورد انتظار'}),
    realestate:spec({party:'مالک',ref:'نشانی',amount:'ارزش ملک'})
  },
  finance:{
    accounting:spec({party:'حساب بدهکار',ref:'حساب بستانکار',amount:'مبلغ سند'},['پیش‌نویس','کنترل حساب','قطعی']),
    treasury:spec({party:'حساب خزانه',ref:'شماره پیگیری',direction:['دریافت','پرداخت'],amount:'مبلغ'},['ثبت اولیه','تطبیق','قطعی']),
    revenue:spec({party:'مرکز هزینه',direction:['درآمد','هزینه'],amount:'مبلغ'}),
    budget:spec({party:'واحد',amount:'بودجه مصوب',spent:'مصرف شده'}),
    hr:spec({party:'متقاضی',ref:'سمت'},['درخواست','مصاحبه','تعیین تکلیف']),
    personnel:spec({party:'کارمند',ref:'کد پرسنلی',action:'نوع حکم'}),
    payroll:spec({party:'کد پرسنلی',ref:'دوره پرداخت',amount:'حقوق ناخالص',deduction:'کسورات'},payment),
    secretariat:spec({party:'فرستنده یا گیرنده',ref:'شماره نامه',direction:['وارده','صادره']},['دریافت','ارجاع','بایگانی']),
    procurement:spec({party:'فروشنده',quantity:'تعداد',rate:'قیمت واحد'},payment)
  }
};
const isText=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
const validDay=v=>isText(v,10)&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
function validate(input,fields){
  if(!input||typeof input!=='object')return;
  const values={};
  for(const [key,label] of Object.entries(fields)){
    const value=input[key];
    if(Array.isArray(label)){
      if(!label.includes(value))return;
    }else if(['party','ref','action'].includes(key)){
      if(!isText(value,180))return;
    }else if(!Number.isFinite(value)||value<0||value>(key==='percent'?100:1e10)||
      (['quantity','rate','amount'].includes(key)&&value===0))return;
    values[key]=typeof value==='string'?value.trim():value;
  }
  if(values.deduction>values.amount||values.quantity*values.rate>1e12)return;
  return values;
}
function paid(db,org,party){
  return db.prepare("SELECT fields FROM operations WHERE org=? AND kind='payroll' AND step=2 AND json_extract(fields,'$.party')=? AND json_extract(fields,'$.ref') LIKE '1405/%' ORDER BY json_extract(fields,'$.ref')").all(org,party).map(r=>JSON.parse(r.fields));
}
import {work} from './hr.mjs';
import {validPay} from './employment.mjs';
import {bind} from './chart.mjs';
function checked(db,org,kind,input,fields){
  if(kind==='site'&&(!validDay(input?.ref)||input.ref>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(Date.now())||
    input.planned>100||!Number.isSafeInteger(input.workers)||input.workers>100000||input.hours>24*input.workers))return;
  const prior=kind==='payroll'&&typeof input?.party==='string'?paid(db,org,digits(input.party.trim())):[];
  if(kind==='payroll'&&typeof input?.party==='string')prior.push(...sources(cases(db,org,digits(input.party.trim()))));
  let attendance;
 const job=kind==='payroll'&&input?.pay?.employment;
 if(job&&(typeof input.party!=='string'||typeof input.ref!=='string'||!validPay(db,org,digits(input.party.trim()),digits(input.ref.trim()),input.pay)))return;
 if(kind==='payroll'&&input?.pay?.nightWeight&&!input.pay.attendance)return;
 if(kind==='payroll'&&input?.pay?.attendance&&typeof input.party==='string'&&typeof input.ref==='string'){
 attendance=work(db,org,digits(input.party.trim()),digits(input.ref.trim()));
 if(!attendance||attendance.worked!==input.pay.worked||attendance.overtime!==input.pay.overtime||(attendance.weighted??0)!==(input.pay.nightWeight??0))return;
 }
 const normalized=normalizeFinance(kind,input,prior.filter(r=>r.external||r.ref!==digits(String(input?.ref??'').trim())));
  const values=validate(normalized,fields);
  if(!values)return;
  if(kind==='payroll')Object.assign(values,{party:digits(values.party),pay:{...normalized.pay,...(attendance?{attendance}:{}),...(job?{employment:job}:{})},result:normalized.result});
  if(kind==='treasury'){
    const counter=input.counter?.trim?.()||'حساب واسط خزانه';
    if(counter.length>120||counter===values.party||!Number.isSafeInteger(Math.round(values.amount*1e6))||Math.round(values.amount*1e6)<1)return;
    values.counter=counter;
  }
  if(kind==='accounting'){
    if(!Number.isSafeInteger(Math.round(values.amount*1e6))||Math.round(values.amount*1e6)<1)return;
    const raw=normalized.lines??[{account:values.party,debit:Math.round(values.amount*1e6),credit:0},{account:values.ref,credit:Math.round(values.amount*1e6),debit:0}];
    const coded=bind(db,org,raw);
    if(!coded||new Set(coded.map(l=>JSON.stringify([l.account,l.detail||'']))).size!==coded.length)return;
    if(normalized.lines||coded.some(l=>l.code))values.lines=coded;
    if(coded.some(l=>l.code)){values.party=coded.find(l=>l.debit).account;values.ref=coded.find(l=>l.credit).account}
  }
  if(kind==='contracts'&&input.startDate){if(!validDay(input.startDate))return;values.startDate=input.startDate}
  return values;
}
function duplicate(db,org,values,id=''){
  return db.prepare("SELECT 1 FROM operations WHERE org=? AND id<>? AND kind='payroll' AND step>=0 AND json_extract(fields,'$.party')=? AND json_extract(fields,'$.ref')=?").get(org,id,values.party,values.ref);
}
function allowed(u,key,kind){
  if(key!=='finance')return true;
  if(['hr','payroll','personnel'].includes(kind))return ['unit_manager','ceo'].includes(u.role)&&can(u,'payroll','read');
  return u.role!=='viewer';
}
import {books,closed,settings} from './books.mjs';
import {fiscalData} from './fiscal.mjs';
import {fx,fxData} from './fx.mjs';
import {industrial,industrialData} from './industrial.mjs';
import {reports,templates} from './report.mjs';
import {auditing,auditData} from './audit.mjs';
import {vat,vatData} from './vat.mjs';
import {trade,tradeData} from './trade.mjs';
import {treasury,cashData} from './treasury.mjs';
import {costing,costingData} from './costing.mjs';
export function specialties(app,db){
  costing(app,db);
  treasury(app,db);
  trade(app,db);
  vat(app,db);
  reports(app,db); auditing(app,db,(org,input)=>checked(db,org,'accounting',input,units.finance.accounting.fields));
  industrial(app,db);
  fx(app,db);
  books(app,db);
  db.exec(`CREATE TABLE IF NOT EXISTS operations(
   id TEXT PRIMARY KEY,org TEXT NOT NULL,deputy TEXT NOT NULL,kind TEXT NOT NULL,
   title TEXT NOT NULL,deadline TEXT NOT NULL,author TEXT NOT NULL,fields TEXT NOT NULL,
   step INTEGER NOT NULL,version INTEGER NOT NULL,history TEXT NOT NULL,project TEXT NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS operations_org ON operations(org,deputy);`);
  if(!db.prepare('PRAGMA table_info(operations)').all().some(c=>c.name==='origin'))db.exec('ALTER TABLE operations ADD COLUMN origin TEXT');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS journal_origin ON operations(org,origin) WHERE origin IS NOT NULL');
  db.exec(`CREATE TABLE IF NOT EXISTS annual_tax(
    org TEXT NOT NULL,party TEXT NOT NULL,year INTEGER NOT NULL,revision INTEGER NOT NULL,
    actor TEXT NOT NULL,at INTEGER NOT NULL,reference TEXT NOT NULL,assessment INTEGER NOT NULL,
    snapshot TEXT NOT NULL,PRIMARY KEY(org,party,year,revision)) STRICT`);
  support(app,db);
  taxCases(app,db,paid);
  app.post('/api/annual-tax',(req,res)=>{
    const u=res.locals.user;
    if(!u.deputies.includes('finance')||!allowed(u,'finance','payroll'))return res.sendStatus(403);
    const {party,reference,assessment,revision}=req.body;
    if(!isText(party,180)||!isText(reference,120)||!Number.isSafeInteger(assessment)||assessment<0||assessment>1e14)return res.sendStatus(400);
    if(db.prepare("SELECT 1 FROM operations WHERE org=? AND kind='payroll' AND step IN(0,1) AND json_extract(fields,'$.party')=? AND json_extract(fields,'$.ref') LIKE '1405/%'").get(u.org,party))return res.sendStatus(409);
    const rows=paid(db,u.org,party);
    if(!rows.length)return res.sendStatus(400);
    const events=cases(db,u.org,party);
    const refund=events.filter(e=>e.type==='refund').at(-1);
    if(refund&&['prepared','submitted','approved'].includes(refund.stage))return res.sendStatus(409);
    const external=sources(events);
    rows.push(...external);
    const snapshot=annual(rows);
    if(!snapshot)return res.sendStatus(400);
    const last=db.prepare('SELECT max(revision) AS rev FROM annual_tax WHERE org=? AND party=? AND year=1405').get(u.org,party);
    if((last.rev??0)!==revision||rows.length!==req.body.count||snapshot.paid!==req.body.paid||snapshot.due!==req.body.due)return res.sendStatus(409);
    db.prepare('INSERT INTO annual_tax VALUES(?,?,1405,?,?,?,?,?,?)').run(u.org,party,revision+1,u.id,Date.now(),reference.trim(),assessment,JSON.stringify({...snapshot,count:rows.length,sources:external.map(e=>e.id)}));
    res.sendStatus(204);
  });
  const repeated=(org,project,day,id='')=>db.prepare("SELECT 1 FROM operations WHERE org=? AND project=? AND kind='site' AND step>=0 AND json_extract(fields,'$.ref')=? AND id<>?").get(org,project,day,id);
  app.post('/api/operations',(req,res)=>{
    const u=res.locals.user;
    const {deputy,kind,title,deadline,fields,project='',note=''}=req.body;
    if(!u.deputies.includes(deputy)||u.role==='viewer')return res.sendStatus(403);
    if(typeof kind!=='string'||!Object.hasOwn(units[deputy],kind))return res.sendStatus(400);
    if(!can(u,deputy,'create')||(['hr','payroll','personnel'].includes(kind)&&!can(u,'payroll','create'))||!allowed(u,deputy,kind))return res.sendStatus(403);
    const values=checked(db,u.org,kind,fields,units[deputy][kind].fields);
    if(!values||!isText(title,160)||typeof note!=='string'||note.length>1000||
      !validDay(deadline)||values?.startDate>deadline||
      (kind==='accounting'&&!values.lines&&values.party===values.ref))return res.sendStatus(400);
    if(typeof project!=='string'||(project&&(!u.sections.includes('projects')||
      !db.prepare('SELECT 1 FROM projects WHERE org=? AND id=?').get(u.org,project))))return res.sendStatus(403);
    if(kind==='payroll'&&duplicate(db,u.org,values))return res.sendStatus(412);
    if(kind==='site'&&!project)return res.sendStatus(400);
    if(kind==='site'&&repeated(u.org,project,values.ref))return res.sendStatus(409);
    const id=randomUUID();
    db.prepare('INSERT INTO operations(id,org,deputy,kind,title,deadline,author,fields,step,version,history,project) VALUES(?,?,?,?,?,?,?,?,0,1,?,?)').run(id,u.org,deputy,kind,title.trim(),deadline,u.id,JSON.stringify(values),
      JSON.stringify([{actor:u.id,at:Date.now(),step:0,note}]),project);
    res.status(201).json({id});
  });
  app.post('/api/operations/:id',(req,res)=>{
    const u=res.locals.user;
    const row=db.prepare('SELECT * FROM operations WHERE org=? AND id=?').get(u.org,req.params.id);
    if(!row||!u.deputies.includes(row.deputy)||!allowed(u,row.deputy,row.kind))return res.sendStatus(404);
    const {version,action,note=''}=req.body;
    const manager=['ceo','unit_manager'].includes(u.role);
    const permission=action==='cancel'?'cancel':['approveAmendment','rejectAmendment','extend','return'].includes(action)||(action==='advance'&&row.step>0)?'approve':'edit';
    if(!can(u,row.deputy,permission)||(['hr','payroll','personnel'].includes(row.kind)&&!can(u,'payroll',permission==='cancel'?'approve':permission)))return res.sendStatus(403);
    if(row.origin&&!allowed(u,'finance','payroll')&&(['payroll','industrial'].includes(JSON.parse(row.fields).sourceKind)||JSON.parse(row.fields).fiscal))return res.sendStatus(404);
    if(u.role==='viewer'||(!manager&&row.author!==u.id))return res.sendStatus(403);
    if(version!==row.version)return res.sendStatus(409);
    if(row.deputy==='legal'&&row.kind==='contracts'){
      const history=JSON.parse(row.history);
      const pending=history.find(h=>h.amendment?.state==='pending');
      if(pending&&['advance','return','extend','cancel'].includes(action))return res.sendStatus(409);
      if(['amend','approveAmendment','rejectAmendment'].includes(action)){
        if(row.step!==2||!isText(note,1000))return res.sendStatus(400);
        const fields=JSON.parse(row.fields);
        let deadline=row.deadline;
        const event={actor:u.id,at:Date.now(),step:2,note:note.trim()};
        if(action==='amend'){
          const {serial,amount,end}=req.body;
          if(!isText(serial,60)||!validDay(end)||end<(fields.startDate||'0001-01-01')||
             !Number.isFinite(amount)||amount<=0||amount>1e10||Math.abs(amount*100-Math.round(amount*100))>0.001)return res.sendStatus(400);
          if(pending||history.some(h=>h.amendment?.serial===serial.trim()))return res.sendStatus(409);
          event.amendment={serial:serial.trim(),amount,end,previousAmount:fields.amount,previousEnd:deadline,state:'pending'};
          event.note='پیشنهاد الحاقیه '+serial.trim()+' · '+event.note;
        }else{
          if(!manager||!pending||pending.actor===u.id)return res.sendStatus(403);
          const change=pending.amendment,accept=action==='approveAmendment';
          change.state=accept?'approved':'rejected';
          event.note=(accept?'تصویب':'رد')+' الحاقیه '+change.serial+' · '+event.note;
          if(accept){fields.amount=change.amount;deadline=change.end}
        }
        history.push(event);
        const result=db.prepare('UPDATE operations SET history=?,fields=?,deadline=?,version=version+1 WHERE org=? AND id=? AND version=?')
          .run(JSON.stringify(history),JSON.stringify(fields),deadline,u.org,row.id,version);
        return res.sendStatus(result.changes?204:409);
      }
    }
    if(['extend','attach','detach'].includes(action)){
      if(row.deputy!=='legal'||row.kind!=='contracts'||row.step<0||row.step>2)return res.sendStatus(409);
      const {document,deadline}=req.body;
      const history=JSON.parse(row.history);
      if(action==='extend'){
        if(!manager)return res.sendStatus(403);
        if(row.step!==2||!validDay(deadline)||deadline<=row.deadline||!isText(note,1000))return res.sendStatus(400);
        history.push({actor:u.id,at:Date.now(),step:row.step,note:'تمدید از '+row.deadline+' تا '+deadline+' · '+note});
        db.prepare('UPDATE operations SET deadline=?,version=version+1,history=? WHERE id=? AND version=?')
          .run(deadline,JSON.stringify(history),row.id,version);
      }else{
        if(!u.sections.includes('documents')||!can(u,'documents','read'))return res.sendStatus(403);
        if(!isText(document,100)||!db.prepare('SELECT id FROM documents WHERE id=? AND '+visibleDocument(u)).get(document,u.org,u.id,u.id))return res.sendStatus(404);
        const attach=action==='attach';
        history.push({actor:u.id,at:Date.now(),step:row.step,note:attach?'اتصال سند بایگانی':'حذف پیوند سند'});
        db.exec('BEGIN IMMEDIATE');
        try{
          const change=db.prepare(attach?'INSERT OR IGNORE INTO contract_links VALUES(?,?)':'DELETE FROM contract_links WHERE contract=? AND document=?').run(row.id,document);
          if(!change.changes){db.exec('ROLLBACK');return res.sendStatus(409)}
          db.prepare('UPDATE operations SET version=version+1,history=? WHERE id=?').run(JSON.stringify(history),row.id);
          db.exec('COMMIT');
        }catch(e){db.exec('ROLLBACK');throw e}
      }
      return res.sendStatus(204);
    }
    if(action==='edit'){
      if(row.step!==0)return res.sendStatus(409);
      const {title,deadline,fields}=req.body;
      const values=checked(db,u.org,row.kind,fields,units[row.deputy][row.kind].fields);
      if(!values||!isText(title,160)||!validDay(deadline)||values?.startDate>deadline||typeof note!=='string'||note.length>1000||
        (row.kind==='accounting'&&!values.lines&&values.party===values.ref))return res.sendStatus(400);
      if(row.kind==='payroll'&&duplicate(db,u.org,values,row.id))return res.sendStatus(412);
      if(row.kind==='site'&&repeated(u.org,row.project,values.ref,row.id))return res.sendStatus(409);
      const history=JSON.parse(row.history);
      history.push({actor:u.id,at:Date.now(),step:0,note:'ویرایش · '+note,previous:{title:row.title,deadline:row.deadline,fields:JSON.parse(row.fields)}});
      db.prepare('UPDATE operations SET title=?,deadline=?,fields=?,version=version+1,history=? WHERE id=? AND version=?')
        .run(title.trim(),deadline,JSON.stringify(values),JSON.stringify(history),row.id,version);
      return res.sendStatus(204);
    }
    const last=units[row.deputy][row.kind].steps.length-1;
    if(!['advance','return','note','cancel'].includes(action)||typeof note!=='string'||note.length>1000||
      (action!=='advance'&&!note.trim()))return res.sendStatus(400);
    if(action!=='note'&&(row.step<0||row.step===last))return res.sendStatus(409);
    if(!manager&&action!=='note'&&(action!=='advance'||row.step!==0))return res.sendStatus(403);
    if(action==='return'&&row.step===0)return res.sendStatus(400);
    const step=action==='advance'?row.step+1:action==='return'?row.step-1:action==='cancel'?-1:row.step;
    const history=JSON.parse(row.history);
    history.push({actor:u.id,at:Date.now(),step,note});
    const issue=action==='advance'&&step===last&&['payroll','treasury'].includes(row.kind);
    if((issue||row.kind==='accounting'&&action==='advance'&&step===last)&&closed(db,u.org,history.at(-1).at))return res.sendStatus(423);
    const f=JSON.parse(row.fields);
    if(action==='advance'&&row.kind==='accounting'){
      const revised=checked(db,u.org,'accounting',f,units.finance.accounting.fields);
      if(!revised||JSON.stringify(f.lines)!==JSON.stringify(revised.lines))return res.sendStatus(424);
    }
    if(action==='advance'&&row.kind==='payroll'){
      if(f.pay?.employment&&!validPay(db,u.org,f.party,f.ref,f.pay))return res.sendStatus(428);
      if(f.pay?.attendance&&JSON.stringify(f.pay.attendance)!==JSON.stringify(work(db,u.org,f.party,f.ref)))return res.sendStatus(428);
      const claim=cases(db,u.org,f.party).filter(e=>e.type==='refund').at(-1);
      if(f.ref.startsWith('1405/')&&claim&&['prepared','submitted','approved'].includes(claim.stage))return res.sendStatus(409);
      if(!f.result)return res.sendStatus(428);
      if(/^1405/.test(digits(f.ref))){
        const revised=checked(db,u.org,'payroll',f,units.finance.payroll.fields);
        if(!revised||JSON.stringify(revised.result)!==JSON.stringify(f.result))return res.sendStatus(428);
        if(db.prepare("SELECT 1 FROM operations WHERE org=? AND kind='payroll' AND step IN(0,1) AND json_extract(fields,'$.party')=? AND json_extract(fields,'$.ref') BETWEEN '1405/01' AND ? AND id<>?").get(u.org,f.party,f.ref,row.id))return res.sendStatus(425);
      }
    }
    db.exec('BEGIN IMMEDIATE');
    try{
      const changed=db.prepare('UPDATE operations SET step=?,version=version+1,history=? WHERE id=? AND version=?').run(step,JSON.stringify(history),row.id,version);
      if(!changed.changes){db.exec('ROLLBACK');return res.sendStatus(409)}
      if(issue&&!postJournal(db,row,u,history.at(-1).at)){db.exec('ROLLBACK');return res.sendStatus(424)}
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error}
    res.sendStatus(204);
  });
}
export function operations(db,u){
  const schemas=Object.fromEntries(u.deputies.map(key=>[key,Object.fromEntries(Object.entries(units[key]).filter(([kind])=>allowed(u,key,kind)))]));
  const records=u.deputies.flatMap(key=>db.prepare('SELECT * FROM operations WHERE org=? AND deputy=?').all(u.org,key))
    .filter(r=>allowed(u,r.deputy,r.kind)&&(!r.origin||(!JSON.parse(r.fields).fiscal&&!['payroll','industrial'].includes(JSON.parse(r.fields).sourceKind))||allowed(u,'finance','payroll')))
    .map(r=>({...r,project:u.sections.includes('projects')?r.project:'',fields:JSON.parse(r.fields),history:JSON.parse(r.history)}))
    .sort((a,b)=>b.history.at(-1).at-a.history.at(-1).at);
  const settlements=schemas.finance?.payroll?db.prepare('SELECT * FROM annual_tax WHERE org=? AND year=1405 ORDER BY revision DESC').all(u.org).map(r=>({...r,snapshot:JSON.parse(r.snapshot)})):[];
  return {templates:templates(db,u),audit:auditData(db,u,records),vat:vatData(db,u),fx:fxData(db,u),industrial:industrialData(db,u,records),trade:tradeData(db,u),fiscal:fiscalData(db,u),cash:cashData(db,u),costing:costingData(db,u,records),books:schemas.finance?.accounting?settings(db,u.org):undefined,schemas,records,settlements,taxCases:schemas.finance?.payroll?cases(db,u.org):[]};
}
import {visible as visibleDocument} from './lifecycle.mjs';
