import {useEffect,useMemo,useState,type ReactNode} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {ArrowLeft,CalendarDays,ChartColumn,Clock3,Inbox,Layers,Search,Sun,TimerReset,Users} from 'lucide-react';
import type {Model} from './Office';
import {persianDate} from './PersianField';
import {Module} from './Module';
import {management,breakdown} from './management';
import './management.css';

const fa=(n:number)=>n.toLocaleString('fa-IR');
const normalize=(s:string)=>s.replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s‌]/g,'').toLowerCase();

export default function ManagementHome({model,children}:{model:Model;children:ReactNode}){
  const [params]=useSearchParams();
  const reports=params.get('view')==='reports';
  return <>
    <nav aria-label="نمای مدیریت" className="sy-switch print:hidden">
      <Link to="/ceo" aria-current={!reports?'page':undefined}><Sun size={17}/>پیگیری امروز</Link>
      <Link to="?view=reports" aria-current={reports?'page':undefined}><ChartColumn size={17}/>تحلیل و گزارش‌ها</Link>
    </nav>
    {reports?children:<Today model={model}/>}
  </>;
}

function Today({model}:{model:Model}){
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const timer=setInterval(()=>setNow(Date.now()),60000);
    return ()=>clearInterval(timer);
  },[]);
  const {today,end,rows,sessions}=useMemo(()=>management(model,now),[model,now]);
  const [filter,select]=useState('all'),[unit,choose]=useState(''),[query,search]=useState(''),[limit,show]=useState(6);
  const groups=breakdown(rows);
  const largest=groups.reduce((n,g)=>Math.max(n,g.total),1);
  const selected=groups.some(g=>g.name===unit)?unit:'';
  const text=normalize(query);
  const scope=rows.filter(r=>(!selected||selected===r.unit)&&normalize([r.title,r.owner,r.kind,r.unit].join(' ')).includes(text));
  const options=[
    {id:'all',label:'کل موارد باز',Icon:Layers,list:scope},
    {id:'late',label:'معوق',Icon:TimerReset,list:scope.filter(r=>r.late)},
    {id:'decision',label:'منتظر تصمیم',Icon:Inbox,list:scope.filter(r=>r.decision)},
    {id:'week',label:'۷ روز آینده',Icon:Clock3,list:scope.filter(r=>!r.late&&r.deadline>=today&&r.deadline<=end)}
  ];
  const visible=options.find(o=>o.id===filter)!.list;
  function reset(){select('all');choose('');search('');show(6)}
  return <div className="mg-home">
    <Module area="ceo" title="میز پیگیری مدیرعامل" kicker={model.user.name}
      hint={new Intl.DateTimeFormat('fa-IR',{dateStyle:'full',timeZone:'Asia/Tehran'}).format(now)+' · به وقت تهران'}>
      <Link to="/ceo/details"><ChartColumn size={16}/>گزارش تفصیلی</Link>
      {model.user.sections.includes('inbox')&&<Link to="/inbox"><Inbox size={16}/>کارتابل و امضاها</Link>}
    </Module>
    <div className="mg-metrics">{options.map(({id,label,Icon,list})=>
      <button key={id} data-filter={id} aria-pressed={filter===id} onClick={()=>{select(id);show(6)}}>
        <Icon size={19}/><span>{label}</span><strong>{fa(list.length)}</strong>
      </button>)}</div>
    <div className="mg-grid">
      <section className="mg-panel">
        <header><h2>اولویت‌های پیگیری</h2>
          {(filter!=='all'||selected||query)&&<button className="brand-text" onClick={reset}>حذف فیلترها</button>}
        </header>
        <div className="mg-tools">
          <label><Search size={17}/><input type="search" placeholder="موضوع یا نام همکار" aria-label="جست‌وجوی پیگیری‌ها" value={query} onChange={e=>{search(e.target.value);show(6)}}/></label>
          <select aria-label="واحد سازمانی" value={selected} onChange={e=>{choose(e.target.value);show(6)}}>
            <option value="">همه واحدها</option>{groups.map(g=><option key={g.name}>{g.name}</option>)}
          </select>
        </div>
        <p aria-live="polite">{fa(visible.length)} مورد · اول معوق‌ها، سپس موارد فوری</p>
        {!visible.length&&<div className="sy-empty">{rows.length?'موردی با این فیلترها پیدا نشد.':'درخواست نیازمند تصمیم یا وظیفه و مصوبهٔ بازی برای پیگیری ندارید.'}</div>}
        {visible.slice(0,limit).map(r=><Link className="mg-row" key={r.path} to={r.path}>
          <span><small>{r.kind} · {r.unit}</small><b>{r.title}</b>
            <small>{r.decision?'درخواست‌کننده':'مسئول'} · <bdi>{r.owner}</bdi>{r.progress!=null&&' · '+fa(r.progress)+'٪ پیشرفت'}</small>
          </span>
          <span className="mg-deadline" data-late={r.late}>
            <b>{r.urgent?'فوری · ':''}{r.late?'معوق':r.deadline===today?'امروز':r.decision?'بررسی':'مهلت'}</b>
            {r.deadline&&<time dateTime={r.deadline}>{persianDate(r.deadline)}</time>}
          </span>
          <ArrowLeft size={16}/>
        </Link>)}
        {limit<visible.length&&<button className="brand-text w-full pt-4" onClick={()=>show(limit+10)}>نمایش بیشتر ({fa(visible.length-limit)} مورد دیگر)</button>}
      </section>
      <aside>
        <section className="mg-panel">
          <h2><Users size={18}/>پیگیری به تفکیک واحد</h2>
          <p>همهٔ موارد باز · بخش نارنجی نشان‌دهندهٔ تأخیر است.</p>
          {!groups.length&&<p>هنوز مورد بازی ثبت نشده است.</p>}
          {groups.map(g=><button className="mg-unit" key={g.name} aria-pressed={selected===g.name}
            onClick={()=>{reset();choose(selected===g.name?'':g.name);document.querySelector('.mg-metrics')?.scrollIntoView({block:'center'})}}>
            <span>{g.name}</span><span>{fa(g.total)} باز · {fa(g.late)} معوق</span>
            <i style={{width:100*g.total/largest+'%'}}><i style={{width:100*g.late/g.total+'%'}}/></i>
          </button>)}
        </section>
        {model.user.sections.includes('meetings')&&<section className="mg-panel">
          <header><h2><CalendarDays size={18}/>جلسات امروز</h2><Link className="brand-text" to="/meetings#calendar">تقویم</Link></header>
          {!sessions.length&&<p>برای امروز جلسه‌ای ثبت نشده است.</p>}
          {sessions.map(m=><Link key={m.id} to={'/meetings#'+m.id} className="mg-session">
            <time dir="ltr">{m.time.replace(/\d/g,d=>fa(+d))}</time><span>{m.title}<small>{m.place}</small></span></Link>)}
        </section>}
      </aside>
    </div>
  </div>;
}
