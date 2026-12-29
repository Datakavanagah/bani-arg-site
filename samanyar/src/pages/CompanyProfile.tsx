import {Building2,MapPin,Save} from 'lucide-react';
import {useState} from 'react';
const fields=[
 ['name','نام رسمی شرکت',100],['manager','مدیرعامل',100],['national','شناسه ملی',11],['registration','شماره ثبت',40],['economic','کد اقتصادی',24],['postal','کد پستی',10],['phone','تلفن شرکت',30],['email','ایمیل سازمانی',150],['website','وب‌سایت',200]
] as const;
export type Company={rev:number;address?:string}&Partial<Record<typeof fields[number][0],string>>;
const field='mt-1 w-full min-w-0 rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-950';
export function CompanyProfile({company,name,post}:{company:Company;name:string;post:(url:string,data:object)=>Promise<boolean>}){
 const [saving,busy]=useState(false),[message,say]=useState('');
 return <details className="rounded-2xl border border-slate-200 p-4 text-sm dark:border-slate-700">
 <summary className="flex items-center gap-3 cursor-pointer"><span className="brand-soft rounded-xl p-3"><Building2 size={20}/></span><span><b>اطلاعات شرکت</b><small className="block mt-1 text-slate-500">مشخصات ثبتی، نشانی و راه‌های ارتباطی</small></span></summary>
 <form key={company.rev+'-'+name} className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={async e=>{
  e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));busy(true);
  try{const ok=await post('organization',{...data,action:'company',rev:company.rev,previousName:name});say(ok?'اطلاعات شرکت ذخیره شد.':'ذخیره انجام نشد. اطلاعات و آخرین نسخه را بررسی کنید.')}finally{busy(false)}
 }}>
 {fields.map(([id,label,max])=><label key={id} className="min-w-0">{label}
 <input name={id} required={id==='name'} className={field} maxLength={max} defaultValue={id==='name'?name:company[id]??''}
 type={id==='email'?'email':id==='website'?'url':'text'} dir={['name','manager'].includes(id)?'rtl':'ltr'}
 pattern={id==='national'?'[0-9۰-۹٠-٩]{11}':id==='postal'?'[0-9۰-۹٠-٩]{10}':undefined}
 placeholder={id==='website'?'https://example.com':id==='national'?'۱۱ رقم':id==='postal'?'۱۰ رقم':''}/></label>)}
 <label className="sm:col-span-2"><MapPin className="inline" size={16}/> نشانی شرکت<textarea name="address" className={field} defaultValue={company.address} maxLength={450}/></label>
 <div className="sm:col-span-2 text-xs leading-6 text-slate-500">نام رسمی در سامانه به‌روزرسانی می‌شود. عنوان نمایشی و لوگو در «هویت بصری سازمان» تنظیم می‌شوند. نام مدیرعامل در این فرم دسترسی کاربری ایجاد نمی‌کند.</div>
 <button className="brand-btn rounded-xl p-3 text-white" disabled={saving}><Save size={16} className="inline"/> ذخیره اطلاعات شرکت</button><span role="status">{message}</span>
 </form></details>
}
