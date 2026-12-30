import {useEffect,useRef,useState,type InputHTMLAttributes} from 'react';
import {CalendarDays,ChevronLeft,ChevronRight,X} from 'lucide-react';
const day=86400000;
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(new Date());
const fmt=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const month=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{month:'long',year:'numeric',timeZone:'UTC'});
const number=new Intl.DateTimeFormat('en-u-ca-persian',{day:'numeric',timeZone:'UTC'});
const first=(ms:number)=>ms-(Number(number.format(ms))-1)*day;
const iso=(ms:number)=>new Date(ms).toISOString().slice(0,10);
const display=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'UTC'})
export function persianDate(value:unknown){
 const text=String(value??'')
 return /^[12]\d{3}-\d{2}-\d{2}$/.test(text)&&Number.isFinite(Date.parse(text))&&+text.slice(0,4)>1600?display.format(Date.parse(text)):text
}
export function CalendarInput(props:InputHTMLAttributes<HTMLInputElement>){
 return props.type==='date'?<PersianField {...props}/>:<input {...props}/>
}
export function PersianField(props:InputHTMLAttributes<HTMLInputElement>){
 const [value,set]=useState(String(props.defaultValue??'')),[start,jump]=useState(()=>first(Date.now()));
 const current=String(props.value??value);
 const ref=useRef<HTMLInputElement>(null),modal=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const form=ref.current?.form
  const reset=()=>queueMicrotask(()=>set(ref.current?.value||''))
  form?.addEventListener('reset',reset)
  return ()=>form?.removeEventListener('reset',reset)
 },[])
 function shift(n:number){
  let d=start
  for(let i=0;i<Math.abs(n);i++)d=first(d+(n<0?-1:32)*day)
  jump(d)
 }
 const offset=(new Date(start).getUTCDay()+1)%7;
 const end=first(start+32*day);
 const disabled=(d:string)=>!!(props.min&&d<String(props.min)||props.max&&d>String(props.max));
 function pick(d:string){
  const el=ref.current!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(el,d);
  el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
  set(d);modal.current?.close();
 }
 return <span className="solar-field relative block min-w-0">
 <button type="button" aria-label={props["aria-label"]} disabled={props.disabled||props.readOnly} aria-haspopup="dialog" className="solar-launch flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm w-full dark:border-slate-700" onClick={()=>{jump(first(Date.parse(current||today())));modal.current?.showModal()}}><CalendarDays className="brand-text" size={17}/>{current?fmt.format(Date.parse(current)):'انتخاب تاریخ شمسی'}</button>
 <input {...props} ref={ref} type="date" tabIndex={-1} aria-hidden="true" className="solar-iso" onInvalid={e=>{props.onInvalid?.(e);if(e.currentTarget.form?.querySelector(':invalid')===e.currentTarget&&!modal.current?.open)modal.current?.showModal()}} onChange={e=>{set(e.target.value);props.onChange?.(e)}}/>
 <dialog onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();modal.current?.close()}}} ref={modal} dir="rtl" aria-label="تقویم شمسی" className="fixed inset-0 m-auto w-[min(94vw,340px)] rounded-3xl bg-white p-4 text-slate-800 shadow-xl backdrop:bg-slate-950/45 dark:bg-slate-900 dark:text-slate-100" onClick={e=>{e.stopPropagation();if(e.target===modal.current)modal.current.close()}}>
 <span className="flex items-center justify-between mb-3"><button type="button" aria-label="ماه قبل" onClick={()=>jump(first(start-day))}><ChevronRight/></button><button type="button" aria-label="سال قبل" onClick={()=>shift(-12)}>«</button><b>{month.format(start)}</b><button type="button" aria-label="سال بعد" onClick={()=>shift(12)}>»</button><button type="button" aria-label="ماه بعد" onClick={()=>jump(end)}><ChevronLeft/></button><button type="button" aria-label="بستن تقویم" onClick={()=>modal.current?.close()}><X size={18}/></button></span>
 <span className="grid grid-cols-7 gap-1 text-center text-sm">{['ش','ی','د','س','چ','پ','ج'].map(x=><span key={x} className="text-xs py-2 text-slate-500">{x}</span>)}
 {Array.from({length:offset},(_,i)=><span key={'gap'+i}/>)}
 {Array.from({length:Math.round((end-start)/day)},(_,i)=>{
 const d=iso(start+i*day);
 return <button key={d} type="button" disabled={disabled(d)} aria-label={fmt.format(start+i*day)} aria-pressed={current===d} className={'aspect-square rounded-xl disabled:opacity-30 '+(current===d?'brand-btn text-white':d===today()?'brand-soft':'hover:bg-indigo-500/10')} onClick={()=>pick(d)}>{(i+1).toLocaleString('fa')}</button>})}</span>
 <span className="mt-3 flex justify-between border-t pt-3"><button type="button" disabled={disabled(today())} className="brand-text disabled:opacity-40" onClick={()=>pick(today())}>امروز</button>{!props.required&&<button type="button" onClick={()=>pick('')}>پاک کردن</button>}</span>
 </dialog></span>
}
