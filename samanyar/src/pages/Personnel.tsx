import {Metrics} from './Interior';
import {persianDate,CalendarInput} from './PersianField';
import {Drawer} from '../components/ui/Drawer';
import {apiBase} from '../environment';
import {Module} from './Module';
import {Choices} from './Choices';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
type Punch={start:string;entry:string;exit:string};
import {Talent} from './Talent';
type Person={employment:Doc[];plans?:(Punch&{label:string;rate:number})[];balances?:{year:string;quota?:number;used:number;pending:number}[];punches?:Punch[];id:string;unit:string;position:string;fullName:string;profile?:{code:string;start:string;shift:number;version:number;contract:string};records:{id:string;state:string;number:string;kind:number;start:string;end:string;days:string[];minutes:number;extra:number;night?:number;imported?:boolean}[]};
const box='rounded-2xl bg-white border border-slate-200 p-5 dark:bg-slate-900 dark:border-slate-700 space-y-4';
const field='rounded-xl border border-slate-300 p-2 w-full min-w-0 bg-transparent';
const btn='rounded-xl brand-btn text-white px-4 py-2';
const statuses:Record<string,string>={approved:'تأیید شده',waiting:'در انتظار بررسی',rejected:'رد شده',returned:'برگشتی',withdrawn:'انصراف'};
export function Personnel({user,post}:{user:{id:string;rights:string[]};post:(url:string,b:object)=>Promise<boolean>}){
 const [data,set]=useState<{list:Person[];types:string[];admin:boolean}>(),[id,select]=useState(user.id),[kind,choose]=useState(0),[error,fail]=useState(false);
 const load=async()=>{try{const r=await fetch(apiBase+'hr',{headers:{'X-Account':user.id}});if(!r.ok)throw Error();set(await r.json());fail(false)}catch{fail(true)}};
 useEffect(()=>{void load()},[user]);
 const [requestStart,changeStart]=useState('');
 const [fileOpen,showFile]=useState(false);
 const [pane,go]=useState('profile');
 const m=data?.list.find(p=>p.id===id);
 if(error)return <button onClick={load}>دریافت مجدد پرونده</button>;
 if(!m||!data)return <p>در حال دریافت پرونده…</p>;
 const p=m.profile; const active=!p&&['shift','jobs','request'].includes(pane)||pane==='request'&&id!==user.id?'profile':pane;
 return <main className="mx-auto max-w-4xl text-sm space-y-4">
 <Module area="hr" kicker="منابع انسانی" title={m.fullName||m.id} hint={m.unit+' · '+(m.position||'پرونده پرسنلی')}/><section className={box}>
 {data.admin&&<select className={field} aria-label="انتخاب پرسنل" value={id} onChange={e=>{changeStart("");select(e.target.value);go('profile')}}>{data.list.map(v=><option key={v.id} value={v.id}>{v.fullName||v.id} · {v.unit}</option>)}</select>}

 <button className="brand-soft rounded-xl px-4 py-2" onClick={()=>showFile(true)}>مشاهده خلاصه پرونده پرسنلی</button>
 <Drawer open={fileOpen} title={m.fullName||m.id} subtitle={[m.unit,m.position].filter(Boolean).join(' · ')} onClose={()=>showFile(false)}>
   <div className="space-y-5 text-sm">
     {p?<section className="brand-soft space-y-2 rounded-2xl p-4"><b>شماره پرسنلی · {p.code}</b><p>{p.contract} · از {new Date(p.start).toLocaleDateString('fa-IR')}</p><p>شیفت · {p.shift.toLocaleString('fa-IR')} دقیقه</p></section>:<p>پرونده هنوز ثبت نشده است.</p>}
     {([['profile',data.admin?'مشخصات و تنظیم پرونده':'مشخصات'],['jobs','قراردادها و احکام'],['shift','شیفت و مرخصی'],['records','سوابق کارکرد'],['talent','رشد و عملکرد']] as const).filter(([k])=>p||!['jobs','shift'].includes(k)).map(([k,label])=><button key={k} className="flex w-full justify-between rounded-xl border p-3 brand-card-hover" onClick={()=>{go(k);showFile(false)}}>{label}<span className="brand-text">مشاهده ←</span></button>)}
     {m.records.slice(0,5).map(r=><p key={r.id} className="border-b pb-2">{data.types[r.kind]} · {persianDate(r.start)} · {r.number}</p>)}
   </div>
 </Drawer>
 <Metrics items={[[ 'UserRound','شماره پرسنلی',p?.code||'ثبت نشده'],['FileCheck2','نوع قرارداد',p?.contract||'ثبت نشده'],['History','سوابق کارکرد',m.records.length,()=>go('records')]]}/>
 <Choices value={active} onChange={go} items={[['profile','مشخصات'],...(p&&id===user.id&&user.rights.includes('inbox.create')?[['request','ثبت کارکرد و درخواست'] as [string,string]]:[]),...(p?[['shift','شیفت و مرخصی'],['jobs','قراردادها و احکام']] as [string,string][]:[]),['records','سوابق',m.records.length],['talent','رشد و عملکرد']]}/>
 <div hidden={active!=='profile'}>
 {p&&<p>{p.code} · {p.contract} · شروع {new Date(p.start).toLocaleDateString('fa-IR')} · شیفت {p.shift} دقیقه</p>}
 {data.admin?<details key={id+p?.version} open={!p}><summary className="cursor-pointer text-indigo-500">تنظیم پرونده</summary>
 <form className="grid gap-3 sm:grid-cols-2 mt-4" onSubmit={async e=>{e.preventDefault();const d=new FormData(e.currentTarget);if(await post('hr',{action:'profile',member:id,...Object.fromEntries(d),shift:Number(d.get('shift')),version:p?.version??0}))await load()}}>
 <label>کد پرسنلی ثابت<input className={field} required name="code" maxLength={40} pattern="[a-zA-Z0-9_\-]{1,40}" title="حروف لاتین، عدد، خط تیره یا زیرخط" defaultValue={p?.code} readOnly={!!p}/></label>
 <label>تاریخ شروع ثابت<CalendarInput className={field} type="date" name="start" required defaultValue={p?.start} readOnly={!!p}/></label>
 <label>نوع قرارداد<input className={field} name="contract" maxLength={80} pattern=".*\S.*" defaultValue={p?.contract} required/></label>
 <label>مدت شیفت به دقیقه<input className={field} type="number" min="1" max="1440" name="shift" defaultValue={p?.shift??480} required/></label>
 <button className={btn}>ذخیره پرونده</button></form></details>:!p&&<p>پرونده شما هنوز توسط مدیرعامل ثبت نشده است.</p>}
 </div></section><div hidden={active!=="talent"}><Talent key={id} actor={user.id} member={id} post={post} version={data}/>{data.admin&&<Analysis list={data.list}/>}</div>
 <div hidden={active!=="jobs"}> {p&&<Jobs key={id} {...{m,post,load}} admin={data.admin}/>}</div><div hidden={active!=="shift"}>{p&&<section key={id} className={box}>
 <h2 className="font-bold">شیفت‌ها و مانده مرخصی</h2>
 {m.plans?.map(s=><p key={s.start}>{s.label} · از {persianDate(s.start)} · {s.entry} تا {s.exit} · شب‌کاری {s.rate}٪</p>)}
 {m.balances?.map(a=><p key={a.year}>{a.year} · مصرف {a.used} · در انتظار {a.pending} · مانده آزاد {a.quota==null?'بدون سقف تعیین‌شده':a.quota-a.used-a.pending+' دقیقه'}</p>)}
 {data.admin&&<>
 <details><summary>تنظیم شیفت و فوق‌العاده شب</summary>
 <form className="grid gap-3 sm:grid-cols-2 mt-3" onSubmit={async e=>{e.preventDefault();const d=new FormData(e.currentTarget);if(await post('shifts',{member:id,...Object.fromEntries(d),rate:Number(d.get('rate'))}))await load()}}>
 <input name="label" placeholder="نام شیفت" className={field} required/>
 <label>تاریخ اجرا<CalendarInput name="start" type="date" min={p.start} className={field} required/></label>
 <label>شروع<input name="entry" type="time" className={field} required/></label>
 <label>پایان<input name="exit" type="time" className={field} required/></label>
 <label>درصد فوق‌العاده ۲۲ تا ۶<input className={field} type="number" step="0.01" min="0" max="300" required name="rate"/></label>
 <button className={btn}>ثبت شیفت از این تاریخ</button></form></details>
 <details><summary>سهمیه سالانه</summary>
 <form className="grid gap-2 mt-3" onSubmit={async e=>{e.preventDefault();const d=new FormData(e.currentTarget);if(await post('shifts',{action:'quota',member:id,year:d.get('year'),minutes:Number(d.get('minutes'))}))await load()}}>
 <input placeholder="سال شمسی مثل 1405" name="year" required pattern="14[0-9]{2}" className={field}/>
 <input name="minutes" required type="number" min="0" placeholder="کل سهمیه به دقیقه" className={field}/><button className={btn}>ثبت سهمیه</button></form></details>
 <details><summary>ورود تردد دستگاه برای سازمان</summary>
 <p className="my-3">فایل CSV حداکثر ۱۰۰ ردیف با سرستون و تاریخ میلادی ورود، بدون نقل قول</p>
 <a download="punches.csv" href="data:text/csv;charset=utf-8,code%2Cstart%2Centry%2Cexit%0A" className="text-indigo-500">دانلود قالب تردد</a>
 <pre dir="ltr" className="overflow-auto">code,start,entry,exit<br/>001,2026-04-04,22:00,06:00</pre>
 <input type="file" accept=".csv" className={field} onChange={async e=>{
 const file=e.target.files?.[0];e.target.value='';if(!file)return;
 const [header,...lines]=(await file.text()).trim().split(/\r?\n/);
 if(header!=='code,start,entry,exit'||lines.some(l=>l.split(',').length!==4)){alert('قالب فایل درست نیست');return}
 const rows=lines.map(l=>{const [code,start,entry,exit]=l.split(',').map(x=>x.trim());return {code,start,entry,exit}});
 if(confirm('ورود '+rows.length+' ردیف تردد؟')&&await post('punches',{rows}))await load()
 }}/></details></>}
 {id===user.id&&m.punches?.map(a=><div key={a.start+a.entry+a.exit}>تردد دستگاه · {persianDate(a.start)} · {a.entry} تا {a.exit} <button className={btn} onClick={async()=>{if(await post('hr',{...a,end:a.start,kind:0,note:'تردد دستگاه'}))await load()}}>ارسال به مدیر</button></div>)}
 </section>}</div><div hidden={active!=="request"}>
 {p&&id===user.id&&user.rights.includes('inbox.create')&&<section className={box}>
 <h2 className="font-bold">ثبت کارکرد و درخواست</h2>
 <select className={field} aria-label="نوع کارکرد" value={kind} onChange={e=>{changeStart("");choose(+e.target.value)}}>{data.types.map((v,i)=><option key={v} value={i}>{v}</option>)}</select>
 <form key={kind} className="grid gap-3 sm:grid-cols-2" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget,d=new FormData(form);if(await post('hr',{...Object.fromEntries(d),kind,end:d.get(kind&&kind!==4?'end':'start')})){form.reset();changeStart('');await load()}}}>
 <label>{kind?'شروع':'روز حضور'}<CalendarInput type="date" min={p.start} name="start" onChange={e=>changeStart(e.target.value)} className={field} required/></label>
 {kind&&kind!==4?<label>پایان<CalendarInput type="date" min={requestStart||p.start} name="end" className={field} required/></label>:<div className="flex gap-2"><label>ورود<input name="entry" className={field} type="time" required/></label><label>خروج<input name="exit" className={field} type="time" required/></label></div>}
 <textarea name="note" className={field} required maxLength={500} placeholder={kind===3?'مقصد و هدف مأموریت':'شرح درخواست یا فعالیت'}/>
 <button className={btn}>ارسال برای تأیید</button></form></section>}</div><div hidden={active!=="records"}>
 <section className={box}><h2 className="font-bold">سوابق کارکرد</h2>
 {!m.records.length&&<p>موردی ثبت نشده است.</p>}
 {m.records.map(r=><div key={r.id} className="border-t pt-3 flex flex-wrap gap-3"><b>{data.types[r.kind]}</b>{persianDate(r.start)} تا {persianDate(r.end)} · {r.days.length} روز {r.kind===0&&<>· {r.minutes} دقیقه، اضافه‌کار {r.extra} دقیقه · شب‌کاری {r.night??0} دقیقه {r.imported&&" · دستگاه"}</>} · {statuses[r.state]} {id===user.id&&<Link className="text-indigo-500" to={'/inbox#'+r.id}>{r.number}</Link>}</div>)}</section></div>
 </main>
}

