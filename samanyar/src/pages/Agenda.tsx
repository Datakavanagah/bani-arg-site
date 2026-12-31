import {Papers} from './Papers';
import {Pencil,Trash2,RotateCcw,CalendarDays,UserRound,History} from 'lucide-react';
import {Planner} from './Planner';
import {apiBase} from '../environment';
import {Metrics,EmptyPanel} from './Interior';
import {CalendarInput,persianDate} from './PersianField';
import {useNavigate} from 'react-router-dom';
import {Modal} from '../components/ui/Modal';
import {Drawer} from '../components/ui/Drawer';
import {Module} from './Module';
import {Choices} from './Choices';
import {useEffect,useState,type FormEvent} from 'react';
import {roles,type Member} from './Workflow';

type Meeting={scribe?:string;duration?:number;id:string;title:string;day:string;time:string;place:string;agenda:string;participants:string[];manage:boolean};
type Work={id:string;title:string;owner:string;assignee:string;deadline:string;meeting:string|null;progress:number;version:number;edit:boolean;
  history:{actor:string;at:number;progress:number;note:string}[]};
type Task={id:string;title:string;project:string;projectTitle:string;version:number;dueDate:string;status:string};
export type Schedule={archived?:{id:string;title:string;version:number;at:number;assignee:string}[];deadlines?:{day:string;title:string;path:string}[];calendar?:{enabled:boolean;off:number[];holidays:string[]};leaves?:{day:string;author:string;slot:string}[];people:Member[];meetings:Meeting[];work:Work[];tasks:Task[]};
export const emptySchedule:Schedule={people:[],meetings:[],work:[],tasks:[]};
const input='min-w-0 rounded-xl border border-slate-300 p-2.5 bg-white text-slate-900';
const button='rounded-xl brand-btn px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50';
const card='rounded-2xl border border-slate-200 bg-white p-5 dark:bg-slate-900 dark:border-slate-700 space-y-4';
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(new Date());
const fa=(s:string)=>new Date(s+'T12:00Z').toLocaleDateString('fa-IR');
const overdue=(w:Work)=>w.progress<100&&w.deadline<today();
const stages=['انجام‌نشده','در حال انجام','بازبینی','تکمیل‌شده'];
type Post=(url:string,body:object)=>Promise<boolean>;

