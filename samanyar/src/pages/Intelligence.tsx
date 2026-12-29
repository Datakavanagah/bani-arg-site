import {PersianField} from './PersianField';
import {ChevronDown,Clock3,FolderKanban} from 'lucide-react';
import './Signals.css';
import {projectSignals} from '../projectSignals.mjs';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {BarChart3,AlertTriangle} from 'lucide-react';
import type {Model} from './Office';
const units:Record<string,string>={technical:'فنی',legal:'حقوقی',technology:'فناوری',commercial:'بازرگانی',finance:'اداری و مالی'};
const labels={title:'عنوان',source:'نوع',unit:'معاونت',owner:'مسئول یا ثبت‌کننده',state:'وضعیت',day:'سررسید'};
type Column=keyof typeof labels;
type Group=Exclude<Column,'title'|'day'>;
export type Layout=Record<Group|'from'|'to',string>&{group:Group;columns:Column[]};
const initial:Layout={source:'',unit:'',owner:'',state:'',from:'',to:'',group:'unit',columns:['title','owner','state','day']};
const fa=(n:number)=>n.toLocaleString('fa');
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(new Date());
const display=(v:string)=>v?new Date(v).toLocaleDateString('fa-IR'):'—';
const state=(done:boolean,d:string)=>done?'تکمیل':d&&d<today()?'معوق':'باز';
const norm=(s:string)=>s.toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[‌\s؟?]/g,'');
export function risks(m:Model){
 return m.projects.filter(p=>p.status!=='تکمیل‌شده').flatMap(p=>{
  const reasons=projectSignals(p);
  return reasons.length?[{title:p.title,path:'/projects/'+p.id,reason:reasons.join('، ')}]:[];
 });
}
export function lookup(m:Model){
 return [
  ...m.schedule.meetings.map(x=>({label:'جلسه · '+x.title,path:'/meetings#'+x.id,terms:x.agenda+' '+x.place+' '+x.participants.join(' '),text:x.day+' · '+x.place+' · '+x.agenda+' · '+m.schedule.work.filter(w=>w.meeting===x.id).map(w=>w.title+' / '+w.assignee+' / '+w.deadline).join('، ')})),
  ...m.schedule.work.map(x=>({label:(x.meeting?'مصوبه':'وظیفه')+' · '+x.title,path:'/meetings#work-'+x.id,terms:x.assignee,text:x.assignee+' · '+x.deadline+' · '+fa(x.progress)+'٪'})),
  ...(m.data.flows?.cases??[]).map(x=>({label:'نامه · '+x.title+' · '+x.number,path:'/inbox#'+x.id,terms:x.party+' '+x.body,text:x.party+' · '+x.body})),
  ...m.office.documents.map(x=>({label:'سند · '+x.title+' · '+x.code,path:'/documents?open='+encodeURIComponent(x.id),terms:x.description+' '+x.filename,text:x.description||'بدون توضیح',doc:x}))
 ];
}
export function insight(m:Model,q:string){
 if(/پروژه/.test(q)&&/تاخیر|تأخیر|عقب/.test(q)){
  const now=Date.now();
  return m.projects.flatMap(p=>{
   if(p.status==='تکمیل‌شده')return [];
   const days=Math.ceil((Date.parse(p.endDate)-now)/86400000);
   const signals=projectSignals(p);
   if(days>=0&&days<=14&&p.progress<80)signals.push('کمتر از دو هفته تا موعد با پیشرفت زیر ۸۰٪');
   return signals.length?[p.title+' · '+p.manager+' · '+signals.join('، ')]:[];
  }).slice(0,12).join('\n')||'هشدار تأخیر در پروژه‌های قابل مشاهده پیدا نشد.'
 }
 if(/ریسک|خطر/.test(q))return risks(m).map(x=>x.title+' · '+x.reason).join('\n')||'در پروژه‌های قابل مشاهده هشدار فعالی نیست.';
 if(/معوق|تاخیر|تأخیر/.test(q))return m.schedule.work.filter(w=>w.deadline<today()&&w.progress<100).map(w=>w.title+' · '+w.assignee+' · '+display(w.deadline)).slice(0,12).join('\n')||'وظیفه یا مصوبه معوقی دیده نشد.';
 const key=norm(q.replace(/خلاصه|کنید|را بده|کن$/g,''));
 if(!key||key==='وضعیت')return '';
 const matches=lookup(m).filter(x=>norm(x.label+' '+x.terms).includes(key));
 return matches.slice(0,4).map(x=>x.label+'\n'+x.text.slice(0,480)).join('\n\n');
}
function rows(m:Model){
 return [
 ...m.office.records.filter(r=>r.step>=0&&!['accounting','payroll'].includes(r.kind)).map(r=>({title:r.title,unit:units[r.deputy]||'—',source:'پرونده',owner:r.author,day:r.deadline,state:state(r.step+1===m.office.schemas[r.deputy]?.[r.kind]?.steps.length,r.deadline),path:'/deputies/'+r.deputy+'/'+r.kind+'#'+r.id})),
 ...m.schedule.work.map(w=>({title:w.title,unit:'بین‌واحدی',source:w.meeting?'مصوبه':'وظیفه',owner:w.assignee,day:w.deadline,state:state(w.progress===100,w.deadline),path:'/meetings#work-'+w.id})),
 ...m.projects.map(p=>({title:p.title,unit:units[p.deputyKey]||'—',source:'پروژه',owner:p.manager,day:/^\d{4}-\d\d-\d\d$/.test(p.endDate)?p.endDate:'',state:(p.status==='عقب‌افتاده'||projectSignals(p).includes('عبور از موعد پایان'))?'معوق':p.status==='تکمیل‌شده'?'تکمیل':'باز',path:'/projects/'+p.id}))
 ];
}
const input='min-w-0 w-full rounded-xl border border-slate-200 bg-transparent p-2 dark:bg-slate-900 dark:border-slate-700';
const btn='brand-btn rounded-xl px-4 py-2 text-white';
export function Intelligence({model,post,compact=false}:{model:Model;post:(s:string,b:object)=>Promise<boolean>;compact?:boolean}){
 const [layout,set]=useState(initial),[name,rename]=useState(''),[limit,more]=useState(12);
 const groups:Group[]=['unit','owner','source','state'];
 const all=rows(model),alerts=risks(model);
 const filtered=all.filter(r=>groups.every(k=>!layout[k]||layout[k]===r[k])&&(!layout.from||r.day>=layout.from)&&(!layout.to||!!r.day&&r.day<=layout.to));
 const stats=new Map<string,number[]>();
 for(const r of filtered){
  const k=r[layout.group],v=stats.get(k)??[0,0,0];
  v[0]++;if(r.state==='تکمیل')v[1]++;if(r.state==='معوق')v[2]++;stats.set(k,v);
 }
 const save=(patch:Partial<Layout>)=>{set({...layout,...patch});more(12)};
 const exportFile=()=>{
  const line=(values:string[])=>values.map(v=>'"'+(/^[\s]*[=+@-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"').join(',');
  const csv=[line(layout.columns.map(k=>labels[k])),...filtered.map(r=>line(layout.columns.map(k=>r[k])))].join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.download='samanyar-report.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 };
 const overdue=all.filter(r=>r.state==='معوق').length;
 return <details className="bi-panel my-4 text-xs" open={!compact}>
  <summary className="bi-heading">
   <span className="bi-mark"><BarChart3 size={23}/></span>
   <span className="sig-copy"><strong>هوش تجاری و گزارش‌ساز</strong><small>{all.length?fa(all.length)+' رکورد در دسترس':'هنوز داده‌ای ثبت نشده'}</small></span>
   <span className="bi-meters">
    <span className={overdue?'urgent':''}><Clock3 size={16}/><b>{fa(overdue)}</b>معوق</span>
    <span className={alerts.length?'watch':''}><FolderKanban size={16}/><b>{fa(alerts.length)}</b>پروژه نیازمند توجه</span>
   </span>
   <span className="bi-open"><span className="when-closed">مشاهده گزارش</span><span className="when-open">بستن گزارش</span><ChevronDown className="sig-arrow" size={17}/></span>
  </summary>
  <div className="bi-body space-y-4">
  {alerts.length>0&&<div className="max-h-44 overflow-auto rounded-xl bg-amber-500/10 p-3">{alerts.map(a=><Link className="block py-2" key={a.path} to={a.path}><AlertTriangle size={14} className="inline"/> {a.title} · {a.reason}</Link>)}</div>}
  <div className="flex flex-wrap gap-2">{(model.office.views??[]).map(v=><button key={v.name} className="brand-soft rounded-lg p-2" onClick={()=>{set(v.layout);rename(v.name)}}>{v.name}</button>)}
   <button className="brand-text" onClick={()=>{set({...initial,group:'owner'});rename('')}}>عملکرد کارکنان</button>
   <button onClick={()=>{set(initial);rename('')}}>مقایسه معاونت‌ها</button>
  </div>
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
  {groups.map(k=><label key={k}>{labels[k]}<select className={input} value={layout[k]} onChange={e=>save({[k]:e.target.value})}><option value="">همه</option>{[...new Set(all.map(r=>r[k]))].map(v=><option key={v}>{v}</option>)}</select></label>)}
  <label>سررسید از<PersianField className={input} type="date" value={layout.from} onChange={e=>save({from:e.target.value})}/></label>
  <label>تا<PersianField className={input} min={layout.from} type="date" value={layout.to} onChange={e=>save({to:e.target.value})}/></label>
  <label>گروه‌بندی<select className={input} value={layout.group} onChange={e=>save({group:e.target.value as Group})}>{groups.map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></label>
  </div>
  <p>نرخ تکمیل بر اساس تعداد موارد قابل مشاهده است. در وظایف، مسئول اجرا و در پرونده‌ها، ثبت‌کننده ملاک است. موارد فاقد تاریخ استاندارد در فیلتر تاریخ نمی‌آیند.</p>
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...stats].map(([key,[total,done,late]])=><button key={key} className="bi-stat space-y-2 rounded-xl p-3 text-start" onClick={()=>save({[layout.group]:key})}><b className="flex justify-between gap-2"><span>{key}</span><span>{fa(total)} مورد</span></b><progress className="block w-full accent-teal-500" max={total} value={done}/>{fa(Math.round(done/total*100))}٪ تکمیل · {fa(late)} معوق</button>)}</div>
  <div className="flex flex-wrap gap-3">{(Object.keys(labels) as Column[]).map(k=><label key={k}><input type="checkbox" checked={layout.columns.includes(k)} disabled={layout.columns.length===1&&layout.columns[0]===k} onChange={e=>save({columns:e.target.checked?[...layout.columns,k]:layout.columns.filter(v=>v!==k)})}/> {labels[k]}</label>)}</div>
  <div className="flex flex-wrap items-center gap-2">
   <input className={input+' sm:max-w-52'} placeholder="نام گزارش شخصی" value={name} maxLength={60} onChange={e=>rename(e.target.value)}/>
   <button className={btn} disabled={!name.trim()||!!layout.to&&layout.to<layout.from} onClick={()=>post('bi/views',{name,layout})}>ذخیره تنظیمات</button>
   {model.office.views?.some(v=>v.name===name)&&<button onClick={async()=>{if(confirm('گزارش شخصی حذف شود؟')&&await post('bi/views',{name,remove:true}))rename('')}}>حذف گزارش</button>}
   <button className="brand-text" disabled={!filtered.length} onClick={exportFile}>خروجی CSV · {fa(filtered.length)}</button>
  </div>
  {!filtered.length&&<p>با این فیلتر داده‌ای پیدا نشد.</p>}
  {filtered.slice(0,limit).map(r=><Link key={r.path} className="bi-row flex flex-wrap gap-3 [overflow-wrap:anywhere]" to={r.path}>{layout.columns.map(k=><span key={k}><small>{labels[k]} </small>{k==='day'?display(r.day):r[k]}</span>)}</Link>)}
  {limit<filtered.length&&<button onClick={()=>more(limit+20)}>نمایش بیشتر</button>}
 </div></details>
}
