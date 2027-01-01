import {persianDate,CalendarInput} from './PersianField';
import {useEffect,useState} from 'react';
import type {Schedule} from './Agenda';
const jobs:Record<string,string>={letter:'نامه رسمی',follow:'پیگیری مصوبات',report:'گزارش مدیرعامل',risk:'کنترل تأخیر',ideas:'بهبود عملکرد',english:'دعوت‌نامه انگلیسی'};
type State={ready:boolean;verifiedAt?:number;model:string;tested?:boolean;used:number;cap:number;scopes:Record<string,string>;history:{id:number;scope:string;job:string;reply:string}[];reply?:string;cached?:boolean};
const field='w-full rounded-xl border border-slate-300 bg-white p-2 text-slate-800';
const btn='rounded-xl bg-indigo-600 px-3 py-2 text-white disabled:opacity-50';
export function Copilot({admin,api,schedule,create,post}:{admin:boolean;api:(body?:object)=>Promise<State>;schedule:Schedule;create:boolean;post:(path:string,data:object)=>Promise<boolean>}){
 const [state,set]=useState<State>(),[busy,wait]=useState(false),[notice,say]=useState(''),[scope,select]=useState('general'),[subject,fill]=useState(''),[draft,write]=useState(''),[title,task]=useState(''),[meeting,choose]=useState(''),[tab,show]=useState('local');
 useEffect(()=>{api().then(set).catch(()=>say('ارتباط با دستیار برقرار نشد.'))},[]);
 async function act(body:object){
  wait(true);say('');
  try{const r=await api(body);set(r);say(r.tested?'کلادفلر پاسخ داد. اتصال تأیید شد.':r.cached?'از حافظه شخصی، بدون مصرف سهمیه':r.reply?'پیش‌نویس تولید شد. پیش از استفاده بازبینی کنید.':'ذخیره شد.')}
  catch(e){api().then(set).catch(()=>{});say(e===424?'شناسه حساب، توکن و مجوز Workers AI را بررسی کنید.':e===502?'مدل پاسخ معتبر نداد. وضعیت سرویس را بررسی کنید.':e===429?'سقف درخواست روزانه یا محدودیت کلادفلر فعال است.':'سرویس ابری در دسترس نیست. از ابزار داخلی استفاده کنید.')}
  finally{wait(false)}
 }
 const m=schedule.meetings.find(x=>x.id===meeting);
 const lines=[...new Set(draft.split(/[\n؛.!؟]+/).map(x=>x.trim()).filter(Boolean))];
 const actions=lines.filter(x=>/موظف|مسئول|باید|پیگیری|مقرر|تهیه|ارسال|انجام|بررسی|اقدام|تحویل|تصویب/.test(x));
 return <details className="shrink-0 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-3 text-xs leading-6 dark:bg-slate-900">
 <summary className="cursor-pointer font-bold text-indigo-600 dark:text-indigo-300">ابزارهای دستیار · {state?.ready&&state.cap?'نگارش ابری':'پردازش داخلی'}</summary>
 <div className="mt-2 grid max-h-[45vh] gap-2 overflow-auto">
 <div className="flex flex-wrap gap-1">{Object.entries({local:'خلاصه و وظیفه',cloud:'نگارش ابری',memory:'تاریخچه'}).map(([k,v])=><button type="button" className={tab===k?btn:'px-2'} key={k} onClick={()=>{show(k);say('')}}>{v}</button>)}</div>
 {tab==='local'?<>
 <select aria-label="جلسه" className={field} value={meeting} onChange={e=>{choose(e.target.value);write(schedule.meetings.find(x=>x.id===e.target.value)?.agenda||'');task('')}}><option value="">ورود متن یا انتخاب دستور جلسه</option>{schedule.meetings.map(x=><option key={x.id} value={x.id}>{x.title} · {persianDate(x.day)}</option>)}</select>
 <textarea className={field} maxLength={12000} placeholder="نامه یا صورت‌جلسه را اینجا قرار دهید. متن به ابر ارسال نمی‌شود." value={draft} onChange={e=>{write(e.target.value);task('')}}/>
 {lines.length>0&&<><b>خلاصه استخراجی</b><p>{[...new Set([lines[0],...actions,...lines])].slice(0,3).join('؛ ')}</p>
 <b>اقدامات پیشنهادی ({actions.length})</b>{actions.slice(0,12).map(x=>create?<button key={x} className="text-right text-indigo-500" onClick={()=>task(x.slice(0,300))}>＋ {x}</button>:<p key={x}>{x}</p>)}</>}
 {create&&title&&<form className="grid gap-2" onSubmit={async e=>{e.preventDefault();const fd=new FormData(e.currentTarget);wait(true);try{const ok=await post('agenda/work',{title,assignee:fd.get('person'),deadline:fd.get('date'),meeting:m?.manage?m.id:null});if(ok)task('');say(ok?'وظیفه در بخش جلسات ثبت شد.':'ثبت انجام نشد. مسئول و موعد را بررسی کنید.')}finally{wait(false)}}}>
 <input required aria-label="عنوان وظیفه" className={field} value={title} maxLength={300} onChange={e=>task(e.target.value)}/>
 <select required name="person" className={field}><option value="">مسئول اجرا</option>{schedule.people.filter(p=>p.role!=='viewer'&&(!m?.manage||m.participants.includes(p.id))).map(p=><option key={p.id} value={p.id}>{p.id} · {p.unit}</option>)}</select>
 <CalendarInput required aria-label="مهلت" type="date" name="date" min={m?.manage?m.day:undefined} className={field}/>
 <button className={btn} disabled={busy}>تأیید و ثبت {m?.manage?'مصوبه جلسه':'وظیفه مستقل'}</button></form>}
 </>:tab==='cloud'?<>
 <p>در این بخش فقط نوع قالب و حوزه به Cloudflare ارسال می‌شود. موضوع روی دستگاه جایگزین می‌شود.</p>
 {state&&<><div className="space-y-2 rounded-xl border border-indigo-200 p-3">
 <b>Cloudflare Workers AI</b>
 <p>{!state.ready?'شناسه حساب و توکن روی سرور تنظیم نشده‌اند.':!state.cap?'ارسال ابری خاموش است.':state.verifiedAt?'آخرین پاسخ موفق '+new Date(state.verifiedAt).toLocaleString('fa-IR'):'تنظیمات موجود است. اتصال هنوز تأیید نشده است.'}</p>
 <p>مصرف امروز سازمان · {state.used.toLocaleString('fa')} از {state.cap.toLocaleString('fa')} درخواست</p>
 <progress className="w-full accent-indigo-500" max={state.cap||1} value={Math.min(state.used,state.cap)}/>
 {admin&&<><p className="break-all" dir="ltr">{state.model}</p>
 <p>تست اتصال با یک پیام ثابت انجام می‌شود و یک درخواست از سقف روزانه مصرف می‌کند.</p>
 <button type="button" className={btn} disabled={busy||!state.ready||state.used>=state.cap} onClick={()=>act({action:'test'})}>تست اتصال کلادفلر</button>
 <button type="button" className="mx-2" onClick={()=>api().then(r=>{set(r);say('وضعیت به‌روز شد.')}).catch(()=>say('اتصال به سرور برقرار نشد.'))}>بررسی تنظیمات</button></>}
 </div>
 {admin&&<form className="flex items-center gap-2" onSubmit={e=>{e.preventDefault();act({action:'policy',cap:Number(new FormData(e.currentTarget).get('cap'))})}}><label>سقف روزانه سازمان (صفر برای خاموشی)<input type="number" name="cap" required className={field} defaultValue={state.cap} min={0} max={100}/></label><button disabled={busy} className={btn}>ذخیره</button></form>}
 <select aria-label="حوزه" className={field} value={scope} onChange={e=>{select(e.target.value);set({...state,reply:undefined})}}>{Object.entries(state.scopes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
 <input className={field} placeholder="موضوع محلی (اختیاری)" value={subject} onChange={e=>fill(e.target.value)}/>
 <div className="flex flex-wrap gap-1">{Object.entries(jobs).map(([job,v])=><button key={job} className={btn} disabled={busy||!state.ready||!state.cap} onClick={()=>act({action:'ask',scope,job})}>{v}</button>)}</div>
 {state.reply&&<p className="whitespace-pre-wrap">{state.reply.replaceAll('[موضوع]',()=>subject||'[موضوع]')}</p>}</>}
 </>:<>{state?.history.map(h=><details key={h.id}><summary>{jobs[h.job]} · {state.scopes[h.scope]}</summary><p className="whitespace-pre-wrap">{h.reply}</p></details>)}{state?.history.length?<button className={btn} disabled={busy} onClick={()=>confirm('تاریخچه شخصی پاک شود؟')&&act({action:'clear'})}>پاک کردن تاریخچه</button>:'هنوز پاسخ ابری ذخیره نشده است.'}</>}
 <span role="status">{busy?'در حال پردازش…':notice}</span></div></details>
}