export function Agenda({data,user,post,rights,calendarSlot,error,ceo}:{ceo:boolean;error?:string;calendarSlot?:React.ReactNode;rights:string[];data:Schedule;user:string;post:Post}){
  const linkedWork=window.location.hash.startsWith('#work-')?window.location.hash.slice(6):'';
  const navigate=useNavigate();
  const hash=window.location.hash;
  const linkedView=data.work.find(w=>w.id===linkedWork)?.meeting?'resolutions':'tasks';
  const [view,setView]=useState(hash==='#calendar'?'calendar':linkedWork?linkedView:hash==='#mine'?'mine':hash==='#tasks'||hash==='#new-task'?'tasks':hash==='#resolutions'?'resolutions':'meetings');
  useEffect(()=>{ if(linkedWork)setView(linkedView) },[linkedWork,linkedView]);
  function clearLink(target:string){
    if(hash==='#new-task'||data.meetings.some(m=>'#'+m.id===hash)){
      navigate({search:window.location.search,hash:target==='meetings'?'':'#'+target},{replace:true});
    }
  }
  function dismiss(){setForm('');openMeeting('');clearLink(view)}
  useEffect(()=>{
    if(!linkedWork)return;
    const frame=requestAnimationFrame(()=>document.getElementById('work-'+linkedWork)?.scrollIntoView({block:'center'}));
    return ()=>cancelAnimationFrame(frame);
  },[linkedWork,linkedView,view]);
  const [opened,openMeeting]=useState(()=>window.location.hash.slice(1));
  const [form,setForm]=useState(window.location.hash==='#new-task'&&rights.includes('meetings.create')?'task':'');
  const [filter,setFilter]=useState('all');
  const {people,meetings,work,tasks}=data;
  const [period,choosePeriod]=useState('all');
  const calendar=meetings.filter(m=>period==='all'||(period==='past'?m.day<today():period==='today'?m.day===today():m.day>=today()))
    .sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time)*(period==='past'?-1:1));
  const activeMeeting=meetings.find(m=>m.id===opened);
  const meeting=meetings.find(m=>m.id===form);
  const owners=people.filter(p=>p.role!=='viewer'&&(!meeting||meeting.participants.includes(p.id)));
  const list=work.filter(w=>view==='resolutions'?!!w.meeting:view==='mine'?w.assignee===user:!w.meeting)
    .filter(w=>filter==='late'?overdue(w):filter==='open'?w.progress<100:true);
  const draftKey='agenda:'+user+':'+form;
  const [available,show]=useState(''),[saved,save]=useState(false);
  useEffect(()=>{show('');save(false)},[form]);
  function remember(f:HTMLFormElement){
    try{sessionStorage.setItem(draftKey,JSON.stringify(Array.from(new FormData(f).entries())));save(true)}catch{save(false)}
  }
  async function check(f:HTMLFormElement){
    const d=new FormData(f);
    try{
      const response=await fetch(apiBase+'agenda/availability',{method:'POST',headers:{'X-Account':user,'X-Samanyar':'projects','Content-Type':'application/json'},body:JSON.stringify({day:d.get('day'),time:d.get('time'),duration:Number(d.get('duration'))})});
      if(!response.ok)throw Error();
      const names:string[]=await response.json();
      show('همکاران آزاد در نوبت اول · '+(names.filter(x=>x!==user).join('، ')||'هیچ‌کس'));
    }catch{show('تاریخ، ساعت و مدت را بررسی و دوباره تلاش کنید.')}
  }
  async function create(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const fields=new FormData(e.currentTarget);
    const values=Object.fromEntries(fields);
    const ok=form==='meeting'
      ?await post('agenda/meetings',{...values,count:Number(values.count),interval:Number(values.interval),duration:Number(values.duration),participants:fields.getAll('participants')})
      :await post('agenda/work',{...values,meeting:meeting?.id??null});
    if(ok){try{sessionStorage.removeItem(draftKey)}catch{}const target=meeting?'resolutions':form==='meeting'?'meetings':'tasks';setView(target);setForm('');setFilter('all');choosePeriod('all');clearLink(target)}
  }
  return <section className="mx-auto max-w-5xl space-y-5 text-sm">
    <Module area="meetings" title="جلسات و وظایف" kicker="برنامه کاری" hint={meetings.filter(m=>m.day===today()).length.toLocaleString('fa')+' جلسه امروز · '+work.filter(w=>w.assignee===user&&overdue(w)).length.toLocaleString('fa')+' کار معوق برای شما'}>
      {work.some(w=>w.assignee===user&&overdue(w))&&<button onClick={()=>{setView("mine");setFilter("late");setForm("")}}>رسیدگی به عقب‌افتاده‌ها</button>}
      {rights.includes("meetings.create")&&!!people.length&&<div className="flex gap-2">
        <button className={button} onClick={()=>setForm('meeting')}>ثبت جلسه</button>
        <button className={button} onClick={()=>setForm('work')}>واگذاری وظیفه</button>
      </div>}
    </Module>
    <Metrics items={[
      ['CalendarDays','جلسات امروز',meetings.filter(m=>m.day===today()).length,()=>{setView('meetings');choosePeriod('today')}],
      ['FileCheck2','مصوبات باز',work.filter(w=>w.meeting&&w.progress<100).length,()=>{setView('resolutions');setFilter('open')}],
      ['AlarmClock','معوق من',work.filter(w=>w.assignee===user&&overdue(w)).length,()=>{setView('mine');setFilter('late')}]
    ]}/>

    <Choices value={view} onChange={id=>{setView(id);setForm('');setFilter('all')}} items={[
      ['calendar','تقویم سازمانی'],['mine','کارهای من',work.filter(w=>w.assignee===user&&w.progress<100).length+tasks.filter(t=>t.status!=='تکمیل‌شده').length],
      ['meetings','جلسات',meetings.length],['resolutions','مصوبات',work.filter(w=>w.meeting).length],['tasks','وظایف مستقل',work.filter(w=>!w.meeting).length]]}/>





    <Modal open={!!form} onClose={dismiss} title={meeting?'مصوبه جلسه «'+meeting.title+'»':form==='meeting'?'جلسه جدید':'وظیفه مستقل'}>
      <form key={form} onChange={e=>{show('');remember(e.currentTarget)}} onSubmit={create} className="space-y-4">
      {error&&<p role="alert" className="rounded-xl bg-rose-50 text-rose-800 p-3">{error}</p>}
      <Draft key={draftKey} storage={draftKey} saved={saved} clear={()=>save(false)}/>
      <input className={input+' w-full'} required pattern=".*\S.*" aria-label="عنوان" name="title" placeholder="عنوان" maxLength={150}/>
      {form==='meeting'?<>
        <div className="flex flex-wrap items-end gap-3">
          <label>تاریخ شمسی<CalendarInput className={input+' block'} required type="date" name="day" defaultValue={today()}/></label>
          <label>ساعت تهران<input className={input+' block'} required type="time" name="time"/></label>
          <input required className={input+' min-w-0 flex-1 basis-44'} aria-label="محل جلسه" name="place" placeholder="محل جلسه" maxLength={150}/>
        </div>
        <textarea required className={input+' w-full'} aria-label="دستور جلسه" name="agenda" placeholder="دستور جلسه" maxLength={1500}/>
        <div className="flex flex-wrap gap-3">
        <label>مدت (دقیقه)<input className={input+' block w-28'} name="duration" type="number" defaultValue={60} min={5} max={480} required/></label>
        <label>تعداد نوبت<input className={input+' block w-24'} type="number" name="count" defaultValue={1} min={1} max={12} required/></label>
        <label>فاصله نوبت‌ها<select className={input+' block'} name="interval" defaultValue="7"><option value="1">هر روز</option><option value="7">هر هفته</option><option value="14">دو هفته</option></select></label></div>
        <button type="button" className="brand-text" onClick={e=>check(e.currentTarget.form!)}>بررسی زمان آزاد همکاران</button>
        <p role="status">{available}</p>
        <p>شرکت‌کنندگان · شما به‌عنوان برگزارکننده اضافه می‌شوید.</p>
        <div className="flex flex-wrap gap-4">{people.filter(p=>p.id!==user).map(p=>
          <label key={p.id}><input type="checkbox" name="participants" value={p.id}/> {p.id} · {roles[p.role]} · {p.unit}</label>)}</div>
      </>:<div className="flex flex-wrap gap-4">
        <label>مسئول اجرا<select className={input+' block'} name="assignee" required defaultValue="">
          <option value="">انتخاب حساب</option>{owners.map(p=><option key={p.id} value={p.id}>{p.id} · {p.unit}</option>)}</select></label>
        <label>مهلت شمسی<CalendarInput className={input+' block'} required type="date" name="deadline" min={meeting?.day}/></label>
      </div>}
      <div className="flex gap-4"><button className={button}>ثبت</button><button type="button" onClick={dismiss}>انصراف</button></div>
    </form></Modal>
    {view==='calendar'?<Planner data={data} open={id=>navigate('/meetings#'+id)} settings={()=>navigate('/meetings?calendar=1#calendar')} filters={calendarSlot}/>:view==='meetings'?<>
      <Papers actor={user} minutes/>
      <Choices value={period} onChange={choosePeriod} items={[['all','تمام جلسات'],['today','امروز'],['next','از امروز به بعد'],['past','گذشته']]}/>
      {!calendar.length&&<EmptyPanel icon="CalendarDays" title="در این بازه جلسه‌ای ثبت نشده است." detail={meetings.length?'برای مرور برنامه، بازه زمانی را تغییر دهید.':'جلسات و مصوبات مرتبط با شما اینجا نمایش داده می‌شوند.'} action={meetings.length?'نمایش همه جلسات':rights.includes('meetings.create')&&people.length?'برنامه‌ریزی جلسه':undefined} run={()=>meetings.length?choosePeriod('all'):setForm('meeting')}/>}
      {calendar.map(m=><button type="button" key={m.id} onClick={()=>openMeeting(m.id)} className={card+' w-full text-start brand-card-hover'} aria-haspopup="dialog">
        <span className="flex flex-wrap justify-between gap-2"><b>{m.title}</b><span className="brand-text">{fa(m.day)} · {m.time} · {(m.duration??60).toLocaleString('fa')} دقیقه · {m.place}</span></span>
        <span className="flex justify-between gap-3 text-xs text-slate-500"><span>{m.participants.length.toLocaleString('fa')} نفر · {work.filter(w=>w.meeting===m.id).length.toLocaleString('fa')} مصوبه</span><span className="brand-text">مشاهده جلسه ←</span></span>
      </button>)}
      <Drawer open={!!activeMeeting} title={activeMeeting?.title??''} subtitle={activeMeeting&&[fa(activeMeeting.day),activeMeeting.time,activeMeeting.place].join(' · ')} onClose={dismiss}>
        {activeMeeting&&<div className="space-y-5 text-sm">
          <h3 className="font-bold">دستور جلسه</h3><p className="whitespace-pre-wrap break-words leading-7">{activeMeeting.agenda}</p>
          {activeMeeting.manage&&rights.includes('meetings.edit')&&<form className="sy-box flex flex-wrap gap-3" onSubmit={e=>{e.preventDefault();void post('papers/writer',{meeting:activeMeeting.id,member:new FormData(e.currentTarget).get('member')})}}>
            <label>دبیر صورت‌جلسه <select name="member" className={input} defaultValue={activeMeeting.scribe||''}><option value="">فقط برگزارکننده و مدیرعامل</option>{activeMeeting.participants.map(id=><option key={id} value={id}>{people.find(p=>p.id===id)?.fullName||id}</option>)}</select></label>
            <button className={button}>ثبت دبیر</button></form>}
          {activeMeeting.scribe===user&&<p>شما دبیر این جلسه هستید. از بخش صورت‌جلسات، ثبت صورت‌جلسه را انتخاب کنید.</p>}
          <h3 className="font-bold">شرکت‌کنندگان</h3><div className="flex flex-wrap gap-2">{activeMeeting.participants.map(id=><span key={id} className="brand-soft rounded-lg px-3 py-2">{people.find(p=>p.id===id)?.fullName||id}</span>)}</div>
          <div className="flex items-center justify-between"><h3 className="font-bold">مصوبات جلسه</h3>
          {rights.includes('meetings.create')&&activeMeeting.manage&&<button className={button} onClick={()=>{setForm(activeMeeting.id);openMeeting('')}}>+ ثبت مصوبه</button>}</div>
          {!work.some(w=>w.meeting===activeMeeting.id)&&<p>مصوبه‌ای ثبت نشده است.</p>}
          {work.filter(w=>w.meeting===activeMeeting.id).map(w=><button key={w.id} className={card+' w-full text-start brand-card-hover'} onClick={()=>{openMeeting('');setFilter('all');setView('resolutions');navigate({search:window.location.search,hash:'#work-'+w.id})}}>
            <b>{w.title}</b><span className="block text-xs">{w.assignee} · {fa(w.deadline)} · {w.progress}٪</span><progress className="w-full accent-[var(--accent-primary)]" max={100} value={w.progress}/>
          </button>)}
        </div>}
      </Drawer>
    </>:<>
      {view==='mine'&&!!tasks.length&&<section className={card}><h2 className="font-bold">وظایف کانبان پروژه‌ها</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{stages.map(stage=><section key={stage} className="space-y-3 rounded-xl bg-slate-400/10 p-3"><b>{stage} · {tasks.filter(t=>t.status===stage).length}</b>
        {tasks.filter(t=>t.status===stage).map(t=><div key={t.id} className="flex flex-wrap items-center justify-between gap-2">
          <span>{t.title} · {t.projectTitle} · {persianDate(t.dueDate)}</span>
          <select disabled={!rights.includes('meetings.edit')} className={input} aria-label={'وضعیت '+t.title} value={t.status} onChange={e=>post('agenda/projects/'+t.project,{id:t.id,version:t.version,status:e.target.value})}>
            {stages.map(s=><option key={s}>{s}</option>)}</select>
        </div>)}</section>)}</div></section>}
      <div className="sy-tabs flex flex-wrap items-center gap-2"><strong>{view==='mine'?'مصوبات و وظایف من':'نمایش'}</strong>
        {Object.entries({all:'همه',open:'باز',late:'عقب‌افتاده'}).map(([key,title])=><button key={key} aria-pressed={filter===key} className="rounded-lg px-3 py-2 aria-pressed:bg-indigo-500/15 aria-pressed:text-indigo-500" onClick={()=>setFilter(key)}>{title}</button>)}</div>
      {!list.length&&<EmptyPanel icon="ClipboardList" title={filter==='late'?'در این فهرست کار معوقی ندارید':'برای این فیلتر موردی وجود ندارد.'} detail={view==='resolutions'?'برای ثبت مصوبه، جلسه مرتبط را باز کنید.':'با تغییر فیلتر، وضعیت کارهای دیگر را بررسی کنید.'} action={filter!=='all'?'حذف فیلتر':view==='resolutions'?'مرور جلسات':undefined} run={()=>filter!=='all'?setFilter('all'):setView('meetings')}/>}
      {list.map(w=><TaskCard key={w.id+':'+w.version} task={w} meeting={meetings.find(m=>m.id===w.meeting)} people={people} post={post} ceo={ceo} edit={rights.includes('meetings.edit')&&w.edit} linked={w.id===linkedWork} error={error}/>)}
      {ceo&&!!data.archived?.length&&<details className={card}><summary className="cursor-pointer font-bold">وظایف حذف‌شده · {data.archived.length.toLocaleString('fa')}</summary>
      {data.archived.map(w=><div className="flex flex-wrap gap-3 justify-between border-t border-slate-400/20 pt-3" key={w.id}><span>{w.title} · {w.assignee}</span>
      <button className="brand-text inline-flex gap-2" onClick={()=>post('agenda/work/'+w.id,{action:'restore',version:w.version})}><RotateCcw size={16}/>بازیابی</button></div>)}</details>}
    </>}
  </section>
}


