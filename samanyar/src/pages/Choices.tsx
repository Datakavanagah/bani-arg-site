import {SectionTabsIcon} from './Interior';
import {CheckCircle2,ChevronLeft} from 'lucide-react';
export function Choices({items,value,onChange}:{items:[string,string,number?][];value:string;onChange:(v:string)=>void}){
 return <div className="inside-tabs flex flex-wrap gap-1 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-800 print:hidden">
  {items.map(([id,label,n])=><button type="button" key={id} aria-pressed={id===value} onClick={()=>onChange(id)}
    className="flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold text-slate-600 transition hover:text-indigo-600 aria-pressed:bg-white aria-pressed:text-indigo-700 aria-pressed:shadow-sm dark:text-slate-300 dark:aria-pressed:bg-indigo-600 dark:aria-pressed:text-white">
    <SectionTabsIcon label={label}/>{label}{n!=null&&<span className="rounded-lg bg-indigo-500/10 px-2 py-0.5 tabular-nums">{n.toLocaleString('fa')}</span>}
  </button>)}
 </div>
}
export function Steps({steps,step}:{steps:string[];step:number}){
 return <ol className="flex flex-wrap items-center gap-2 text-xs">
 {steps.map((s,i)=><li key={i} aria-current={i===step?'step':undefined} className="flex items-center gap-1">
 {i>0&&<ChevronLeft size={14} className="text-slate-400"/>}
 <span className={'flex items-center gap-1 rounded-xl px-2 py-1.5 '+(i===step?'bg-indigo-600 text-white':i<step?'text-teal-600':'text-slate-500 dark:text-slate-300')}>
 {i<step?<CheckCircle2 size={15}/>: (i+1).toLocaleString('fa')} {s}</span></li>)}
 </ol>
}
