import {Module} from './Module';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {PageHeader} from '../components/ui/PageHeader';
import type {DocumentItem,Project} from '../types';
import type {Schedule} from './Agenda';
import type {Data} from './Workflow';
import {SIDEBAR_NAVIGATION} from '../data/navigation';

export const officeLinks=SIDEBAR_NAVIGATION.filter(i=>i.section==='deputy'||['ceo','reports','documents'].includes(i.id));
const label=(key:string)=>officeLinks.find(i=>i.id===key)?.label??key;
export type Schema={fields:Record<string,string|string[]>;steps:string[]};
export type Operation={links?:string[];id:string;author:string;title:string;deadline:string;step:number;version:number;deputy:string;kind:string;project:string;fields:Record<string,any>;history:{actor:string;at:number;step:number;note:string;sla?:{due:number;first?:number};amendment?:{state:string;serial:string;amount:number;previousAmount:number;previousEnd:string;end:string}}[]};
export type OfficeData={provider?:string;views?:{name:string;layout:import("./Intelligence").Layout}[];crm?:import("./CRM").Follow[];documentControl?:boolean;folders?:import("./Archive").Folder[];templates?:import("./ReportBuilder").Template[];audit?:import("./Audit").AuditData;vat?:import("./Vat").VatData;fx?:import("./Currency").FXData;industrial?:import("./Industrial").IndustrialData;trade?:import("./Trade").TradeData;fiscal?:import("./Fiscal").FiscalData;cash?:import("./Treasury").CashData;costing?:import("./Costing").CostData;books?:import('./Chart').Tree & {chart:{code:string;name:string;parent:string}[];locks:{start:string;finish:string}[]};taxCases?:Record<string,any>[];settlements?:{party:string;actor:string;at:number;revision:number;reference:string;assessment:number;snapshot:{sources?:number[];paid:number;count:number;due:number}}[];schemas:Record<string,Record<string,Schema>>;records:Operation[];documents:(DocumentItem & {filename:string})[];activities:{
  id:string;deputy:string;title:string;author:string;created:number;done:number
}[]};
export type Model={office:OfficeData;projects:Project[];schedule:Schedule;data:Data;user:{rights:string[];id:string;role:string;sections:string[];name:string;unit:string}};
const fa=(n:number)=>n.toLocaleString('fa-IR');
function groups({office,projects,schedule,data,user}:Model){
  return [
    ...Object.keys(office.schemas).map(key=>({name:label(key),rows:office.records.filter(r=>r.deputy===key).map(r=>[r.title,r.fields.party,office.schemas[key][r.kind].steps[r.step]??'لغو شده',new Date(r.deadline).toLocaleDateString('fa-IR')].join(' · '))})),
    {name:'فعالیت‌ها',rows:office.activities.map(a=>a.title+' · '+label(a.deputy)+' · '+(a.done?'انجام شده':'باز'))},
    {name:'جلسات',rows:schedule.meetings.map(m=>m.title+' · '+new Date(m.day+'T12:00Z').toLocaleDateString('fa-IR')+' '+m.time)},
    {name:'وظایف باز',rows:[...schedule.work.filter(w=>w.progress<100).map(w=>w.title+' · '+w.assignee+' · '+fa(w.progress)+'٪'),...schedule.tasks.filter(t=>t.status!=='تکمیل‌شده').map(t=>t.title+' · '+t.status)]},
    {name:'اسناد',rows:office.documents.map(d=>d.title+' · '+d.code)},
    ...user.sections.includes('projects')?[{name:'پروژه‌ها',rows:projects.map(p=>p.title+' · '+fa(p.progress)+'٪')}]:[],
    ...user.sections.includes('inbox')?[{name:'کارتابل',rows:data.tickets.map(t=>t.title+' · '+t.unit)}]:[]
  ];
}
export function answer(model:Model,q:string){
  const all=groups(model);
  const norm=(s:string)=>s.replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[‌ ؟?]/g,'').toLowerCase();
  const key=norm(q);
  if(/خلاصه|وضعیت امروز/.test(q))return all.map(g=>g.name+' '+fa(g.rows.length)).join(' • ');
  const matches=all.flatMap(g=>g.rows.filter(r=>key.includes(norm(g.name).replace(/ها$|باز$/,''))||norm(r).includes(key)));
  return matches.length?fa(matches.length)+' نتیجه\n'+matches.slice(0,10).join('\n'):'در اطلاعات مجاز حساب شما موردی پیدا نشد. بخشی از عنوان را جستجو کنید.';
}
const card='rounded-2xl border border-[#E7EAF2] bg-white p-5 dark:bg-[#10162A] dark:border-slate-800';
const button='rounded-xl brand-btn px-4 py-2 text-xs font-bold text-white';
export function Office({model,deputy,post,tools}:{tools?:React.ReactNode;model:Model;deputy?:string;post:(url:string,data:object)=>Promise<boolean>}){
  const [query,search]=useState('');
  const [filter,select]=useState('');
  const {office,user,projects}=model;
  const acts=office.activities.filter(a=>a.deputy===deputy);
  const linked=projects.filter(p=>p.deputyKey===deputy);
  const sets=groups(model);
  const stats=deputy?[['فعالیت باز',acts.filter(a=>!a.done).length],['انجام شده',acts.filter(a=>a.done).length],...(user.sections.includes('projects')?[['پروژه مرتبط',linked.length]]:[])]:sets.map(g=>[g.name,g.rows.length]);
  return <div className="space-y-5">
    {!deputy&&<Module area={deputy??"reports"} kicker={user.name} title={deputy?'فعالیت‌های واحد':'گزارش‌های مدیریتی'} subtitle={deputy?'پیگیری فعالیت‌های معاونت و وضعیت اجرا':'آخرین وضعیت بخش‌های مجاز حساب '+user.id}
      actions={!deputy&&<button className={button+' print:hidden'} onClick={()=>window.print()}>چاپ و ذخیره PDF</button>}/>}{deputy&&<h2 className="font-bold">فعالیت‌های واحد</h2>}
    {!deputy&&<h2 className="flex items-center justify-between text-sm font-bold">مرور بخش‌ها <span className="text-xs font-normal opacity-70">برای فیلتر گزارش، بخش را انتخاب کنید</span></h2>}
    <div className="report-numbers grid gap-3 grid-cols-2 lg:grid-cols-3">{stats.map(([name,count])=><button key={name} disabled={!!deputy} aria-pressed={filter===name} onClick={()=>{select(filter===name?'':String(name));document.getElementById('report-results')?.scrollIntoView({block:'start'})}} className={card+' flex items-center justify-between text-sm aria-pressed:ring-2 aria-pressed:ring-indigo-500 enabled:hover:border-indigo-400'}>{name}<b className="text-xl text-indigo-500">{fa(Number(count))}</b></button>)}</div>
    {tools}
    {deputy&&user.role!=='viewer'&&user.rights.includes(deputy+'.create')&&<form className={card+' flex gap-3'} onSubmit={async e=>{
      e.preventDefault();const f=e.currentTarget;
      if(await post('activities',{deputy,title:new FormData(f).get('title')}))f.reset();
    }}><input className="flex-1 min-w-0 bg-transparent text-sm" required maxLength={200} name="title" placeholder="عنوان فعالیت جدید"/><button className={button}>ثبت فعالیت</button></form>}
    <div id={deputy?undefined:'report-results'} className={card+' flex flex-wrap gap-3 text-sm print:hidden scroll-mt-24'}>
      <input className="min-w-0 flex-1 bg-transparent" placeholder="جستجو در عنوان‌ها" value={query} onChange={e=>search(e.target.value)}/>
      <select className="bg-white dark:bg-slate-900" value={filter} onChange={e=>select(e.target.value)}><option value="">همه</option>
      {(deputy?['باز','انجام شده']:sets.map(g=>g.name)).map(n=><option key={n}>{n}</option>)}</select>
    </div>
    {deputy?<section className={card}>
      <h2 className="font-bold mb-4">فعالیت‌ها</h2>
      {acts.filter(a=>a.title.includes(query)&&(!filter||filter===(a.done?'انجام شده':'باز'))).map(a=><div key={a.id} className="flex flex-wrap gap-3 items-center py-4 border-t border-slate-200 dark:border-slate-800 text-sm">
        <b className="break-all">{a.title}</b><span className="text-xs text-slate-500">{a.author} · {new Date(a.created).toLocaleDateString('fa-IR')}</span>
        <span className="mr-auto text-teal-600">{a.done?'انجام شده':'باز'}</span>
        {user.role!=='viewer'&&user.rights.includes(deputy+'.edit')&&(a.author===user.id||['ceo','unit_manager'].includes(user.role))&&<button className="text-indigo-500" onClick={()=>post('activities/'+a.id,{done:!a.done})}>{a.done?'بازگشایی':'تکمیل'}</button>}
      </div>)}
      {!acts.length&&<p className="text-sm text-slate-500">هنوز فعالیتی ثبت نشده است.</p>}
      {linked.map(p=><Link className="block mt-4 text-indigo-500" key={p.id} to={'/projects/'+p.id}>{p.title} · {fa(p.progress)}٪</Link>)}
    </section>:sets.filter(g=>!filter||filter===g.name).map(g=>{
      const rows=g.rows.filter(r=>r.includes(query));
      return <section key={g.name} className={card}><h2 className="font-bold mb-3">{g.name} · {fa(rows.length)}</h2>
        {rows.map((r,i)=><p key={i} className="border-t border-slate-100 dark:border-slate-800 py-3 text-sm break-words">{r}</p>)}
        {!rows.length&&<span className="text-xs text-slate-500">موردی پیدا نشد.</span>}</section>
    })}
  </div>
}