function Draft({storage,saved,clear}:{storage:string;saved:boolean;clear:()=>void}){
 const [exists,set]=useState(()=>{try{return !!sessionStorage.getItem(storage)}catch{return false}});
 return <div className="flex flex-wrap gap-3 text-xs" role="status">
 {saved?'پیش‌نویس در همین تب ذخیره شد':exists?<button className="brand-text" type="button" onClick={e=>{
 const form=e.currentTarget.form!;
 const values=new FormData();
 for(const [k,v] of JSON.parse(sessionStorage.getItem(storage)||'[]'))values.append(k,v);
 for(const field of Array.from(form.elements)){
 if(!(field instanceof HTMLInputElement||field instanceof HTMLTextAreaElement||field instanceof HTMLSelectElement))continue;
 if(field instanceof HTMLInputElement&&field.type==='checkbox')field.checked=values.getAll(field.name).includes(field.value);
 else if(values.has(field.name)){
 const value=String(values.get(field.name));
 if(field.type==='date'){
 Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(field,value);
 field.dispatchEvent(new Event('input',{bubbles:true}))
 }else field.value=value
 }
 }
 try{sessionStorage.setItem(storage,JSON.stringify(Array.from(new FormData(form).entries())))}catch{}
 set(false)
 }}>بازیابی پیش‌نویس</button>:null}
 {(saved||exists)&&<button type="button" onClick={()=>{sessionStorage.removeItem(storage);set(false);clear()}}>حذف پیش‌نویس</button>}</div>
}

