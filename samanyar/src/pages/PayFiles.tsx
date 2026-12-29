import {apiBase} from '../environment';
import {useState} from 'react';
import {extras,generatePair,labels,parseTemplate} from '../payFiles.mjs';
type Template=ReturnType<typeof parseTemplate>;
type Layout={signature:string;mapping:string[]};
type Employee={party:string;national?:string;insurance?:string;blocked?:boolean;gross:number;insured:number;tax:number;premium:number};
type Batch={staff:Employee[];layouts:Record<string,Layout[]>};
const field='w-full min-w-0 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-2';
const btn='bg-indigo-500 text-white rounded-xl py-2 px-4 disabled:opacity-50';
const money=(n:number)=>n.toLocaleString('fa-IR');
export function PayFiles({account,period}:{account:string;period:string}){
 const [kind,choose]=useState('tax'),[delimiter,separator]=useState(','),[unit,units]=useState(10);
 const [batch,set]=useState<Batch>(),[templates,load]=useState<(Template|undefined)[]>([]),[layouts,map]=useState<Layout[]>([]);
 const [amounts,adjust]=useState<Record<string,string>>({});
 const [notice,show]=useState(''),[busy,lock]=useState(false),[confirmed,confirm]=useState(false);
 const tax=kind==='tax',roles=tax?['WP','WH']:['DSKKAR','DSKWOR'];
 const staff=batch?.staff??[];
 const total=(key:'gross'|'insured'|'tax'|'premium')=>money(staff.reduce((n,r)=>n+(r[key]??0),0)*unit);
 async function api(path:string,data?:object){
   const response=await fetch(apiBase+'pay-files/'+path,{method:data?'POST':'GET',headers:{'X-Account':account,'X-Samanyar':'projects','Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,cache:'no-store'});
   if(!response.ok){
     if([401,403].includes(response.status))set(undefined);
     throw Error(response.status===409?'شناسه تکراری است.':response.status===400?'کد ملی، شماره بیمه یا قالب را بررسی کنید.':'دریافت اطلاعات مجاز ممکن نشد. صفحه را تازه کنید.');
   }
   if(response.status!==204)return response.json();
 }
 async function run(fn:()=>Promise<void>){
   lock(true);show('');
   try{await fn()}catch(e){show(e instanceof Error?e.message:'خطای پردازش فایل')}finally{lock(false)}
 }
 function reset(){adjust({});load([]);map([]);confirm(false);show('')}
 async function read(file:File|undefined,i:number){
   const t=[...templates],l=[...layouts];
   t[i]=undefined;load(t);confirm(false);
   if(!file)return;
   if(file.size>8000000)throw Error('حداکثر حجم هر فایل ۸ مگابایت است.');
   const parsed=parseTemplate(await file.arrayBuffer(),roles[i],delimiter);
   const saved=batch?.layouts[kind]?.[i];
   l[i]=saved?.signature===parsed.signature?saved:{signature:parsed.signature,mapping:parsed.columns.map(()=>'')};
   map(l);const next=[...t];next[i]=parsed;load(next);
 }
 const ready=!!templates[0]&&!!templates[1];
 const extraKeys=Object.keys(extras).filter(k=>layouts.some(l=>l?.mapping.includes(k)));
 function renderPair(){
   const rows=staff.map((s,i)=>({...s,...Object.fromEntries(extraKeys.map(k=>[k,amounts[i+k]?Number(amounts[i+k]):null]))}));
   return generatePair(templates,layouts,rows,period,unit)
 }
 async function download(index:number){
   const current=await api(period);
   if(JSON.stringify(current.staff)!==JSON.stringify(staff)){set(current);adjust({});confirm(false);throw Error('فهرست تغییر کرده است. دوباره کنترل کنید.')}
   const f=renderPair()[index];
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([f.data],{type:'application/octet-stream'}));a.download=f.name;a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 return <details className="print:hidden space-y-4 rounded-xl border border-slate-300/50 p-4 text-xs leading-6">
  <summary className="font-bold text-indigo-500 cursor-pointer">خروجی مالیات حقوق و لیست بیمه</summary>
  {!period?<p>ابتدا از فهرست بالا یک دوره ۱۴۰۵ انتخاب کنید.</p>:<fieldset disabled={busy} className="space-y-4 min-w-0">
   <div className="flex flex-wrap gap-2">
    <select aria-label="نوع فایل" className={field+' max-w-56'} value={kind} onChange={e=>{choose(e.target.value);reset();units(10)}}>
     <option value="tax">مالیات حقوق · WP و WH</option><option value="sso">تأمین اجتماعی · DBF</option>
    </select>
    <button className={btn} onClick={()=>run(async()=>{reset();set(undefined);set(await api(period))})}>دریافت فیش‌های {period}</button>
   </div>
   {batch&&<>
    <details><summary className="cursor-pointer">شناسه‌های کارکنان · {money(staff.length)} نفر</summary>
     <p>کد ملی ۱۰ رقمی و شماره بیمه ۸ تا ۱۰ رقمی را یک بار برای هر کد پرسنلی ثبت کنید.</p>
     {staff.map(s=><form key={s.party+s.national+s.insurance} className="grid gap-2 sm:grid-cols-4 my-2" onSubmit={e=>{
       e.preventDefault();const d=new FormData(e.currentTarget);run(async()=>{
         await api('identity',{party:s.party,national:d.get('national'),insurance:d.get('insurance')});set(await api(period));confirm(false);show('شناسه‌ها ذخیره شدند.');
       })
     }}><span>{s.party} {s.blocked?'· فیش باز یا ناقص':''}</span>
      <input className={field} required name="national" aria-label="کد ملی" placeholder="کد ملی" defaultValue={s.national} dir="ltr"/>
      <input className={field} name="insurance" aria-label="شماره بیمه" placeholder="شماره بیمه" defaultValue={s.insurance??''} dir="ltr"/>
      <button className={btn}>ذخیره شناسه</button></form>)}
    </details>
    <p>قالب جاری و بدون سرستون با ردیف هر کارمند را انتخاب کنید. فایل‌ها روی همین دستگاه پردازش می‌شوند. نام‌ها، مشخصات کارگاه و ستون‌های حفظ‌شده باید از قبل برای این دوره صحیح باشند.</p>
    {tax&&<div className="flex flex-wrap gap-2">
      <label>جداکننده<select className={field} value={delimiter} onChange={e=>{separator(e.target.value);reset()}}>
       {[[',','ویرگول'],[';','نقطه‌ویرگول'],['|','خط عمودی'],['\t','تب'],['#','هشتگ']].map(([v,n])=><option key={v} value={v}>{n}</option>)}
      </select></label>
      <label>واحد قالب<select className={field} value={unit} onChange={e=>{units(+e.target.value);confirm(false)}}><option value={10}>ریال</option><option value={1}>تومان</option></select></label>
    </div>}
    <div key={kind+delimiter} className="grid gap-3 md:grid-cols-2">{roles.map((role,i)=><section key={role} className="min-w-0">
     <label>{role} · {tax?'TXT':'DBF'}<input type="file" className={field} accept={tax?'.txt':'.dbf'} onChange={e=>{const f=e.target.files?.[0];run(()=>read(f,i))}}/></label>
     {templates[i]&&<details open><summary>{templates[i]!.columns.length} ستون · {templates[i]!.cells.length} ردیف</summary>
      <div className="max-h-72 overflow-auto space-y-1">
       {templates[i]!.columns.map((col,j)=><label key={j} className="grid grid-cols-3 items-center gap-2">
        <span dir="ltr">{tax?'#':''}{col}</span>
        <select className={field+' col-span-2'} value={layouts[i].mapping[j]} onChange={e=>{
          const mapping=[...layouts[i].mapping];mapping[j]=e.target.value;map(layouts.map((v,x)=>x===i?{...v,mapping}:v));confirm(false)
        }}><option value="">انتخاب مقدار</option>{Object.entries(labels).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select>
       </label>)}
      </div>
     </details>}
    </section>)}</div>
    {ready&&<>
      <p>برای هر فایل کارکنان یک شناسه تطبیق تعیین کنید. {tax?'روز کارکرد، ناخالص و مالیات را مشخص کنید.':'سال و ماه هر دو فایل، کارکرد، تعداد و مبالغ مشمول و بیمه کارمند را مشخص کنید. مبالغ کارگاه از جمع فیش‌ها ساخته می‌شوند.'}</p>
      {extraKeys.length>0&&<div className="space-y-2">
        <p>مبالغ تکمیلی به تومان · فقط برای همین خروجی و بدون تغییر فیش</p>
        {staff.map((s,i)=><div key={s.party} className="grid gap-2 sm:grid-cols-3">
          <b>{s.party}</b>{extraKeys.map(k=><label key={k}>{labels[k as keyof typeof labels]}<input type="number" min={0} step={1} className={field} value={amounts[i+k]??''} onChange={e=>{adjust({...amounts,[i+k]:e.target.value});confirm(false)}}/></label>)}
        </div>)}
      </div>}
      <div className="rounded-xl bg-indigo-500/5 p-3">{money(staff.length)} نفر · {unit===10?'ریال':'تومان'} · {tax?'ناخالص '+total('gross')+' · مالیات '+total('tax'):'مشمول '+total('insured')+' · سهم کارکنان '+total('premium')}</div>
      <button className={btn} onClick={()=>run(async()=>{renderPair();await api('layout',{kind,layout:layouts});set(await api(period));show('ساختار بررسی و تنظیمات ستون‌ها ذخیره شد. پذیرش نهایی را در سامانه مقصد کنترل کنید.')})}>کنترل و ذخیره قالب</button>
      <label className="block"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> ترتیب ستون‌ها، واحد، مبالغ و اطلاعات باقی‌مانده از قالب را با نسخه جاری سامانه تطبیق دادم.</label>
      <div className="flex gap-2">{roles.map((r,i)=><button key={r} className={btn} disabled={!confirmed} onClick={()=>run(()=>download(i))}>دانلود {r}</button>)}</div>
    </>}
   </>}
  </fieldset>}
  {notice&&<p role="status" className="font-semibold">{notice}</p>}
 </details>
}
