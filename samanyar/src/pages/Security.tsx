import {useEffect,useState} from 'react';
import './enroll.css';
import {ShieldCheck,Activity,Clock3,KeyRound,ScanLine,Check,Eye,EyeOff} from 'lucide-react';
import {apiBase,sampleMode} from '../environment';
const card='rounded-2xl border border-slate-200 bg-white p-5 dark:bg-slate-900 dark:border-slate-700 space-y-4 text-sm';
const field='w-full rounded-xl p-3 border border-slate-200 dark:border-slate-700 bg-transparent';
const btn='brand-btn rounded-xl px-4 py-2 text-white disabled:opacity-50';
async function call(actor:string,path:string,body?:object){
 const r=await fetch(apiBase+path,{method:body?'POST':'GET',headers:{'X-Account':actor,'Content-Type':'application/json','X-Samanyar':'projects'},body:body?JSON.stringify(body):undefined,cache:'no-store'});
 if(!r.ok)throw r.status;
 return r.json();
}
export function Security({actor,complete}:{actor:string;complete?:()=>void}){
 const [state,set]=useState<{enabled:boolean;remaining:number;required?:boolean;deferrals?:number}>(),[setup,pair]=useState<{qr:string;key:string}>(),[codes,save]=useState<string[]>([]),[busy,lock]=useState(false),[error,warn]=useState('');
 useEffect(()=>{if(!sampleMode)call(actor,'factor').then(set).catch(()=>warn('دریافت وضعیت ممکن نشد.'))},[actor]);
 const [visible,reveal]=useState(false);
 const left=state?.deferrals??0;
 async function defer(){
  if(!complete||busy||!left)return;
  lock(true);warn('');
  try{await call(actor,'factor',{action:'defer'});complete()}
  catch(e){
   if(e===409)set(s=>s&&({...s,deferrals:0}));
   warn(e===409?'فرصت ورود موقت تمام شده است.':e===429?'یک دقیقه بعد دوباره تلاش کنید.':'ورود موقت ممکن نشد. صفحه را تازه کنید و دوباره تلاش کنید.');
  }finally{lock(false)}
 }
 if(sampleMode)return null;
 const step=codes.length||state?.enabled?2:setup?1:0;
 const content=<>
 {!state&&!error&&<div role="status" className="sy-loader" aria-label="بررسی حساب"><i/><i/><i/></div>}
 {error&&<p role="alert" className="text-rose-500">{error}</p>}
 {codes.length?<><p>این کدهای یک‌بارمصرف فقط اکنون نمایش داده می‌شوند. آن‌ها را در محل امنی جدا از گوشی نگه دارید.</p>
 <div dir="ltr" className="font-mono text-center space-y-2">{codes.map(c=><p key={c}>{c}</p>)}</div>
 <button className={btn} onClick={()=>{save([]);complete?.()}}>کدها را ذخیره کردم</button></>:state?.required&&state.enabled?<p>ورود دومرحله‌ای برای این حساب الزامی است. کد بازیابی باقی‌مانده · {state.remaining.toLocaleString('fa')}{complete&&<button type="button" className={btn} onClick={complete}>ادامه</button>}</p>:state&&<form key={setup?'confirm':String(state.enabled)} className="space-y-3" onSubmit={async e=>{
  e.preventDefault();const f=e.currentTarget,d=Object.fromEntries(new FormData(f));
  lock(true);warn('');reveal(false);
  if(typeof d.token==='string')d.token=d.token.trim().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));
  try{
   const action=setup?'confirm':state.enabled?'disable':'start';
   const result=await call(actor,'factor',{...d,action});
   if(action==='start')pair(result);
   else{pair(undefined);save(result.codes??[]);set({required:state.required,enabled:!!result.codes,remaining:result.codes?.length??0})}
  }catch(err){warn(err===409?'درخواست منقضی شد. راه‌اندازی را دوباره شروع کنید.':err===429?'یک دقیقه دیگر تلاش کنید.':'رمز یا کد را بررسی کنید و دوباره تلاش کنید.')}
  finally{lock(false)}
 }}>
 {setup?<><p>تا پنج دقیقه فرصت دارید این تصویر را در برنامه احراز هویت اسکن کنید و کد شش‌رقمی آن را وارد کنید.</p>
 <img src={setup.qr} alt="اتصال برنامه احراز هویت" className="mx-auto w-52"/>
 <details><summary>کلید ورود دستی</summary><code dir="ltr" className="block break-all">{setup.key}</code></details></>:<>
 {state.enabled?<p>کد بازیابی باقیمانده · {state.remaining.toLocaleString('fa')}</p>:<p>برای اتصال حساب به <bdi>Google Authenticator</bdi>، ابتدا رمز فعلی خود را وارد کنید. در مرحلهٔ بعد یک کد QR می‌بینید.</p>}
 <label className="block font-bold" htmlFor="factor-password">رمز فعلی حساب</label>
 <div className="factor-secret">
 <input id="factor-password" className={field} dir="ltr" type={visible?'text':'password'} autoComplete="current-password" name="password" required/>
 <button type="button" aria-label="نمایش رمز" aria-pressed={visible} onClick={()=>reveal(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button>
 </div></>}
 {(setup||state.enabled)&&<input className={field} dir="ltr" aria-label={setup?"کد شش‌رقمی":"کد برنامه یا بازیابی"} inputMode={setup?"numeric":"text"} required autoComplete="one-time-code" name="token" maxLength={setup?6:20} placeholder={setup?'کد شش‌رقمی':'کد برنامه یا بازیابی'}/>}
 <p className="text-xs">با تغییر وضعیت ورود دومرحله‌ای، از دستگاه‌های دیگر خارج می‌شوید.</p>
 <button disabled={busy} className={btn}>{setup?'تأیید و فعال‌سازی':state.enabled?'غیرفعال‌سازی':'شروع راه‌اندازی'}</button>
 {setup&&<button type="button" className="ms-3" onClick={()=>{pair(undefined);warn('')}}>انصراف</button>}
 </form>}
 </>;
 if(!complete)return <details className={card+' mx-auto mt-4 max-w-md'}>
  <summary className="cursor-pointer font-bold"><ShieldCheck className="inline brand-text"/> ورود دومرحله‌ای · {state?.enabled?'فعال':state?'غیرفعال':'بررسی وضعیت'}</summary>
  {content}
 </details>;
 return <section className="enroll-panel">
  <header><span><ShieldCheck size={32}/></span><div><small>سامان‌یار · امنیت حساب</small><h1>ورود دومرحله‌ای</h1></div></header>
  <ol>{['تأیید هویت','اتصال برنامه','کدهای بازیابی'].map((title,i)=>{
    const Icon=i<step?Check:[KeyRound,ScanLine,ShieldCheck][i];
    return <li key={title} aria-current={i===step?'step':undefined} data-done={i<step}><Icon size={17}/>{title}</li>
  })}</ol>
  <div className="enroll-body">
   {content}
   {state?.required&&!state.enabled&&!setup&&<footer>
     {left>0?<><button type="button" disabled={busy} onClick={defer}><Clock3 size={17}/>دفعه بعد یادآوری کن</button>
     <p>هنوز <b>{left.toLocaleString('fa-IR')} ورود موقت</b> دارید. با انتخاب این گزینه، این بار فقط با رمز عبور وارد می‌شوید.</p></>:<p>فرصت ورود موقت تمام شده است. برای ادامه، ورود دومرحله‌ای را فعال کنید.</p>}
   </footer>}
  </div>
 </section>
}
type Stats={freeMB:number|null;issues:string[];verified:boolean;manual:boolean;alertConfigured:boolean;alertFailed:boolean;start:number;count:number;peak:number;errors:number;p95:number;memory:number;sessions:number;enabled:boolean;running:boolean;latest:number;hours:number;lastFailure:number};
export function Health({actor}:{actor:string}){
 const [data,set]=useState<Stats>(),[error,fail]=useState(false);
 const [feedback,say]=useState(''),[saving,lock]=useState(false);
 const reload=()=>call(actor,'health-panel').then(d=>{set(d);fail(false)}).catch(()=>fail(true));
 useEffect(()=>{
  if(!data?.running)return;
  const timer=window.setInterval(()=>void reload(),3000);
  return ()=>clearInterval(timer)
 },[data?.running,actor]);
 async function backup(){
  lock(true);say('');
  try{await call(actor,'health-panel/backup',{});say('درخواست ثبت شد. وضعیت آزمون بازیابی را بررسی کنید.');await reload()}
  catch(e){say(e===429?'عملیات در حال اجراست یا از درخواست قبلی کمتر از پنج دقیقه گذشته است.':'ساخت نسخه شروع نشد. فضای دیسک و تنظیمات پشتیبان را بررسی کنید.');await reload()}
  finally{lock(false)}
 }
 return <details className={card} onToggle={e=>{if(e.currentTarget.open)void reload()}}>
 <summary className="cursor-pointer font-bold"><Activity className="inline brand-text"/> پایش سرور و پشتیبان‌گیری</summary>
 {error&&<p role="alert">دریافت وضعیت سرور ممکن نشد.</p>}
 {data&&<>
 <div className="grid gap-3 sm:grid-cols-3">{Object.entries({'حساب دارای نشست در سازمان':data.sessions,'درخواست سرور':data.count,'اوج درخواست هم‌زمان':data.peak,'خطا یا قطع پاسخ':data.errors,'صدک ۹۵ پاسخ، میلی‌ثانیه':data.p95,'حافظه فرایند، مگابایت':data.memory}).map(([k,n])=><div key={k} className="brand-soft rounded-xl p-3">{k}<b className="block text-xl">{n.toLocaleString('fa')}</b></div>)}</div>
 <p>شروع سرور · {new Date(data.start).toLocaleString('fa-IR')} · زمان پاسخ بر اساس حداکثر هزار درخواست اخیر</p>
 <p>{!data.enabled?'پشتیبان خودکار در این محیط فعال نیست':data.running?'پشتیبان‌گیری در حال اجراست':data.lastFailure?'آخرین پشتیبان‌گیری ناموفق بود':'پشتیبان رمزگذاری‌شده هر '+data.hours.toLocaleString('fa')+' ساعت'}</p>
 {data.issues.map(item=><p key={item} className="rounded-xl bg-amber-500/10 p-3" role="alert">{item}</p>)}
 {data.enabled&&<div className="sy-box grid gap-2">
 <strong>سلامت پشتیبان محلی</strong>
 <span>فضای آزاد · {data.freeMB==null?'نامشخص':data.freeMB.toLocaleString('fa')+' مگابایت'}</span>
 <span>{data.running?'عملیات در حال اجراست…':data.verified?'آزمون بازیابی آخرین نسخهٔ موجود موفق بود.':'بازیابی هنوز تأیید نشده است.'}</span>
 <span>{data.alertFailed?'تحویل هشدار خارجی ناموفق بود':data.alertConfigured?'وب‌هوک هشدار تنظیم شده است':'هشدارها فقط داخل سامان‌یار نمایش داده می‌شوند.'}</span>
 {data.manual&&<>
 <p>نسخه و کلید بازیابی را در دو محل امن جدا از سرور نگه دارید. فایل دانلودی شامل کلید نیست.</p>
 <div className="flex flex-wrap gap-3 items-center">
 <button type="button" className={btn} disabled={saving||data.running} onClick={backup}>ساخت و آزمون پشتیبان</button>
 {data.verified&&<a className="brand-text p-2" href={apiBase+'health-panel/archive'} download>دریافت نسخهٔ رمزگذاری‌شده</a>}</div>
 {feedback&&<p role="status">{feedback}</p>}
 </>}
 </div>}
 {!!data.latest&&<p>آخرین نسخه · {new Date(data.latest).toLocaleString('fa-IR')}</p>}
 </>}
 <button className={btn} onClick={()=>reload()}>به‌روزرسانی وضعیت</button>
 </details>
}