function TaskCard({task:w,meeting,people,post,ceo,edit,linked,error}:{task:Work;meeting?:Meeting;people:Member[];post:Post;ceo:boolean;edit:boolean;linked:boolean;error?:string}){
 const [mode,set]=useState('');
 const send=(data:object)=>post('agenda/work/'+w.id,{...data,version:w.version});
 const done=w.progress===100;
 const tone=done?'text-emerald-600 dark:text-emerald-300':overdue(w)?'text-rose-500':'brand-text';
 const field='w-full min-w-0 rounded-xl border border-slate-400/30 bg-transparent p-3';
 return <article id={'work-'+w.id} className={'sy-task '+card+(linked?' brand-ring':'')+' min-w-0 [overflow-wrap:anywhere]'}>
 <div className="flex flex-wrap items-center gap-3"><span className="brand-soft rounded-lg px-3 py-1.5 text-xs">{meeting?.title||'وظیفه مستقل'}</span>
 <b className={tone}>{done?'تکمیل شده':overdue(w)?'گذشته از مهلت':w.progress?'در حال انجام':'شروع نشده'}</b>
 {ceo&&<div className="ms-auto flex gap-2 text-xs">
 <button className="inline-flex items-center gap-1 p-2 brand-text" onClick={()=>set('edit')}><Pencil size={15}/>ویرایش</button>
 <button className="inline-flex items-center gap-1 p-2 text-rose-500" onClick={()=>set('archive')}><Trash2 size={15}/>حذف</button></div>}</div>
 <h2 className="text-lg font-bold" dir="auto">{w.title}</h2>
 <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs">
 <span><UserRound className="inline" size={16}/> مسئول · <bdi>{w.assignee}</bdi></span>
 <span><CalendarDays className="inline" size={16}/> مهلت · {fa(w.deadline)}</span><span className="opacity-75">ثبت‌کننده · <bdi>{w.owner}</bdi></span></div>
 <div className="flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-400/20" role="progressbar" aria-label="پیشرفت وظیفه" aria-valuenow={w.progress}>
 <div className={'h-full rounded-full '+(done?'bg-emerald-500':'bg-indigo-500')} style={{width:w.progress+'%'}}/></div><b className={tone}>{w.progress.toLocaleString('fa')}٪</b></div>
 {edit&&<details><summary className="cursor-pointer font-bold brand-text">ثبت پیشرفت</summary>
 <form className="flex flex-wrap items-end gap-3 mt-3" onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);void send({progress:Number(d.get('progress')),note:d.get('note')})}}>
 <label className="w-24">درصد<input type="number" className={field} name="progress" min={0} max={100} defaultValue={w.progress} required/></label>
 <label className="min-w-0 flex-1 basis-44">شرح پیشرفت<input className={field} name="note" maxLength={500}/></label>
 <button className={button}>ذخیره پیشرفت</button></form></details>}
 {!!w.history.length&&<details className="border-t border-slate-400/20 pt-3"><summary className="cursor-pointer"><History className="inline" size={16}/> سوابق پیشرفت · {w.history.length.toLocaleString('fa')}</summary>
 {w.history.slice().reverse().map((h,i)=><div className="my-3 border-s-2 border-indigo-400 ps-3" key={i}><div className="flex flex-wrap gap-3 text-xs"><b>{h.actor}</b><span className="brand-text">{h.progress.toLocaleString('fa')}٪</span><time className="opacity-75">{new Date(h.at).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'})}</time></div><p dir="auto" className="mt-1 text-start" style={{textAlign:"right"}}>{h.note}</p></div>)}</details>}
 {ceo&&<Modal open={!!mode} onClose={()=>set('')} title={mode==='edit'?'ویرایش وظیفه':'حذف وظیفه'}>
 {error&&<p role="alert" className="text-rose-500">{error}</p>}
 {mode==='archive'?<div className="space-y-4"><p>«{w.title}» از کارهای فعال حذف شود؟ سوابق آن برای بازیابی می‌ماند.</p>
 <button className="rounded-xl bg-rose-600 px-4 py-2 text-white" onClick={()=>send({action:'archive'})}>تأیید حذف</button> <button onClick={()=>set('')}>انصراف</button></div>:
 <form className="grid gap-4" onSubmit={e=>{e.preventDefault();void send({action:'edit',...Object.fromEntries(new FormData(e.currentTarget))})}}>
 <label>عنوان<input className={field} maxLength={300} name="title" defaultValue={w.title} required/></label>
 <label>مسئول<select className={field} name="assignee" required defaultValue={w.assignee}><option value="">انتخاب مسئول</option>{people.filter(p=>p.role!=='viewer'&&(!meeting||meeting.participants.includes(p.id))).map(p=><option key={p.id} value={p.id}>{p.id} · {p.unit}</option>)}</select></label>
 <label>مهلت<CalendarInput type="date" name="deadline" min={meeting?.day} defaultValue={w.deadline} required/></label>
 <button className={button}>ذخیره تغییرات</button></form>}</Modal>}
 </article>
}
