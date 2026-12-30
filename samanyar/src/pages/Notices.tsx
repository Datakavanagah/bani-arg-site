import {CalendarInput} from './PersianField';

import {useRef} from 'react';
import {useEffect} from 'react';
import {Bell,Mail,FolderKanban,FileText,Megaphone,CheckCheck,X,Search} from 'lucide-react';
import {useState} from 'react';
import {useNavigate,useLocation} from 'react-router-dom';
const levels=['فوری','عادی','اطلاع‌رسانی'];
export type Feed={preferences?:{from:string;to:string;levels:string[];minutes:number};audience?:Record<string,number>;items:{id:string;level?:string;until?:number;paper?:number;document?:string;meeting?:string;letter?:string;project?:string;mail?:boolean;body:string;at:number;read:boolean;author?:string}[];calendar:{version:number;enabled:boolean;off:number[];holidays:string[]}};
const field='rounded-xl border border-slate-300 p-2 min-w-0';
const btn='brand-btn text-white rounded-xl px-3 py-2';
export function Notices({feed,admin,nodes,post,actor}:{feed:Feed;actor:string;admin:boolean;nodes:{id:string;name:string}[];post:(url:string,data:object)=>Promise<boolean>}){
 const location=useLocation();
 const box=useRef<HTMLDialogElement>(null)
 const [query,search]=useState(''),[only,filter]=useState(false),[saving,save]=useState(false)
 const [tab,set]=useState(''),go=useNavigate();
 const [warning,warn]=useState('');
 const [audience,targetGroup]=useState(''),[level,priority]=useState('');
 const opened=!!tab
 useEffect(()=>{
  if(!opened){search('');filter(false);return}
  const el=box.current
  el?.showModal()
  return ()=>el?.close()
 },[opened])
 useEffect(()=>{if(location.search==='?calendar=1'){set('تقویم کاری');go({pathname:location.pathname,hash:location.hash},{replace:true})}if(location.search==='?alerts=1')set('اعلان‌ها')},[location.key]);
 const items=feed.items.filter(n=>!n.until||n.until<=Date.now()),c=feed.calendar,prefs=feed.preferences;
 useEffect(()=>{targetGroup('');priority('');warn('')},[tab]);
 const count=items.filter(n=>!n.read).length;
 const normalize=(v:string)=>v.replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s‌]/g,'').toLowerCase()
 const visible=items.filter(n=>(!level||level===n.level)&&(!only||!n.read)&&normalize(n.body).includes(normalize(query)))
 async function mark(id:string){
  if(saving)return false
  save(true)
  try{return await post('notices',{action:'read',id})}finally{save(false)}
 }
 return <>
 <button aria-label="مرکز اعلان‌ها" aria-haspopup="dialog" aria-expanded={opened} className="relative grid size-10 shrink-0 place-items-center rounded-xl hover:bg-indigo-500/10" onClick={()=>set('اعلان‌ها')}><Bell size={20}/>{!!count&&<span className="absolute -top-1 -right-1 rounded-full bg-rose-600 px-1.5 text-[11px] leading-5 text-white">{count.toLocaleString('fa-IR')}</span>}</button>
 {tab&&<dialog dir="rtl" aria-label="مرکز اعلان‌ها" ref={box} onCancel={()=>set('')} onClick={e=>{if(e.target===box.current)set('')}} className="notice-box whitespace-normal text-start rounded-3xl bg-white text-slate-900 shadow-2xl dark:bg-slate-900 dark:text-slate-100">
 <section className="space-y-4 p-4 text-sm">
 <div className="flex items-center gap-3"><span className="brand-soft rounded-2xl p-3"><Bell size={21}/></span><div><b className="text-base">مرکز اعلان‌ها</b><p className="mt-1 text-xs opacity-70" aria-live="polite">{count?count.toLocaleString('fa-IR')+' پیام خوانده‌نشده':'پیام تازه‌ای ندارید'}</p></div><button className="ms-auto rounded-xl p-2 hover:bg-slate-400/10" aria-label="بستن" onClick={()=>set('')}><X size={20}/></button></div>
 <div className="flex flex-wrap gap-1 rounded-2xl bg-slate-400/10 p-1">{['اعلان‌ها','تنظیمات','تقویم کاری',...(admin?['انتشار']:[])].map(v=><button key={v} aria-pressed={tab===v} className={'flex-1 rounded-xl py-2 text-xs '+(tab===v?'bg-white font-bold shadow-sm dark:bg-slate-700':'')} onClick={()=>set(v)}>{v}</button>)}</div>
 {tab==='تنظیمات'&&prefs&&<form className="grid gap-4" onSubmit={async e=>{
 e.preventDefault();const d=new FormData(e.currentTarget);
 if(Boolean(d.get('from'))!==Boolean(d.get('to'))){warn('برای ساعات سکوت، هم زمان شروع و هم پایان را وارد کنید.');return}
 if(await post('notices',{action:'preferences',from:d.get('from'),to:d.get('to'),minutes:Number(d.get('minutes')),levels:d.getAll('levels')}))set('اعلان‌ها')
 }}>
 {warning&&<p role="alert" className="text-rose-500">{warning}</p>}
 <b>اعلان روی دستگاه‌های متصل</b>
 {levels.map(l=><label key={l}><input type="checkbox" name="levels" defaultChecked={prefs.levels.includes(l)}/> {l}</label>)}
 <p>ساعات سکوت به وقت تهران · برای غیرفعال‌سازی هر دو را خالی بگذارید. اعلان‌ها در پنل باقی می‌مانند.</p>
 <label>از <input type="time" className={field} name="from" defaultValue={prefs.from}/></label>
 <label>تا <input type="time" className={field} name="to" defaultValue={prefs.to}/></label>
 <label>یادآوری جلسه <select className={field} name="minutes" defaultValue={prefs.minutes}>{[0,5,15,30,60,1440].map(m=><option key={m} value={m}>{m===1440?'یک روز قبل':m?m.toLocaleString('fa')+' دقیقه قبل':'خاموش'}</option>)}</select></label>
 <button className={btn}>ذخیره تنظیمات</button></form>}
 {tab==='اعلان‌ها'&&<>
 <select aria-label="اولویت اعلان" className={field} value={level} onChange={e=>priority(e.target.value)}><option value="">همه اولویت‌ها</option>{levels.map(l=><option key={l}>{l}</option>)}</select>
 <label className="flex items-center gap-2 rounded-xl border border-slate-400/30 px-3 focus-within:border-indigo-500"><Search size={17}/><input className="min-w-0 flex-1 bg-transparent py-3 outline-none" type="search" placeholder="جست‌وجو در اعلان‌ها" value={query} onChange={e=>search(e.target.value)}/></label>
 <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><label className="flex items-center gap-2"><input type="checkbox" checked={only} onChange={e=>filter(e.target.checked)}/>فقط خوانده‌نشده‌ها</label>
 {!!count&&!query&&<button className="brand-text flex items-center gap-1 py-2" disabled={saving} onClick={()=>mark('all')}><CheckCheck size={16}/>خواندن همه</button>}</div>
 {!visible.length&&<p className="rounded-2xl bg-slate-400/10 p-6 text-center">{query?'اعلانی با این عبارت پیدا نشد.':only?'همه پیام‌ها خوانده شده‌اند.':'اعلانی ندارید.'}</p>}
 <div className="space-y-2">{visible.map(n=>{
 const Icon=n.mail?Mail:n.project?FolderKanban:n.letter?FileText:Megaphone
 const target=n.document?'/documents?open='+n.document:n.paper?'/connect#paper-'+n.paper:n.meeting?'/meetings#'+n.meeting:n.mail?'/connect#'+n.id.slice(4):n.project?'/projects/'+n.project:n.letter?'/inbox#'+n.letter:''
 return <div key={n.id} className={'rounded-2xl border p-3 '+(n.read?'border-slate-400/20':'border-indigo-500/20 bg-indigo-500/5')}>
 <div className="mb-2 flex flex-wrap items-center gap-2 text-xs"><Icon size={16} className="brand-text"/><span className={n.level==='فوری'?'text-rose-500':'brand-text'}>{n.level}</span><b>{n.document?'سند':n.paper?'گزارش و صورت‌جلسه':n.meeting?'جلسه':n.mail?'پیام':n.project?'پروژه':n.letter?'مکاتبه':'اطلاعیه'}</b>{!n.read&&<span className="brand-soft rounded-lg px-2 py-1">جدید</span>}<time className="ms-auto text-[11px] opacity-70">{new Date(n.at).toLocaleString('fa-IR',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Tehran'})}</time></div>
 <button className="block w-full whitespace-pre-wrap break-words text-start leading-7" disabled={saving||(!target&&n.read)} onClick={async()=>{if(!n.read&&!await mark(n.id))return;if(target){set('');go(target)}}}><span>{n.body}</span>{target&&<span className="brand-text block text-xs">مشاهده جزئیات ←</span>}</button>
 {!n.read&&<button disabled={saving} className="brand-text mt-2 py-1 text-xs" onClick={()=>mark(n.id)}>خوانده شد</button>}
 {!n.meeting&&<button className="ms-3 text-xs brand-text" onClick={()=>post('notices',{action:'later',id:n.id})}>۱۵ دقیقه دیگر یادآوری کن</button>}
 {n.author===actor&&<button className="ms-3 text-red-500" onClick={()=>post('notices',{action:'expire',id:n.id})}>پایان انتشار</button>}</div>})}</div></>}
 {tab==='انتشار'&&admin&&<form className="grid gap-3" onSubmit={async e=>{e.preventDefault();const d=new FormData(e.currentTarget);if(await post('notices',{action:'publish',...Object.fromEntries(d),node:audience==='all'?'':audience,days:Number(d.get('days'))})){filter(false);search('');set('اعلان‌ها')}}}>
 <textarea className={field} name="body" aria-label="متن اطلاعیه" placeholder="متن اطلاعیه" required maxLength={500}/>
 <select aria-label="اولویت انتشار" name="level" defaultValue="اطلاع‌رسانی" className={field}>{levels.map(l=><option key={l}>{l}</option>)}</select>
 <select aria-label="مخاطبان اطلاعیه" required name="node" value={audience} onChange={e=>targetGroup(e.target.value)} className={field}><option disabled value="">مخاطبان را انتخاب کنید</option><option value="all">کل سازمان</option>{nodes.map(n=><option value={n.id} key={n.id}>{n.name}</option>)}</select>
 {audience&&<p role="status">مخاطبان فعال · {(feed.audience?.[audience]??0).toLocaleString('fa')} نفر</p>}
 {audience==='all'&&<label><input required type="checkbox"/> انتشار برای تمام سازمان را تأیید می‌کنم</label>}
 <label>مدت نمایش به روز <input className={field} type="number" min={1} max={365} defaultValue={7} name="days" required/></label><button disabled={!audience||!feed.audience?.[audience]} className={btn}>انتشار اطلاعیه</button></form>}
 {tab==='تقویم کاری'&&<Calendar key={c.version} {...{c,admin,post}}/>}
 </section></dialog>}
 </>
}
function Calendar({c,admin,post}:{c:Feed['calendar'];admin:boolean;post:(u:string,d:object)=>Promise<boolean>}){
 const [dates,change]=useState(c.holidays);
 return <form onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);post('calendar',{enabled:d.has('enabled'),off:d.getAll('off').map(Number),version:c.version,holidays:dates})}}>
 <fieldset disabled={!admin} className="space-y-4">
 <label><input name="enabled" type="checkbox" defaultChecked={c.enabled}/> حذف روزهای تعطیل از محاسبه مهلت مراحل جدید</label>
 <div className="grid grid-cols-2 gap-2">{['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'].map((v,i)=><label key={v}><input type="checkbox" name="off" value={(i+6)%7} defaultChecked={c.off.includes((i+6)%7)}/> {v} تعطیل</label>)}</div>
 <p>تعطیلی‌های موردی به وقت تهران</p>
 {admin&&<CalendarInput className={field} type="date" onChange={e=>{if(e.target.value)change([...new Set([...dates,e.target.value])].sort());e.target.value=''}}/>}
 {dates.map(d=><div key={d}>{new Date(d).toLocaleDateString('fa-IR')} {admin&&<button type="button" className="text-red-500" onClick={()=>change(dates.filter(v=>v!==d))}>حذف</button>}</div>)}
 {admin&&<button className={btn}>ذخیره تقویم</button>}</fieldset></form>
}
