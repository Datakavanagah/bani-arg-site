import {cumulative} from './tax1405.mjs';
// Amounts in payroll input and journal lines are whole tomans.
export const payLabels={
 base:'پایه ماهانه',days:'روزهای دوره',worked:'روزهای با حقوق',hours:'ساعات مبنای ماه',
 overtime:'ساعت اضافه‌کاری',factor:'ضریب اضافه‌کاری',housing:'مسکن',food:'بن و خواربار',
 family:'حق اولاد و تأهل',seniority:'سنوات دوره',bonus:'پاداش',other:'سایر مزایا',
 uninsured:'مبلغ غیرمشمول بیمه',cap:'سقف بیمه (صفر یعنی بدون سقف)',employee:'درصد بیمه کارمند',
 employer:'درصد بیمه کارفرما',exempt:'معافیت و اقلام غیرمشمول مالیات',advance:'مساعده',loan:'قسط وام',otherDeduction:'سایر کسورات'
};
export const payResults={earned:'پایه کارکرد',extra:'اضافه‌کاری',benefits:'مزایای دوره',gross:'ناخالص',insured:'مبنای بیمه',insurance:'بیمه کارمند',company:'بیمه کارفرما',taxable:'مبنای مالیات',tax:'مالیات',deductions:'جمع کسورات',net:'خالص پرداختی',cost:'هزینه کارفرما'};
export function rates1405(p){
 const days=Number(p.worked)||0;
 return {...p,employee:7,employer:23,cap:Math.round(554185*7*days),exempt:40000000,
   brackets:[40,60,80,100,0].map((n,i)=>({limit:n*1000000,rate:10+i*5}))};
}
export function payroll(p,standard=false,defer=false){
 if(standard&&p)p=rates1405(p);
 if(!p||!Array.isArray(p.brackets)||!p.brackets.length||p.brackets.length>15)return;
 const data={};
 for(const k of Object.keys(payLabels)){
   const n=p[k];
   if(!Number.isFinite(n)||n<0||n>1e11||(!['hours','worked','overtime','factor','employee','employer'].includes(k)&&!Number.isInteger(n)))return;
   data[k]=n;
 }
 if(!p.days||p.days>31||p.worked>p.days||!p.hours||p.hours>744||p.overtime>744||p.factor>10||p.employee>100||p.employer>100||!p.base||(p.overtime&&!p.factor))return;
 const earned=Math.round(p.base*p.worked/p.days),extra=Math.round(p.base*p.overtime*p.factor/p.hours);
 const weight=p.nightWeight??0;
 if(!Number.isFinite(weight)||weight<0||weight>1440*31*300)return;
 const nightPay=Math.round(p.base*weight/(6000*p.hours));
 if(weight)data.nightWeight=weight;
 const benefits=nightPay+p.housing+p.food+p.family+p.seniority+p.bonus+p.other;
 const gross=earned+extra+benefits;
 if(!Number.isSafeInteger(gross)||gross<=0||gross>1e12||p.uninsured>gross)return;
 if(standard&&(!p.worked||!Number.isInteger(p.worked)))return;
 const insured=Math.min(standard?Math.max(554185*p.worked,gross-p.uninsured):gross-p.uninsured,p.cap||gross);
 const insurance=Math.round(insured*p.employee/100),company=Math.round(insured*p.employer/100);
 const additional=standard?(p.additional??0):0;
 if(!Number.isSafeInteger(additional)||additional<0||additional>gross)return;
 if(standard)Object.assign(data,{additional,policy:'1405-general'});
 const taxable=Math.max(0,gross-p.exempt-additional-(standard?insurance:0));
 let tax=0,from=0;
 const brackets=[];
 for(const [i,b] of p.brackets.entries()){
   if(!b||!Number.isFinite(b.rate)||b.rate<0||b.rate>100||!Number.isSafeInteger(b.limit)||
    (i===p.brackets.length-1?b.limit!==0:b.limit<=from))return;
   const until=b.limit||Infinity;
   tax+=Math.max(0,Math.min(taxable,until)-from)*b.rate/100;
   brackets.push({limit:b.limit,rate:b.rate});from=until;
 }
 tax=Math.round(tax);
 const deductions=insurance+tax+p.advance+p.loan+p.otherDeduction;
 if(!defer&&deductions>gross)return;
 return {input:{...data,brackets},result:{...(weight?{nightPay}:{}),earned,extra,benefits,gross,insured,insurance,company,taxable,tax,deductions,net:gross-deductions,cost:gross+company}};
}
export function normalizeFinance(kind,f,prior=[]){
 if(!f)return;
 if(kind==='payroll'){
   if(typeof f.ref!=='string')return;
   const ref=digits(f.ref.trim());
   if(!/^[1-9]\d{3}\/(0[1-9]|1[0-2])$/.test(ref))return;
   const standard=ref.startsWith('1405/');
   const pay=payroll(f.pay,standard,standard);
   if(!pay)return;
   const calculated=standard?cumulative(prior,{input:{...pay.input,assigned:f.pay.assigned,notice:f.pay.notice,regime:f.pay.regime,evidence:f.pay.evidence,eid:f.pay.eid,noncash:f.pay.noncash,travel:f.pay.travel,medical:f.pay.medical,termination:f.pay.termination},result:pay.result},ref):{pay:pay.input,result:pay.result};
   if(!calculated)return;
   return {...f,ref,amount:calculated.result.gross/1e6,deduction:calculated.result.deductions/1e6,...calculated};
 }
 if(kind==='accounting'&&f.lines!==undefined){
   if(!Array.isArray(f.lines)||f.lines.length<2||f.lines.length>30)return;
   let debit=0,credit=0;
   const lines=[];
   for(const l of f.lines){
     if(!l||typeof l.account!=='string'||!l.account.trim()||l.account.length>120||
       ![l.debit,l.credit].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12)||!!l.debit===!!l.credit)return;
     debit+=l.debit;credit+=l.credit;
     if(l.code!=null&&typeof l.code!=='string'||l.detail!=null&&typeof l.detail!=='string')return;
     lines.push({account:digits(l.account.trim()),...(l.code||l.detail?{code:l.code||'',detail:l.detail||''}:{}),debit:l.debit,credit:l.credit});
   }
   if(debit!==credit||new Set(lines.map(l=>JSON.stringify([l.account,l.detail||""]))).size!==lines.length)return;
   return {party:lines.find(l=>l.debit).account,ref:lines.find(l=>l.credit).account,amount:debit/1e6,lines};
 }
 return f;
}
export const digits=s=>s.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15));
export function ledger(records,start,end){
 const accounts=new Map(),entries=[];
 for(const r of records){
   if(r.deputy!=='finance'||r.kind!=='accounting'||r.step!==2)continue;
   const at=r.history.find(h=>h.step===2).at;
   const date=r.fields.fiscal||r.fields.fxDate||r.fields.assetDate?r.deadline:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(at);
   if(end&&date>end)continue;
   const f=r.fields,amount=Math.round(f.amount*1e6);
   for(const line of f.lines??[{account:f.party,debit:amount,credit:0},{account:f.ref,debit:0,credit:amount}]){
     const {account,debit,credit}=line;
     const a=accounts.get(account)??{account,opening:0,debit:0,credit:0,balance:0};
     if(start&&date<start)a.opening+=debit-credit;
     else{a.debit+=debit;a.credit+=credit;entries.push({...line,date,at,title:r.title,id:r.id,order:({opening:-1,transfer:1,closing:2})[f.fiscal]||0})}
     a.balance=a.opening+a.debit-a.credit;accounts.set(account,a);
   }
 }
 return {accounts:[...accounts.values()],entries:entries.sort((a,b)=>a.date.localeCompare(b.date)||a.order-b.order||a.at-b.at)};
}
