import React,{useState} from 'react'
import {zipSync,strToU8} from 'fflate'

const kinds=['نامه رسمی','گزارش','صورتجلسه','یادداشت']
const numbers=['صفر','یک','دو','سه','چهار','پنج','شش','هفت','هشت','نه','ده','یازده','دوازده']
export function draftIntent(raw:string){
 const q=raw.replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)%16)).replace(/[\s‌]+/g,' ')
 if(!/(?:^| )(?:نامه|سند|اسناد|صورت ?جلسه|گزارش|یادداشت)(?: |$|[،؟])/.test(q)||!/(بساز|بنویس|درست کن|آماده کن|تهیه کن|ایجاد کن|تولید کن|تنظیم کن|نگارش کن|می ?خوا[هم])/.test(q)||/پیدا کن|جستجو|جست و جو|نشون بده|نشان بده|خلاصه کن/.test(q))return
 const count=q.match(new RegExp('(?:^| )(\\d+|'+numbers.join('|')+') *(?:تا *)?(?:نامه|سند|اسناد|گزارش|صورت ?جلسه|یادداشت)'))?.[1]||'1'
 const n=numbers.includes(count)?numbers.indexOf(count):Number(count)
 const clean=(s='')=>s.split(/(?: برای | خطاب به | درباره | در خصوص | با موضوع | بابت | برام| بساز| بنویس| درست کن| آماده کن| تهیه کن| ایجاد کن| می ?خوا|[،.!؟])/)[0].trim()
 return {n,kind:/نامه/.test(q)?kinds[0]:kinds.slice(1).find(k=>q.replace('صورت جلسه','صورتجلسه').includes(k))||'',
 recipient:clean(q.match(/(?:خطاب به|برای) (.+)/)?.[1]),topic:clean(q.match(/(?:درباره|در خصوص|با موضوع|بابت|موضوع[:：]?) (.+)/)?.[1])}
}
export type Draft=NonNullable<ReturnType<typeof draftIntent>>
export function Drafts({seed,cloud}:{seed:Draft,cloud?:()=>Promise<string>}){
 const [kind,K]=useState(seed.kind),[recipient,R]=useState(seed.recipient),[topic,T]=useState(seed.topic)
 const [count,C]=useState(seed.n>10||seed.n<1?0:seed.n),[texts,set]=useState<string[]>([]),[index,I]=useState(0),[busy,B]=useState(false),[notice,N]=useState('')
 const make=(i:number,pattern='')=>{
  const subject=(topic.trim()||'[موضوع]')+(count>1?' ـ '+(i+1).toLocaleString('fa-IR'):'')
  const target=recipient.trim()||'[گیرنده]'
  if(pattern)return pattern.replace(/\[(موضوع|گیرنده)\]/g,(_,k)=>k==='موضوع'?subject:target)
  if(kind===kinds[0])return 'مدیریت محترم '+target+'\nموضوع‌ نامه ـ '+subject+'\n\nبا سلام و احترام\nخواهشمند است دستور فرمایید موضوع «'+subject+'» بررسی و نتیجه برای هماهنگی‌های بعدی به این شرکت اعلام شود.\nاز همکاری شما سپاسگزاریم.\n\nبا احترام\n[نام و سمت امضاکننده]'
  return kind+' ـ '+subject+'\n'+(recipient?'مخاطب ـ '+target+'\n':'')+'تاریخ ـ '+new Date().toLocaleDateString('fa-IR')+'\n\n'+(kind===kinds[1]?'خلاصه وضعیت\n[شرح]\nیافته‌ها\n[نتایج]\nپیشنهادها\n[اقدامات]':kind===kinds[2]?'حاضران ـ [اسامی]\nدستور جلسه ـ '+subject+'\nمصوبات ـ [شرح]\nمسئول و مهلت ـ [مشخصات]':'[شرح یادداشت]\nاقدام مورد انتظار ـ [شرح]\n[نام نویسنده]')
 }
 const generate=async(remote:boolean)=>{
  B(true);N('')
  let template=''
  if(remote&&cloud)try{
   const result=await cloud()
   if(!result.includes('[گیرنده]')||!result.includes('[موضوع]'))throw Error()
   template=result
   N('قالب ابری آماده شد. متن را پیش از استفاده بررسی کنید.')
  }catch{N('قالب ابری در دسترس نبود یا جای‌خالی لازم را نداشت. قالب داخلی آماده شد.')}
  set(Array.from({length:count},(_,i)=>make(i,template)));I(0);B(false)
 }
 const download=()=>{
  const files=Object.fromEntries(texts.map((t,i)=>['draft-'+(i+1)+'.txt',strToU8('\uFEFF'+t)]))
  const zip=texts.length>1
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([new Uint8Array(zip?zipSync(files):files['draft-1.txt'])],{type:zip?'application/zip':'text/plain;charset=utf-8'}))
  link.download=zip?'drafts.zip':'draft.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
 const field='w-full rounded-lg border border-indigo-200 bg-white p-2 text-xs text-slate-900 dark:bg-slate-900 dark:text-white'
 const btn='rounded-lg bg-indigo-600 px-3 py-2 text-white disabled:opacity-50'
 return <div className="mt-3 grid gap-2 whitespace-normal text-xs">
 {!texts.length?<fieldset disabled={busy} className="grid min-w-0 gap-2">
 <div className="flex gap-2">
 <select aria-label="نوع سند" className={field} value={kind} onChange={e=>K(e.target.value)}><option value="">نوع سند را انتخاب کنید</option>{kinds.map(k=><option key={k}>{k}</option>)}</select>
 <select aria-label="تعداد پیش‌نویس" className={field} value={count} onChange={e=>C(+e.target.value)}><option value={0} disabled>حداکثر ۱۰</option>{numbers.slice(1,11).map((w,i)=><option key={w} value={i+1}>{w} نسخه</option>)}</select></div>
 <input className={field} placeholder="موضوع سند" value={topic} onChange={e=>T(e.target.value)}/>
 <input className={field} placeholder="گیرنده یا مخاطب" value={recipient} onChange={e=>R(e.target.value)}/>
 {kind&&<div className="whitespace-pre-wrap rounded-xl bg-indigo-50 p-3 leading-6 text-slate-800 dark:bg-slate-800 dark:text-white">{make(0)}</div>}
 <button className={btn} disabled={!kind||!count} onClick={()=>generate(false)}>ویرایش پیش‌نویس‌ها</button>
 {cloud&&kind===kinds[0]&&<button disabled={!count} onClick={()=>generate(true)} className="text-indigo-600 dark:text-indigo-300">{busy?'در حال دریافت…':'دریافت قالب از Cloudflare بدون ارسال نام و موضوع'}</button>}
 </fieldset>:<>
 {notice}
 <select className={field} aria-label="انتخاب نسخه" value={index} onChange={e=>I(+e.target.value)}>{texts.map((_,i)=><option key={i} value={i}>{kind} {(i+1).toLocaleString('fa-IR')}</option>)}</select>
 <textarea aria-label="متن پیش‌نویس" className={field+' leading-6'} rows={10} value={texts[index]} onChange={e=>set(texts.map((t,i)=>i===index?e.target.value:t))}/>
 <button className={btn} onClick={download}>{texts.length>1?'دانلود همه در ZIP':'دانلود متن نامه یا سند'}</button>
 <button onClick={()=>{if(window.confirm('ویرایش‌های متن حذف شوند؟'))set([])}}>تغییر مشخصات</button></>}
 </div>
}
