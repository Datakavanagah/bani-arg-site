import {Link} from 'react-router-dom';
import {useState} from 'react';
import {HardHat,CalendarDays,ArrowUpLeft,Clock3,ShieldAlert,ClipboardCheck,TrendingDown,FolderKanban,ChevronDown,Plus,CheckCircle2} from 'lucide-react';
import type {Model} from './Office';
import './Workshop.css';
const n=(x:number)=>x.toLocaleString('fa-IR',{maximumFractionDigits:2});
const fa=(date:string|number)=>new Date(date).toLocaleDateString('fa-IR-u-ca-persian',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Tehran'});
function Crane(){
 return <svg className="work-crane" viewBox="0 0 168 104" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
 <path fill="currentColor" opacity=".09" stroke="none" d="M12 93V53h18v-9h19v49h43V57h24V44h20v15h13v34Z"/>
 <path d="M6 94h155M17 93V68h18v25m-11-18h4m-4 8h4m60 10V63h39v30M85 63h46m-46 15h46m-30-14v29m13-29v29m23 0V74h12v19" opacity=".6"/>
 <path d="M52 93V31h11v62m-11-3 11-11-11-11 11-11-11-11 11-11M20 30h121l-9-8H20zM29 22l29-16 60 16M58 6v16M31 30l8-8 9 8 9-8 9 8 9-8 9 8 9-8 9 8 9-8 9 8M23 31v9h12v-9m29 0h12v11H64"/>
 <path stroke="#e59825" d="M113 31v12m-3 0h6l-3 5m0 0v3a3 3 0 1 1-3 3"/><path d="M12 59h6m-3-3v6m130-14h8m-4-4v8" opacity=".45"/></svg>
}
export function SiteControl({model,project,select,create}:{model:Model;project:string;select:(id:string)=>void;create?:()=>void}){
 const [range,set]=useState(7);
 const all=model.office.records.filter(r=>r.deputy==='technical'&&r.project&&(!project||project===r.project)&&r.step>=0);
 const site=all.filter(r=>r.kind==='site');
 const approved=site.filter(r=>r.step===2).sort((a,b)=>b.fields.ref.localeCompare(a.fields.ref));
 const latest=approved.filter((r,i)=>approved.findIndex(x=>x.project===r.project)===i);
 const risk=all.filter(r=>r.kind==='hse'&&r.step<2&&['بحرانی','زیاد'].includes(r.fields.level)).sort((a,b)=>Number(b.fields.level==='بحرانی')-Number(a.fields.level==='بحرانی')||a.deadline.localeCompare(b.deadline));
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'});
 const today=day.format(Date.now()),from=day.format(Date.now()-(range-1)*86400000);
 const hours=approved.filter(r=>r.fields.ref>=from&&r.fields.ref<=today).reduce((s,r)=>s+Number(r.fields.hours||0),0);
 const data=project?approved:latest;
 const pending=site.filter(r=>r.step===1);
 const late=latest.filter(r=>r.fields.percent<r.fields.planned);
 const stats=[
 {label:'در بررسی دفتر فنی',value:pending.length,icon:ClipboardCheck,tone:'blue'},
 {label:'عقب‌تر از برنامه',value:late.length,icon:TrendingDown,tone:late.length?'amber':'green'},
 {label:'خطر جدی باز',value:risk.length,icon:ShieldAlert,tone:risk.length?'red':'green'},
 {label:'نفرساعت تأییدشده',value:hours,icon:Clock3,tone:'violet'}];
 const title=(id:string)=>model.projects.find(p=>p.id===id)?.title;
 return <section className="work-board" aria-label="کنترل پیشرفت کارگاه">
 <header className="work-head"><span className="work-symbol"><HardHat size={25}/></span><div><h2>کنترل پیشرفت کارگاه</h2><time dateTime={today}><CalendarDays size={14}/>{new Date().toLocaleDateString('fa-IR',{weekday:'long',timeZone:'Asia/Tehran'})}، {fa(today)}</time></div>
 {!!model.projects.length&&<label className="work-select"><FolderKanban size={18}/><select value={project} aria-label="پروژه کارگاه" onChange={e=>select(e.target.value)}>
 <option value="">همه پروژه‌ها</option>{model.projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select><ChevronDown size={16}/></label>}</header>
 {!model.projects.length?<div className="work-empty"><Crane/><div><b>پروژه‌ای برای مقایسه در دسترس نیست</b><p>گزارش‌های مجاز را در فهرست پایین بررسی کنید.</p></div></div>:<>
 <div className="work-stats">{stats.map(({label,value,icon:Icon,tone})=><div key={label} className={'work-stat '+tone}><span><Icon size={20}/></span><div><small>{label}</small><strong>{n(value)}</strong></div></div>)}</div>
 <div className="work-period"><span>کارکرد از <b>{fa(from)}</b> تا امروز</span><div role="group" aria-label="بازه کارکرد">{[7,30].map(d=><button type="button" key={d} aria-pressed={range===d} onClick={()=>set(d)}>{n(d)} روز اخیر</button>)}</div></div>
 {!!risk.length&&<div className="work-risks">{risk.map(r=><Link className="work-risk" key={r.id} to={'/deputies/technical/hse#'+r.id}>
 <span className="work-severity"><ShieldAlert size={16}/>خطر {r.fields.level}</span><div><strong>{r.title}</strong><p>{title(r.project!)}{r.fields.action&&' · اقدام لازم: '+r.fields.action}</p></div>
 <time>مهلت {fa(r.deadline)}</time><span className="work-go">بررسی خطر <ArrowUpLeft size={16}/></span></Link>)}</div>}
 {!!pending.length&&<details className="work-pending"><summary>گزارش‌های منتظر بررسی ({n(pending.length)})</summary>{pending.map(r=><Link key={r.id} to={'/deputies/technical/site#'+r.id}>{r.title} · {r.author}<ArrowUpLeft size={16}/></Link>)}</details>}
 <div className="work-chart"><div className="work-chart-title"><h3>{project?'روند پیشرفت پروژه':'پیشرفت پروژه‌ها'}</h3>{!!data.length&&<small>آخرین وضعیت تأییدشده</small>}</div>
 {!data.length?<div className="work-empty"><Crane/><div><b>هنوز گزارشی تأیید نشده است.</b>
 <p>{pending.length?'پس از بررسی دفتر فنی، پیشرفت واقعی و برنامه در اینجا مقایسه می‌شوند.':'با تأیید اولین گزارش، پیشرفت واقعی و برنامه را اینجا مقایسه کنید.'}</p>
 {pending.length?<Link className="work-add" to={'/deputies/technical/site#'+pending[0].id}>پیگیری گزارش <ArrowUpLeft size={16}/></Link>:create&&<button type="button" className="work-add" onClick={create}><Plus size={16}/>ثبت گزارش کارگاه</button>}</div></div>:
 <div className="work-trends">{data.map(r=>{
 const f=r.fields,delta=f.percent-f.planned;
 return <Link key={r.id} to={'/deputies/technical/site#'+r.id}>
 <div><strong>{title(r.project!)}</strong><time>{fa(f.ref)}</time><span className={delta<0?'negative':'positive'}>{delta===0?'مطابق برنامه':n(Math.abs(delta))+' واحد درصد '+(delta<0?'عقب‌تر':'جلوتر')}</span></div>
 <div className="work-track"><div style={{width:f.percent+'%'}}/><i style={{right:f.planned+'%'}}/></div>
 <div><span>واقعی {n(f.percent)}٪</span><span>هدف {n(f.planned)}٪</span><span>{n(f.workers)} نفر</span>{f.action}</div></Link>})}</div>}
 </div>
 {!risk.length&&!!data.length&&<small className="work-safe"><CheckCircle2 size={16}/>خطر جدی بازی ثبت نشده است.</small>}</>}
 </section>
}
