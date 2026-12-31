import {PaperCompose} from './PaperCompose';
import {useState,useEffect} from 'react';
import {useLocation} from 'react-router-dom';
import {Printer,FileSignature,Paperclip} from 'lucide-react';
import {apiBase} from '../environment';

export type Item={due?:number;next?:string;id:number;title:string;author:string;at:number;signed:number;attendance:string;meeting:string;required:boolean};
type Detail=Item&{extra?:{filename:string}[];order?:string[];header:string;footer:string;fields:string;body:string;session:string;filename:string;audience:{member:string;attendance:string;signed:number}[]};
export type Feed={drafts?:Record<string,{rev:number;data:Record<string,string>}>;items:Item[];meetings:{id:string;title:string;day:string;participants:string[]}[]};
const date=(at:number)=>new Date(at).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'});
const btn='brand-btn text-white rounded-xl inline-flex items-center justify-center gap-2 px-4 py-3';
export function Papers({actor,people,send,minutes=false}:{actor:string;people?:{id:string;fullName:string;unit:string}[];send?:boolean;minutes?:boolean}){
 const [feed,set]=useState<Feed>(),[paper,view]=useState<Detail>(),[busy,lock]=useState(false),[error,warn]=useState(''),[downloads,mark]=useState<number[]>([]),[compose,write]=useState(false),[pending,filter]=useState(false);
 const {hash}=useLocation();
 const names=paper?.filename?[paper.filename,...(paper.extra||[]).map(f=>f.filename)]:[];
 const received=names.every((_,i)=>downloads.includes(i));
 async function api(id='',body?:object){
  const r=await fetch(apiBase+'papers'+id,{method:body?'POST':'GET',headers:{'X-Account':actor,'X-Samanyar':'projects','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  if(!r.ok)throw Error(r.status===409?'وضعیت تغییر کرده است. متن خود را نگه دارید و صفحه را تازه کنید.':r.status===406?'رمز امضا درست نیست.':r.status===403?'مجوز ارسال یا گیرنده را بررسی کنید.':r.status===429?'یک دقیقه دیگر تلاش کنید.':'عملیات انجام نشد. اطلاعات و دسترسی خود را بررسی کنید.');
  return r;
 }
 async function run(action:()=>Promise<void>){
  lock(true);warn('');
  try{await action()}catch(e){warn(e instanceof Error?e.message:'خطای ارتباط')}finally{lock(false)}
 }
 async function open(id:number){
  const detail=await (await api('/'+id,{action:'open'})).json();
  mark([]);view(detail);write(false)
 }
 async function refresh(){set(await (await api()).json())}
 useEffect(()=>{void run(async()=>{await refresh();if(!minutes&&/^#paper-\d+$/.test(hash))await open(Number(hash.slice(7)))})},[actor,hash]);
 const [writing,busyDraft]=useState(false);
 const [query,search]=useState('');
 const items=feed?.items.filter(p=>[p.id,p.author,p.title].join(' ').toLowerCase().includes(query.trim().toLowerCase())&&(!minutes||p.meeting)&&(!pending||p.required&&!p.signed&&(!p.next||p.next===actor)))||[];
 function success(message:string){window.dispatchEvent(new CustomEvent('sy-success',{detail:message}))}
 return <fieldset disabled={busy} className="sy-papers sy-box min-w-0">
 <div className="flex flex-wrap items-center gap-3">
 <FileSignature size={20}/><b>{minutes?'صورت‌جلسات':'گزارش‌های رسمی و صورت‌جلسات'}</b>
 <button type="button" className="rounded-xl bg-slate-400/10 p-2" disabled={writing} aria-pressed={pending} onClick={()=>{if(compose)void run(refresh);filter(!pending);view(undefined);write(false)}}>{pending?'نمایش همه':'منتظر امضای من'}</button>
 {(minutes?!!feed?.meetings.length:send)&&<button disabled={writing} className={btn+' ms-auto'} onClick={()=>{if(compose)void run(refresh);write(!compose);view(undefined)}}>{compose?'بستن فرم':minutes?'ثبت صورت‌جلسه':'گزارش جدید'}</button>}</div>
 {error&&<p role="alert" className="text-rose-500">{error}</p>}
 {compose&&feed?<PaperCompose {...{minutes,feed,people,api,busyDraft}} sent={async id=>{write(false);success('شماره '+id+' ثبت و ارسال شد.');await run(async()=>{await refresh();await open(id)})}}/>:paper?<div>
 <button className="p-3" onClick={()=>view(undefined)}>بازگشت به فهرست</button>
 <button onClick={()=>window.print()}><Printer className="inline" size={17}/> چاپ</button>
 <article className="sy-letter" key={paper.id}>
 <header><strong>{paper.header}</strong><span>شماره {paper.id} · {date(paper.at)}</span></header>
 <small>از {paper.author} · {paper.session||'گزارش رسمی'} · پیوست {names.join('، ')||'ندارد'}</small>
 {!!paper.due&&<div>مهلت امضا · {new Date(paper.due).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'})}</div>}
 {paper.order&&<div>مسیر امضا · {paper.order.join(' ← ')} · {paper.next?'نوبت '+paper.next:'تکمیل شد'}</div>}
 <h2>{paper.title}</h2>
 {paper.fields&&<dl>{paper.fields.split('\n').map((line,i)=><div key={i}>{line}</div>)}</dl>}
 <p>{paper.body}</p>
 <div className="flex flex-wrap gap-2">{paper.audience.map(r=><span key={r.member}>{r.member} {r.attendance} {r.signed?' · امضا شد '+date(r.signed):paper.required?' · منتظر امضا':''}</span>)}</div>
 <footer>{paper.footer}</footer></article>
 {names.map((name,index)=><button key={index} className="p-3" onClick={()=>run(async()=>{
 const url=URL.createObjectURL(await (await api('/'+paper.id,{action:'file',index})).blob());const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);mark(old=>[...old,index])
 })}><Paperclip className="inline" size={16}/> دریافت پیوست · {name} {downloads.includes(index)?'✓':''}</button>)}
 {paper.required&&!paper.signed&&(!paper.next||paper.next===actor)&&<form className="sy-compose" key={paper.id} onSubmit={e=>{
 e.preventDefault();const password=new FormData(e.currentTarget).get('password');e.currentTarget.reset();
 void run(async()=>{await api('/'+paper.id,{action:'sign',reviewed:true,password});success('امضای شما ثبت شد.');await open(paper.id);await refresh()})
 }}>
 <label><input type="checkbox" required disabled={!!paper.filename&&!received}/> متن و تمام پیوست‌ها را مطالعه و تأیید کردم.</label>
 <input aria-label="رمز حساب" type="password" required name="password" placeholder="رمز حساب" autoComplete="current-password"/>
 <button className={btn} disabled={!!paper.filename&&!received}>ثبت امضای داخلی</button></form>}
 </div>:<div className="max-h-80 overflow-auto">
 <input type="search" placeholder="شماره، موضوع یا فرستنده" aria-label="جست‌وجوی گزارش‌ها" value={query} onChange={e=>search(e.target.value)} className="w-full p-3 rounded-xl bg-slate-400/10"/>
 {items.map(p=><button key={p.id} className="flex w-full flex-wrap gap-3 items-center text-start p-3 border-b border-slate-400/20" onClick={()=>run(()=>open(p.id))}>
 <b>#{p.id} · {p.title}</b> {p.author} · {date(p.at)} {p.attendance}<span className="ms-auto">{p.signed?'امضا شد':p.required?p.next&&p.next!==actor?'نوبت '+p.next:'نیازمند امضا':'مشاهده'}</span></button>)}
 {!items.length&&!busy&&<small>موردی در این فهرست نیست.</small>}</div>}
 </fieldset>
}
