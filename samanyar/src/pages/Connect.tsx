import {Papers} from './Papers';
import {Metrics,Find} from './Interior';
import {Module} from './Module';
import {useEffect,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {PenLine,FileSignature,Mail,RefreshCw,Wifi,WifiOff} from 'lucide-react';
import {apiBase} from '../environment';

const names:Record<string,string>={internal:'پیام داخلی',email:'ایمیل',sms:'پیامک',attendance:'دستگاه تردد',accounting:'حسابداری دمو',webhook:'وب‌سرویس سازمان'};
const states:Record<string,string>={delivered:'ثبت شد',queued:'در صف',sending:'در حال ارسال',failed:'نیازمند بررسی',accepted:'پذیرفته‌شده در درگاه',cancelled:'لغو شد'};
type Draft={id:string;body:string};
type Feed={people:{id:string;fullName:string;unit:string}[];items:(Draft&{channel:string;recipient:string;actor:string;state:string;at:number;seen:number;receipt:string})[];drafts:Draft[];channels:string[];send:boolean;provider:string};
const card='rounded-2xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-700 dark:bg-slate-900';
const field='w-full min-w-0 rounded-xl border border-slate-200 bg-transparent p-3 dark:border-slate-700 dark:bg-slate-900';
const btn='brand-btn rounded-xl px-4 py-2 text-white disabled:opacity-50';
export function Connect({actor,admin}:{actor:string;admin:boolean}){
 const {hash}=useLocation();
 const reports=hash==='#reports'||hash.startsWith('#paper-');
 const [feed,set]=useState<Feed>(),[error,warn]=useState(''),[busy,lock]=useState(false),[body,text]=useState(''),[channel,choose]=useState('internal'),[tab,show]=useState('in'),[online,status]=useState(navigator.onLine);
 const key=apiBase+'drafts/'+actor;
 const [pending,queue]=useState<Draft[]>(()=>{
   try{const items=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(items)?items.filter(d=>typeof d?.body==='string'&&typeof d.id==='string'):[]}catch{return []}
 });
 const [remember,consent]=useState(!!pending.length);
 async function api(data?:object){
   const r=await fetch(apiBase+'connect',{method:data?'POST':'GET',headers:{'X-Account':actor,'X-Samanyar':'projects','Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(15000)});
   if(!r.ok)throw Error(r.status===422?'اطلاعات تماس یا ردیف‌های تردد را بررسی کنید.':r.status===502?'پاسخ قطعی از درگاه دریافت نشد. پیش از تلاش دوباره وضعیت را بررسی کنید.':'عملیات انجام نشد. اتصال و دسترسی حساب را بررسی کنید.');
   if(!data)return r.json();
 }
 async function run(data?:object){
   if(busy)return;
   lock(true);warn('');
   try{
    if(data){await api(data);window.dispatchEvent(new CustomEvent('sy-success',{detail:'تغییرات پیام ثبت شد.'}))}
    try{set(await api());status(true)}catch(e){if(!data)throw e;warn('عملیات ثبت شد. فهرست را دوباره همگام کنید.')}
    return true;
   }catch(e){warn(e instanceof Error?e.message:'خطای ارتباط')}finally{lock(false)}
 }
 async function sync(){
  if(!pending.length)return run();
  try{
   for(const d of pending)await api({...d,action:'draft'});
   const ids=new Set(pending.map(d=>d.id));
   const rest:Draft[]=JSON.parse(localStorage.getItem(key)||'[]').filter((d:Draft)=>!ids.has(d.id));
   if(rest.length)localStorage.setItem(key,JSON.stringify(rest));else localStorage.removeItem(key);
   queue(rest);await run()
  }catch{warn('پیش‌نویس روی این دستگاه باقی ماند. پس از اتصال، همگام‌سازی را بزنید.')}
 }
 useEffect(()=>{
  const off=()=>status(false),on=()=>{status(true);void sync()};
  window.addEventListener('offline',off);window.addEventListener('online',on);
  if(navigator.onLine)void sync();
  return ()=>{window.removeEventListener('offline',off);window.removeEventListener('online',on)}
 },[actor,pending]);
 async function draft(){
  const d={id:crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),body};
  if(online&&await run({...d,action:'draft'})){text('');show('draft');return}
  if(!remember){warn('برای نگهداری آفلاین، ذخیره در این مرورگر را فعال کنید.');return}
  try{const next=[...JSON.parse(localStorage.getItem(key)||'[]'),d];localStorage.setItem(key,JSON.stringify(next));queue(next);text('');show('draft')}catch{warn('ذخیره در مرورگر ممکن نشد.')}
 }
 const [query,search]=useState(''),[unread,onlyUnread]=useState(false)
 const [reply,respond]=useState<{actor:string;body:string}>();
 useEffect(()=>{if(feed&&hash&&!reports)document.getElementById(hash.slice(1))?.scrollIntoView({block:'center'})},[!!feed,hash]);
 const incoming=feed?.items.filter(t=>t.channel==='internal'&&t.recipient===actor)??[]
 const rows=feed?.items.filter(t=>!unread||tab!=='in'||!t.seen).filter(t=>[t.body,t.actor,t.recipient].join(' ').includes(query.trim())).filter(t=>tab==='in'?t.channel==='internal'&&t.recipient===actor:t.actor===actor)??[];
 return <div className="space-y-4 text-sm">
 <Module area="connect" title="ارتباطات سازمانی" kicker="پیام‌های سازمان" hint="پیام مستقیم به همکاران و پیگیری وضعیت تحویل">
  <span>{online?<Wifi className="inline text-teal-500"/>:<WifiOff className="inline text-amber-500"/>} {online?'شبکه فعال':'آفلاین'}</span>
  <button disabled={busy} onClick={()=>sync()}><RefreshCw className="inline" size={15}/> همگام‌سازی</button>
 </Module>
 <nav className="sy-switch" aria-label="نوع ارتباط">
  <Link to="#messages" aria-current={!reports?'page':undefined}><Mail size={17}/> پیام‌ها</Link>
  <Link to="#reports" aria-current={reports?'page':undefined}><FileSignature size={17}/> گزارش و صورت‌جلسه</Link>
 </nav>
 <div hidden={!reports}><Papers actor={actor} people={feed?.people} send={feed?.send}/></div>
 <div hidden={reports} className="space-y-4 sy-messages">
 {feed&&<Metrics items={[
 ['Mail','دریافتی',incoming.length,()=>{show('in');search('');onlyUnread(false)}],
 ['Inbox','خوانده‌نشده',incoming.filter(t=>!t.seen).length,()=>{show('in');search('');onlyUnread(true)}],
 ['Send','ارسالی',feed.items.filter(t=>t.actor===actor).length,()=>{show('out');search('')}]
 ]}/>}
 {error&&<p role="alert" className="text-rose-500">{error}</p>}
 <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
 <div className="space-y-4">
 <form className={card} onSubmit={async e=>{
   e.preventDefault();const recipient=reply?.actor||String(new FormData(e.currentTarget).get('recipient')||'');
   if(await run({action:'queue',body:channel==='accounting'?'DEMO-001':reply?'↩ «'+reply.body.slice(0,90)+'»\n'+body:body,channel,recipient})){text('');respond(undefined);show('out')}
 }}>
 <h2 className="font-bold">{feed?.send?'پیام جدید':'یادداشت شخصی'}</h2>
 {feed?.send&&<><select disabled={!!reply} aria-label="کانال ارتباط" className={field} value={channel} onChange={e=>choose(e.target.value)}>
 {Object.keys(names).filter(k=>k==='internal'||admin&&k!=='attendance').map(k=><option key={k} value={k}>{names[k]}</option>)}</select>
 {!['accounting','webhook'].includes(channel)&&<select className={field} key={reply?.actor||"new"} name="recipient" aria-label="گیرنده" required defaultValue={reply?.actor||""} disabled={!!reply}><option value="">{feed.people.length?'انتخاب گیرنده':'مخاطب مجازی تعیین نشده است'}</option>{[...new Set(feed.people.map(p=>p.unit))].map(unit=><optgroup key={unit} label={unit}>{feed.people.filter(p=>p.unit===unit).map(p=><option key={p.id} value={p.id}>{p.fullName||p.id} · {p.unit}</option>)}</optgroup>)}</select>}</>}
 {channel==='accounting'?<p>فقط نمونه ثابت DEMO-001 با مبلغ ۱٬۰۰۰ ارسال می‌شود. هیچ سند مالی ثبت نمی‌شود.</p>:<>
  {reply&&<div className="rounded-xl brand-soft p-3 break-words">در پاسخ به {reply.actor} · {reply.body.slice(0,90)} <button type="button" onClick={()=>respond(undefined)}>لغو پاسخ</button></div>}
 <textarea id="message-compose" aria-label="متن پیام" className={field} required value={body} onChange={e=>text(e.target.value)} maxLength={reply?1390:1500} placeholder="متن پیام یا پیش‌نویس" rows={4}/>
 <label className="block text-xs leading-6"><input type="checkbox" checked={remember} onChange={e=>consent(e.target.checked)}/> ذخیره آفلاین روی این مرورگر شخصی تا همگام‌سازی. برای متن محرمانه یا دستگاه مشترک فعال نکنید.</label>
 <button type="button" className="brand-text" disabled={busy||!body.trim()} onClick={draft}>ذخیره پیش‌نویس</button></>}
 {feed?.send&&<button className={btn+' ms-2'} disabled={busy||!online||channel!=='accounting'&&!body.trim()}>{channel==='internal'?'ارسال داخلی':'افزودن به صف'}</button>}
 {channel!=='internal'&&<p className="text-xs">ارسال واقعی نیازمند اتصال درگاه و تأیید جداگانه در بخش ارسالی است.</p>}
 </form>
 {admin&&feed&&<details className={card}><summary className="cursor-pointer font-bold">اتصال سرویس‌ها</summary>
 {Object.keys(names).slice(1).map(k=><p className="flex justify-between" key={k}>{names[k]}<span>{feed.channels.includes(k)?'پیکربندی شده':'تنظیم نشده'}</span></p>)}
 <p>امضا · {feed.provider==='internal'?'داخلی':feed.provider}</p>
 <button className={btn} disabled={busy||!feed.channels.includes('attendance')} onClick={async()=>{if(await run({action:'pull'}))show('out')}}>دریافت ترددها</button>
 <Link to="/hr" className="block brand-text">منابع انسانی و ورود فایل تردد</Link></details>}
 <details className={card}><summary className="cursor-pointer">نصب روی دستگاه</summary><p>در مرورگر متصل به نشانی امن شرکت از منوی مرورگر «نصب برنامه» یا «افزودن به صفحه اصلی» را بزنید. هنگام قطع شبکه، برای ثبت پیش‌نویس همین صفحه را باز نگه دارید.</p></details>
 </div>
 <section className={card+' min-w-0'}>
 <button type="button" className="brand-text lg:hidden flex items-center gap-2 font-bold" onClick={()=>document.getElementById('message-compose')?.focus()}><PenLine size={16}/>{feed?.send?'نوشتن پیام':'یادداشت شخصی'}</button>
 <div className="sy-tabs flex flex-wrap gap-2">{[['in','دریافتی'],['out','ارسالی'],['draft','پیش‌نویس‌ها']].map(([k,l])=><button key={k} onClick={()=>{show(k);search('');onlyUnread(false)}} aria-pressed={tab===k} className={tab===k?btn:'px-3'}>{l}</button>)}</div>
 {tab==='draft'?<>
 {pending.map(d=><p key={d.id} className="break-words">در انتظار اتصال · {d.body}</p>)}
 {feed?.drafts.map(d=><article key={d.id} className="message-panel space-y-2 break-words"><p>{d.body}</p><button className="brand-text" onClick={()=>{choose('internal');text(d.body)}}>استفاده در پیام</button> <button disabled={busy} onClick={()=>run({action:'discard',id:d.id})}>حذف پیش‌نویس</button></article>)}
 {!pending.length&&!feed?.drafts.length&&<p>پیش‌نویسی ندارید.</p>}</>:<>
 {tab==='in'&&<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={unread} onChange={e=>onlyUnread(e.target.checked)}/>فقط پیام‌های خوانده‌نشده</label>}
 <Find value={query} onChange={search} label="جست‌وجو در متن پیام یا نام کاربری"/>
 {!rows.length&&<p className="inside-empty">{query?'پیامی با این عبارت پیدا نشد.':'هنوز پیامی در این بخش نیست.'}</p>}
 {rows.map(t=><article id={t.id} key={t.id} className="sy-mail break-words" data-new={tab==='in'&&!t.seen}>
 <b><Mail size={17}/>{tab==='in'?t.actor:t.recipient} · {names[t.channel]} <span className="ms-auto">{t.seen?'خوانده شد':states[t.state]}</span></b>
 <p className="whitespace-pre-wrap">{t.body}</p><small>{new Date(t.at).toLocaleString('fa-IR')} {t.receipt}</small>
 {tab==='in'&&feed?.send&&feed.people.some(p=>p.id===t.actor)&&<button className="brand-text block p-2" onClick={()=>{choose('internal');respond(t);document.getElementById('message-compose')?.focus()}}>پاسخ به پیام</button>}
 {tab==='in'&&!t.seen&&<button disabled={busy} className="block brand-text" onClick={()=>run({action:'seen',id:t.id})}>علامت خوانده‌شده</button>}
 {['queued','failed'].includes(t.state)&&<div className="flex gap-3">
 <button className={btn} disabled={busy||!feed?.channels.includes(t.channel)} onClick={()=>{if(confirm('ارسال به درگاه '+names[t.channel]+' تأیید می‌شود؟'))run({action:'dispatch',id:t.id})}}>ارسال به درگاه</button>
 <button disabled={busy} onClick={()=>run({action:'cancel',id:t.id})}>لغو صف</button></div>}
 </article>)}</>}
 </section></div></div></div>
}
