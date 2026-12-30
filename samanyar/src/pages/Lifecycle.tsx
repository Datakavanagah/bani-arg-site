import {CalendarInput} from './PersianField';
import {apiBase} from '../environment';
import {useEffect,useRef,useState} from 'react';
import type {RemoteDocs} from './DocumentsPage';
import type {DocumentItem} from '../types';

export type State={pending?:boolean;requests?:{member:string;signed:number}[];state:string;seq:number;expires?:string;reviewer?:string;note?:string;dueSoon?:boolean};
const labels:Record<string,string>={normal:'عادی',draft:'پیش‌نویس',review:'منتظر تأیید',returned:'نیازمند اصلاح',approved:'آماده انتشار',published:'منتشرشده',expired:'منقضی',archived:'بایگانی‌شده'};
const date=(day:string)=>new Date(day).toLocaleDateString('fa-IR');
const time=(at:number)=>new Date(at).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'});
const field='rounded-xl p-2 w-full bg-white border border-slate-200 dark:bg-slate-900 dark:border-slate-700';
const btn='rounded-xl px-3 py-2 brand-btn text-white disabled:opacity-50';
type EventRow={seq:number;actor:string;action:string;at:number;rev:number};
type Proof={valid:boolean;digest:string;fingerprint?:string;at:number;reviewer:string;provider:string;expires:string};
async function read(remote:RemoteDocs,doc:DocumentItem,action:string,base:number,before?:number){
  const res=await fetch(apiBase+'lifecycle',{method:'POST',headers:{'X-Account':remote.id,'X-Samanyar':'projects','Content-Type':'application/json'},
    body:JSON.stringify({doc:doc.id,action,base,before})});
  if(!res.ok)throw Error();
  return res.json();
}
export function matches(d:DocumentItem,filter:string,user?:string){
  const c=d.lifecycle;
  if(!filter)return true;
  if(filter==='received')return d.owner!==user;
  if(filter==='mine')return c?.pending||c?.state==='review'&&c.reviewer===user;
  if(filter==='soon')return c?.dueSoon&&c.state!=='archived';
  return c?.state===filter;
}
export function StageFilter({value,change}:{value:string;change:(s:string)=>void}){
  return <select className={field+' sm:w-auto text-xs'} aria-label="وضعیت انتشار" value={value} onChange={e=>change(e.target.value)}>
    <option value="">همه وضعیت‌ها</option><option value="mine">منتظر تأیید من</option><option value="soon">انقضا تا ۷ روز</option>
    {Object.entries(labels).map(([id,title])=><option key={id} value={id}>{title}</option>)}
  </select>
}
export function Stage({c}:{c:State}){
  return <span className={'text-xs font-semibold '+(c.state==='expired'||c.dueSoon?'text-orange-600':'text-indigo-500')}>
    {labels[c.state]} {c.expires&&c.state!=='archived'&&' · انقضا '+date(c.expires)} {c.dueSoon&&c.state!=='archived'&&' · تا ۷ روز'}
  </span>
}
export function Verify({remote,doc,rev}:{remote:RemoteDocs;doc:DocumentItem;rev:number}){
  const [proof,set]=useState<Proof>();
  const [error,fail]=useState(false);
  return <div className="mt-2">
    <button className="text-indigo-500" onClick={async()=>{
      set(undefined);fail(false);
      try{set(await read(remote,doc,'verify',rev))}catch{fail(true)}
    }}>راستی‌آزمایی امضای نسخه {rev.toLocaleString('fa')}</button>
    {error&&<p role="alert">بررسی امضا ممکن نشد.</p>}
    {proof&&<div role="status" className="break-all mt-2 space-y-1">
      <b className={proof.valid?'text-teal-600':'text-red-500'}>{proof.valid?'امضا با فایل و مشخصات نسخه مطابقت دارد':'امضا تأیید نشد'}</b>
      <p>{proof.provider==='internal'?'امضای داخلی':proof.provider} · {proof.reviewer} · {time(proof.at)}</p>
      <p>تاریخ انقضای سند {date(proof.expires)}</p>
      <p>اثر انگشت فایل SHA-256</p><p dir="ltr">{proof.digest}</p>
      {proof.fingerprint&&<><p>اثر انگشت کلید عمومی</p><p dir="ltr">{proof.fingerprint}</p></>}
    </div>}
  </div>
}
export function Lifecycle({remote,doc}:{remote:RemoteDocs;doc:DocumentItem}){
  const c=doc.lifecycle!,owner=remote.id===doc.owner,base=doc.versions[0].rev!;
  const [received,mark]=useState(false);
  const download=async()=>mark(await remote.download(doc.id,remote.documents.find(d=>d.id===doc.id)!.filename));
  const canEdit=owner&&!remote.viewer;
  const [events,set]=useState<EventRow[]>([]);
  const [error,fail]=useState(false);
  const started=useRef(false);
  const [more,show]=useState(false);
  const send=(action:string,data={})=>remote.post('lifecycle',{doc:doc.id,base,seq:c.seq,action,...data});
  async function load(action:string,before?:number){
    try{
      const items=await read(remote,doc,action,base,before);
      set(old=>before?[...old,...items]:items);show(items.length===30);fail(false);
    }catch{fail(true)}
  }
  useEffect(()=>{
    if(!started.current){started.current=true;void load('view')}
    else if(owner)void load('events');
  },[c.seq]);
  return <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-3 text-xs">
    <Stage c={c}/>
    {canEdit&&c.state==='draft'&&c.seq===0&&remote.rights.includes('documents.share')&&<section className="sy-box">
      <p>این پیش‌نویس هنوز ارسال نشده است. با ارسال مستقیم، فایل برای همهٔ گیرندگان فعلی در دسترس قرار می‌گیرد و امضای مطالعه از شما و آن‌ها درخواست می‌شود.</p>
      <button className={btn} disabled={remote.busy} onClick={()=>remote.post('documents/'+doc.id+'/share',{releaseDraft:true,rev:base})}>ارسال مستقیم برای امضای مطالعه</button>
    </section>}
    {!!c.requests?.length&&<section className="sy-box"><strong>وضعیت امضای مطالعه · نسخه {doc.version}</strong>
      {c.requests.map(r=><p key={r.member}>{r.member} · {r.signed?'امضا شد · '+time(r.signed):'منتظر امضا'}</p>)}
      {c.pending&&<form className="grid gap-3" onSubmit={e=>{
       e.preventDefault();const f=e.currentTarget;const password=new FormData(f).get('password');f.reset();void remote.post('doc-sign',{doc:doc.id,rev:base,password,reviewed:true})
      }}>
       <button type="button" className={btn} onClick={download}>دریافت نسخه برای مطالعه</button>
       <label><input required type="checkbox"/> سند و فایل این نسخه را کامل خواندم.</label>
       <input className={field} required type="password" autoComplete="current-password" name="password" placeholder="رمز حساب برای امضا"/>
       <button className={btn} disabled={remote.busy||!received}>امضای مطالعه</button>
      </form>}
    </section>}
    {c.reviewer&&<p>تأییدکننده · {c.reviewer}</p>}
    {c.note&&<p>دلیل بازگشت · {c.note}</p>}
    {canEdit&&remote.rights.includes('documents.share')&&['normal','draft','returned'].includes(c.state)&&<details>
      <summary className="cursor-pointer font-bold">گردش انتشار با تأیید مسئول مجاز</summary>
      <form className="space-y-2 mt-3" onSubmit={e=>{
        e.preventDefault();const d=new FormData(e.currentTarget);
        void send('submit',{reviewer:String(d.get('reviewer')).trim(),expires:d.get('expires')});
      }}>
        <p>تا زمان انتشار، فقط شما و تأییدکننده مجاز به این نسخه دسترسی دارید. دسترسی دریافت‌کنندگان تا پایان روز انقضا به وقت تهران برقرار است.</p>
        <input required name="reviewer" className={field} placeholder="نام کاربری تأییدکننده" maxLength={40}/>
        <label className="block">تاریخ انقضا<CalendarInput className={field} name="expires" type="date" required/></label>
        <button className={btn} disabled={remote.busy}>ارسال برای تأیید</button>
      </form>
    </details>}
    {c.state==='review'&&c.reviewer===remote.id&&<>
      <form className="space-y-2" onSubmit={e=>{
        e.preventDefault();const f=e.currentTarget;const password=new FormData(f).get('password');f.reset();void send('approve',remote.provider?{credential:password,reviewed:true}:{password,reviewed:true});
      }}>
        <button type="button" className={btn} onClick={download}>دریافت فایل برای تأیید</button>
        <label><input type="checkbox" required/> فایل این نسخه را دریافت و کامل مطالعه کردم.</label><p>پس از بررسی فایل، نسخه {doc.version} را با امضای داخلی حساب خود تأیید کنید.</p>
        <input className={field} required type="password" autoComplete={remote.provider?"one-time-code":"current-password"} name="password" placeholder={remote.provider?"کد تأیید امضای "+remote.provider:"رمز حساب برای امضای داخلی"}/>
        <button className={btn} disabled={remote.busy||!received}>امضا و تأیید نسخه</button>
      </form>
      <form className="flex gap-2" onSubmit={e=>{
        e.preventDefault();void send('reject',{note:new FormData(e.currentTarget).get('note')});
      }}>
        <input name="note" className={field} maxLength={400} required placeholder="دلیل بازگشت"/>
        <button className="shrink-0 text-orange-600" disabled={remote.busy}>برگشت برای اصلاح</button>
      </form>
    </>}
    {canEdit&&<div className="flex gap-3 flex-wrap">
      {c.state==='review'&&<button disabled={remote.busy} onClick={()=>send('cancel')}>لغو درخواست تأیید</button>}
      {c.state==='approved'&&remote.rights.includes('documents.share')&&<button className={btn} disabled={remote.busy}
        onClick={()=>{if(confirm('نسخه تأییدشده برای دریافت‌کنندگان فهرست اشتراک منتشر شود؟'))void send('publish')}}>انتشار برای دریافت‌کنندگان</button>}
      {c.state!=='archived'&&<button disabled={remote.busy} onClick={()=>{if(confirm('دسترسی مستقیم دیگران قطع می‌شود. برای انتشار دوباره باید نسخه جدید بسازید. ادامه می‌دهید؟'))void send('archive')}}>خروج از دسترس و بایگانی</button>}
    </div>}
    {owner&&<details>
      <summary className="cursor-pointer font-bold" onClick={e=>{if(!e.currentTarget.parentElement?.hasAttribute('open'))void load('events')}}>سابقه مشاهده، دانلود و تغییر وضعیت</summary>
      <div className="max-h-52 overflow-auto mt-2">
        {events.map(row=><p key={row.seq} className="py-2 border-b border-slate-200 dark:border-slate-700">{row.actor} · {row.action} · نسخه {row.rev.toLocaleString('fa')} · {time(row.at)}</p>)}
        {more&&<button onClick={()=>load('events',events.at(-1)?.seq)}>رویدادهای قدیمی‌تر</button>}
      </div>
    </details>}
    {error&&<p role="alert">ثبت یا دریافت تاریخچه ممکن نشد. صفحه را تازه کنید.</p>}
  </div>
}
