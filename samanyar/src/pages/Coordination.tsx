import {PersianField} from './PersianField';
import {CalendarDays,ChevronDown,ChevronLeft,ShieldAlert,HardHat,Scale,FileClock,Headphones,Server,Clock3,Wallet,Handshake,Users,Receipt,CheckCircle2} from 'lucide-react';
import './Signals.css';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {apiBase} from '../environment';
import type {Model,Operation} from './Office';
type Post=(url:string,body:object)=>Promise<boolean>;
const panel='rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-900 space-y-3 [overflow-wrap:anywhere]';
const field='w-full min-w-0 p-2 rounded-xl border border-slate-200 bg-transparent dark:border-slate-700 dark:bg-slate-900';
const btn='brand-btn rounded-xl px-4 py-2 text-white text-xs';
const date=(v:string)=>new Date(v).toLocaleDateString('fa-IR');
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(new Date());
type Ticket={sla?:{due:number;first?:number};id:string;title:string;level:string;deadline:string;step:number;version:number;body:string;thread:{note:string;actor:string;at:number}[]};
export function Support({actor,post}:{actor:string;post:Post}){
 const [rows,set]=useState<Ticket[]>([]),[rev,reload]=useState(0),[failed,fail]=useState(false);
 useEffect(()=>{
  const c=new AbortController();
  fetch(apiBase+'support',{headers:{'X-Account':actor},signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(!c.signal.aborted){set(data);fail(false)}}).catch(()=>{if(!c.signal.aborted)fail(true)});
  return ()=>c.abort();
 },[actor,rev]);
 return <details className={panel} onToggle={e=>{if(e.currentTarget.open)reload(x=>x+1)}}>
  <summary className="font-bold cursor-pointer">پشتیبانی فناوری · تیکت‌های من ({rows.length.toLocaleString('fa')})</summary>
  <form className="grid gap-2 sm:grid-cols-2" onSubmit={async e=>{
   e.preventDefault();const f=e.currentTarget;
   if(await post('support',Object.fromEntries(new FormData(f)))){f.reset();reload(x=>x+1)}
  }}>
   <input required name="title" placeholder="موضوع تیکت" maxLength={150} className={field}/>
   <select aria-label="اولویت تیکت" name="level" defaultValue="متوسط" className={field}>{['کم','متوسط','زیاد','بحرانی'].map(x=><option key={x}>{x}</option>)}</select>
   <textarea className={field+' sm:col-span-2'} name="body" placeholder="شرح مشکل" required maxLength={1500}/>
   <button className={btn}>ارسال به پشتیبانی</button>
  </form>
  <button className="brand-text" onClick={()=>reload(x=>x+1)}>{failed?'دریافت ناموفق · تلاش دوباره':'به‌روزرسانی پاسخ‌ها'}</button>
  {rows.map(t=><details key={t.id} className="border-t py-3 space-y-3">
   <summary className="cursor-pointer">{t.title} · {['جدید','در حال رفع','رفع شده'][t.step]??'لغو شده'} · {t.level} · {date(t.deadline)}</summary>
   <p>{t.body}</p><Response sla={t.sla}/>
   {t.thread.map((m,i)=><p key={i} className="brand-soft p-3 rounded-xl">{m.actor} · {new Date(m.at).toLocaleString('fa-IR')} · {m.note}</p>)}
   {t.step>=0&&<Reply row={t} post={async(u,b)=>{const ok=await post(u,b);if(ok)reload(x=>x+1);return ok}}/>}
  </details>)}
 </details>
}
export function Reply({row,post,agent=false,approve=false}:{row:Pick<Ticket,'id'|'step'|'version'>;post:Post;agent?:boolean;approve?:boolean}){
 return <form className="flex flex-wrap gap-2" onSubmit={async e=>{
  e.preventDefault();const f=e.currentTarget;
  const action=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)?.value||'reply';
  if(await post('support/'+row.id,{action,version:row.version,note:new FormData(f).get('message')}))f.reset()
 }}>
  <textarea className={field} required name="message" maxLength={1000} placeholder={agent?'پاسخ قابل مشاهده برای درخواست‌دهنده':'پیام برای پشتیبانی'}/>
  <button className={btn} value={row.step===2?'reopen':'reply'}>{row.step===2?'بازگشایی تیکت':'ارسال پاسخ'}</button>
  {agent&&row.step===0&&<button value="take">شروع رسیدگی</button>}
  {agent&&approve&&row.step===1&&<button value="resolve">پاسخ و حل مشکل</button>}
 </form>
}
export function Amendments({row,post,actor,approve,edit}:{row:Operation;post:Post;actor:string;approve:boolean;edit:boolean}){
 const changes=row.history.filter(h=>h.amendment),pending=changes.find(h=>h.amendment?.state==='pending');
 return <details className={panel}>
  <summary className="cursor-pointer font-bold">الحاقیه‌ها · {changes.length.toLocaleString('fa')} {pending&&' · در انتظار تصمیم'}</summary>
  {changes.map(h=>{const a=h.amendment!;return <div className="brand-soft rounded-xl p-3" key={a.serial}>
   <b>{a.serial} · {a.state==='pending'?'در انتظار تأیید':a.state==='approved'?'مصوب':'رد شده'}</b>
   <p>مبلغ از {a.previousAmount.toLocaleString('fa')} به {a.amount.toLocaleString('fa')} میلیون تومان</p>
   <p>پایان از {date(a.previousEnd)} تا {date(a.end)}</p><p>{h.actor} · {h.note}</p>
  </div>})}
  {row.step===2&&(pending?approve&&pending.actor!==actor:edit)&&<form key={row.version} className="space-y-2" onSubmit={e=>{
    e.preventDefault();const d=new FormData(e.currentTarget);
    const action=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)?.value;
    if(action)void post('operations/'+row.id,{...Object.fromEntries(d),amount:Number(d.get('amount')),version:row.version,action})
  }}>
   {!pending&&<>
    <input required className={field} name="serial" placeholder="شماره الحاقیه" maxLength={60}/>
    <label>مبلغ جدید به میلیون تومان<input required className={field} type="number" step=".01" min=".01" max={1e10} name="amount" defaultValue={row.fields.amount}/></label>
    <label>تاریخ پایان جدید<PersianField required className={field} type="date" name="end" min={row.fields.startDate} defaultValue={row.deadline}/></label>
    <p>اعمال تغییر نیازمند تأیید مدیر مجاز دیگری است.</p>
   </>}
   <textarea required className={field} name="note" maxLength={1000} placeholder="شرح تغییر یا دلیل تصمیم"/>
   {pending?<><button value="approveAmendment" className={btn}>تصویب الحاقیه</button> <button value="rejectAmendment">رد الحاقیه</button></>:<button className={btn} value="amend">پیشنهاد الحاقیه</button>}
  </form>}
 </details>
}
export function Queue({model,unit}:{model:Model;unit?:string}){
 const [filter,pick]=useState('همه'),[q,search]=useState('');
 const events=model.office.records.filter(r=>r.kind!=='accounting'&&r.kind!=='payroll'&&(!unit||r.deputy===unit)&&r.step>=0&&r.step+1<(model.office.schemas[r.deputy]?.[r.kind]?.steps.length??0)).map(r=>({
  day:r.deadline,title:r.title,kind:({technical:'فنی',legal:'حقوقی',technology:'فناوری',commercial:'بازرگانی',finance:'اداری و مالی'} as Record<string,string>)[r.deputy],
  path:'/deputies/'+r.deputy+'/'+r.kind+'#'+r.id,info:r.history.some(h=>h.amendment?.state==='pending')?'بررسی الحاقیه':model.office.schemas[r.deputy][r.kind].steps[r.step]
 }));
 if(!unit){
  for(const m of model.schedule.meetings)events.push({day:m.day,title:m.title,kind:'جلسه',info:m.time,path:'/meetings#'+m.id});
  for(const w of model.schedule.work)if(w.progress<100)events.push({day:w.deadline,title:w.title,kind:w.meeting?'مصوبه':'وظیفه',info:w.assignee,path:'/meetings#work-'+w.id});
 }
 const cal=model.schedule.calendar;
 if(!unit){
  for(const l of model.schedule.leaves??[])events.push({day:l.day,title:l.author,kind:'مرخصی',info:l.slot||'تمام روز',path:'/hr'});
  if(cal?.enabled){
   const holidays=new Set(cal.holidays);
   const from=new Date(q||today());
   for(let i=0;i<(q?1:90);i++){
    if(cal.off.includes(from.getUTCDay()))holidays.add(from.toISOString().slice(0,10));
    from.setUTCDate(from.getUTCDate()+1);
   }
   for(const day of holidays)events.push({day,title:'تعطیل سازمانی',kind:'تعطیلی',info:'روز غیرکاری',path:''});
  }
 }
 const list=events.filter(e=>(filter==='همه'||filter===e.kind)&&(!q||e.day===q)).sort((a,b)=>a.day.localeCompare(b.day));
 const [count,more]=useState(8);
 return <details className={panel+" queue-panel"}>
  <summary className="cursor-pointer font-bold"><span><CalendarDays size={20}/></span><span>{unit?'صف پیگیری معاونت':'فهرست و فیلتر رویدادها'}<small>{new Date().toLocaleDateString('fa-IR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Tehran'})}</small></span><b>{events.filter(e=>e.day===today()).length.toLocaleString('fa')} مورد امروز</b><ChevronDown size={16}/></summary>
  {!unit&&<p className="text-xs">{cal?.enabled?"تعطیلات ثبت‌شده و تعطیلی هفتگی ۹۰ روز آینده · برای روزهای دیگر تاریخ انتخاب کنید":"تقویم کاری سازمان غیرفعال است"} · مرخصی‌های مصوب</p>}
  <div className="flex flex-wrap gap-2">
   <select className={field+' sm:max-w-44'} aria-label="نوع رویداد" value={filter} onChange={e=>pick(e.target.value)}>{Array.from(new Set(['همه',...events.map(e=>e.kind)])).map(k=><option key={k}>{k}</option>)}</select>
   <PersianField className={field+' sm:max-w-44'} aria-label="روز تقویم" type="date" value={q} onChange={e=>search(e.target.value)}/>
   <button className={btn} onClick={()=>search(today())}>امروز</button><button onClick={()=>{search('');pick('همه')}}>همه رویدادها</button>
  </div>
  {!list.length&&<p>در این بازه موردی پیدا نشد.</p>}
  {list.slice(0,count).map((e,i)=>!e.path?<p key={e.day} className="rounded-xl bg-amber-500/10 p-3">{e.title} · {date(e.day)}</p>:<Link className="flex flex-wrap justify-between gap-2 border-t border-slate-200 py-3 dark:border-slate-700" key={e.path+i} to={e.path}>
   <span><b className="brand-text">{e.kind}</b> · {e.title}</span><span className={e.day<today()?'text-rose-500':''}>{e.info} · {date(e.day)}</span>
  </Link>)}
  {list.length>count&&<button onClick={()=>more(count+10)}>نمایش بیشتر</button>}
 </details>
}

