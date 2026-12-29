import {useEffect,useState} from 'react';
import {ShieldCheck,Activity} from 'lucide-react';
import {apiBase,sampleMode} from '../environment';
const card='rounded-2xl border border-slate-200 bg-white p-5 dark:bg-slate-900 dark:border-slate-700 space-y-4 text-sm';
const field='w-full rounded-xl p-3 border border-slate-200 dark:border-slate-700 bg-transparent';
const btn='brand-btn rounded-xl px-4 py-2 text-white disabled:opacity-50';
async function call(actor:string,path:string,body?:object){
 const r=await fetch(apiBase+path,{method:body?'POST':'GET',headers:{'X-Account':actor,'Content-Type':'application/json','X-Samanyar':'projects'},body:body?JSON.stringify(body):undefined,cache:'no-store'});
 if(!r.ok)throw r.status;
 return r.json();
}
export function Security({actor}:{actor:string}){
 const [state,set]=useState<{enabled:boolean;remaining:number}>(),[setup,pair]=useState<{qr:string;key:string}>(),[codes,save]=useState<string[]>([]),[busy,lock]=useState(false),[error,warn]=useState('');
 useEffect(()=>{if(!sampleMode)call(actor,'factor').then(set).catch(()=>warn('دریافت وضعیت ممکن نشد.'))},[actor]);
 if(sampleMode)return null;
 return <details className={card+' mx-auto mt-4 max-w-md'}>
 <summary className="cursor-pointer font-bold"><ShieldCheck className="inline brand-text"/> ورود دومرحله‌ای · {state?.enabled?'فعال':state?'غیرفعال':'بررسی وضعیت'}</summary>
 {error&&<p role="alert" className="text-rose-500">{error}</p>}
 {codes.length?<><p>این کدهای یک‌بارمصرف فقط اکنون نمایش داده می‌شوند. آن‌ها را در محل امنی جدا از گوشی نگه دارید.</p>
 <div dir="ltr" className="font-mono text-center space-y-2">{codes.map(c=><p key={c}>{c}</p>)}</div>
 <button className={btn} onClick={()=>save([])}>کدها را ذخیره کردم</button></>:state&&<form key={setup?'confirm':String(state.enabled)} className="space-y-3" onSubmit={async e=>{
  e.preventDefault();const f=e.currentTarget,d=Object.fromEntries(new FormData(f));
  lock(true);warn('');
  try{
   const action=setup?'confirm':state.enabled?'disable':'start';
   const result=await call(actor,'factor',{...d,action});
   if(action==='start')pair(result);
   else{pair(undefined);save(result.codes??[]);set({enabled:!!result.codes,remaining:result.codes?.length??0})}
  }catch(err){warn(err===409?'درخواست منقضی شد. راه‌اندازی را دوباره شروع کنید.':err===429?'یک دقیقه دیگر تلاش کنید.':'رمز یا کد را بررسی کنید و دوباره تلاش کنید.')}
  finally{lock(false)}
 }}>
 {setup?<><p>تا پنج دقیقه فرصت دارید این تصویر را در برنامه احراز هویت اسکن کنید و کد شش‌رقمی آن را وارد کنید.</p>
 <img src={setup.qr} alt="اتصال برنامه احراز هویت" className="mx-auto w-52"/>
 <details><summary>کلید ورود دستی</summary><code dir="ltr" className="block break-all">{setup.key}</code></details></>:<>
 <p>{state.enabled?'کد بازیابی باقیمانده · '+state.remaining.toLocaleString('fa'):'برنامه احراز هویت روی گوشی حتی بدون اینترنت کد ورود تولید می‌کند.'}</p>
 <input className={field} type="password" autoComplete="current-password" name="password" required placeholder="رمز فعلی حساب"/></>}
 {(setup||state.enabled)&&<input className={field} dir="ltr" required autoComplete="one-time-code" name="token" maxLength={setup?6:20} placeholder={setup?'کد شش‌رقمی':'کد برنامه یا بازیابی'}/>}
 <p className="text-xs">با تغییر وضعیت، نشست سایر دستگاه‌ها بسته می‌شود.</p>
 <button disabled={busy} className={btn}>{setup?'تأیید و فعال‌سازی':state.enabled?'غیرفعال‌سازی':'شروع راه‌اندازی'}</button>
 {setup&&<button type="button" className="ms-3" onClick={()=>{pair(undefined);warn('')}}>انصراف</button>}
 </form>}
 </details>
}
type Stats={start:number;count:number;peak:number;errors:number;p95:number;memory:number;sessions:number;enabled:boolean;running:boolean;latest:number;hours:number;lastFailure:number};
export function Health({actor}:{actor:string}){
 const [data,set]=useState<Stats>(),[error,fail]=useState(false);
 const reload=()=>call(actor,'health-panel').then(d=>{set(d);fail(false)}).catch(()=>fail(true));
 return <details className={card} onToggle={e=>{if(e.currentTarget.open)void reload()}}>
 <summary className="cursor-pointer font-bold"><Activity className="inline brand-text"/> پایش سرور و پشتیبان‌گیری</summary>
 {error&&<p role="alert">دریافت وضعیت سرور ممکن نشد.</p>}
 {data&&<>
 <div className="grid gap-3 sm:grid-cols-3">{Object.entries({'حساب دارای نشست در سازمان':data.sessions,'درخواست سرور':data.count,'اوج درخواست هم‌زمان':data.peak,'خطا یا قطع پاسخ':data.errors,'صدک ۹۵ پاسخ، میلی‌ثانیه':data.p95,'حافظه فرایند، مگابایت':data.memory}).map(([k,n])=><div key={k} className="brand-soft rounded-xl p-3">{k}<b className="block text-xl">{n.toLocaleString('fa')}</b></div>)}</div>
 <p>شروع سرور · {new Date(data.start).toLocaleString('fa-IR')} · زمان پاسخ بر اساس حداکثر هزار درخواست اخیر</p>
 <p>{!data.enabled?'پشتیبان خودکار در این محیط فعال نیست':data.running?'پشتیبان‌گیری در حال اجراست':data.lastFailure?'آخرین پشتیبان‌گیری ناموفق بود':'پشتیبان رمزگذاری‌شده هر '+data.hours.toLocaleString('fa')+' ساعت'}</p>
 {!!data.latest&&<p>آخرین نسخه · {new Date(data.latest).toLocaleString('fa-IR')}</p>}
 </>}
 <button className={btn} onClick={()=>reload()}>به‌روزرسانی وضعیت</button>
 </details>
}
