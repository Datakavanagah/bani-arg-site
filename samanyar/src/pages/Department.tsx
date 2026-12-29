import {PersianField} from './PersianField';
import {Activity as MetricIcon} from 'lucide-react';
import {Focus,Response,Queue,Reply,Amendments} from './Coordination';
import {downloadCsv} from '../showcase/utils/format';
import {useProjects} from './Central';
import {formatPercent} from '../showcase/utils/format';
import {Drawer} from '../components/ui/Drawer';
import {LegalDashboard} from '../showcase/pages/deputies/LegalDashboard';
import {CommercialDashboard} from '../showcase/pages/deputies/CommercialDashboard';
import {FinanceDashboard} from '../showcase/pages/deputies/FinanceDashboard';
import {TechnicalDashboard} from '../showcase/pages/deputies/TechnicalDashboard';
import {TechnologyDashboard} from '../showcase/pages/deputies/TechnologyDashboard';
const dashboards={legal:LegalDashboard,commercial:CommercialDashboard,finance:FinanceDashboard,technical:TechnicalDashboard,technology:TechnologyDashboard};
import {contractColumns} from '../showcase/pages/deputies/ContractColumns';
import {FilePlus2} from 'lucide-react';
const deputyHeaders:Record<string,{title:string;subtitle:string}>={
  "commercial": {
    "title": "معاونت بازرگانی و توسعه سرمایه‌گذاری",
    "subtitle": "مدیریت قیف فرصت‌های تجاری، فروش پروژه‌ها، مشتریان کلیدی و سرمایه‌گذاری داخلی و خارجی"
  },
  "finance": {
    "title": "معاونت اداری و مالی",
    "subtitle": "مدیریت جریان نقدی، حسابداری جامع، خزانه‌داری، بودجه، منابع انسانی، دبیرخانه و تدارکات"
  },
  "legal": {
    "title": "معاونت حقوقی و قراردادها",
    "subtitle": "مدیریت چرخه عمر قراردادها، پرونده‌های قضایی، تثبیت اسناد املاک و تضامین بانکی"
  },
  "technical": {
    "title": "معاونت فنی و مهندسی",
    "subtitle": "راهبری پروژه‌های عمرانی، دفتر فنی، طراحی، متره و برآورد و ایمنی کارگاه‌ها"
  },
  "technology": {
    "title": "معاونت فناوری و تحول دیجیتال",
    "subtitle": "پایش سرویس‌های سازمانی، زیرساخت شبکه، هوش مصنوعی و میز خدمات فناوری اطلاعات"
  }
};
import {DataTable,type Column} from '../components/ui/DataTable';
import {StatusLabel} from '../components/ui/StatusLabel';
import {SlidersHorizontal} from 'lucide-react';
import {SubmenuBar} from '../components/ui/SubmenuBar';
import {SiteControl} from './SiteControl';
import {Module} from './Module';
import {Choices,Steps} from './Choices';
import {CRM} from './CRM';
import {ReportBuilder} from './ReportBuilder';
import {FinancialBI} from './FinancialBI';
import {Vat} from './Vat';
import {Trade} from './Trade';
import {tradeTotals,Salary,Journal,Slip,FinancePanel} from './Finance';
import {useState} from 'react';
import {Link,useParams,useLocation,useNavigate} from 'react-router-dom';
import {ArrowUpLeft,CalendarClock,Plus,Printer,ChevronLeft} from 'lucide-react';
import {PageHeader} from '../components/ui/PageHeader';
import {Modal} from '../components/ui/Modal';
import {Office,officeLinks,type Model,type Operation,type Schema} from './Office';
import type {NavItem} from '../data/navigation';