export function Response({sla}:{sla?:Ticket['sla']}){
 const [now,tick]=useState(Date.now);
 useEffect(()=>{if(sla&&!sla.first){const id=setInterval(()=>tick(Date.now()),30000);return ()=>clearInterval(id)}},[sla]);
 if(!sla)return null;
 const diff=Math.ceil(Math.abs((sla.first??now)-sla.due)/60000);
 const late=(sla.first??now)>sla.due;
 return <p className={'rounded-xl p-3 text-xs '+(late?'bg-rose-500/10 text-rose-500':'brand-soft')}>
 مهلت اولین پاسخ · {new Date(sla.due).toLocaleString('fa-IR')} · {sla.first?'پاسخ در '+new Date(sla.first).toLocaleString('fa-IR')+' · ':''}
 {late?diff.toLocaleString('fa')+' دقیقه تأخیر':sla.first?'به‌موقع':diff.toLocaleString('fa')+' دقیقه باقی‌مانده'}</p>
}
export function Focus({model,unit,post}:{model:Model;unit:string;post:Post}){
 const [policy,set]=useState<{version:number;minutes:number[]}>();
 const [now,tick]=useState(Date.now);
 const tech=unit==='technology'&&model.user.role!=='viewer'&&model.user.rights.includes('technology.edit');
 useEffect(()=>{
  if(!tech)return;
  const c=new AbortController();
  fetch(apiBase+'response-policy',{headers:{'X-Account':model.user.id},signal:c.signal}).then(r=>r.ok?r.json():undefined).then(v=>{if(!c.signal.aborted)set(v)}).catch(()=>{});
  const timer=setInterval(()=>tick(Date.now()),30000);
  return ()=>{clearInterval(timer);c.abort()}
 },[tech,model.user.id]);
 const rows=model.office.records.filter(r=>r.deputy===unit&&r.step>=0&&r.step+1<(model.office.schemas[unit]?.[r.kind]?.steps.length??0));
 const due=new Date(Date.parse(today())+30*86400000).toISOString().slice(0,10);
 const priority=(r:Operation)=>r.history.filter(h=>h.sla).at(-1)?.sla;
 const groups:[string,(r:Operation)=>boolean,(r:Operation)=>string][]=
 unit==='technical'?[
 ['عقب‌ماندگی کارگاه',r=>r.kind==='site'&&r.fields.planned>r.fields.percent,r=>(r.fields.planned-r.fields.percent).toLocaleString('fa')+' واحد درصد'],
 ['خطرهای جدی',r=>r.kind==='hse'&&['بحرانی','زیاد'].includes(r.fields.level),r=>r.fields.action]]:
 unit==='legal'?[
 ['قرارداد و تضمین تا ۳۰ روز',r=>['contracts','guarantees'].includes(r.kind)&&r.deadline<=due,r=>r.fields.ref],
 ['پرونده‌های قضایی',r=>r.kind==='cases',r=>r.fields.action]]:
 unit==='technology'?[
 ['پاسخ معوق',r=>r.kind==='support'&&!!priority(r)&&!priority(r)?.first&&priority(r)!.due<now,r=>r.fields.level],
 ['در انتظار پاسخ',r=>r.kind==='support'&&!priority(r)?.first,r=>r.fields.party],
 ['ظرفیت مصرفی بالای ۸۰٪',r=>r.kind==='infrastructure'&&r.fields.percent>=80,r=>r.fields.percent+'٪']]:
 unit==='commercial'?[
 ['ارزش وزنی فرصت‌ها',r=>r.kind==='opportunities',r=>(r.fields.amount*r.fields.percent/100).toLocaleString('fa')+' میلیون تومان'],
 ['پیگیری مشتریان',r=>r.kind==='clients',r=>r.fields.action]]:
 [['مصرف حداقل ۸۰٪ بودجه',r=>r.kind==='budget'&&r.fields.spent>=r.fields.amount*.8,r=>'مانده '+(r.fields.amount-r.fields.spent).toLocaleString('fa')+' میلیون تومان'],
 ['پرداخت‌های باز',r=>r.kind==='treasury'&&r.fields.direction==='پرداخت',r=>r.fields.amount.toLocaleString('fa')+' میلیون تومان']];
 const icons=unit==='technical'?[HardHat,ShieldAlert]:unit==='legal'?[FileClock,Scale]:unit==='technology'?[Clock3,Headphones,Server]:unit==='commercial'?[Handshake,Users]:[Wallet,Receipt];
 return <section className="space-y-3 text-sm">
 <div className={'signal-grid '+(groups.length===3?'signal-three':'')}>{groups.map(([label,match,detail],index)=>{
  const items=rows.filter(match).sort((a,b)=>a.deadline.localeCompare(b.deadline));
  const Icon=icons[index],first=items[0];
  const tone=!first?'clear':unit==='technical'&&index===1||unit==='technology'&&index===0?'urgent':unit==='commercial'?'info':'watch';
  const heading=<><span className="sig-icon"><Icon size={22}/></span>
   <span className="sig-copy"><strong>{label}</strong>
    {first?<small>{items.length===1?first.title:'نزدیک‌ترین موعد · '+first.title}</small>:<small><CheckCircle2 size={14}/>مورد بازی وجود ندارد</small>}</span>
   <b className="sig-count">{items.length.toLocaleString('fa')}</b></>;
  if(!first)return <div key={label} className="sig-card clear"><div className="sig-head">{heading}</div></div>;
  return <details key={label} className={'sig-card '+tone}>
   <summary className="sig-head">{heading}<ChevronDown className="sig-arrow" size={17}/></summary>
   <div className="sig-list">{items.map(r=><Link key={r.id} to={'/deputies/'+unit+'/'+r.kind+'#'+r.id}>
    <span className="sig-copy"><strong>{r.title}</strong><small>{detail(r)}</small></span><time>{date(r.deadline)}</time><ChevronLeft size={16}/></Link>)}</div>
  </details>
 })}</div>
 {tech&&policy&&<details className={panel}><summary className="cursor-pointer font-bold">زمان اولین پاسخ پشتیبانی</summary>
 <form key={policy.version} className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={async e=>{
  e.preventDefault();const minutes=new FormData(e.currentTarget).getAll('minutes').map(Number);
  if(await post('response-policy',{minutes,version:policy.version}))set({minutes,version:policy.version+1})
 }}>
 <p className="sm:col-span-2 text-xs">دقیقه تقویمی به ترتیب نزولی اولویت زمانی، برای تیکت‌های جدید و بازگشایی‌شده</p>
 {['کم','متوسط','زیاد','بحرانی'].map((l,i)=><label key={l}>{l}<input className={field} name="minutes" type="number" required min={1} max={43200} defaultValue={policy.minutes[i]} readOnly={model.user.role!=='ceo'}/></label>)}
 {model.user.role==='ceo'&&<button className={btn}>ذخیره زمان پاسخ</button>}
 </form></details>}
 </section>
}
