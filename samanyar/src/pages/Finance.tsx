import {CalendarInput,persianDate} from './PersianField';
import {apiBase} from '../environment';
import {PayFiles} from './PayFiles';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {annual,allowances,regimes} from '../tax1405.mjs';
import {digits,rates1405,payLabels,payResults,payroll,normalizeFinance,ledger} from '../finance.mjs';
import type {Operation,Model} from './Office';
const input='min-w-0 w-full rounded-xl border border-slate-200 bg-slate-50 p-2 dark:bg-slate-950 dark:border-slate-700';
const box='rounded-2xl border border-[#E7EAF2] bg-white dark:bg-[#10162A] dark:border-slate-800 p-4 space-y-4 text-sm';
const link='font-semibold text-indigo-500 hover:underline';
const fa=(n:number)=>n.toLocaleString('fa-IR',{maximumFractionDigits:6});
const date=(v:string)=>new Date(v).toLocaleDateString('fa-IR');
const pair=(label:string,v:number)=><div className="flex justify-between gap-3 border-b border-slate-200/50 py-2" key={label}><span>{label}</span><b dir="ltr">{fa(v)}</b></div>;
function Summary({result}:{result:Record<string,number>}){
 return <div className="grid gap-x-4 sm:grid-cols-2 text-xs">{Object.entries(payResults).map(([k,label])=>pair(k==='taxable'&&(result as any).ytd?'مبنای مالیات تجمعی':label,result[k]))}</div>
}
export function Salary({row,model}:{row?:Operation;model:Model}){
 const [party,employee]=useState(row?.fields.party??'');
 const [period,periodSet]=useState(row?.fields.ref??'1405/');
 const standard=digits(period.trim()).startsWith('1405/');
 const [raw,set]=useState<Record<string,any>>(row?.fields.pay??{...Object.fromEntries(['overtime','factor','housing','food','family','seniority','bonus','other','uninsured','advance','loan','otherDeduction'].map(k=>[k,0])),brackets:[{limit:0,rate:''}]});
 const p:Record<string,any>=standard?rates1405(raw):raw;
 const prior=paidRows(model,digits(party.trim()));
 const official=standard&&prior.some(f=>f.ref<=digits(period)&&(f.external||(f.pay?.regime??'general')!==(p.regime??'general')));
 const result=standard?normalizeFinance('payroll',{party,ref:period,pay:p},prior)?.result:payroll(p)?.result;
 const update=(k:string,v:string)=>set({...raw,[k]:v===''?'':Number(v)});
 const bands=p.brackets as {limit:number|string;rate:number|string}[];
 return <div className="space-y-4 sm:col-span-2">
  <input type="hidden" name="pay" value={JSON.stringify({...p,attendance:raw.attendance,employment:raw.employment})}/>
  <div className="flex flex-wrap gap-3">
  <button type="button" className={link} onClick={async()=>{
  try{
   const r=await fetch(apiBase+'employment?'+new URLSearchParams({code:party,ref:period}),{headers:{'X-Account':model.user.id}});
   const a=r.ok&&await r.json();if(!a){alert('سند مصوب برای این کد و دوره پیدا نشد');return}
   const old=raw.employment;
   const add=(key:string,value:number,prev:number)=>Math.max(0,Number(raw[key]||0)-prev)+value;
   set({...raw,employment:a,base:a.base||raw.base,bonus:add('bonus',a.eid+(a.performance??0),(old?.eid??0)+(old?.performance??0)),other:add('other',a.travel+a.termination,(old?.travel||0)+(old?.termination||0)),otherDeduction:add('otherDeduction',a.debt,old?.debt||0),eid:a.eid,termination:a.termination,travel:a.travel,evidence:raw.evidence||'اسناد مصوب منابع انسانی '+a.ref});
  }catch{alert('خطا در دریافت اسناد')}
  }}>دریافت حکم و پرداخت‌های مصوب</button>
  {raw.employment&&<p>پرسنلی {raw.employment.code} · {raw.employment.ref} · پاداش عملکرد {fa(raw.employment.performance??0)} · عیدی {fa(raw.employment.eid)} · مأموریت {fa(raw.employment.travel)} · پایان خدمت {fa(raw.employment.termination)} · بدهی {fa(raw.employment.debt)} تومان</p>}
  <button type="button" className={link} onClick={async()=>{
   try{const r=await fetch(apiBase+'work?'+new URLSearchParams({code:party,period}),{headers:{'X-Account':model.user.id}});
   const a=r.ok&&await r.json();if(!a){alert('کد پرسنلی یا دسترسی را بررسی کنید');return}
   set({...raw,worked:a.worked,overtime:a.overtime,nightWeight:a.weighted??0,attendance:a})}catch{alert('دریافت کارکرد ممکن نشد')}
  }}>دریافت کارکرد تأییدشده</button>
  {raw.attendance&&<><span>{raw.attendance.code} · {raw.attendance.period} · حضور، مرخصی باحقوق، بدون حقوق، مأموریت به روز {raw.attendance.counts.join(' / ')} · اضافه‌کار {raw.attendance.overtime} ساعت · شب‌کاری {raw.attendance.nightMinutes??0} دقیقه · فوق‌العاده {fa(result?.nightPay??0)} تومان · مرخصی ساعتی {raw.attendance.leave??0} دقیقه</span><button type="button" className={link} onClick={()=>set({...raw,nightWeight:0,attendance:undefined})}>ویرایش دستی</button></>}
  </div>
  <div className="grid grid-cols-2 gap-3">
    <label>کد پرسنلی<input className={input} name="party" value={party} onChange={e=>employee(e.target.value)} required maxLength={60}/></label>
    <label>دوره پرداخت<input required className={input} name="ref" placeholder="۱۴۰۵/۰۹" value={period} onChange={e=>periodSet(e.target.value)} dir="ltr"/></label>
  </div>
  <p className="leading-6 text-slate-500">مبالغ به تومان است. مزایا و کسورات را به مبلغ همین دوره وارد کنید. {standard?'بیمه اجباری عمومی ۱۴۰۵ · سهم کارکنان ۷٪ و کارفرما ۲۳٪ · کف و سقف بر اساس روز کارکرد. معافیت ماهانه ۴۰ میلیون تومان و بیمه کارمند خودکار کسر می‌شوند.':'نرخ‌ها را طبق سال پرداخت وارد کنید.'}</p>
  {[[0,6,'کارکرد و پایه'],[6,12,'مزایای دوره'],[12,17,'بیمه و معافیت'],[17,20,'کسورات']].map(([a,b,label])=><section key={label} className="space-y-2">
    <b>{label}</b><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{Object.entries(payLabels).slice(+a,+b).map(([k,name])=>{
      const required=['base','days','worked','hours','employee','employer','exempt','cap'].includes(k);
      return <label key={k}>{name}<input type="number" dir="ltr" min="0" step={['worked','factor','hours','overtime','employee','employer'].includes(k)?'0.01':'1'} required className={input}
        readOnly={standard&&['employee','employer','cap','exempt'].includes(k)} value={p[k]??(required?'':0)} onChange={e=>update(k,e.target.value)}/></label>
    })}</div>
  </section>)}
  {standard&&<label className="block">سایر معافیت‌های مستند بدون بیمه کارمند<input type="number" min="0" className={input} value={p.additional??0} onChange={e=>update('additional',e.target.value)}/></label>}
  {standard&&<div className="space-y-3">
    <label>حکم این ماه<select className={input} value={p.regime??'general'} onChange={e=>set({...raw,regime:e.target.value})}>{Object.entries(regimes).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
    <details><summary className={link}>تفکیک اقلام معاف ماده ۹۱</summary>
      <p className="my-2">این مبالغ باید قبلاً در پاداش یا سایر مزایا منظور شده باشند. مزایای غیرنقدی از وجه قابل پرداخت کم می‌شود.</p>
      {Object.entries(allowances).map(([k,n])=><label className="block my-2" key={k}>{n}<input type="number" min="0" className={input} value={p[k]??0} onChange={e=>update(k,e.target.value)}/></label>)}
    </details>
    <label>شماره مستند معافیت یا حکم خاص<input className={input} maxLength={120} value={p.evidence??''} onChange={e=>set({...raw,evidence:e.target.value})}/></label>
    {official&&<div className="space-y-2">
      <p>تغییر حکم یا چند کارفرما · برای جلوگیری از کسر تکراری، سهم اعلامی این کارفرما را وارد کنید.</p>
      <label>مالیات این فیش به تومان<input type="number" min="0" required className={input} value={p.assigned??''} onChange={e=>update('assigned',e.target.value)}/></label>
      <label>شناسه اعلام مالیات<input required className={input} maxLength={120} value={p.notice??''} onChange={e=>set({...raw,notice:e.target.value})}/></label>
    </div>}
    {result?.ytd&&<TaxSummary data={result.ytd}/>}
  </div>}
  <b>مالیات پلکانی پس از معافیت</b>
  {standard?<p>درآمد ماهانه پس از کسورات مجاز · ۴۰ تا ۸۰ میلیون ۱۰٪، تا ۱۰۰ میلیون ۱۵٪، تا ۱۲۰ میلیون ۲۰٪، تا ۱۴۰ میلیون ۲۵٪، بالاتر ۳۰٪</p>:<>
  {bands.map((b,i)=><div key={i} className="flex gap-2 items-end">
   {(['limit','rate'] as const).map(k=><label key={k}>{k==='limit'?'سقف تجمعی به تومان':'نرخ درصد'}
     <input className={input} type="number" min="0" max={k==='rate'?100:undefined} step={k==='limit'?1:0.01} required readOnly={k==='limit'&&i===bands.length-1} value={b[k]}
      onChange={e=>set({...p,brackets:bands.map((v,j)=>j===i?{...v,[k]:e.target.value===''?'':Number(e.target.value)}:v)})}/></label>)}
   {i<bands.length-1&&<button type="button" onClick={()=>set({...p,brackets:bands.filter((_,j)=>i!==j)})}>حذف</button>}
  </div>)}
  <button type="button" className={link} disabled={bands.length>=15} onClick={()=>set({...p,brackets:[...bands.slice(0,-1),{limit:'',rate:''},bands.at(-1)]})}>+ افزودن پله قبل از پله نامحدود</button>
  <p>سقف صفر در پله آخر یعنی بدون محدودیت.</p></> }
  {result?<Summary result={result}/>:<p className="text-orange-600">دوره، ترتیب فیش‌ها، مستند معافیت، کارکرد، مبالغ و خالص غیرمنفی را بررسی کنید.</p>}
 </div>
}
import {Chart,choices,resolve} from './Chart';
const empty=()=>({code:'',detail:'',account:'',debit:0,credit:0});
export function Journal({row,model}:{row?:Operation;model:Model}){
 const tree=model.office.books;
 const subs=tree?.nodes.filter(n=>n.level===3&&n.active)??[];
 const f=row?.fields;
 const [lines,set]=useState<ReturnType<typeof empty>[]>(f?.lines??(f?[{...empty(),account:f.party,debit:Math.round(f.amount*1e6)},{...empty(),account:f.ref,credit:Math.round(f.amount*1e6)}]:[empty(),empty()]));
 const diff=lines.reduce((n,l)=>n+l.debit-l.credit,0);
 return <div className="space-y-3 sm:col-span-2">
  <input type="hidden" name="lines" value={JSON.stringify(lines)}/>
  <p>برای هر ترکیب معین و تفصیلی یک ردیف وارد کنید. مبالغ به تومان است.</p>
  {lines.map((l,i)=><div className="grid gap-2 sm:grid-cols-2" key={i}>
    {tree&&subs.length>0&&<>
 <select className={input} value={l.code||''} required={tree.strict} onChange={e=>set(lines.map((v,x)=>x===i?{...v,code:e.target.value,account:subs.find(n=>n.code===e.target.value)?.name||'',detail:''}:v))}><option value="">انتخاب معین</option>{subs.map(n=><option key={n.code} value={n.code}>{n.code} · {n.name}</option>)}</select>
 {subs.filter(n=>n.code===l.code&&n.policy!=='none').map(n=><select key={n.code} className={input} value={l.detail||''} required={n.policy==='required'} onChange={e=>set(lines.map((v,x)=>x===i?{...v,detail:e.target.value}:v))}><option value="">تفصیلی {n.policy==='required'?'الزامی':'اختیاری'}</option>{choices(tree,n)}</select>)}</>}
 {(['account','debit','credit'] as const).map((k,j)=>!j&&(tree?.strict||l.code)?null:<label key={k} className="min-w-0">{['حساب','بدهکار','بستانکار'][j]}
     <input type={j?'number':'text'} min={0} required maxLength={120} className={input} value={l[k]} onChange={e=>set(lines.map((v,x)=>x===i?{...v,[k]:j?Number(e.target.value):e.target.value}:v))}/></label>)}
    {lines.length>2&&<button type="button" onClick={()=>set(lines.filter((_,x)=>x!==i))}>حذف</button>}
  </div>)}
  <button type="button" disabled={lines.length>=30} className={link} onClick={()=>set([...lines,empty()])}>+ ردیف جدید</button>
  <p className={normalizeFinance('accounting',{lines})?'text-teal-600':'text-orange-600'}>اختلاف {fa(diff)} تومان · هر ردیف فقط یک طرف و هر ترکیب یک بار</p>
 </div>
}
export function Slip({row}:{row:Operation}){
 const f=row.fields;
 if(f.counter)return <p>حساب مقابل · {f.counter}</p>;
 if(f.lines)return <div>{f.fx&&<p>تاریخ مالی {date(f.fxDate)} · {fa(f.fx.units/10000)} {f.fx.code} · نرخ {fa(f.fx.rate/10000)} · اختلاف {fa(f.fx.profit)} تومان</p>}{f.source&&<Link className={link} to={f.sourceKind==='audit'?'/deputies/finance/accounting#'+f.source:f.sourceKind==='fx'?'/deputies/finance/accounting#currency':f.sourceKind==='industrial'?'/deputies/finance/accounting#industrial':f.sourceKind==='trade'?'/deputies/finance/revenue#'+f.source:f.sourceKind==='claim'?'/deputies/finance/accounting#costing':f.sourceKind==='supply'?'/supply':'/deputies/finance/'+f.sourceKind+'#'+f.source}>مشاهده سند مبدأ</Link>}{f.lines.map((l:any)=>pair([l.code,l.account,l.detail].filter(Boolean).join(' · ')+' · '+(l.debit?'بدهکار':'بستانکار')+' (تومان)',l.debit||l.credit))}</div>;
 if(!f.pay)return null;
 return <section className="space-y-3 salary-print">
  <p>{row.title}</p><b>فیش حقوق · {f.party} · {f.ref} · {row.step===2?'پرداخت شده':row.step<0?'لغو شده':'پیش‌نویس'} · تومان</b>
  <Summary result={f.result}/>
  {f.result.ytd&&<TaxSummary data={f.result.ytd}/>}
  <details><summary className={link}>مبنای محاسبه و نرخ‌ها</summary>
   {Object.entries(payLabels).map(([k,label])=>pair(label,f.pay[k]))}
   {f.pay.notice&&<p>شناسه مالیات اعلامی · {f.pay.notice}</p>}
   {f.pay.evidence&&<p>مستند · {f.pay.evidence}</p>}
   {Object.entries(allowances).map(([k,n])=>f.pay[k]?pair(n,f.pay[k]):null)}
   {f.pay.policy&&pair("سایر معافیت‌ها",f.pay.additional)}
   {f.pay.brackets.map((b:any)=>pair('درصد تا '+(b.limit?fa(b.limit):'بدون سقف'),b.rate))}
  </details>
  <button type="button" className={link+' print:hidden'} onClick={()=>window.print()}>چاپ فیش</button>
 </section>
}

function Book({records,start,end}:{records:Operation[];start:string;end:string}){
 const [selected,select]=useState('');
 const {accounts,entries}=ledger(records,start,end);
 const rows=accounts.filter(a=>!selected||selected===a.account);
 const sum=(key:string)=>rows.reduce((n,a)=>n+a[key],0);
 let balance=sum('opening');
 return <>
  <label className="block">حساب<select className={input} value={selected} onChange={e=>select(e.target.value)}><option value="">کل حساب‌ها</option>{accounts.map(a=><option key={a.account}>{a.account}</option>)}</select></label>
  <div className="overflow-auto"><table className="w-full text-right text-xs leading-9 whitespace-nowrap"><thead><tr>{['تراز آزمایشی','اول دوره','گردش بدهکار','گردش بستانکار','پایان دوره'].map(t=><th className="pl-4" key={t}>{t}</th>)}</tr></thead>
  <tbody>{rows.map(a=><tr key={a.account}><td><button className={link} onClick={()=>select(a.account)}>{a.account}</button></td>{['opening','debit','credit','balance'].map(k=><td key={k} dir="ltr">{fa(a[k])}</td>)}</tr>)}
  <tr className="font-bold border-t"><td>جمع</td>{['opening','debit','credit','balance'].map(k=><td key={k} dir="ltr">{fa(sum(k))}</td>)}</tr></tbody></table></div>
  <p className="text-xs text-slate-500">مبالغ به تومان، مانده مثبت بدهکار و منفی بستانکار است. اسناد قطعی مجاز با تاریخ قطعیت نمایش داده می‌شوند. سند حقوق فقط برای مدیر مالی و مدیرعامل قابل مشاهده است.</p>
  <h3 className="font-bold">گردش تفصیلی</h3>
  {entries.filter(l=>!selected||l.account===selected).map((l,i)=>{
   balance+=l.debit-l.credit;
   return <Link key={l.id+'-'+i} className="flex flex-wrap gap-3 text-xs hover:text-indigo-500" to={'/deputies/finance/accounting#'+l.id}>
    <span>{date(l.date)}</span><b>{l.account}</b>{l.title}<span>{l.debit?'بدهکار':'بستانکار'} {fa(l.debit||l.credit)}</span>{selected&&<span>مانده {fa(balance)}</span>}
   </Link>
  })}
 </>
}
export function tradeTotals(rows:Operation[]){
 const result={sales:0,cost:0};
 for(const r of rows)if(r.kind==='accounting'&&r.step===2&&r.fields.sourceKind==='trade'){
 result.sales+=(r.fields.tradeSales||0)/1e6;
 result.cost+=(r.fields.tradeCost||0)/1e6;
 }
 return result;
}
function metrics(rows:Operation[]){
 const sum=(kind:string,direction?:string,key='amount')=>rows.filter(r=>r.kind===kind&&(!direction||r.fields.direction===direction)).reduce((n,r)=>n+r.fields[key],0);
 const trade=tradeTotals(rows);
 const revenue=sum('revenue','درآمد')+trade.sales,expense=sum('revenue','هزینه')+trade.cost,income=sum('treasury','دریافت'),out=sum('treasury','پرداخت');
 const budget=sum('budget'),spent=sum('budget',undefined,'spent');
 return {revenue,expense,profit:revenue-expense,cash:income-out,budget,spent,income,out};
}
type Post=(url:string,body:object)=>Promise<boolean>;
export function FinancePanel({model,kind,post}:{model:Model;kind:string;post:Post}){
 const [start,from]=useState(''),[end,to]=useState('');
 const [project,setProject]=useState('');
 const [period,choose]=useState('');
 const [sales,changeSales]=useState(0),[cost,changeCost]=useState(0);
 if(kind==='treasury')return <Treasury model={model} post={post}/>;
 if(!['accounting','reports','payroll'].includes(kind))return null;
 const records=model.office.records.filter(r=>r.deputy==='finance'&&(!project||r.project===project));
 const final=records.filter(r=>r.step===model.office.schemas.finance[r.kind].steps.length-1);
 const day=(r:Operation)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(r.history.find(h=>h.step===r.step)!.at);
 const selected=final.filter(r=>(!start||day(r)>=start)&&(!end||day(r)<=end));
 const m=metrics(selected);
 const slips=final.filter(r=>r.kind==='payroll'&&(!period||period===r.fields.ref));
 const month=(r:Operation)=>new Date(day(r)).toLocaleDateString('fa-IR',{year:'numeric',month:'long'});
 const months=[...new Set([...selected].sort((a,b)=>day(b).localeCompare(day(a))).map(month))];
 const scenario=m.revenue*(1+sales/100)-m.expense*(1+cost/100);
 return <section className={box}>
  <div className="flex justify-between"><h2 className="font-bold">{kind==='accounting'?'دفتر کل و تراز آزمایشی':kind==='payroll'?'خلاصه حقوق پرداخت‌شده':'تحلیل عملکرد مالی'}</h2><button className={link+' print:hidden'} onClick={()=>window.print()}>چاپ</button></div>
  {kind==='payroll'?<>
   <select className={input} value={period} onChange={e=>choose(e.target.value)}><option value="">همه دوره‌ها</option>{[...new Set(final.filter(r=>r.kind==='payroll').map(r=>r.fields.ref))].map(v=><option key={v}>{v}</option>)}</select>
   {model.user.rights.includes("payroll.export")&&<PayFiles key={period+model.user.id} account={model.user.id} period={period}/>}
   {model.user.rights.includes("payroll.edit")&&<Annual model={model} post={post}/>}
   {pair('تعداد فیش',slips.length)}
   {pair('جمع خالص به تومان',slips.reduce((n,r)=>n+Math.round((r.fields.amount-r.fields.deduction)*1e6),0))}
  </>:<>
   <div className="grid gap-3 sm:grid-cols-3 text-xs">
    <label>از تاریخ قطعیت<CalendarInput type="date" className={input} value={start} onChange={e=>from(e.target.value)}/></label>
    <label>تا تاریخ قطعیت<CalendarInput type="date" className={input} value={end} onChange={e=>to(e.target.value)}/></label>
    {model.projects.length>0&&<label>پروژه<select className={input} value={project} onChange={e=>setProject(e.target.value)}><option value="">همه پروژه‌ها</option>{model.projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
   </div>
   {start&&end&&start>end?<p>تاریخ شروع باید قبل از پایان دوره باشد.</p>:kind==='accounting'?<>{model.user.rights.includes('supply.approve')&&<Link className={link} to="/supply#assets">دفتر دارایی‌های ثابت و استهلاک ←</Link>}<Audit {...{model,post}}/><Currency {...{model,post}}/><Industrial {...{model,post}}/><Fiscal {...{model,post}}/><Costing {...{model,post,start,end,project}}/><Books {...{model,post,records,start,end}}/><Book key={project+start+end} records={records} start={start} end={end}/></>:<>
    <p className="text-xs text-slate-500">میلیون تومان · شامل فروش خالص و بهای تمام‌شده فاکتورها، درآمد و هزینه دستی، خزانه و بودجه در بازه انتخابی</p>
    <div className="grid gap-x-6 sm:grid-cols-2">{pair('درآمد',m.revenue)}{pair('هزینه',m.expense)}{pair('سود دوره',m.profit)}{pair('خالص جریان نقد',m.cash)}{pair('مانده بودجه',m.budget-m.spent)}{pair('اختلاف نقد و سود',m.cash-m.profit)}
    {m.revenue>0&&pair('حاشیه سود (٪)',100*m.profit/m.revenue)}{m.budget>0&&pair('مصرف بودجه (٪)',100*m.spent/m.budget)}</div>
    {m.spent>m.budget&&<p className="text-rose-500">مصرف از بودجه مصوب بیشتر است.</p>}
    {m.cash<0&&<p className="text-orange-500">پرداخت‌های خزانه از دریافت‌های دوره بیشتر است.</p>}
    {months.map(v=>{
      const a=metrics(selected.filter(r=>month(r)===v));
      return <div key={v} className="flex flex-wrap gap-4 text-xs"><b>{v}</b> درآمد {fa(a.revenue)} · هزینه {fa(a.expense)} · سود {fa(a.profit)} · خالص نقد {fa(a.cash)}</div>
    })}
    <div className="rounded-xl bg-indigo-500/5 p-4 space-y-3">
     <b>تحلیل حساسیت سود</b>
     <div className="grid grid-cols-2 gap-3 text-xs">
      <label>تغییر درآمد (٪)<input type="number" className={input} value={sales} onChange={e=>changeSales(Math.max(-100,Number(e.target.value)))}/></label>
      <label>تغییر هزینه (٪)<input type="number" className={input} value={cost} onChange={e=>changeCost(Math.max(-100,Number(e.target.value)))}/></label>
     </div>
     {pair('سود فرضی',scenario)}{pair('تغییر نسبت به دوره',scenario-m.profit)}
    </div>
   </>}
  </>}
 </section>
}

function paidRows(model:Model,party:string){
 return model.office.records.filter(r=>r.kind==='payroll'&&r.step===2&&r.fields.party===party&&r.fields.ref.startsWith('1405/')).map(r=>r.fields).concat(activeSources(model,party));
}
function TaxSummary({data:d}:{data:any}){
 return <div className="rounded-xl bg-indigo-500/5 p-3 text-xs">
  <b>محاسبه تجمعی · {regimes[d.regime as keyof typeof regimes]??'تغییر حکم'} · {fa(d.months)} ماه</b>
  {pair('معافیت پایه',d.base)}{pair('معافیت عیدی مصرف‌شده',d.eidUsed)}
  {pair('معافیت غیرنقدی مصرف‌شده',d.noncashUsed)}{pair('سایر معافیت‌ها',d.other)}
  {d.due===null?<p>حکم متغیر · مبلغ قطعی طبق اعلام سازمان مالیاتی</p>:pair('مالیات محاسبه‌شده',d.due)}{pair('مالیات کسرشده قبلی',d.paid)}
  {d.balance!==null&&pair(d.balance<0?'مازاد کسر برای پیگیری':'کسری مالیات',Math.abs(d.balance))}
 </div>
}
function Annual({model,post}:{model:Model;post:Post}){
 const [party,select]=useState('');
 const people=[...new Set(model.office.records.filter(r=>r.kind==='payroll'&&r.step>=0&&r.fields.ref.startsWith('1405/')).map(r=>r.fields.party as string))];
 const rows=paidRows(model,party);
 const summary=annual(rows,12);
 const history=model.office.settlements?.filter(s=>s.party===party)??[];
 const [assessment,set]=useState('');
 const pending=model.office.records.some(r=>r.kind==='payroll'&&r.fields.party===party&&r.fields.ref.startsWith('1405/')&&[0,1].includes(r.step));
 return <details className="rounded-xl border border-slate-300/50 p-4 space-y-3">
  <summary className={link+' cursor-pointer'}>تسویه تجمیعی سال ۱۴۰۵</summary>
  <p className="text-xs leading-6">برآورد سال کامل از فیش‌های پرداخت‌شده و مستندات سایر کارفرمایان. مبلغ قطعی کل منابع و شماره مرجع را وارد کنید. ثبت تطبیق باعث برداشت یا استرداد وجه نمی‌شود.</p>
  <select className={input} aria-label="پرسنل تسویه" value={party} onChange={e=>{select(e.target.value);set('')}}><option value="">انتخاب کد پرسنلی</option>{people.map(id=><option key={id}>{id}</option>)}</select>
  <a className={link} href="https://my.tax.gov.ir/" target="_blank" rel="noreferrer">ورود به درگاه مالیاتی برای پیگیری دستی ↗</a>
  {party&&<TaxCases key={party} model={model} party={party} post={post}/>}
  {party&&!summary&&<p>پس از ثبت گواهی، فیش‌های باز را بازبینی و نهایی کنید.</p>}
  {summary&&rows.some(r=>!r.external)&&<>
    <p>{fa(rows.length)} رکورد درآمد</p><p>{rows.map(f=>f.ref+' · '+(f.employer??'داخلی')+' · '+(regimes[(f.pay?.regime??'general') as keyof typeof regimes])).sort().join(' | ')}</p>
    <TaxSummary data={summary}/>
    {pending?<p>فیش باز وجود دارد. ابتدا تعیین تکلیف کنید.</p>:<form key={party} className="space-y-3" onSubmit={async e=>{
      e.preventDefault();const form=e.currentTarget;
      if(await post('annual-tax',{party,reference:new FormData(form).get('reference'),assessment:Number(assessment),revision:history[0]?.revision??0,count:rows.length,paid:summary.paid,due:summary.due})){form.reset();set('')}
    }}>
     <label>مالیات قطعی کل کارفرمایان به تومان<input type="number" required min="0" value={assessment} onChange={e=>set(e.target.value)} className={input}/></label>
     <label>شناسه مستند تطبیق<input name="reference" required maxLength={120} className={input}/></label>
     {assessment!==''&&pair(+assessment<summary.paid?'اضافه‌کسر':'کسری',Math.abs(+assessment-summary.paid))}
     <button className={link}>ثبت نسخه تطبیق سالانه</button>
    </form>}
    {history.map(h=><div key={h.revision} className="text-xs border-t pt-3">
     {h.reference} · {h.actor} · {new Date(h.at).toLocaleString('fa-IR')} · {fa(h.snapshot.count)} فیش
     {h.snapshot.count!==rows.length&&' · نیازمند تطبیق مجدد'}
     {pair('قطعی اعلامی',h.assessment)}{pair(h.assessment<h.snapshot.paid?'اضافه‌کسر':'کسری',Math.abs(h.assessment-h.snapshot.paid))}
    </div>)}
  </>}
 </details>
}

function activeSources(model:Model,party:string){
 const events=model.office.taxCases?.filter(e=>e.party===party)??[];
 return events.filter(e=>e.type==='income'&&!events.some(x=>x.type==='void'&&x.target===e.id));
}
const stages:Record<string,string>={prepared:'آماده‌سازی',submitted:'درخواست ثبت‌شده حقوق‌بگیر',approved:'تأیید اداره مالیاتی',received:'وصول وجه',offset:'تهاتر بدهی',rejected:'رد درخواست',cancelled:'لغو پیش‌نویس'};
const nextStages:Record<string,string[]>={prepared:['submitted','cancelled'],submitted:['approved','rejected'],approved:['received','offset']};
function TaxCases({model,party,post}:{model:Model;party:string;post:Post}){
 const events=model.office.taxCases?.filter(e=>e.party===party)??[];
 const active=activeSources(model,party);
 const history=events.filter(e=>e.type==='refund');
 const last=history.at(-1);
 const latest=model.office.settlements?.find(h=>h.party===party);
 const open=last&&nextStages[last.stage];
 const stale=latest&&(latest.snapshot.count!==paidRows(model,party).length||(latest.snapshot.sources??[]).join()!==active.map(e=>e.id).join());
 const available=latest?latest.snapshot.paid-latest.assessment-history.filter(e=>['received','offset'].includes(e.stage)).reduce((n,e)=>n+e.value,0):0;
 const ref=<label>شماره مستند یا رهگیری<input className={input} name="reference" maxLength={120} required/></label>;
 return <div className="space-y-3">
  <details className={box}>
   <summary className={link+' cursor-pointer'}>درآمد سایر کارفرمایان · {fa(active.length)}</summary>
   <p className="text-xs">فقط اطلاعات گواهی کارفرمای دیگر را وارد کنید. پس از ثبت گواهی، فیش‌های باز را ویرایش و دوباره ذخیره کنید. معافیت عمومی و سقف‌های عیدی و غیرنقدی یک بار در مجموع اعمال می‌شوند.</p>
   {active.map(a=><details key={a.id}><summary>{a.employer} · {a.ref} · {fa(a.result.gross)} تومان</summary>
     <p>{a.reference} · مالیات {fa(a.result.tax)} · {a.actor}</p>
     {!open&&<form onSubmit={e=>{e.preventDefault();post('tax-cases',{party,type:'void',target:a.id,reference:new FormData(e.currentTarget).get('reference')})}}>{ref}<button className="text-rose-500">ابطال با مستند</button></form>}
   </details>)}
   {!open&&<form className="grid gap-3 sm:grid-cols-2 text-xs" onSubmit={async e=>{
     e.preventDefault();const form=e.currentTarget,d=new FormData(form);
     const data=Object.fromEntries([...d].map(([k,v])=>[k,['employer','ref','reference','regime'].includes(k)?v:Number(v)]));
     if(await post('tax-cases',{...data,party,type:'income'}))form.reset();
   }}>
    <label>شناسه کارفرمای دیگر<input required name="employer" maxLength={120} className={input}/></label>
    <label>ماه<select name="ref" className={input}>{Array.from({length:12},(_,i)=><option key={i}>{'1405/'+String(i+1).padStart(2,'0')}</option>)}</select></label>
    <label>حکم<select name="regime" className={input}>{Object.entries(regimes).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
    {ref}
    {Object.entries({gross:'ناخالص با مزایا',insurance:'بیمه کارمند',tax:'مالیات کسر شده',eid:'عیدی در ناخالص',noncash:'غیرنقدی در ناخالص',additional:'سایر اقلام معاف بدون بیمه و عیدی و غیرنقدی'}).map(([key,label])=><label key={key}>{label} (تومان)<input name={key} type="number" min={key==='gross'?1:0} defaultValue={key==='gross'?undefined:0} required className={input}/></label>)}
    <button className={link}>ثبت گواهی درآمد</button>
   </form>}
  </details>
  <details className={box}>
   <summary className={link+' cursor-pointer'}>پیگیری استرداد مالیات حقوق</summary>
   <p className="text-xs">ثبت داخلی بر پایه مستندات حقوق‌بگیر و اداره مالیاتی است. هیچ درخواستی از این صفحه ارسال نمی‌شود.</p>
   {history.map(h=><p key={h.id} className="text-xs">{stages[h.stage]} · {fa(h.value)} تومان · {h.reference} · {h.actor} · {new Date(h.at).toLocaleDateString('fa-IR')}</p>)}
   {stale?<p>تطبیق قبلی به‌روز نیست.</p>:available>0&&latest?<form key={last?.id??0} className="space-y-3" onSubmit={e=>{
     e.preventDefault();const d=new FormData(e.currentTarget);
     post('tax-cases',{party,type:'refund',stage:d.get('stage'),value:Number(d.get('value')),reference:d.get('reference'),previous:last?.id??0,revision:latest.revision});
   }}>
    {pair('مانده اضافه‌کسر به تومان',available)}
    <select className={input} name="stage">{(open??['prepared']).map((v:string)=><option key={v} value={v}>{stages[v]}</option>)}</select>
    <label>مبلغ مستند به تومان<input name="value" className={input} required type="number" min={1} max={open?last?.value:available} defaultValue={open?last?.value:available}/></label>
    {ref}<button className={link}>ثبت وضعیت داخلی</button>
   </form>:<p>تطبیق دارای اضافه‌کسر باز وجود ندارد.</p>}
  </details>
 </div>
}
import {Audit} from './Audit';
import {Currency} from './Currency';
import {Industrial} from './Industrial';
import {Fiscal} from "./Fiscal";
import {Treasury} from "./Treasury";
import {Costing} from "./Costing";
function Books({model,post,records,start,end}:{model:Model;post:Post;records:Operation[];start:string;end:string}){
 const {chart,locks}=model.office.books??{chart:[],locks:[]};
 const [q,set]=useState('');
 const code=(s:string)=>model.office.books&&resolve(model.office.books,{account:s}).code||chart.find(a=>a.name===s)?.code||'—';
 const {entries,accounts}=ledger(records,start,end);
 const journals=[...new Set(entries.map(l=>l.id))].map(id=>entries.filter(l=>l.id===id));
 const admin=model.user.role==='ceo';
 return <>
 <details className="space-y-3"><summary>کدینگ حساب‌ها و کنترل دوره مالی</summary>
 {model.office.books&&<Chart t={model.office.books} manage={admin||(model.user.role==="unit_manager"&&model.user.rights.includes("finance.approve")&&model.user.rights.includes("finance.edit"))} {...{post,records,start,end}}/>}<p>قفل دوره بر اساس تاریخ قطعی شدن سند به وقت تهران اعمال می‌شود.</p>
 {admin&&<form className="grid sm:grid-cols-3 gap-2" onSubmit={e=>{e.preventDefault();if(confirm('صدور سند قطعی در این بازه متوقف شود؟'))post('books',{...Object.fromEntries(new FormData(e.currentTarget)),action:'close'})}}><CalendarInput className={input} type="date" name="start" required/><CalendarInput className={input} type="date" name="finish" required/><button className={link}>بستن بازه</button></form>}
 {locks.map(l=><div key={l.start}>{persianDate(l.start)} تا {l.finish} · بسته {admin&&<button className={link} onClick={()=>confirm('بازه باز شود؟')&&post('books',{...l,action:'open'})}>بازگشایی</button>}</div>)}</details>
 <details className="space-y-3"><summary>دفتر روزنامه · {fa(journals.length)} سند</summary>
 <input value={q} className={input} onChange={e=>set(e.target.value)} placeholder="جست‌وجوی عنوان، حساب یا کد"/>
 {journals.filter(lines=>lines.some(l=>[l.title,l.account,code(l.account)].join(' ').includes(q))).map(lines=>{
 const l=lines[0],source=records.find(r=>r.id===l.id)?.fields.sourceKind;
 return <div key={l.id} className="border-t py-2"><Link className={link} to={'/deputies/finance/accounting#'+l.id}>{date(l.date)} · {l.title}</Link>
 {source==='supply'&&<Link to="/supply" className={link}> · گردش انبار</Link>}
 {lines.map((v,i)=><div key={i} className="flex justify-between gap-2"><span>{v.code||code(v.account)} · {v.account} {v.detail}</span><span>{v.debit?'بدهکار':'بستانکار'} {fa(v.debit||v.credit)}</span></div>)}</div>
 })}
 </details>
 <details><summary>تراز شش‌ستونی</summary><div className="overflow-auto"><table className="w-full whitespace-nowrap text-right leading-9"><thead><tr>{['حساب','اول دوره بدهکار','اول دوره بستانکار','گردش بدهکار','گردش بستانکار','مانده بدهکار','مانده بستانکار'].map(t=><th key={t} className="pl-4">{t}</th>)}</tr></thead><tbody>
 {accounts.map(a=><tr key={a.account}><td>{code(a.account)} · {a.account}</td>{[Math.max(a.opening,0),Math.max(-a.opening,0),a.debit,a.credit,Math.max(a.balance,0),Math.max(-a.balance,0)].map((v,i)=><td key={i}>{fa(v)}</td>)}</tr>)}
 </tbody></table></div></details>
 </>
}