const panel='rounded-2xl border border-[#E7EAF2] bg-white dark:bg-[#10162A] dark:border-[#1E2642] p-5 space-y-4';
const field='w-full min-w-0 rounded-xl px-3 py-2.5 text-sm bg-[#F5F7FB] border border-[#E7EAF2] dark:bg-[#0B1020] dark:border-[#1E2642]';
const btn='inline-flex items-center gap-2 rounded-xl brand-btn px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50';
const muted='text-xs text-slate-500 dark:text-slate-400';
const num=(n:number)=>n.toLocaleString('fa-IR',{maximumFractionDigits:6});
const date=(v:string|number)=>new Date(v).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'});
const day=(offset=0)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(Date.now()+offset*86400000);
const path=(r:Operation)=>'/deputies/'+r.deputy+'/'+r.kind;
const title=(r:Operation)=>officeLinks.find(i=>i.id===r.deputy)?.subItems?.find(s=>s.path===path(r))?.label;
const status=(schema:Schema,step:number)=>schema.steps[step]??'لغو شده';
const money=['amount','rate','spent','deduction'];
const total=(r:Operation)=>r.fields.amount!=null?r.fields.amount-(r.fields.deduction??0):r.fields.quantity*r.fields.rate;
const sum=(records:Operation[],kind:string,direction?:string)=>records.filter(r=>r.kind===kind&&(!direction||r.fields.direction===direction)).reduce((acc,r)=>acc+total(r),0);
function state(model:Model){
  const closed=(r:Operation)=>r.step===model.office.schemas[r.deputy][r.kind].steps.length-1;
  const open=model.office.records.filter(r=>r.step>=0&&!closed(r));
  const due=open.filter(r=>r.deadline<=day(7)).sort((a,b)=>a.deadline.localeCompare(b.deadline));
  return {open,due,closed,final:model.office.records.filter(closed)};
}
function indicators(model:Model,key:string):[string,number][]{
  const {final,open,due}=state(model);
  const finished=final.filter(r=>r.deputy===key);
  const trade=tradeTotals(finished);
  const rows=open.filter(r=>r.deputy===key);
  switch(key){
    case 'finance':return [['دریافت قطعی',sum(finished,'treasury','دریافت')],['پرداخت قطعی',sum(finished,'treasury','پرداخت')],['خالص درآمد و هزینه',sum(finished,'revenue','درآمد')-sum(finished,'revenue','هزینه')+trade.sales-trade.cost],['مانده بودجه',finished.filter(r=>r.kind==='budget').reduce((n,r)=>n+r.fields.amount-r.fields.spent,0)]];
    case 'legal':return [['قرارداد فعال',rows.filter(r=>r.kind==='contracts'&&r.step===2).length],['پرونده باز',rows.filter(r=>r.kind==='cases').length],['تضمین معتبر',rows.filter(r=>r.kind==='guarantees'&&r.step===1).length],['سررسید تا ۷ روز و معوق',due.filter(r=>r.deputy===key).length]];
    case 'technical':return [['پروژه در اجرا',rows.filter(r=>r.kind==='projects'&&r.step===1).length],['بازرسی باز',rows.filter(r=>r.kind==='hse').length],['نقشه ابلاغی',finished.filter(r=>r.kind==='design').length],['برآورد تأییدشده (میلیون تومان)',sum(finished,'estimation')]];
    case 'commercial':return [['مشتری ثبت‌شده',[...rows,...finished].filter(r=>r.kind==='clients').length],['فرصت باز',rows.filter(r=>r.kind==='opportunities').length],['فروش پروژه‌ها',sum(finished,'sales')],['فروش خالص کالا',(model.office.trade?.docs||[]).filter(d=>d.sale&&!d.quote&&d.state==='posted').reduce((n,d)=>n+(d.original?-d.net:d.net)/1e6,0)],['ارزش مورد انتظار فرصت‌ها',rows.filter(r=>r.kind==='opportunities').reduce((n,r)=>n+total(r)*r.fields.percent/100,0)]];
    default:return [['تیکت باز',rows.filter(r=>r.kind==='support').length],['تیکت رفع شده',finished.filter(r=>r.kind==='support').length],['موارد بحرانی',rows.filter(r=>r.fields.level==='بحرانی').length],['تجهیزات بالای ۸۰٪ ظرفیت',[...rows,...finished].filter(r=>r.kind==='infrastructure'&&r.fields.percent>=80).length]];
  }
}
function Metrics({rows}:{rows:[string,number][]}){
  return <div className="unit-tiles">{rows.map(([k,v])=><div key={k} className={v<0?'negative':''}>
    <i><MetricIcon size={16}/></i><small>{k}</small><b dir="ltr">{num(v)}</b>
  </div>)}</div>
}
function Deadlines({rows}:{rows:Operation[]}){
  return <section className={panel+" unit-deadlines"}><h2 className="flex items-center gap-2 font-bold"><CalendarClock size={18} className="text-orange-500"/>سررسیدهای معوق و ۷ روز آینده <b>{num(rows.length)}</b></h2>
    {!rows.length&&<p className={muted}>سررسید نزدیکی وجود ندارد.</p>}
    <div className="max-h-80 overflow-auto print:max-h-none">{rows.map(r=><Link className="flex items-center justify-between gap-3 py-3 text-sm hover:text-indigo-500" key={r.id} to={path(r)+'#'+r.id}>
      <span className="min-w-0 truncate">{r.title}<small className={'block '+muted}>{title(r)}</small></span><span className={'shrink-0 text-xs '+(r.deadline<day()?'text-rose-500':'text-orange-500')}>{date(r.deadline)}</span>
    </Link>)}</div></section>
}
const printButton=<button className={btn+' print:hidden'} onClick={()=>window.print()}><Printer size={16}/>چاپ گزارش</button>;
import {Talent} from './Talent';
export function Executive({model}:{model:Model}){
  const {office,projects,schedule,data,user}=model;
  const {open,due,final}=state(model);
  const units=officeLinks.filter(i=>i.section==='deputy');
  const decisions=data.tickets.filter(t=>t.stage==='final');
  const work=schedule.work.filter(w=>w.progress<100);
  const cash=final.filter(r=>r.kind==='treasury');
  const months=[...new Set(cash.map(r=>new Date(r.history.find(h=>h.step===r.step)!.at).toLocaleDateString('fa-IR',{year:'numeric',month:'long',timeZone:'Asia/Tehran'})))].slice(0,6);
  const [tab,switchTo]=useState('daily');
  const pending=decisions.length+(data.flows?.cases.filter(f=>f.actionable).length??0);
  const daily=tab==='daily';
  const empty=!projects.length&&!office.records.length&&!pending&&!schedule.meetings.length&&!work.length;
  return <div className="space-y-5">
    <PageHeader kicker={user.name} title="داشبورد مدیرعامل" subtitle={date(Date.now())} actions={<Link className={btn} to="/inbox">کارتابل و درخواست‌ها ({num(pending)})</Link>}/>
    <div className="flex flex-wrap gap-x-6 border-b border-slate-200 dark:border-slate-700 print:hidden">
      {Object.entries({daily:'کارهای امروز',units:'معاونت‌ها',trends:'تحلیل عملکرد',help:'راهنما و خلاصه هوشمند'}).map(([id,label])=>
        <button key={id} aria-pressed={tab===id} onClick={()=>switchTo(id)} className="border-b-2 pb-3 pt-1 text-sm font-bold border-transparent text-slate-500 hover:text-indigo-500 aria-pressed:border-indigo-600 aria-pressed:text-indigo-700 dark:aria-pressed:text-indigo-300">{label}</button>)}
    </div>
    {daily&&<div className="grid gap-3 grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
     {([['پروژه‌های فعال',projects.filter(p=>p.status!=='تکمیل‌شده').length,'/projects'],['منتظر تصمیم',pending,'/inbox'],['جلسات امروز',schedule.meetings.filter(m=>m.day===day()).length,'/meetings'],['کارهای باز',work.length,'/meetings#mine'],['قراردادها',office.records.filter(r=>r.kind==='contracts'&&r.step>=0).length,'/deputies/legal/contracts'],['اسناد',office.documents.length,'/documents']] as const).map(([label,value,url],i)=>
      <Link key={label} to={url} className="rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-700 hover:border-indigo-400">
        <span className="flex justify-between items-center text-xs">{label}<ArrowUpLeft size={17} className={['text-indigo-500','text-orange-500','text-teal-500'][i%3]}/></span>
        <b className="block text-2xl mt-2">{num(value)}</b>
      </Link>)}
    </div>}
    {daily&&empty&&<section className={panel}><h2 className="font-bold">برای شروع یک پروژه یا جلسه ثبت کنید</h2><Link className={btn} to="/projects">پروژه‌ها</Link> <Link className={btn} to="/meetings">جلسات</Link></section>}
    {tab==='help'&&<section className={panel}><h2 className="font-bold">اولویت امروز</h2>
      <p>{pending?'ابتدا درخواست‌های منتظر تصمیم را بررسی کنید.':due.length?'مهلت پرونده‌های معاونت‌ها را بررسی کنید.':'درخواستی منتظر تصمیم شما نیست.'}</p>
      <Link className={btn} to={pending?'/inbox':'/reports'}>بررسی موارد</Link> <a className="text-indigo-500" href="/app/samanyar-comprehensive-guide.pdf" target="_blank" rel="noreferrer">راهنمای سامانه</a></section>}
    <div className={daily&&!empty?'space-y-5':'hidden print:block'}>


    <div className="rounded-2xl bg-gradient-to-l from-[#0B1020] to-[#202854] p-6 text-white flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-teal-300 text-xs mb-2">تصمیم‌های امروز</p><h2 className="font-bold text-lg">{num(decisions.length+(data.flows?.cases.filter(f=>f.actionable).length??0))} درخواست منتظر تصمیم شما</h2>
      <p className="mt-2 text-sm text-slate-300">{num(open.filter(r=>r.deadline<day()).length)} مورد معوق در معاونت‌ها · {num(work.filter(w=>w.deadline<day()).length)} وظیفه یا مصوبه معوق</p></div>
      <Link to="/inbox" className={btn}>بررسی کارتابل <ArrowUpLeft size={16}/></Link>
    </div>
    </div><div className={tab==="units"?"space-y-5":"hidden print:block"}>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={panel}><h2 className="font-bold">عملکرد معاونت‌ها</h2>
        {units.map(i=>{
          const done=final.filter(r=>r.deputy===i.id).length;
          const active=open.filter(r=>r.deputy===i.id).length;
          return <Link key={i.id} to={i.path+'/dashboard'} className="block space-y-2 hover:text-indigo-500">
            <div className="flex items-center gap-2 text-sm"><b>{i.label}</b><span className={'mr-auto '+muted}>{num(active)} باز · {num(done)} نهایی</span><ChevronLeft size={15}/></div>
            <div className="rounded-full bg-slate-100 dark:bg-slate-800 h-2"><div className="rounded-full h-full bg-teal-500" style={{width:100*done/(done+active||1)+'%'}}/></div></Link>
        })}</section>
      <Deadlines rows={due}/>
    </div>
    </div><div className={tab==="trends"?"space-y-5":"hidden print:block"}>{printButton}<FinancialBI model={model} compact/><Talent actor={user.id} version={data}/>
    <Link to="/deputies/finance/reports" className="block font-bold">وضعیت مالی <small className={muted}>میلیون تومان · اسناد نهایی</small></Link>
    <Metrics rows={indicators(model,'finance')}/>
    {months.length>0&&<section className={panel}><h2 className="font-bold">گردش خزانه بر اساس ماه ثبت قطعی</h2>{months.map(m=>{
      const list=cash.filter(r=>new Date(r.history.find(h=>h.step===r.step)!.at).toLocaleDateString('fa-IR',{year:'numeric',month:'long',timeZone:'Asia/Tehran'})===m);
      const income=sum(list,'treasury','دریافت'),expense=sum(list,'treasury','پرداخت');
      return <div className="flex flex-wrap gap-4 text-sm" key={m}><b>{m}</b><span className="text-teal-600">دریافت {num(income)}</span><span className="text-rose-500">پرداخت {num(expense)}</span>خالص {num(income-expense)}</div>
    })}</section>}
    </div><div className={daily&&!empty?"space-y-5":"hidden print:block"}>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={panel}><Link className="font-bold" to="/projects">پیشرفت پروژه‌ها · {num(projects.length)}</Link>
        {projects.map(p=><Link to={'/projects/'+p.id} key={p.id} className="block text-sm"><div className="flex justify-between mb-2"><span>{p.title}</span><b>{num(p.progress)}٪</b></div><div className="rounded-full h-2 bg-slate-100 dark:bg-slate-800"><div className="h-full bg-indigo-500 rounded-full" style={{width:p.progress+'%'}}/></div></Link>)}</section>
      <section className={panel}><Link className="font-bold" to="/meetings">جلسات آینده و پیگیری مصوبات</Link>
        {schedule.meetings.filter(m=>m.day>=day()).sort((a,b)=>a.day.localeCompare(b.day)).slice(0,4).map(m=><p key={m.id} className="text-sm">{m.title} · {date(m.day)} · {m.time}</p>)}
        <p className={muted}>{num(work.length)} وظیفه و مصوبه باز</p>
        {work.sort((a,b)=>a.deadline.localeCompare(b.deadline)).slice(0,4).map(w=><Link key={w.id} className="block text-sm" to="/meetings">{w.title} · {w.assignee} · {date(w.deadline)}</Link>)}
      </section>
    </div>
    <section className={panel}><h2 className="font-bold">آخرین تغییرات تخصصی</h2>
      {office.records.slice(0,6).map(r=><Link className="block text-sm" key={r.id} to={path(r)+'#'+r.id}>{r.title} · {title(r)} · {status(office.schemas[r.deputy][r.kind],r.step)} · {r.history.at(-1)?.actor}</Link>)}
      {!office.records.length&&<p className={muted}>هنوز رکوردی ثبت نشده است.</p>}
    </section></div>
  </div>
}

