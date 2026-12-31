import {PersianField} from './PersianField';
import './reports.css';
import {ChevronDown,Clock3,FolderKanban,SlidersHorizontal,Download,CheckCircle2,Layers,Timer,RotateCcw,Settings2} from 'lucide-react';
import './Signals.css';
import {projectSignals} from '../projectSignals.mjs';
import {flushSync} from 'react-dom';
import {useState,useEffect} from 'react';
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
 const byMember=new Map([...m.schedule.people,...m.data.users].map(p=>[p.id,p.unit]));
 return [
 ...m.office.records.filter(r=>r.step>=0&&!['accounting','payroll'].includes(r.kind)).map(r=>({title:r.title,unit:units[r.deputy]||'—',source:'پرونده',owner:r.author,day:r.deadline,state:state(r.step+1===m.office.schemas[r.deputy]?.[r.kind]?.steps.length,r.deadline),path:'/deputies/'+r.deputy+'/'+r.kind+'#'+r.id})),
 ...m.schedule.work.map(w=>({title:w.title,unit:byMember.get(w.assignee)||'بدون واحد مشخص',source:w.meeting?'مصوبه':'وظیفه',owner:w.assignee,day:w.deadline,state:state(w.progress===100,w.deadline),path:'/meetings#work-'+w.id})),
 ...m.projects.map(p=>({title:p.title,unit:units[p.deputyKey]||'—',source:'پروژه',owner:p.manager,day:/^\d{4}-\d\d-\d\d$/.test(p.endDate)?p.endDate:'',state:(p.status==='عقب‌افتاده'||projectSignals(p).includes('عبور از موعد پایان'))?'معوق':p.status==='تکمیل‌شده'?'تکمیل':'باز',path:'/projects/'+p.id}))
 ];
}
const input='min-w-0 w-full rounded-xl border border-slate-200 bg-transparent p-2 dark:bg-slate-900 dark:border-slate-700';
const btn='brand-btn rounded-xl px-4 py-2 text-white';
export function Intelligence({model,post,compact=false}:{model:Model;post:(s:string,b:object)=>Promise<boolean>;compact?:boolean}){
 const [layout,set]=useState(initial),[name,rename]=useState(''),[limit,more]=useState(12);
 const [printing,printMode]=useState(false);
 useEffect(()=>{
   const before=()=>flushSync(()=>printMode(true)),after=()=>printMode(false);
   window.addEventListener('beforeprint',before);
   window.addEventListener('afterprint',after);
   return ()=>{window.removeEventListener('beforeprint',before);window.removeEventListener('afterprint',after)};
 },[]);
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
 const done=filtered.filter(r=>r.state==='تکمیل').length;
 const late=filtered.filter(r=>r.state==='معوق').length;
 const total=filtered.length;
 const rate=total?Math.round(done/total*100):0;
 const active=groups.filter(k=>layout[k]).length+Number(!!layout.from)+Number(!!layout.to);
 const metrics=[
  {Icon:Layers,label:'کل موارد',value:total,color:'#6366ed'},
  {Icon:CheckCircle2,label:'تکمیل‌شده',value:done,color:'#009d85'},
  {Icon:Clock3,label:'در جریان',value:total-done-late,color:'#d78b19'},
  {Icon:Timer,label:'معوق',value:late,color:'#de5167'}
 ];
 return <details className={'bi-panel rp-analysis text-xs '+(compact?'my-4':'rp-main')} open={!compact}>
  <summary className="bi-heading">
   <span className="bi-mark"><BarChart3 size={23}/></span>
   <span className="sig-copy"><strong>هوش تجاری و گزارش‌ساز</strong><small>{all.length?fa(all.length)+' رکورد در دسترس':'هنوز داده‌ای ثبت نشده'}</small></span>
   <span className="bi-meters">
    <span className={overdue?'urgent':''}><Clock3 size={16}/><b>{fa(overdue)}</b>معوق</span>
    <span className={alerts.length?'watch':''}><FolderKanban size={16}/><b>{fa(alerts.length)}</b>پروژه نیازمند توجه</span>
   </span>
   <span className="bi-open"><span className="when-closed">مشاهده گزارش</span><span className="when-open">بستن گزارش</span><ChevronDown className="sig-arrow" size={17}/></span>
  </summary>
  <div className="bi-body">
    <div className="rp-line print:hidden">
      <button className="rp-reset" onClick={()=>{set(initial);more(12);rename('')}}><RotateCcw size={15}/>بازنشانی</button>
      <button className={btn} disabled={!total} onClick={exportFile}><Download size={16}/>خروجی CSV</button>
    </div>
    <div className="rp-kpis">
      {metrics.map(({Icon,label,value,color})=><div key={label}>
        <i style={{color}}><Icon size={20}/></i>
        <span>{label}</span><b>{fa(value)}</b>
      </div>)}
    </div>
    <div className="rp-visuals">
      <section className="rp-rate">
        <h2>نرخ تکمیل</h2>
        <div className="rp-ring" style={{background:total?'conic-gradient(#0bb798 '+rate+'%,var(--sig-line) 0)':'var(--sig-line)'}}>
          <b>{total?fa(rate)+'٪':'—'}</b>
        </div>
        <p>{total?fa(done)+' مورد از '+fa(total)+' مورد تکمیل شده':'داده‌ای برای محاسبه نیست'}</p>
      </section>
      <section className="rp-breakdown">
        <div className="rp-line"><h2>مقایسه بر اساس {labels[layout.group]}</h2>
          <select aria-label="گروه‌بندی" className="print:hidden" value={layout.group} onChange={e=>save({group:e.target.value as Group})}>{groups.map(k=><option key={k} value={k}>{labels[k]}</option>)}</select>
        </div>
        <div className="rp-key">{metrics.slice(1).map(m=><span key={m.label}><i style={{background:m.color}}/>{m.label}</span>)}</div>
        <div className="rp-bars">
        {[...stats].sort((a,b)=>b[1][0]-a[1][0]).map(([key,[n,completed,delayed]])=>
          <button key={key} aria-pressed={layout[layout.group]===key} onClick={()=>save({[layout.group]:layout[layout.group]===key?'':key})}>
           <b>{key||'بدون عنوان'}</b><span>{fa(n)} مورد · {fa(delayed)} معوق</span>
           <i>{[completed,n-completed-delayed,delayed].map((x,i)=><i key={i} style={{width:100*x/n+'%',background:metrics[i+1].color}}/>)}</i>
          </button>)}
        </div>
        {!total&&<p className="sy-empty">هیچ موردی برای مقایسه پیدا نشد.</p>}
      </section>
    </div>
    {alerts.length>0&&<details className="rp-alert"><summary><AlertTriangle size={16}/>{fa(alerts.length)} پروژه نیازمند توجه در فهرست مجاز</summary>
      {alerts.map(a=><Link className="block py-2" key={a.path} to={a.path}>{a.title} · {a.reason}</Link>)}</details>}
    <details className="rp-controls print:hidden">
      <summary><SlidersHorizontal size={17}/>فیلترهای گزارش {active?' · '+fa(active)+' فعال':''}</summary>
  <div className="flex flex-wrap gap-2">{(model.office.views??[]).map(v=><button key={v.name} className="brand-soft rounded-lg p-2" onClick={()=>{set(v.layout);rename(v.name)}}>{v.name}</button>)}
   <button className="brand-text" onClick={()=>{set({...initial,group:'owner'});rename('')}}>عملکرد کارکنان</button>
   <button onClick={()=>{set(initial);rename('')}}>مقایسه معاونت‌ها</button>
  </div>
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
  {groups.map(k=><label key={k}>{labels[k]}<select className={input} value={layout[k]} onChange={e=>save({[k]:e.target.value})}><option value="">همه</option>{[...new Set(all.map(r=>r[k]))].map(v=><option key={v}>{v}</option>)}</select></label>)}
  <label>سررسید از<PersianField className={input} type="date" value={layout.from} onChange={e=>save({from:e.target.value})}/></label>
  <label>تا<PersianField className={input} min={layout.from} type="date" value={layout.to} onChange={e=>save({to:e.target.value})}/></label>
  </div>
  <p>مبنای گروه‌بندی در وظایف، مسئول اجرا و در پرونده‌ها، ثبت‌کننده است. فیلتر زمان فقط موارد دارای سررسید معتبر را نشان می‌دهد.</p>
  {layout.to&&layout.to<layout.from&&<p role="alert">تاریخ پایان باید بعد از تاریخ شروع یا برابر آن باشد.</p>}
  </details>
  {active>0&&<div className="rp-key">{groups.filter(k=>layout[k]).map(k=><button key={k} onClick={()=>save({[k]:''})}>{labels[k]} · {layout[k]} ×</button>)}{layout.from&&<button onClick={()=>save({from:''})}>از {display(layout.from)} ×</button>}{layout.to&&<button onClick={()=>save({to:''})}>تا {display(layout.to)} ×</button>}</div>}
  <details className="rp-controls print:hidden">
  <summary><Settings2 size={17}/>انتخاب ستون‌ها و ذخیره گزارش</summary>
  <div className="flex flex-wrap gap-3">{(Object.keys(labels) as Column[]).map(k=><label key={k}><input type="checkbox" checked={layout.columns.includes(k)} disabled={layout.columns.length===1&&layout.columns[0]===k} onChange={e=>save({columns:e.target.checked?[...layout.columns,k]:layout.columns.filter(v=>v!==k)})}/> {labels[k]}</label>)}</div>
  {model.user.role!=='viewer'&&<div className="flex flex-wrap items-center gap-2">
   <input aria-label="نام گزارش شخصی" className={input+' sm:max-w-52'} placeholder="نام گزارش شخصی" value={name} maxLength={60} onChange={e=>rename(e.target.value)}/>
   <button className={btn} disabled={!name.trim()||!!layout.to&&layout.to<layout.from} onClick={()=>post('bi/views',{name,layout})}>ذخیره تنظیمات</button>
   {model.office.views?.some(v=>v.name===name)&&<button onClick={async()=>{if(confirm('گزارش شخصی حذف شود؟')&&await post('bi/views',{name,remove:true}))rename('')}}>حذف گزارش</button>}
  </div>}</details>
  <div className="rp-line"><h2>جزئیات گزارش</h2><span aria-live="polite">{fa(total)} مورد</span></div>
  {!total&&<p>داده‌ای برای نمایش وجود ندارد.</p>}
  {filtered.slice(0,printing?filtered.length:limit).map(r=><Link key={r.path} className="bi-row flex flex-wrap gap-3 [overflow-wrap:anywhere]" to={r.path}>{layout.columns.map(k=><span key={k}><small>{labels[k]} </small>{k==='day'?display(r.day):r[k]}</span>)}</Link>)}
  {limit<filtered.length&&<button className="brand-text print:hidden" onClick={()=>more(limit+20)}>نمایش بیشتر</button>}
 </div></details>
}
