import {useState,useEffect} from 'react';
import {useLocation} from 'react-router-dom';
import {Printer,FileSignature,Paperclip,Send} from 'lucide-react';
import {apiBase} from '../environment';

type Item={id:number;title:string;author:string;at:number;signed:number;attendance:string;meeting:string;required:boolean};
type Detail=Item&{header:string;footer:string;fields:string;body:string;session:string;filename:string;audience:{member:string;attendance:string;signed:number}[]};
type Feed={items:Item[];meetings:{id:string;title:string;day:string;participants:string[]}[]};
const date=(at:number)=>new Date(at).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'});
const btn='brand-btn text-white rounded-xl inline-flex items-center justify-center gap-2 px-4 py-3';
export function Papers({actor,people,send,minutes=false}:{actor:string;people?:{id:string;fullName:string;unit:string}[];send?:boolean;minutes?:boolean}){
 const [feed,set]=useState<Feed>(),[paper,view]=useState<Detail>(),[meeting,pick]=useState(''),[busy,lock]=useState(false),[error,warn]=useState(''),[received,mark]=useState(false),[compose,write]=useState(false),[pending,filter]=useState(false);
 const {hash}=useLocation();
 const active=feed?.meetings.find(m=>m.id===meeting);
 async function api(id='',body?:object){
  const r=await fetch(apiBase+'papers'+id,{method:body?'POST':'GET',headers:{'X-Account':actor,'X-Samanyar':'projects','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  if(!r.ok)throw Error(r.status===406?'رمز امضا درست نیست.':r.status===403?'مجوز ارسال یا گیرنده را بررسی کنید.':r.status===429?'یک دقیقه دیگر تلاش کنید.':'عملیات انجام نشد. اطلاعات و دسترسی خود را بررسی کنید.');
  return r;
 }
 async function run(action:()=>Promise<void>){
  lock(true);warn('');
  try{await action()}catch(e){warn(e instanceof Error?e.message:'خطای ارتباط')}finally{lock(false)}
 }
 async function open(id:number){
  const detail=await (await api('/'+id,{action:'open'})).json();
  mark(false);view(detail);write(false)
 }
 async function refresh(){set(await (await api()).json())}
 useEffect(()=>{void run(async()=>{await refresh();if(!minutes&&/^#paper-\d+$/.test(hash))await open(Number(hash.slice(7)))})},[actor,hash]);
 const items=feed?.items.filter(p=>(!minutes||p.meeting)&&(!pending||p.required&&!p.signed))||[];
 function success(message:string){window.dispatchEvent(new CustomEvent('sy-success',{detail:message}))}
 return <fieldset disabled={busy} className="sy-papers sy-box min-w-0">
 <div className="flex flex-wrap items-center gap-3">
 <FileSignature size={20}/><b>{minutes?'صورت‌جلسات':'گزارش‌های رسمی و صورت‌جلسات'}</b>
 <button type="button" className="rounded-xl bg-slate-400/10 p-2" aria-pressed={pending} onClick={()=>{filter(!pending);view(undefined);write(false)}}>{pending?'نمایش همه':'منتظر امضای من'}</button>
 {(minutes?!!feed?.meetings.length:send)&&<button className={btn+' ms-auto'} onClick={()=>{write(!compose);view(undefined);pick('')}}>{compose?'انصراف':minutes?'ثبت صورت‌جلسه':'گزارش جدید'}</button>}</div>
 {error&&<p role="alert" className="text-rose-500">{error}</p>}
 {compose?<form className="sy-compose" onSubmit={e=>{
  e.preventDefault();const data=new FormData(e.currentTarget);
  void run(async()=>{
   const file=data.get('file') as File;
   if(file.size>5242880)throw Error('حداکثر حجم پیوست ۵ مگابایت است.');
   const content=file.size?await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)}):'';
   const members=data.getAll('member');
   if(!minutes&&!members.length)throw Error('دست‌کم یک گیرنده انتخاب کنید.');
   const {id}=await (await api('',{...Object.fromEntries(data),file:undefined,meeting,members,absent:data.getAll('absent'),required:data.has('required'),filename:content?file.name:'',content})).json();
   write(false);success('شماره '+id+' ثبت و به کارتابل گیرندگان ارسال شد.');await refresh();await open(id);
  });
 }}>
 {minutes?<><select required aria-label="جلسه" value={meeting} onChange={e=>pick(e.target.value)}><option value="">انتخاب جلسه</option>{feed?.meetings.map(m=><option key={m.id} value={m.id}>{m.title} · {m.day}</option>)}</select>
 {active&&<div key={meeting}>غایبان را علامت بزنید. همهٔ افراد باید امضا کنند.
 {active.participants.map(id=><label key={id}><input type="checkbox" name="absent" value={id}/> {id}</label>)}</div>}</>:<details className="sy-box" open><summary>گیرندگان گزارش</summary>
 {people?.map(p=><label key={p.id}><input name="member" type="checkbox" value={p.id}/> {p.fullName||p.id} · {p.unit}</label>)}
 {!people?.length&&<p>گیرنده‌ای در واحدهای مجاز شما نیست.</p>}</details>}
 <label>سربرگ<input required name="header" maxLength={240} defaultValue="بانی ارگ مشاغل"/></label>
 <label>موضوع<input required name="title" maxLength={180}/></label>
 <label>مشخصات تکمیلی<textarea name="fields" maxLength={2000} placeholder="هر سطر یک عنوان و مقدار، مانند شماره پروژه: ۲۵"/></label>
 <label>{minutes?'شرح جلسه و مصوبات':'متن گزارش'}<textarea required rows={7} name="body" maxLength={30000}/></label>
 <label>پاورقی<input required name="footer" maxLength={400} defaultValue="سامان‌یار · مکاتبات داخلی"/></label>
 <label>پیوست تا ۵ مگابایت<input type="file" name="file"/></label>
 {!minutes&&<label><input type="checkbox" name="required" defaultChecked/> امضای ارسال‌کننده و گیرندگان الزامی است</label>}
 <button className={btn}><Send size={16}/>ثبت نهایی و ارسال</button></form>:paper?<div>
 <button className="p-3" onClick={()=>view(undefined)}>بازگشت به فهرست</button>
 <button onClick={()=>window.print()}><Printer className="inline" size={17}/> چاپ</button>
 <article className="sy-letter" key={paper.id}>
 <header><strong>{paper.header}</strong><span>شماره {paper.id} · {date(paper.at)}</span></header>
 <small>از {paper.author} · {paper.session||'گزارش رسمی'} · پیوست {paper.filename||'ندارد'}</small>
 <h2>{paper.title}</h2>
 {paper.fields&&<dl>{paper.fields.split('\n').map((line,i)=><div key={i}>{line}</div>)}</dl>}
 <p>{paper.body}</p>
 <div className="flex flex-wrap gap-2">{paper.audience.map(r=><span key={r.member}>{r.member} {r.attendance} {r.signed?' · امضا شد '+date(r.signed):paper.required?' · منتظر امضا':''}</span>)}</div>
 <footer>{paper.footer}</footer></article>
 {paper.filename&&<button className="p-3" onClick={()=>run(async()=>{
 const url=URL.createObjectURL(await (await api('/'+paper.id,{action:'file'})).blob());const link=document.createElement('a');link.href=url;link.download=paper.filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);mark(true)
 })}><Paperclip className="inline" size={16}/> دریافت پیوست · {paper.filename}</button>}
 {paper.required&&!paper.signed&&<form className="sy-compose" key={paper.id} onSubmit={e=>{
 e.preventDefault();const password=new FormData(e.currentTarget).get('password');e.currentTarget.reset();
 void run(async()=>{await api('/'+paper.id,{action:'sign',reviewed:true,password});success('امضای شما ثبت شد.');await open(paper.id);await refresh()})
 }}>
 <label><input type="checkbox" required disabled={!!paper.filename&&!received}/> متن و تمام پیوست‌ها را مطالعه و تأیید کردم.</label>
 <input aria-label="رمز حساب" type="password" required name="password" placeholder="رمز حساب" autoComplete="current-password"/>
 <button className={btn} disabled={!!paper.filename&&!received}>ثبت امضای داخلی</button></form>}
 </div>:<div className="max-h-80 overflow-auto">
 {items.map(p=><button key={p.id} className="flex w-full flex-wrap gap-3 items-center text-start p-3 border-b border-slate-400/20" onClick={()=>run(()=>open(p.id))}>
 <b>#{p.id} · {p.title}</b> {p.author} · {date(p.at)} {p.attendance}<span className="ms-auto">{p.signed?'امضا شد':p.required?'نیازمند امضا':'مشاهده'}</span></button>)}
 {!items.length&&!busy&&<small>موردی در این فهرست نیست.</small>}</div>}
 </fieldset>
}
