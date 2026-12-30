import {useEffect,useState} from 'react';
import {apiBase} from '../environment';
import type {Member} from './Workflow';
const field='rounded-xl border border-slate-400/30 p-3 bg-transparent min-w-0';
const btn='brand-btn text-white px-4 py-3 rounded-xl';
async function read(actor:string,path:string){
 const r=await fetch(apiBase+'users/'+path,{headers:{'X-Account':actor},cache:'no-store'});
 if(!r.ok)throw Error();
 return r.json()
}
type Transfer={tasks:number;projects:number;docs:{id:string;rev:number;eligible:boolean}[]};
export function Handover({actor,user,users,post,close}:{actor:string;user:Member;users:Member[];post:(url:string,b:object)=>Promise<boolean>;close:()=>void}){
 const [info,set]=useState<Transfer>(),[error,warn]=useState('');
 const path=encodeURIComponent(user.id)+'/continuity';
 useEffect(()=>{read(actor,path).then(set).catch(()=>warn('فهرست مسئولیت‌ها دریافت نشد.'))},[actor,path]);
 return <section className="sy-box space-y-3">
 <strong>تحویل مسئولیت و وضعیت حساب</strong>
 {error&&<p role="alert">{error}</p>}
 {info&&<>
 <p>وظایف و مصوبات باز {info.tasks} · کارهای پروژه {info.projects} · اسناد {info.docs.length}</p>
 <p>انتقال، امضا و مالکیت قبلی را حفظ می‌کند. فقط دسترسی به اسناد عادی انتخاب‌شده داده می‌شود. اسناد محرمانه و تأییدهای معوق را جداگانه پیگیری کنید.</p>
 <form className="grid gap-3" onSubmit={async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);
 const docs=info.docs.filter(d=>f.has(d.id)).map(({id,rev})=>({id,rev}));
 if(!docs.length&&!f.has('work'))return warn('یک سند یا انتقال وظایف را انتخاب کنید.');
 if(await post('users/'+path,{next:f.get('next'),reason:f.get('reason'),work:f.has('work'),docs}))close();
 else warn('انتقال انجام نشد. مجوز جانشین، نسخهٔ اسناد و عضویت جانشین در جلسات را بررسی کنید.')
 }}>
 <select className={field} required name="next" aria-label="جانشین"><option value="">جانشین از همین واحد یا مدیرعامل</option>
 {users.filter(m=>m.active&&m.id!==user.id&&m.role!=='viewer'&&(m.unit===user.unit||m.role==='ceo')).map(m=><option key={m.id} value={m.id}>{m.fullName||m.id}</option>)}</select>
 {!!(info.tasks+info.projects)&&<label><input type="checkbox" name="work"/> واگذاری همهٔ کارهای باز و مصوبات به جانشین</label>}
 <div className="max-h-44 overflow-auto">{info.docs.filter(d=>d.eligible).map(d=><label key={d.id} className="block"><input type="checkbox" name={d.id}/> اشتراک DOC-{d.id.slice(0,8)} · نسخه {d.rev}</label>)}</div>
 <input required maxLength={250} name="reason" className={field} placeholder="دلیل تحویل" aria-label="دلیل تحویل"/>
 <button className={btn}>ثبت تحویل بدون تغییر وضعیت حساب</button>
 </form>
 {user.active===1&&user.role!=='ceo'&&<form className="grid gap-3" onSubmit={async e=>{e.preventDefault();if(await post('users/'+user.id,{action:'disable'}))close()}}>
 <label><input type="checkbox" required/> موارد باز را بررسی کردم. تمام نشست‌های این کاربر بسته شود.</label>
 <button className="rounded-xl p-3 bg-rose-500/10 text-rose-600">غیرفعال‌سازی حساب</button></form>}
 </>}
 </section>
}
type Row={seq:number;actor:string;action:string;target:string;at:number};
export function ActivityLog({actor,users}:{actor:string;users:Member[]}){
 const [filter,apply]=useState(''),[rows,set]=useState<Row[]>([]),[error,warn]=useState(false),[more,show]=useState(false),[busy,lock]=useState(false);
 async function load(query:string,before=0){
  lock(true);warn(false);
  try{
   const items:Row[]=await read(actor,'activity?'+query+'&before='+before);
   set(old=>[...(before?old:[]),...items.slice(0,50)]);show(items.length>50);apply(query);
  }catch{warn(true)}finally{lock(false)}
 }
 useEffect(()=>{void load('')},[actor]);
 return <div className="space-y-3"><form className="flex flex-wrap gap-2" onSubmit={e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);
 void load(new URLSearchParams({actor:String(f.get('actor')),q:String(f.get('q')).trim()}).toString())
 }}>
 <select name="actor" className={field} aria-label="انجام‌دهنده"><option value="">همه کارکنان</option>{users.map(u=><option key={u.id} value={u.id}>{u.fullName||u.id}</option>)}</select>
 <input name="q" maxLength={100} className={field} aria-label="جست‌وجوی رویداد" placeholder="عملیات یا شناسه"/>
 <button className={btn} disabled={busy}>جست‌وجو</button></form>
 {error?<p role="alert">دریافت تاریخچه ناموفق بود.</p>:!busy&&!rows.length&&<p>رویدادی یافت نشد.</p>}
 {rows.map(r=><article key={r.seq} className="rounded-xl bg-slate-400/10 p-3 break-words"><b>{r.action} · {r.actor}</b> <time className="text-xs">{new Date(r.at).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'})}</time><p>{r.target}</p></article>)}
 {more&&<button disabled={busy} className={btn} onClick={()=>load(filter,rows.at(-1)?.seq)}>قدیمی‌تر</button>}</div>
}
