import {useState} from 'react';
import type {Member} from './Workflow';
const names:Record<string,string>={technical:'فنی',technology:'فناوری',finance:'اداری و مالی',legal:'حقوقی',commercial:'بازرگانی',projects:'پروژه‌ها',meetings:'جلسات و وظایف',inbox:'کارتابل',reports:'گزارش‌ها',assistant:'دستیار',documents:'اسناد',supply:'انبار و تدارکات',payroll:'پرسنلی و حقوق'};
const ops:Record<string,string>={read:'مشاهده',create:'ثبت',edit:'ویرایش',approve:'تأیید',cancel:'لغو',share:'اشتراک',download:'دانلود',export:'خروجی'};

const muted='text-xs leading-6 opacity-80';
export function unitLabel(name:string){
 return name==='مدیریت'?'مدیرعامل':name==='معاونت اداری و مالی'?'معاونت مالی':name;
}
export function Permissions({selected,nodes,matrix}:{selected:Member;nodes:{id:string;name:string}[];matrix:Record<string,string[]>}){
 return <div className="w-full space-y-4">
     <fieldset className="space-y-3 rounded-2xl border border-slate-400/30 p-4">
     <legend className="font-bold px-2">واحدهای مجاز برای ارتباط و اشتراک سند</legend>
     <p className={muted}>فقط اعضای فعال واحدهای انتخابی در فهرست همکاران دیده می‌شوند. برای پاسخ دوطرفه، دسترسی طرف مقابل را هم تنظیم کنید.</p>
     <div className="grid gap-3 sm:grid-cols-2">{nodes.map(n=><label key={n.id} className="rounded-xl bg-slate-400/10 p-3"><input type="checkbox" name="contactUnits" value={n.id} defaultChecked={selected.contactUnits?.includes(n.id)}/> {unitLabel(n.name)}</label>)}</div>
     </fieldset>
     <Personal key={selected.id} member={selected} matrix={matrix}/>
 </div>
}
function Personal({member,matrix}:{member:Member;matrix:Record<string,string[]>}){
 const [active,toggle]=useState(Array.isArray(member.personal));
 const [values,set]=useState(member.personal??[]);
 return <section className="rounded-2xl border border-slate-400/30 p-4 space-y-3">
 <label className="font-bold"><input type="checkbox" name="individual" checked={active} onChange={e=>toggle(e.target.checked)}/> تعیین مجوزهای فردی برای {member.fullName||member.id}</label>
 <p className={muted}>در حالت فردی، فقط مجوزهای انتخابی فعال هستند. با برداشتن این تیک، مجوزهای نقش دوباره اعمال می‌شوند. محدودیت‌های نقش پایه و مالکیت همچنان برقرار است. برای ارسال پیام، مشاهده و ثبت کارتابل و برای خرید، ثبت انبار و کارتابل لازم است.</p>
 {active&&Object.entries(matrix).map(([k,actions])=><fieldset key={k} className="flex flex-wrap gap-3 border-t border-slate-400/20 py-2">
 <legend className="font-bold px-1">{names[k]||k}</legend>
 {actions.map(a=>{const key=k+'.'+a;return <label key={key} className="text-sm"><input type="checkbox" name="personal" value={key} checked={values.includes(key)} onChange={e=>set(e.target.checked?[...new Set([...values,k+'.read',key])]:values.filter(v=>a==='read'?!v.startsWith(k+'.'):v!==key))}/> {ops[a]}</label>})}</fieldset>)}
 </section>
}
