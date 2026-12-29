import {CalendarInput} from './PersianField';
import {apiBase} from '../environment';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import type {Model,Operation} from './Office';
export type Follow={id:string;parent:string;kind:string;note:string;author:string;due:string;finished:number|null;result:string;closer:string};
const fa=(n:number)=>n.toLocaleString('fa-IR',{maximumFractionDigits:2});
const input='min-w-0 rounded-xl border border-slate-200 p-2 dark:bg-slate-900 dark:border-slate-700';
const btn='rounded-xl brand-btn px-3 py-2 text-white';
function calendar(rows:Follow[]){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Samanyar//CRM//FA'];
 for(const r of rows)lines.push('BEGIN:VEVENT','UID:'+r.id+'@samanyar.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART;VALUE=DATE:'+r.due.replaceAll('-',''),'SUMMARY:'+r.kind+' '+r.id.slice(0,8),'END:VEVENT');
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([[...lines,'END:VCALENDAR',''].join('\r\n')],{type:'text/calendar'}));
 link.download='followups.ics';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
export function CRM({model,post}:{model:Model;post:(path:string,data:object)=>Promise<boolean>}){
 const [query,search]=useState(''),[tab,show]=useState('باز'),[kind,filter]=useState('');
 const {office,user}=model;
 const [draft,setDraft]=useState<{id:string;text:string}>();
 async function generate(id:string){
   setDraft({id,text:'در حال تهیه پیش‌نویس…'});
   try{
     const r=await fetch(apiBase+'crm/draft',{method:'POST',headers:{'Content-Type':'application/json','X-Samanyar':'projects','X-Account':user.id},body:JSON.stringify({id})});
     if(!r.ok)throw Error();
     setDraft({id,text:(await r.json()).text});
   }catch{setDraft({id,text:'مدل محلی آماده نیست یا دسترسی ندارید. متن نمونه بالا قابل استفاده است.'})}
 }
 if(!office.crm)return null;
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(Date.now());
 const records=office.records.filter(r=>r.deputy==='commercial'&&['clients','opportunities','sales'].includes(r.kind));
 const map=new Map(records.map(r=>[r.id,r]));
 const match=(r:Operation)=>[r.title,r.fields.party,r.fields.ref].join(' ').includes(query.trim());
 const deals=records.filter(r=>r.kind==='opportunities'&&r.step>=0&&match(r));
 const steps=office.schemas.commercial.opportunities.steps;
 const total=deals.filter(r=>r.step<steps.length-1).reduce((a,r)=>a+Number(r.fields.amount)*Number(r.fields.percent)/100,0);
 const events=office.crm.filter(e=>map.has(e.parent)&&(!kind||kind===e.kind)&&(match(map.get(e.parent)!)||[e.note,e.result,e.author].join(' ').includes(query.trim())));
 const open=events.filter(e=>!e.finished);
 const late=open.filter(e=>e.due<today);
 const list=tab==='معوق'?late:tab==='باز'?open:events.filter(e=>e.finished);
 const kinds=['تماس','مذاکره','قرارداد','خدمات پس از فروش'];
 const writable=user.role!=='viewer';
 return <section className="space-y-4 rounded-2xl bg-white border border-slate-200 dark:bg-slate-900 dark:border-slate-700 p-4 text-xs">
  <div className="flex flex-wrap gap-3 items-center">
    <h2 className="text-base font-bold me-auto">ارتباط با مشتریان</h2>
    <input className={input} placeholder="جست‌وجوی مشتری و پیگیری" value={query} onChange={e=>search(e.target.value)}/>
    {!!open.length&&<button className="text-indigo-500" onClick={()=>calendar(open)}>تقویم پیگیری‌های باز ICS</button>}
  </div>
  <div className="grid gap-2 grid-cols-2 lg:grid-cols-4">
    {steps.map((s,i)=>{
      const stage=deals.filter(d=>d.step===i);
      return <details key={s} className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
        <summary className="cursor-pointer">{s} · {fa(stage.length)}
          <div className="mt-2 text-sm font-bold">{fa(stage.reduce((a,r)=>a+Number(r.fields.amount),0))} م. تومان</div>
          <div className="mt-2 h-1 rounded bg-indigo-100"><div className="bg-indigo-500 rounded h-full" style={{width:100*stage.length/Math.max(1,deals.length)+'%'}}/></div>
        </summary>
        {stage.map(r=><Link className="block mt-2 text-indigo-500" key={r.id} to={'/deputies/commercial/opportunities#'+r.id}>{r.title}</Link>)}
      </details>
    })}
  </div>
  <p>ارزش احتمالی فرصت‌های باز بر اساس درصد موفقیت · {fa(total)} میلیون تومان</p>
  {writable&&user.rights.includes('commercial.create')&&<details>
    <summary className="cursor-pointer text-indigo-500 font-bold">＋ ثبت تعامل و پیگیری</summary>
    {!records.length?<p className="mt-3">ابتدا یک مشتری یا فرصت فروش ثبت کنید.</p>:
    <form className="grid sm:grid-cols-3 gap-2 mt-3" onSubmit={async e=>{
      e.preventDefault();const f=e.currentTarget;
      if(await post('crm',{action:'add',...Object.fromEntries(new FormData(f))}))f.reset();
    }}>
      <select aria-label="پرونده مشتری" required className={input} name="parent"><option value="">انتخاب پرونده</option>{records.map(r=><option key={r.id} value={r.id}>{r.title} · {r.fields.party}</option>)}</select>
      <select className={input} name="kind" aria-label="نوع تعامل">{kinds.map(k=><option key={k}>{k}</option>)}</select>
      <CalendarInput type="date" name="due" aria-label="موعد پیگیری" className={input} required/>
      <input required maxLength={800} className={input+' sm:col-span-2'} name="note" placeholder="شرح توافق، درخواست یا اقدام بعدی"/>
      <button className={btn}>ثبت پیگیری</button>
    </form>}
  </details>}
  <div className="flex gap-2 flex-wrap items-center">
    {['باز','معوق','انجام‌شده'].map((t,i)=><button key={t} className={tab===t?btn:'p-2'} onClick={()=>show(t)}>{t} · {fa([open.length,late.length,events.length-open.length][i])}</button>)}
    <select aria-label="فیلتر تعامل" className={input} value={kind} onChange={e=>filter(e.target.value)}><option value="">همه تعامل‌ها</option>{kinds.map(k=><option key={k}>{k}</option>)}</select>
  </div>
  <div className="max-h-96 overflow-auto">
    {!list.length&&<p className="text-slate-500">پیگیری با این وضعیت وجود ندارد.</p>}
    {list.map(e=>{
      const r=map.get(e.parent)!;
      return <details key={e.id} className="border-t py-3 dark:border-slate-700">
        <summary className="cursor-pointer">{r.title} · {e.kind} · {e.author} <span className={!e.finished&&e.due<today?'text-rose-500':''}>{new Date(e.due).toLocaleDateString('fa-IR')}</span></summary>
        <p className="my-3 break-words">{e.note}</p>
        <Link className="text-indigo-500" to={'/deputies/commercial/'+r.kind+'#'+r.id}>مشاهده پرونده</Link>
        <details className="my-2"><summary className="cursor-pointer">پیش‌نویس پیام پیگیری</summary>
          <p className="p-3 select-all">سلام، در ادامه گفت‌وگو درباره {r.title}، لطفاً وضعیت {e.kind} را تا {new Date(e.due).toLocaleDateString('fa-IR')} اعلام کنید. سپاسگزارم.</p>
          {user.rights.includes('assistant.read')&&<button className="text-indigo-500" onClick={()=>generate(e.id)}>پیشنهاد مدل محلی با استفاده از یادداشت</button>}
          {draft?.id===e.id&&<p role="status" className="p-3 select-all">{draft.text}</p>}
        </details>
        {e.finished?<p>{e.closer} · {e.result}</p>:writable&&user.rights.includes('commercial.edit')&&(e.author===user.id||['ceo','unit_manager'].includes(user.role))&&<form className="flex gap-2" onSubmit={async ev=>{
          ev.preventDefault();await post('crm',{action:'close',id:e.id,note:new FormData(ev.currentTarget).get('note')});
        }}><input className={input+' flex-1'} name="note" required maxLength={800} placeholder="نتیجه پیگیری"/><button className={btn}>اتمام</button></form>}
      </details>
    })}
  </div>
 </section>
}