type Props={model:Model;item:NavItem;post:(url:string,data:object)=>Promise<boolean>;busy:boolean;error:string};
const numeric=(key:string)=>[...money,'quantity','percent','planned','hours','workers'].includes(key);
const caption=(key:string,label:string|string[])=>Array.isArray(label)?key==='level'?'اولویت':key==='weather'?'آب‌وهوا':'نوع':label+(money.includes(key)?' (میلیون تومان)':key==='percent'?' (٪)':'');
function readFields(schema:Schema,form:FormData){
  const fields=Object.fromEntries(Object.keys(schema.fields).map(k=>[k,numeric(k)?Number(form.get(k)):form.get(k)]));
  if(form.get('startDate'))fields.startDate=form.get('startDate');
  if(form.has('counter'))fields.counter=form.get('counter');
  if(form.has('pay'))fields.pay=JSON.parse(String(form.get('pay')));
  if(form.has('lines'))fields.lines=JSON.parse(String(form.get('lines')));
  return {fields,title:form.get('title'),deadline:form.get('deadline'),note:form.get('note')};
}
function Fields({schema,model,row,project}:{project?:string;schema:Schema;model:Model;row?:Operation}){
  const [startDate,setStartDate]=useState(row?.fields.startDate??'');
  const site=schema===model.office.schemas.technical?.site;
  return <div className="moduleFields grid gap-4 sm:grid-cols-2 text-xs">
    <label className="sm:col-span-2">عنوان<input className={field} name="title" defaultValue={row?.title} required pattern=".*\S.*" maxLength={160}/></label>
    {schema===model.office.schemas.finance?.payroll?<Salary row={row} model={model}/>:schema===model.office.schemas.finance?.accounting?<Journal row={row} model={model}/>:Object.entries(schema.fields).map(([key,label])=><label key={key}>{caption(key,label)}
      {Array.isArray(label)?<select className={field} name={key} defaultValue={row?.fields[key]}>{label.map(v=><option key={v}>{v}</option>)}</select>:
      site&&key==="ref"?<PersianField required type="date" name={key} max={day()} className={field} defaultValue={row?.fields.ref??day()}/>:numeric(key)?<input required className={field} type="number" step={key==="workers"?1:0.01} min={['quantity','amount','rate'].includes(key)?0.01:0} max={['percent','planned'].includes(key)?100:1e10} name={key} defaultValue={row?.fields[key]}/>:
      <input className={field} name={key} defaultValue={row?.fields[key]} required pattern=".*\S.*" maxLength={180}/>}</label>)}
    {schema===model.office.schemas.finance?.treasury&&<label>حساب مقابل سند خودکار<input name="counter" className={field} required pattern=".*\S.*" maxLength={120} list="counterAccounts" defaultValue={row?.fields.counter} placeholder="مثلاً حقوق پرداختنی"/><datalist id="counterAccounts">{['حقوق پرداختنی','حق بیمه پرداختنی','مالیات حقوق پرداختنی','حساب‌های دریافتنی','حساب‌های پرداختنی','حساب واسط خزانه'].map(a=><option key={a}>{a}</option>)}</datalist></label>}
    {schema===model.office.schemas.legal?.contracts&&<label>شروع قرارداد<PersianField type="date" name="startDate" value={startDate} onChange={e=>setStartDate(e.target.value)} className={field}/></label>}
    <label>تاریخ پیگیری یا سررسید<PersianField required type="date" name="deadline" min={startDate||undefined} defaultValue={row?.deadline} className={field}/></label>
    {!row&&model.projects.length>0&&<label>پروژه مرتبط<select className={field} name="project" defaultValue={project} required={site}><option value="">{site?"انتخاب پروژه":"بدون پروژه"}</option>{model.projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
    <label className="sm:col-span-2">توضیحات<textarea className={field} name="note" maxLength={1000}/></label>
  </div>
}
function permits(model:Model,deputy:string,kind:string,action:string){
 const {rights,role}=model.user;
 return role!=='viewer'&&rights.includes(deputy+'.'+action)&&(!['hr','payroll','personnel'].includes(kind)||rights.includes('payroll.'+(action==='cancel'?'approve':action)));
}
function ContractReview({row,schema,model}:{row:Operation;schema:Schema;model:Model}){
  const remaining=Math.round((Date.parse(row.deadline)-Date.parse(day()))/86400000);
  const closed=row.step<0||row.step===schema.steps.length-1;
  const docs=model.office.documents.filter(doc=>row.links?.includes(doc.id));
  const warnings=[
    !closed&&remaining<0&&'تاریخ پایان گذشته است.',
    !closed&&remaining>=0&&remaining<=30&&num(remaining)+' روز تا پایان قرارداد باقی مانده است.',
    !row.fields.startDate&&'تاریخ شروع ثبت نشده است.',
    row.links&&!docs.length&&'پیوست قابل مشاهده‌ای وجود ندارد.',
    !closed&&row.step<2&&'قرارداد هنوز به مرحله فعال نرسیده است.'
  ].filter(Boolean);
  function download(){
    const text=[row.title,'شماره قرارداد · '+row.fields.ref,'طرف قرارداد · '+row.fields.party,
      'مبلغ · '+num(row.fields.amount)+' میلیون تومان','شروع · '+(row.fields.startDate?date(row.fields.startDate):'ثبت نشده'),
      'پایان · '+date(row.deadline),'وضعیت · '+status(schema,row.step),'موارد پیگیری',...warnings,
      'پیوست‌های قابل مشاهده',...docs.map(d=>d.title+' · '+d.version),'گردش پرونده',
      ...row.history.map(h=>[date(h.at),h.actor,status(schema,h.step),h.note].join(' · '))].join('\r\n');
    const href=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=href;a.download='contract-'+row.id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
  }
  return <section className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">بررسی ریسک و مهلت قرارداد</h3>
      <button className="brand-soft rounded-xl px-3 py-2 text-xs" onClick={download}>دریافت خلاصه قرارداد</button></div>
    <p>شروع · {row.fields.startDate?date(row.fields.startDate):'ثبت نشده'} ⟵ پایان · {date(row.deadline)}</p>
    {warnings.length?<ul className="list-inside list-disc space-y-1 text-xs leading-6 text-amber-700 dark:text-amber-300">{warnings.map(w=><li key={String(w)}>{w}</li>)}</ul>:<p className={muted}>هشداری درباره تاریخ‌ها و مدارک ثبت‌شده وجود ندارد.</p>}
  </section>
}
function Details({row,schema,model,post,busy,error}:Props&{row:Operation;schema:Schema}){
  const [editing,edit]=useState(false);
  const [note,setNote]=useState('');
  const may=(action:string)=>permits(model,row.deputy,row.kind,action);
  const manager=['ceo','unit_manager'].includes(model.user.role);
  const next=schema.steps[row.step+1];
  async function send(action:string){
    if(await post('operations/'+row.id,{action,version:row.version,note}))setNote('');
  }
  if(editing&&row.step===0)return <form className="space-y-4" onSubmit={async e=>{
    e.preventDefault();
    if(await post('operations/'+row.id,{action:'edit',version:row.version,...readFields(schema,new FormData(e.currentTarget))}))edit(false);
  }}>
    <Fields schema={schema} model={model} row={row}/>
    {error&&<p role="alert">{error}</p>}
    <button disabled={busy} className={btn}>ذخیره اصلاحات</button>
    <button type="button" className="mr-3" onClick={()=>edit(false)}>انصراف</button>
  </form>;
  return <div className="space-y-4 text-sm moduleDetail">
    {row.kind==='contracts'&&<ContractReview row={row} schema={schema} model={model}/>}
    {row.kind==='support'&&<Response sla={row.history.filter(h=>h.sla).at(-1)?.sla}/>}
    {row.kind==='support'&&row.deputy==='technology'&&may('edit')&&row.step>=0&&row.step<2&&<Reply agent approve={may('approve')} row={row} post={post}/>}
    {row.step>=0&&<Steps steps={schema.steps} step={row.step}/>}
    <div className="grid grid-cols-2 gap-3">
      {Object.entries(schema.fields).map(([k,v])=><div key={k} className="break-words"><span className={muted}>{caption(k,v)}</span><p>{numeric(k)?num(row.fields[k]):row.fields[k]}</p></div>)}
      <p>سررسید · {date(row.deadline)}</p><p>{status(schema,row.step)}</p>
      {row.fields.rate!=null&&<b>جمع · {num(total(row))} میلیون تومان</b>}
      {row.kind==='payroll'&&<b>خالص · {num(total(row))} میلیون تومان</b>}
      {row.kind==='budget'&&<b>مانده · {num(row.fields.amount-row.fields.spent)} میلیون تومان</b>}
      {row.project&&<Link className="text-indigo-500" to={'/projects/'+row.project}>{model.projects.find(p=>p.id===row.project)?.title}</Link>}
    </div>
    <Slip row={row}/>
    {model.office.records.filter(r=>r.fields.source===row.id).map(r=><Link className="block text-indigo-500" key={r.id} to={'/deputies/finance/accounting#'+r.id}>مشاهده سند خودکار دفتر کل</Link>)}
    {row.kind==='contracts'&&row.deputy==='legal'&&<section className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
      <Amendments row={row} post={post} actor={model.user.id} approve={manager&&may('approve')} edit={(manager||row.author===model.user.id)&&may('edit')}/>
      {!row.history.some(h=>h.amendment?.state==='pending')&&row.step===2&&manager&&may('approve')&&<form className="space-y-2" onSubmit={async e=>{
        e.preventDefault();
        const form=e.currentTarget;
        if(await post('operations/'+row.id,{action:'extend',version:row.version,...Object.fromEntries(new FormData(form))}))form.reset();
      }}>
        <h3 className="font-bold">تمدید قرارداد</h3>
        <label className="block text-xs">پایان جدید پس از {date(row.deadline)}
          <PersianField required type="date" name="deadline" defaultValue={new Date(Date.parse(row.deadline)+90*86400000).toISOString().slice(0,10)} min={new Date(Date.parse(row.deadline)+86400000).toISOString().slice(0,10)} className={field}/>
        </label>
        <input required name="note" maxLength={1000} placeholder="علت تمدید و شماره الحاقیه" className={field}/>
        <button disabled={busy} className={btn}>ثبت تمدید</button>
      </form>}
      {row.links&&<>
        <h3 className="font-bold">پیوست‌های بایگانی</h3>
        {model.office.documents.filter(d=>row.links?.includes(d.id)).map(d=><div key={d.id} className="flex items-center justify-between gap-2">
          <Link className="brand-text" to={'/documents?open='+encodeURIComponent(d.id)}>{d.title} · {d.version}</Link>
          {may('edit')&&(manager||row.author===model.user.id)&&row.step>=0&&row.step<3&&<button disabled={busy} className="text-xs text-rose-500" onClick={()=>post('operations/'+row.id,{action:'detach',version:row.version,document:d.id})}>حذف پیوند</button>}
        </div>)}
        {may('edit')&&(manager||row.author===model.user.id)&&row.step>=0&&row.step<3&&<form className="flex gap-2" onSubmit={e=>{
          e.preventDefault();void post('operations/'+row.id,{action:'attach',version:row.version,document:new FormData(e.currentTarget).get('document')});
        }}>
          <select required name="document" className={field} defaultValue=""><option value="">انتخاب سند مجاز</option>
            {model.office.documents.filter(d=>!row.links?.includes(d.id)).map(d=><option key={d.id} value={d.id}>{d.title} · {d.code}</option>)}
          </select>
          <button disabled={busy} className={btn}>پیوست</button>
        </form>}
        <Link className="block text-xs brand-text" to="/documents">ورود به بایگانی و بارگذاری سند</Link>
      </>}
    </section>}
    <h3 className="font-bold">سوابق گردش کار</h3>
    <div className="max-h-48 overflow-auto space-y-3">{row.history.map((h,i)=><div key={i} className="border-r-2 border-indigo-400 pr-3"><span className={muted}>{h.actor} · {new Date(h.at).toLocaleString('fa-IR')} · {status(schema,h.step)}</span><p className="break-words">{h.note}</p></div>)}</div>
    {error&&<p role="alert" className="text-rose-500">{error}</p>}
    {(may('edit')||may('approve')||may('cancel'))&&(manager||model.user.id===row.author)&&<fieldset disabled={busy} className="space-y-3">
      <textarea className={field} maxLength={1000} placeholder="یادداشت یا علت بازگشت و لغو" value={note} onChange={e=>setNote(e.target.value)}/>
      <div className="flex flex-wrap gap-3 items-center text-xs">
        {may("edit")&&row.step===0&&<button onClick={()=>edit(true)}>ویرایش</button>}
        {may(row.step===0?'edit':'approve')&&row.step>=0&&next&&!row.history.some(h=>h.amendment?.state==="pending")&&(manager||row.step===0)&&<button className={btn} onClick={()=>send('advance')}>مرحله بعد · {next}</button>}
        <button hidden={!may("edit")} disabled={!note.trim()} className="text-indigo-500 disabled:opacity-50" onClick={()=>send('note')}>ثبت یادداشت</button>
        {manager&&row.step>=0&&next&&!row.history.some(h=>h.amendment?.state==="pending")&&<>
          {may("approve")&&row.step>0&&<button disabled={!note.trim()} className="disabled:opacity-50" onClick={()=>send('return')}>بازگشت به مرحله قبل</button>}
          <button hidden={!may("cancel")} disabled={!note.trim()} className="text-red-500 disabled:opacity-50" onClick={()=>send('cancel')}>لغو پرونده</button>
        </>}
      </div>
    </fieldset>}
  </div>
}
export function Department(props:Props){
  const {item,model,post,busy,error}=props;
  const kind=useParams()['*']||'dashboard';
  const [tableRevision,resetTable]=useState(0);
  const [scope,chooseScope]=useState('all');
  const deputy=item.id;
  const schema=model.office.schemas[deputy]?.[kind];
  const sub=item.subItems?.find(s=>s.path===item.path+'/'+kind);
  const params=new URLSearchParams(window.location.search);
  const dueOnly=kind==='contracts'&&params.get('due')==='1';
  const direction=kind==='treasury'?params.get('direction'):null;
  const [filtersOpen,setFiltersOpen]=useState(params.has('step'));
  const [filter,select]=useState(params.get('step')??'');
  const [creating,setCreating]=useState(()=>window.location.hash==='#new'&&!!schema&&permits(model,deputy,kind,'create'));
  function create(value:boolean){
    setCreating(value);
    if(!value&&window.location.hash==='#new')navigate(item.path+'/'+kind,{replace:true});
  }
  const selected=useLocation().hash.slice(1),navigate=useNavigate();
  const [siteProject,pickProject]=useState('');
  const rows=model.office.records.filter(r=>r.deputy===deputy&&(!siteProject||r.project===siteProject));
  const {due,closed}=state(model);
  const current=rows.find(r=>r.id===selected&&r.kind===kind);
  const report=kind==='reports';
  if(!sub)return <Link to={item.path}>بازگشت به {item.label}</Link>;
  if(deputy==='finance' && kind==='accounting')return <section className={panel}>
    <h1 className="font-bold">حسابداری · نسخه نمایشی</h1>
    <p className={muted}>ثبت اسناد در نرم‌افزار مستقل حسابداری انجام می‌شود. ارقام زیر نمونه‌اند.</p>
    <Metrics rows={[['سند نمونه',1],['بدهکار (تومان)',1250000],['بستانکار (تومان)',1250000]]}/>
    <Link className="text-sm text-indigo-500" to="/deputies/finance/dashboard">بازگشت به معاونت مالی</Link>
  </section>;
  const manager=['ceo','unit_manager'].includes(model.user.role);
  const active=(r:Operation)=>r.step>=0&&!closed(r);
  const actionable=(r:Operation)=>r.kind!=='accounting'&&active(r)&&(manager||r.author===model.user.id&&r.step===0)&&permits(model,deputy,r.kind,r.step===0?'edit':'approve');
  const late=(r:Operation)=>active(r)&&r.deadline<day();
  const pool=rows.filter(r=>(report||kind==="dashboard"||kind===r.kind)&&(!filter||String(r.step)===filter)
    &&(!dueOnly||(active(r)&&r.deadline<=day(30)))
    &&(!direction||r.fields.direction===(direction==='in'?'دریافت':'پرداخت')));
  const list=pool.filter(r=>scope==='mine'?actionable(r):scope==='late'?late(r):scope==='open'?active(r):true)
    .sort((a,b)=>Number(late(b))-Number(late(a))||Number(actionable(b))-Number(actionable(a))||a.deadline.localeCompare(b.deadline));
  const metrics=<><Metrics rows={indicators(model,deputy)}/>{['finance','commercial'].includes(deputy)&&<p className={muted}>مبالغ به میلیون تومان</p>}</>;
  if(kind==='dashboard'){
    const key=deputy as keyof typeof dashboards;
    const Dashboard=dashboards[key];
    const quick:Record<string,[string,string]>={technical:['projects','مدیریت پروژه‌ها'],legal:['contracts','ثبت قرارداد جدید'],technology:['support','ثبت تیکت جدید'],commercial:['opportunities','ثبت فرصت جدید'],finance:['treasury','ثبت عملیات خزانه']};
    const [target,label]=quick[key];
    const canAdd=!!model.office.schemas[key]?.[target]&&permits(model,key,target,'create');
    return <div className="space-y-6">
      <PageHeader {...deputyHeaders[key]} actions={key==='technical'&&model.user.sections.includes('projects')?<Link className={btn} to="/projects">مدیریت پروژه‌ها <ArrowUpLeft size={16}/></Link>:canAdd&&key!=='technical'?<Link className={btn} to={item.path+'/'+target+'#new'}><Plus size={16}/>{label}</Link>:item.subItems?.[1]&&<Link className={btn} to={item.subItems[1].path}>{item.subItems[1].label}<ArrowUpLeft size={16}/></Link>}/>
      <SubmenuBar basePath={item.path} activeSection={kind} items={(item.subItems??[]).map(s=>({id:s.path.split("/").pop()!,label:s.label}))}/>
      <Focus model={model} unit={key} post={post}/>
      <Queue model={model} unit={key}/>
      <Dashboard deputy={key} model={model} title={item.label}/>
      <details className={panel}><summary className="cursor-pointer font-bold">جزئیات واحد، شاخص‌ها و پیگیری پرونده‌ها</summary>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {item.subItems?.slice(1).map(s=>{
        const key=s.path.split('/').pop()!;
        const records=rows.filter(r=>r.kind===key&&active(r));
        const delayed=records.filter(late).length;
        const mine=records.filter(actionable).length;
        return <Link key={s.id} to={s.path} className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-indigo-400 hover:shadow-sm dark:bg-slate-900 dark:border-slate-700">
          <div className="flex items-center justify-between gap-2 font-semibold text-sm">{s.label}<ChevronLeft className="text-indigo-500" size={16}/></div>
          <div className="flex flex-wrap gap-2 text-xs mt-3 text-slate-500 dark:text-slate-300">
            {key==='reports'?'بررسی شاخص‌ها':key==='accounting'?'نمایش نمونه':<>
              <span>{num(records.length)} باز</span>
              {!!mine&&<b className="text-indigo-500">{num(mine)} قابل اقدام</b>}
              {!!delayed&&<b className="text-rose-500">{num(delayed)} معوق</b>}
            </>}
          </div>
        </Link>
      })}
    </div>
    {deputy==='commercial'&&<CRM model={model} post={post}/>}
    {metrics}
    <Deadlines rows={due.filter(r=>r.deputy===deputy)}/>
    <Office model={model} deputy={deputy} post={post}/>
  </details></div>;
  }
  const contract=deputy==='legal'&&kind==='contracts';
  const columns:Column<Operation>[]=[];
  const fields=Object.entries(schema?.fields??{}).filter(([key])=>!['lines','source'].includes(key));
  const fieldColumn=([key,label]:[string,string|string[]]):Column<Operation>=>({
    key,header:caption(key,label),sortable:true,sortValue:r=>r.fields[key]??'',
    render:r=>{
      const value=r.fields[key];
      if(value==null||value===''||typeof value==='object')return '—';
      return <span className="block max-w-48 break-words">{typeof value==='number'?num(value):String(value)}</span>;
    }
  });
  const ref=fields.find(([k])=>k==='ref');
  if(ref)columns.push(fieldColumn(ref));
  columns.push({key:'title',header:contract?'عنوان قرارداد':'عنوان',sortable:true,sortValue:r=>r.title,render:r=>
    <Link className="block min-w-32 max-w-64 font-semibold hover:underline" onClick={e=>e.stopPropagation()} to={path(r)+'#'+r.id}>{r.title}</Link>});
  if(report)columns.push({key:'kind',header:'بخش',sortable:true,sortValue:r=>title(r)??'',render:title});
  else columns.push(...fields.filter(([k])=>k!=='ref').slice(0,3).map(fieldColumn));
  columns.push(
    {key:'author',header:'ثبت‌کننده',sortable:true,sortValue:r=>r.author,render:r=>r.author},
    {key:'status',header:'وضعیت بررسی',sortable:true,sortValue:r=>r.step,render:r=><StatusLabel label={status(model.office.schemas[deputy][r.kind],r.step)}/>},
    {key:'deadline',header:contract?'پایان قرارداد':'سررسید',sortable:true,sortValue:r=>r.deadline,render:r=><span className={late(r)?'text-rose-500':'tabular-nums'}>{date(r.deadline)}{late(r)&&' · معوق'}</span>},
    {key:'next',header:'گام بعد',render:r=>actionable(r)?<span className="brand-soft inline-block rounded-lg px-2 py-1">{model.office.schemas[deputy][r.kind].steps[r.step+1]}</span>:<ChevronLeft size={15}/>}
  );
  function exportRows(data:Operation[]){
    const safe=(v:unknown)=>String(v??'').replace(/^([\s]*[=+@-])/,"'$1");
    downloadCsv(deputy+'-'+kind+'.csv',['عنوان','بخش','ثبت‌کننده','وضعیت','سررسید',...fields.map(([k,label])=>caption(k,label))],
      data.map(r=>[safe(r.title),safe(title(r)),safe(r.author),status(model.office.schemas[deputy][r.kind],r.step),r.deadline,...fields.map(([k])=>safe(r.fields[k]))]));
  }
  const contracts=contract?list.map(r=>({
    ...r,code:String(r.fields.ref??''),party:String(r.fields.party??''),amount:Number(r.fields.amount),
    startDate:r.fields.startDate?date(r.fields.startDate):'—',endDate:date(r.deadline),
    owner:model.schedule.people.find(m=>m.id===r.author)?.fullName||r.author,
    reviewStatus:status(schema,r.step),expiryDaysLeft:Math.round((Date.parse(r.deadline)-Date.parse(day()))/86400000)
  })):[];
  return <div className="space-y-6">
    <PageHeader {...deputyHeaders[deputy]} actions={report?printButton:(kind!=='site'||model.projects.length>0)&&permits(model,deputy,kind,'create')&&
      <button type="button" className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]" onClick={()=>create(true)}>
        <FilePlus2 className="h-4 w-4"/>{contract?'ثبت قرارداد جدید':'ثبت جدید'}
      </button>}/>
    <SubmenuBar basePath={item.path} activeSection={kind} items={(item.subItems??[]).map(s=>({id:s.path.split("/").pop()!,label:s.label}))}/>
    {deputy==='legal'&&kind==='meetings'&&model.user.sections.includes('meetings')&&<Link className={btn} to="/meetings">جلسات و مصوبات سازمان <ArrowUpLeft size={16}/></Link>}
    {report&&model.user.sections.includes('reports')&&<Link className={btn} to="/reports">گزارش‌های مدیریتی <ArrowUpLeft size={16}/></Link>}
    {deputy==='technical'&&kind==='projects'&&model.user.sections.includes('projects')&&<><Link className={btn} to="/projects">مدیریت پروژه‌ها <ArrowUpLeft size={16}/></Link><TechnicalProjects/></>}
    {deputy==='technical'&&kind==='site'&&<SiteControl model={model} project={siteProject} select={pickProject} create={permits(model,deputy,kind,'create')?()=>create(true):undefined}/>}
    {deputy==='commercial'&&kind==='clients'&&<CRM model={model} post={post}/>}
    {deputy==='finance'&&kind==='revenue'&&<Vat model={model} post={post}/>}
    {((deputy==='finance'&&kind==='revenue')||(deputy==='commercial'&&kind==='sales'))&&<Trade model={model} post={post}/>}
    {deputy==='finance'&&report&&<><ReportBuilder model={model} post={post}/><FinancialBI model={model}/></>}
    {deputy==='finance'&&<FinancePanel model={model} kind={kind} post={post}/>}
    {report&&deputy!=='finance'&&metrics}
    {deputy==='technical'&&kind==='projects'&&model.user.sections.includes('projects')&&<h2 className="font-bold">پرونده‌های اجرایی معاونت</h2>}
    <section className={deputy==='finance'&&['reports','accounting','payroll'].includes(kind)?'space-y-3 print:hidden':'space-y-3'}>
      {(dueOnly||direction)&&<Link className="brand-soft inline-flex rounded-xl px-3 py-2 text-xs" to={sub.path}>{dueOnly?'سررسید تا ۳۰ روز و معوق':direction==='in'?'دریافت‌ها':'پرداخت‌ها'} · حذف فیلتر ×</Link>}
      {filtersOpen&&<div className="flex flex-wrap items-center gap-2 print:hidden">
      <Choices value={scope} onChange={chooseScope} items={[['all','همه',pool.length],['mine','قابل اقدام من',pool.filter(actionable).length],['late','معوق',pool.filter(late).length],['open','در جریان',pool.filter(active).length]]}/>
        {!report&&<select className={field+' max-w-40'} value={filter} onChange={e=>select(e.target.value)}><option value="">همه مراحل</option>{schema.steps.map((s,i)=><option value={i} key={s}>{s}</option>)}<option value="-1">لغو شده</option></select>}

      </div>}
      {contract?<DataTable key={tableRevision} data={contracts} columns={contractColumns<typeof contracts[number]>({currencyUnit:'تومان'})} keyExtractor={r=>r.id}
        searchFilter={(r,q)=>[r.title,r.code,r.party,r.owner].join(' ').toLowerCase().includes(q)}
        onRowClick={r=>navigate(path(r)+(report?'':window.location.search)+'#'+r.id)}
        onExport={exportRows} toolbarExtra={<button title="فیلتر مرحله و مسئولیت" onClick={()=>setFiltersOpen(!filtersOpen)} className="brand-soft rounded-xl p-2"><SlidersHorizontal size={15}/></button>}/>
      :<DataTable<Operation> key={tableRevision} data={list} keyExtractor={r=>r.id} columns={columns}
        onExport={exportRows} toolbarExtra={<button className="brand-soft inline-flex items-center gap-1 rounded-xl p-2 text-xs" aria-expanded={filtersOpen} title="فیلتر مرحله و مسئولیت" onClick={()=>setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={15}/>{scope!=='all'||filter?'فیلتر فعال':'فیلتر'}</button>}
        searchFilter={(r,q)=>[r.title,title(r),r.author,r.deadline,...Object.values(r.fields)].join(' ').toLowerCase().includes(q)}
        onRowClick={r=>navigate(path(r)+(report?'':window.location.search)+'#'+r.id)}
        emptyTitle="پرونده‌ای پیدا نشد" emptyDescription="جست‌وجو و فیلترها را بررسی کنید یا از بالای صفحه مورد جدیدی ثبت کنید."/>}
    </section>
    {!report&&<Modal open={creating} title={'ثبت جدید · '+sub.label} onClose={()=>create(false)}>
      <form className="space-y-4" onSubmit={async e=>{
        e.preventDefault();
        const form=new FormData(e.currentTarget);
        if(await post('operations',{deputy,kind,...readFields(schema,form),project:form.get('project')||''})){
          create(false);select('');chooseScope('all');resetTable(v=>v+1);
        }
      }}>
        <Fields schema={schema} model={model} project={siteProject}/>
        {error&&<p role="alert" className="text-rose-500 text-sm">{error}</p>}
        <button className={btn} disabled={busy}>ثبت در سامانه</button>
      </form>
    </Modal>}
    <Drawer open={!!current} title={current?.title??''} subtitle={current?[sub.label,current.fields.ref,current.fields.party].filter(Boolean).join(' · '):''} onClose={()=>navigate(sub.path+window.location.search,{replace:true})}>
      {current&&<fieldset className="min-w-0" disabled={busy}>
        {current.project&&model.user.sections.includes('projects')&&<Link className="brand-text mb-4 block text-sm" to={'/projects/'+current.project}>مشاهده پروژه مرتبط ←</Link>}
        <Details key={current.id} row={current} schema={schema} {...props}/>
      </fieldset>}
    </Drawer>
  </div>
}

function TechnicalProjects(){
  const {projects,updateProjectStatus,currentRoleDef}=useProjects();
  const navigate=useNavigate();
  const projectColumns: Column<(typeof projects)[number]>[] = [
    {
      key: 'code',
      header: 'کد پروژه',
      sortable: true,
      sortValue: (r) => r.code,
      render: (r) => <span className="font-mono text-xs">{r.code}</span>,
    },
    {
      key: 'title',
      header: 'عنوان پروژه',
      sortable: true,
      sortValue: (r) => r.title,
      render: (r) => <span className="font-semibold">{r.title}</span>,
    },
    {
      key: 'manager',
      header: 'مدیر پروژه',
      render: (r) => r.manager,
    },
    {
      key: 'progress',
      header: 'پیشرفت',
      sortable: true,
      sortValue: (r) => r.progress,
      render: (r) => <span className="font-bold tabular-nums">{formatPercent(r.progress)}</span>,
    },
    {
      key: 'status',
      header: 'وضعیت',
      render: (r) => <StatusLabel label={r.status} />,
    },
  ];
  return (        <DataTable
          data={projects}
          columns={[
            ...projectColumns,
            {
              key: 'action',
              header: 'تغییر وضعیت',
              render: (r) => (
                <select
                  aria-label={'وضعیت '+r.title} disabled={!currentRoleDef.canEdit} value={r.status}
                  onClick={(e) => e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}
                  onChange={(e) => updateProjectStatus(r.id, e.target.value as typeof r.status)}
                  className="rounded-lg border border-[#E7EAF2] bg-[#F5F7FB] px-2 py-1 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
                >
                  <option value="در حال اجرا">در حال اجرا</option>
                  <option value="عقب‌افتاده">عقب‌افتاده</option>
                  <option value="توقف موقت">توقف موقت</option>
                  <option value="تکمیل‌شده">تکمیل‌شده</option>
                </select>
              ),
            },
          ]}
          keyExtractor={(r) => r.id}
          searchFilter={(r, q) => r.title.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)}
          onRowClick={(r) => navigate(`/projects/${r.id}`)}
        />);
}
