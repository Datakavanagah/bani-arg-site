import {useState} from 'react';
import {CalendarInput,persianDate} from './PersianField';
import type {Schedule} from './Agenda';
import {Link} from 'react-router-dom';
const DAY=86400000;
const dayNumber=new Intl.DateTimeFormat('en-u-ca-persian',{day:'numeric',timeZone:'UTC'});
const first=(d:number)=>d-(Number(dayNumber.format(d))-1)*DAY;
const iso=(t:number)=>new Date(t).toISOString().slice(0,10);
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(Date.now());
const button='rounded-xl px-3 py-2 hover:bg-slate-400/10 aria-pressed:brand-soft focus-visible:outline-2';
export function Planner({data,open,settings,filters}:{filters?:React.ReactNode;data:Schedule;open:(id:string)=>void;settings:()=>void}){
 const [date,set]=useState(today),[mode,choose]=useState(1);
 const d=Date.parse(date),start=mode===2?first(d):mode===1?d-(new Date(d).getUTCDay()+1)%7*DAY:d;
 const end=mode===2?first(start+32*DAY):start+(mode===1?7:1)*DAY;
 const events=[
 ...data.meetings.map(m=>({day:m.day,label:m.time+' · '+m.title,id:m.id,kind:'جلسه'})),
 ...data.work.map(w=>({day:w.deadline,label:w.title,id:w.id,kind:w.meeting?'مصوبه':'وظیفه'})),
 ...data.tasks.map(t=>({day:t.dueDate,label:t.projectTitle+' · '+t.title,id:t.id,kind:'سررسید پروژه'})),
 ...(data.deadlines||[]).map(r=>({day:r.day,label:r.title,id:r.path,kind:'مهلت رسیدگی'})),
 ...(data.leaves||[]).map(l=>({day:l.day,label:l.author+' '+l.slot,id:'',kind:'مرخصی'}))];
 return <section className="sy-calendar space-y-4 rounded-3xl border border-slate-400/25 p-3 sm:p-5">
 <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold text-base">تقویم سازمانی</h2>
 <button className="brand-text p-2" onClick={settings}>تنظیم تعطیلات و مهلت‌ها</button></div>
 <div className="flex flex-wrap gap-2 items-center">
 {['روزانه','هفتگی','ماهانه'].map((m,i)=><button key={m} className={button+(mode===i?' brand-btn text-white':'')} aria-pressed={i===mode} onClick={()=>choose(i)}>{m}</button>)}
 <CalendarInput required type="date" aria-label="انتخاب روز تقویم" value={date} onChange={e=>{if(e.target.value)set(e.target.value)}}/>
 <button className={button} onClick={()=>set(iso(mode===2?first(start-DAY):start-(end-start)))}>قبلی</button>
 <button className={button} onClick={()=>set(today())}>امروز</button>
 <button className={button} onClick={()=>set(iso(end))}>بعدی</button></div>
 <p aria-live="polite">{persianDate(iso(start))}{mode!==0?' تا '+persianDate(iso(end-DAY)):''} · ساعت تهران</p>
 <div className={mode?'sy-days grid gap-2':''}>
 {Array.from({length:Math.round((end-start)/DAY)},(_,i)=>{
 const time=start+i*DAY,day=iso(time),rows=events.filter(e=>e.day===day);
 const holiday=data.calendar?.enabled&&(data.calendar.holidays.includes(day)||data.calendar.off.includes(new Date(time).getUTCDay()));
 return <section data-today={day===today()} key={day} className={'min-w-0 rounded-2xl p-3 space-y-2 '+(day===today()?'brand-soft ring-1 ring-indigo-400':'bg-slate-400/10')}>
 <b>{new Date(time).toLocaleDateString('fa-IR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'})}</b> {holiday&&<span className="text-rose-500">تعطیل</span>}
 {!rows.length&&<p className="text-xs opacity-70">بدون رویداد</p>}
 {rows.map((r,j)=><div className="border-s-2 border-indigo-400 ps-2 leading-6 [overflow-wrap:anywhere]" key={j}><small className="brand-text block">{r.kind}</small>
 {r.kind==='مهلت رسیدگی'?<Link to={r.id}>{r.label}</Link>:r.kind==='جلسه'?<button onClick={()=>open(r.id)}>{r.label}</button>:r.kind==='وظیفه'||r.kind==='مصوبه'?<Link to={'/meetings#work-'+r.id}>{r.label}</Link>:r.label}</div>)}</section>})}</div>{filters}</section>
}
