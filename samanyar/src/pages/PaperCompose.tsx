import {useRef,useState} from 'react';
import {Send} from 'lucide-react';
import type {Feed} from './Papers';

type Props={busyDraft:(v:boolean)=>void;minutes:boolean;feed:Feed;people?:{id:string;fullName:string;unit:string}[];
 api:(path:string,body:object)=>Promise<Response>;sent:(id:number)=>Promise<void>};
export function PaperCompose({minutes,feed,people,api,sent,busyDraft}:Props){
 const kind=minutes?'minutes':'report',draft=feed.drafts?.[kind];
 const [meeting,pick]=useState(''),[order,select]=useState<string[]>([]),[preview,show]=useState<FormData>(),[error,warn]=useState(''),[busy,lock]=useState(false);
 const [saved,status]=useState(draft?'پیش‌نویس قبلی بازیابی شد':'');
 const generation=useRef(0);
 const revision=useRef(draft?.rev||0),timer=useRef(0),queue=useRef(Promise.resolve());
 const active=feed.meetings.find(m=>m.id===meeting);
 function autosave(form:HTMLFormElement){
  const f=new FormData(form);
  const data=Object.fromEntries(['title','header','footer','body','fields'].map(k=>[k,String(f.get(k)||'')]));
  const epoch=++generation.current;busyDraft(true);show(undefined);status('در حال ذخیره…');clearTimeout(timer.current);
  timer.current=window.setTimeout(()=>{
   queue.current=queue.current.then(async()=>{
    const res=await api('/draft',{kind,rev:revision.current,data});
    revision.current=(await res.json()).rev;if(generation.current===epoch)status('متن پیش‌نویس ذخیره شد');
   }).catch(()=>status('ذخیره نشد. ارتباط یا تغییر در پنجرهٔ دیگر را بررسی کنید.')).finally(()=>{if(generation.current===epoch)busyDraft(false)});
  },500);
 }
 return <form className="sy-compose" onChange={e=>autosave(e.currentTarget)} onSubmit={async e=>{
  e.preventDefault();warn('');const data=new FormData(e.currentTarget);
  const files=(data.getAll('file') as File[]).filter(f=>f.name);
  if(files.length>5||files.some(f=>!f.size)||files.reduce((n,f)=>n+f.size,0)>5242880)return warn('تا پنج فایل غیرخالی با مجموع حجم ۵ مگابایت مجاز است.');
  if(!minutes&&!order.length)return warn('دست‌کم یک گیرنده انتخاب کنید.');
  if(!preview){show(data);return}
  lock(true);busyDraft(true);generation.current++;clearTimeout(timer.current);
  try{
   await queue.current;
   const attachments=await Promise.all(files.map(async file=>({filename:file.name,content:await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)})})));
   const res=await api('',{...Object.fromEntries(data),file:undefined,meeting,members:order,absent:data.getAll('absent'),required:data.has('required'),sequential:data.has('sequential'),days:Number(data.get('days')),draftRev:revision.current,...attachments[0],extra:attachments.slice(1)});
   await sent((await res.json()).id);
  }catch(e){warn(e instanceof Error?e.message:'ارسال ناموفق بود.')}finally{lock(false);busyDraft(false)}
 }}>
 <div className="text-xs leading-6"><b role="status">{saved}</b> · فقط متن فرم در حساب شما ذخیره می‌شود. گیرندگان و پیوست‌ها را هنگام بازگشت دوباره انتخاب کنید.</div>
 <fieldset className="grid gap-3 min-w-0" disabled={busy}>
 {minutes?<><select required aria-label="جلسه" value={meeting} onChange={e=>pick(e.target.value)}><option value="">انتخاب جلسه</option>{feed.meetings.map(m=><option key={m.id} value={m.id}>{m.title} · {m.day}</option>)}</select>
 {active&&<div key={meeting}>غایبان را علامت بزنید. همهٔ افراد باید امضا کنند.
 {active.participants.map(id=><label key={id}><input type="checkbox" name="absent" value={id}/> {id}</label>)}</div>}</>:<details className="sy-box" open><summary>گیرندگان گزارش</summary>
 {people?.map(p=><label key={p.id}><input name="member" type="checkbox" value={p.id} onChange={e=>select(e.target.checked?[...order,p.id]:order.filter(id=>id!==p.id))}/> {p.fullName||p.id} · {p.unit}</label>)}
 {!people?.length&&<p>گیرنده‌ای در واحدهای مجاز شما نیست.</p>}</details>}
 <label>سربرگ<input required name="header" maxLength={240} defaultValue={draft?.data.header??'بانی ارگ مشاغل'}/></label>
 <label>موضوع<input required name="title" defaultValue={draft?.data.title} maxLength={180}/></label>
 <label>مشخصات تکمیلی<textarea name="fields" defaultValue={draft?.data.fields} maxLength={2000} placeholder="هر سطر یک عنوان و مقدار"/></label>
 <label>{minutes?'شرح جلسه و مصوبات':'متن گزارش'}<textarea required rows={7} name="body" defaultValue={draft?.data.body} maxLength={30000}/></label>
 <label>پاورقی<input required name="footer" maxLength={400} defaultValue={draft?.data.footer??'سامان‌یار · مکاتبات داخلی'}/></label>
 <label>حداکثر ۵ پیوست · مجموع ۵ مگابایت<input multiple type="file" name="file"/></label>
 {!minutes&&<><label><input type="checkbox" name="required" defaultChecked/> امضای ارسال‌کننده و گیرندگان الزامی است</label>
 <label><input type="checkbox" name="sequential"/> در صورت الزام امضا، ابتدا من و سپس گیرندگان به ترتیب انتخاب امضا کنند</label></>}
 <label>مهلت امضا از زمان ارسال<select name="days"><option value="0">بدون مهلت</option>{[1,3,7,14,30].map(n=><option key={n} value={n}>{n.toLocaleString('fa')} روز</option>)}</select></label>
 {preview&&<article className="sy-letter"><header><strong>{String(preview.get('header'))}</strong>پیش‌نمایش</header>
 <small>{minutes?active?.title:order.join(' ← ')} · {(preview.getAll('file') as File[]).map(f=>f.name).join('، ')||'بدون پیوست'}</small>
 <h2>{String(preview.get('title'))}</h2><p>{String(preview.get('fields'))}{'\n'}{String(preview.get('body'))}</p><footer>{String(preview.get('footer'))}</footer></article>}
 {error&&<p role="alert">{error}</p>}
 <button className="brand-btn text-white rounded-xl inline-flex justify-center gap-2 p-3"><Send size={16}/>{preview?'ثبت نهایی و ارسال':'پیش‌نمایش پیش از ارسال'}</button>
 </fieldset></form>
}
