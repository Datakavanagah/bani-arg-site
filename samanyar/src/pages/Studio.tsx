import {useState} from 'react';
import {Link} from 'react-router-dom';
import type {FlowData} from './Flows';

type Card='projects'|'inbox'|'work'|'meetings'|'documents'|'notices';
type Brand={title:string;logo:string;accent:string};
type Desk={cards:Card[];start:string};
type Group='unit'|'author'|'priority'|'state';
type Report={form:string;group:Group;columns:number[];state:string};
type Entry<K,V>={kind:K;value:V;name:string;rev:number};
export type StudioEntry=Entry<'brand',Brand>|Entry<'desk',Desk>|Entry<'report',Report>;
type Post=(url:string,data:object)=>Promise<boolean>;
const card='rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-900';
const field='rounded-xl border border-slate-300 p-2 min-w-0 max-w-full dark:bg-slate-900';
const button='brand-btn rounded-xl px-4 py-2 text-white';
const titles={projects:'پروژه‌ها',inbox:'کارتابل',work:'کارهای باز من',meetings:'جلسات امروز',documents:'اسناد',notices:'اعلان‌های نخوانده'};
const starts:Record<string,string>={desk:'میز کار',ceo:'مدیرعامل',projects:'پروژه‌ها',meetings:'جلسات',inbox:'کارتابل',connect:'ارتباطات'};
const keys=Object.keys(titles) as Card[];
export function dashboard(entries:StudioEntry[],sections:string[]){
 const brand=entries.find(x=>x.kind==='brand'),desk=entries.find(x=>x.kind==='desk');
 const allowed=(k:string)=>sections.includes(k)||['desk','connect','notices'].includes(k);
 const choices=keys.filter(k=>allowed(k==='work'?'meetings':k));
 const start=desk&&allowed(desk.value.start)?desk.value.start:allowed('ceo')?'ceo':'desk';
 return {brand,desk,choices,start,allowed,cards:desk?.value.cards.filter(k=>choices.includes(k))??[]};
}
type Layout=ReturnType<typeof dashboard>;
export function Tiles({layout,counts}:{layout:Layout;counts:Record<Card,number>}){
 if(!layout.cards.length)return null;
 return <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{layout.cards.map(k=><Link className={card+' flex items-center justify-between gap-2'} key={k} to={k==='work'?'/meetings#mine':k==='notices'?'/desk?alerts=1':'/'+k}>{titles[k]}<b className="brand-text text-2xl">{counts[k].toLocaleString('fa')}</b></Link>)}</div>
}
export function Studio({layout,admin,post}:{layout:Layout;admin:boolean;post:Post}){
 const [cards,order]=useState(layout.cards),[start,pick]=useState(layout.start),[error,fail]=useState('');
 const [brand,set]=useState<Brand>(layout.brand?.value??{title:'',logo:'',accent:'indigo'});
 async function image(file?:File){
  if(!file)return;
  try{
   if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>3000000)throw Error();
   const bmp=await createImageBitmap(file),c=document.createElement('canvas');c.width=c.height=64;
   const scale=64/Math.max(bmp.width,bmp.height);
   c.getContext('2d')!.drawImage(bmp,(64-bmp.width*scale)/2,(64-bmp.height*scale)/2,bmp.width*scale,bmp.height*scale);
   bmp.close();const logo=c.toDataURL();if(logo.length>12000)throw Error();
   set(b=>({...b,logo}));fail('');
  }catch{fail('یک لوگوی ساده PNG یا JPEG زیر ۳ مگابایت انتخاب کنید.')}
 }
 return <>
 {admin&&<details className={card}><summary className="cursor-pointer font-bold">هویت بصری سازمان</summary>
 <div className="mt-4 grid gap-3"><input className={field} maxLength={70} placeholder="عنوان نمایشی سازمان" value={brand.title} onChange={e=>set({...brand,title:e.target.value})}/>
 <label>رنگ پیش‌فرض حساب‌ها <select className={field} value={brand.accent} onChange={e=>set({...brand,accent:e.target.value})}>{Object.entries({indigo:'نیلی',rose:'رز',amber:'کهربایی',teal:'فیروزه‌ای',emerald:'زمردی'}).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <input aria-label="لوگوی سازمان" className={field} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>image(e.target.files?.[0])}/>
 {brand.logo&&<button onClick={()=>set({...brand,logo:''})}><img width="48" src={brand.logo} alt="نشان"/>حذف نشان</button>}{error}
 <button className={button} onClick={()=>post('studio',{kind:'brand',rev:layout.brand?.rev,value:brand})}>ذخیره هویت سازمان</button></div></details>}
 <h2 className="font-bold">فضای کار من</h2>
 <details className={card}><summary className="cursor-pointer font-bold">چیدمان میز کار و صفحه ورود</summary>
 <div className="mt-4 grid gap-3">
 <label>بعد از ورود <select className={field} value={start} onChange={e=>pick(e.target.value)}>{Object.entries(starts).filter(([k])=>layout.allowed(k)).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <div className="flex flex-wrap gap-2">{layout.choices.map(k=><button key={k} aria-pressed={cards.includes(k)} className={cards.includes(k)?button:field} onClick={()=>order(cards.includes(k)?cards.filter(x=>x!==k):[...cards,k])}>{titles[k]}</button>)}</div>
 {cards.map((k,i)=><div key={k} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',k)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const x=e.dataTransfer.getData('text/plain') as Card;if(cards.includes(x)){const a=cards.filter(v=>v!==x);a.splice(i,0,x);order(a)}}} className="brand-soft flex justify-between rounded-xl p-3"><span>⠿ {titles[k]}</span><button disabled={!i} onClick={()=>{const a=cards.slice();a.splice(i-1,0,...a.splice(i,1));order(a)}}>↑ بالاتر</button></div>)}
 <button className={button} onClick={()=>post('studio',{kind:'desk',rev:layout.desk?.rev,value:{cards,start}})}>ذخیره چیدمان</button></div></details>
</>
}
const groups={unit:'واحد',author:'ثبت‌کننده',priority:'اولویت',state:'وضعیت'};
const states:Record<string,string>={waiting:'در گردش',approved:'تأیید نهایی',returned:'اصلاح',withdrawn:'انصراف',rejected:'رد شده'};
const empty:Report={form:'',columns:[],state:'',group:'unit'};
export function FormReport({entries,flows,post}:{entries:StudioEntry[];flows?:FlowData;post:Post}){
 const [r,set]=useState(empty),[name,rename]=useState('');
 const saved=entries.filter(x=>x.kind==='report'),old=saved.find(x=>x.name===name.trim());
 const rows=flows?.cases??[];
 const forms=[...new Set([...rows.map(x=>x.name),...(flows?.forms.map(x=>x.name)??[])])];
 const filtered=rows.filter(x=>x.name===r.form&&(!r.state||x.state===r.state));
 const fields=flows?.forms.find(f=>f.name===r.form)?.fields??rows.find(x=>x.name===r.form)?.fields??[];
 const results=filtered.filter(x=>x.fields.length===fields.length&&x.fields.every((f,i)=>f.label===fields[i].label&&f.type===fields[i].type));
 const group=new Map<string,number>();
 const table=[['شماره','عنوان',groups[r.group],...r.columns.map(i=>fields[i]?.label??'—')],...results.map(x=>{
  const label=r.group==='state'?states[x.state]??x.state:x[r.group];
  group.set(label,(group.get(label)??0)+1);
  return [x.number,x.title,label,...r.columns.map(i=>x.answers[i]??'')];
 })];
 function csv(){
  const url=URL.createObjectURL(new Blob(['\ufeff',table.map(row=>row.map(v=>'"'+String(v).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='forms.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 return <section className={card+" rp-forms"}><h2 className="font-bold">گزارش پاسخ‌های فرم</h2>
 {!forms.length&&<p className="mt-3">هنوز فرمی برای گزارش‌گیری در دسترس نیست.</p>}
 <div className="mt-4 grid gap-3"><div className="flex flex-wrap gap-2">{saved.map(x=><button key={x.name} className="brand-soft rounded-lg p-2" onClick={()=>{set(x.value);rename(x.name)}}>{x.name}</button>)}</div>
 <div className="grid gap-2 sm:grid-cols-3"><select className={field} aria-label="فرم گزارش" value={r.form} onChange={e=>set({...empty,form:e.target.value})}><option value="">انتخاب فرم</option>{forms.map(f=><option key={f}>{f}</option>)}</select>
 <select aria-label="گروه گزارش" className={field} value={r.group} onChange={e=>set({...r,group:e.target.value as Group})}>{Object.entries(groups).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
 <select aria-label="وضعیت گزارش" className={field} value={r.state} onChange={e=>set({...r,state:e.target.value})}><option value="">همه وضعیت‌ها</option>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
 {r.form&&<><div className="flex flex-wrap gap-3">{fields.map((f,i)=><label key={i}><input type="checkbox" checked={r.columns.includes(i)} onChange={()=>set({...r,columns:r.columns.includes(i)?r.columns.filter(c=>c!==i):[...r.columns,i]})}/> {f.label}</label>)}</div>
 <p>{results.length} پاسخ قابل مشاهده · {filtered.length-results.length} پاسخ با ساختار متفاوت کنار گذاشته شد</p>
 {[...group].map(([label,n])=><div key={label} className="grid grid-cols-3 items-center gap-2"><span>{label}</span><progress className="w-full" max={results.length} value={n}/>{n.toLocaleString('fa')}</div>)}
 <div className="max-h-72 overflow-auto print:max-h-none print:overflow-visible"><table className="w-full text-right">{table.map((row,i)=><tbody key={i}><tr>{row.map((v,j)=><td key={j} className="border-b p-2">{v}</td>)}</tr></tbody>)}</table></div>
 <div className="flex flex-wrap gap-2 print:hidden"><button disabled={!results.length} className={field} onClick={csv}>خروجی CSV</button><input maxLength={50} placeholder="نام گزارش پاسخ‌ها" className={field} value={name} onChange={e=>rename(e.target.value)}/>
 <button className={button} disabled={!name.trim()} onClick={()=>post('studio',{kind:'report',name:name.trim(),rev:old?.rev,value:r})}>{old?'به‌روزرسانی گزارش':'ذخیره گزارش'}</button>
 {old&&<button onClick={async()=>{if(await post('studio',{kind:'report',name:old.name,rev:old.rev,value:null}))rename('')}}>حذف گزارش</button>}</div></>}
 </div></section>
}