const titles:Record<string,string>={performance:'پاداش عملکرد',contract:'قرارداد',order:'حکم کارگزینی',service:'سنوات',eid:'عیدی',exit:'تسویه پایان همکاری',travel:'هزینه مأموریت'};
type Doc={kind:string;id:string;state:string;ref:string;serial:string;note:string;amount?:number;base?:number;end?:string;start?:string;debt?:number;[key:string]:any};
const labels:Record<string,string>={days:'روزهای مشمول',yearDays:'روزهای سال',wage:'آخرین مزد روزانه',minimum:'حداقل مزد روزانه سال',paid:'پرداخت قبلی خارج از سامانه',debt:'بدهی قابل کسر',leave:'بازخرید مرخصی',base:'حقوق پایه ماهانه',daily:'فوق‌العاده روزانه',hotel:'اقامت',transport:'رفت و آمد',advance:'علی‌الحساب',prior:'سنوات مصوب قبلی'};
const fa=(n:number)=>n.toLocaleString('fa-IR');
function Jobs({m,admin,post,load}:{m:Person;admin:boolean;post:(s:string,b:object)=>Promise<boolean>;load:()=>Promise<void>}){
 const [kind,pick]=useState('contract');
 const [start,changeDate]=useState('');
 const submit=async(b:object)=>{if(await post('employment',{...b,member:m.id})){await load();return true}};
 const salary=['contract','order'].includes(kind);
 const fields=salary?['base']:kind==='travel'?['daily','transport','hotel','advance']:['wage','days','yearDays','paid',...(kind==='eid'?['minimum']:kind==='exit'?['leave','debt']:[])];
 return <section className={box}><h2 className="font-bold">قراردادها، احکام و پرداخت‌ها</h2>
 {admin&&<details><summary className="text-indigo-500 cursor-pointer">ثبت سند پرسنلی</summary>
 <select className={field+' my-3'} aria-label="نوع سند پرسنلی" value={kind} onChange={e=>{changeDate("");pick(e.target.value)}}>{Object.entries(titles).filter(([v])=>v!=='performance').map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
 <form key={kind} className="grid gap-3 sm:grid-cols-2" onSubmit={async e=>{
 e.preventDefault();const form=e.currentTarget,d=new FormData(form);
 const nums=Object.fromEntries(fields.map(k=>[k,Number(d.get(k))]));
 if(await submit({...Object.fromEntries(d),...nums,kind})){form.reset();changeDate('')}}}>
 <input className={field} required name="serial" placeholder="شماره سند" maxLength={60}/>
 {salary?<label>تاریخ اجرا<CalendarInput className={field} type="date" min={m.profile?.start} onChange={e=>changeDate(e.target.value)} name="start" required/></label>:<input required className={field} name="ref" placeholder="دوره فیش مانند 1405/01" pattern="14[0-9]{2}/(0[1-9]|1[0-2])"/>}
 {['contract','exit'].includes(kind)&&<label>تاریخ پایان<CalendarInput className={field} name="end" type="date" min={start||m.profile?.start} required/></label>}
 {kind==='travel'&&<select className={field} name="mission" required><option value="">مأموریت مصوب</option>{m.records.filter(r=>r.kind===3&&r.state==='approved').map(r=><option value={r.id} key={r.id}>{r.number} · {r.days.length} روز</option>)}</select>}
 {fields.map(k=><label key={k}>{labels[k]}<input className={field} type="number" name={k} required min={k==='yearDays'?365:['base','days','wage','minimum'].includes(k)?1:0} max={k==='yearDays'?366:k==='days'?36500:undefined} defaultValue={k==='yearDays'?365:['paid','leave','debt','advance','transport','hotel'].includes(k)?0:undefined}/></label>)}
 <textarea name="note" className={field} required maxLength={400} placeholder="شرح، سمت، شرایط یا مرجع مستندات"/>
 <p>مبالغ به تومان است. {kind==='exit'?'روزهای کل سابقه را وارد کنید. سنوات مصوب قبلی خودکار کسر می‌شود. بدهی در فیش جداگانه کسر می‌شود.':kind==='eid'?'مبنای برآورد، کمتر از دو مبلغ ۶۰ مزد روزانه و ۹۰ حداقل مزد، به نسبت کارکرد است.':''}</p>
 <button className={btn}>محاسبه و ثبت پیش‌نویس</button></form></details>}
 {!m.employment.length&&<p>سندی ثبت نشده است.</p>}
 {m.employment.map(r=><details key={r.id} className="border-t pt-3 space-y-3"><summary className="cursor-pointer">{titles[r.kind]} · {r.serial} · {r.ref} · {fa(r.base??r.amount??0)} تومان · {r.state==='draft'?'پیش‌نویس':r.state==='approved'?'مصوب':'لغو شده'}</summary>
 <p>{persianDate(r.start)} {persianDate(r.end)} {r.number} · {r.note}</p>
 <div className="grid sm:grid-cols-2 gap-2">{Object.keys(labels).filter(k=>r[k]!=null).map(k=><span key={k}>{labels[k]} · {fa(r[k])}</span>)}</div>
 {admin&&r.state==='draft'&&<div className="flex gap-3"><button className={btn} onClick={()=>confirm('سند برای انتقال به فیش تصویب شود؟')&&submit({action:'approve',id:r.id})}>تصویب نهایی</button><button onClick={()=>submit({action:'cancel',id:r.id})}>لغو پیش‌نویس</button></div>}</details>)}</section>
}
function Analysis({list}:{list:Person[]}){
 const [unit,set]=useState('');
 const people=list.filter(m=>m.profile&&(!unit||m.unit===unit)),docs=people.flatMap(m=>m.employment),approved=docs.filter(d=>d.state==='approved');
 const now=Date.now(),expiring=approved.filter(d=>d.kind==='contract'&&Date.parse(d.end!)+86400000>now&&Date.parse(d.end!)<now+30*86400000);
 return <details className={box}><summary className="font-bold cursor-pointer">داشبورد تحلیلی منابع انسانی</summary>
 <select className={field} value={unit} onChange={e=>set(e.target.value)}><option value="">همه واحدها</option>{[...new Set(list.map(m=>m.unit))].map(u=><option key={u}>{u}</option>)}</select>
 <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{Object.entries({'پرونده‌ها':people.length,'قراردادهای رو به پایان در ۳۰ روز':expiring.length,'پیش‌نویس‌ها':docs.filter(d=>d.state==='draft').length,...Object.fromEntries(['service','eid','travel','exit'].map(k=>[titles[k]+' مصوب (تومان)',approved.filter(d=>d.kind===k).reduce((n,d)=>n+(d.amount??0),0)]))}).map(([k,v])=><div key={k} className="bg-indigo-500/5 rounded-xl p-3">{k}<b className="block text-lg">{fa(v)}</b></div>)}</div>
 {expiring.map(d=><p key={d.id}>{d.serial} · پایان {persianDate(d.end)}</p>)}</details>
}
