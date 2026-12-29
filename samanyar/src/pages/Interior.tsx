import {useState,type ReactNode} from 'react'
import {CalendarDays,AlarmClock,UserRound,FileCheck2,PackageOpen,Warehouse,History,Search,ShieldCheck,Users,UserRoundX,Mail,Send,ChartNoAxesCombined,FilePenLine,Network,Layers3,SlidersHorizontal,ClipboardList,KeyRound,BookOpen,Inbox} from 'lucide-react'
import './interior.css'

const icons={CalendarDays,AlarmClock,UserRound,FileCheck2,PackageOpen,Warehouse,History,ShieldCheck,Users,UserRoundX,Mail,Send,ChartNoAxesCombined,FilePenLine,Network,Layers3,SlidersHorizontal,ClipboardList,KeyRound,BookOpen,Inbox}
export function SectionTabsIcon({label}:{label:string}){
 const options:[RegExp,keyof typeof icons][]=[
 [/جلس|تقویم/,'CalendarDays'],[/مصوب|امضا/,'FileCheck2'],[/انقضا|منقضی|شیفت/,'AlarmClock'],[/عضا|کاربران/,'Users'],[/نقش|مجوز/,'ShieldCheck'],[/تاریخچه|سوابق|گردش/,'History'],[/ثبت|ایجاد|پیش‌نویس/,'FilePenLine'],[/اموال|موجودی/,'Warehouse'],[/چارت|درخت/,'Network'],[/گزارش|عملکرد/,'ChartNoAxesCombined'],[/من|مشخصات|جانشین/,'UserRound'],[/دریافتی/,'Inbox'],[/ارسالی/,'Send'],[/وظایف|درخواست/,'ClipboardList']]
 const Icon=icons[options.find(([pattern])=>pattern.test(label))?.[1]??'Layers3']
 return <Icon size={16} aria-hidden="true"/>
}
export function Metrics({items}:{items:[keyof typeof icons,string,ReactNode,(()=>void)?][]}){
 return <div className="work-metrics">{items.map(([name,label,value,act])=>{
 const Icon=icons[name],content=<><span className="metric-icon"><Icon size={22}/></span><span className="min-w-0"><span className="block text-xs leading-6 opacity-75">{label}</span><b className="block truncate text-lg">{typeof value==='number'?value.toLocaleString('fa-IR'):value}</b></span></>
 return act?<button type="button" className="metric-item" key={label} onClick={act}>{content}</button>:<div key={label} className="metric-item">{content}</div>
 })}</div>
}
export function Find({value,onChange,label}:{value:string;onChange:(s:string)=>void;label:string}){
 return <label className="inside-find"><Search size={17}/><input aria-label={label} placeholder={label} value={value} onChange={e=>onChange(e.target.value)}/>{value&&<button type="button" className="brand-text text-xs" onClick={()=>onChange('')}>پاک کردن</button>}</label>
}
export function GuideIndex({children}:{children:(q:string)=>ReactNode}){
 const [q,set]=useState('')
 return <><Find label="جست‌وجو در راهنمای بخش‌ها" value={q} onChange={set}/><div className="guide-index grid gap-4 md:grid-cols-2">{children(q.trim())}</div></>
}

export function EmptyPanel({icon,title,detail,action,run}:{icon:keyof typeof icons;title:string;detail:string;action?:string;run?:()=>void}){
 const Icon=icons[icon]
 return <section className="work-empty">
  <span aria-hidden="true"><Icon size={28}/></span>
  <div><h3>{title}</h3><p>{detail}</p></div>
  {action&&run&&<button type="button" className="brand-btn" onClick={run}>{action} ←</button>}
 </section>
}
