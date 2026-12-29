import {CalendarInput} from './PersianField';
import {useState,type FormEvent} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {ChartNoAxesCombined} from 'lucide-react';
import type {Model} from './Office';
type Part={project:string;center:string;amount:number;weight:number};
type Row={id:string;state:string;by:string;reviewer?:string};
type Contract=Row&{code:string;title:string;party:string;project:string;center:string;side:string;limit:number;start:string;end:string};
type Claim=Row&{contract:string;serial:string;until:string;work:number;adjust:number;advance:number;insurance:number;retention:number;tax:number;gross:number;net:number;journal?:string};
export type CostData={classes:Record<string,string>;centers:{id:string;code:string;name:string;parent:string}[];contracts:Contract[];claims:Claim[];allocations:(Row&{journal:string;index:number;parts:Part[];side:string})[];activity:(Part&{side:string;date:string;journal:string;account:string;title:string})[];approve:boolean;create:boolean};
const fa=(n:number)=>n.toLocaleString('fa-IR',{maximumFractionDigits:2});
const input='w-full min-w-0 bg-slate-50 border rounded-xl border-slate-200 p-2 dark:bg-slate-950 dark:border-slate-700';
const grid='grid gap-3 sm:grid-cols-2';
const btn='rounded-xl brand-btn px-4 py-2 text-white';
const link='font-semibold text-indigo-500';
const line='space-y-2 border-t pt-3 border-slate-200 dark:border-slate-700';
const labels:Record<string,string>={income:'درآمد',cost:'هزینه مستقیم',overhead:'سربار',draft:'در انتظار تأیید',posted:'مصوب',rejected:'رد شده',work:'کارکرد این دوره',adjust:'تعدیل مثبت یا منفی',retention:'سپرده حسن انجام کار',advance:'بازیافت پیش‌پرداخت',insurance:'کسور بیمه',tax:'ارزش افزوده'};
const numbers=['work','adjust','retention','advance','insurance','tax'];
const date=(v:string)=>new Date(v).toLocaleDateString('fa-IR');
export function Costing({model,post,start,end,project}:{model:Model;post:(s:string,b:object)=>Promise<boolean>;start:string;end:string;project:string}){
 const location=useLocation();
 const [tab,pick]=useState(location.hash==='#costing'?3:0),[count,size]=useState(2),[center,filter]=useState(''),[choice,choose]=useState('');
 const data=model.office.costing;
 if(!data)return null;
 const {activity,contracts,claims,allocations,centers,create,approve}=data;
 const projects=model.projects;
 const pname=(v:string)=>projects.find(p=>p.id===v)?.title??'—';
 const cname=(v:string)=>centers.find(c=>c.id===v)?.name??'—';
 const projectOpts=projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>);
 const centerOpts=centers.map(c=><option key={c.id} value={c.id}>{c.code} · {c.name}</option>);
 const scope=new Set([center]);
 for(let i=0;i<centers.length;i++)for(const c of centers)if(scope.has(c.parent))scope.add(c.id);
 const rows=activity.filter(a=>(!project||a.project===project)&&(!center||scope.has(a.center))&&(!start||a.date>=start)&&(!end||a.date<=end));
 const totals=(a:typeof rows)=>{
 const sum=(side:string)=>a.filter(r=>r.side===side).reduce((s,r)=>s+r.amount,0);
 const revenue=sum('income'),direct=sum('cost'),extra=sum('overhead'),profit=revenue-direct-extra;
 return [revenue,direct,extra,profit,revenue>0?fa(100*profit/revenue)+'٪':'—'];
 };
 const journals=model.office.records.filter(r=>r.kind==='accounting'&&r.step===2&&!r.fields.fiscal);
 const available=journals.filter(r=>r.fields.sourceKind!=='claim').flatMap(r=>{
 const f=r.fields,amt=Math.round(f.amount*1e6);
 const parts:{account:string;debit:number;credit:number}[]=f.lines??[{account:f.party,debit:amt,credit:0},{account:f.ref,debit:0,credit:amt}];
 return parts.map((v,index)=>{
 const absorbed=(model.office.industrial?.docs||[]).flatMap(d=>d.allocations||[]).filter(a=>a.journal===r.id&&a.index===index).reduce((n,a)=>n+a.amount,0);
 return {...v,debit:v.debit-absorbed,journal:r.id,title:r.title,index,key:r.id+'/'+index};
 }).filter(l=>(l.debit>0||l.credit>0&&r.fields.sourceKind!=='industrial')&&!allocations.some(a=>a.journal===r.id&&a.index===l.index&&a.state!=='rejected'));
 });
 const sources=available.filter(s=>['income','cost'].includes(data.classes[s.account]));
 const todo=sources.filter(s=>{
 const r=journals.find(j=>j.id===s.journal)!;
 const d=r.fields.assetDate||r.fields.fxDate||new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(r.history.find(h=>h.step===2)!.at);
 return (!start||d>=start)&&(!end||d<=end);
 });
 const unknown=available.filter(s=>!Object.hasOwn(data.classes,s.account));
 const current=sources.find(s=>s.key===choice);
 const submit=(action:string)=>async(e:FormEvent<HTMLFormElement>)=>{
 e.preventDefault();const f=e.currentTarget,d=new FormData(f),payload:Record<string,unknown>={...Object.fromEntries(d),action};
 if(action==='contract')payload.limit=Number(d.get('limit'));
 if(action==='claim')for(const k of numbers)payload[k]=Number(d.get(k));
 if(action==='share'){
 if(!current)return;
 payload.journal=current.journal;payload.index=current.index;
 payload.parts=Array.from({length:count},(_,i)=>({project:d.get('p'+i),center:d.get('c'+i),weight:Number(d.get('w'+i))}));
 }
 if(await post('costing',payload)){f.reset();choose('');size(2)}
 };
 const decision=(kind:string,r:Row)=><div className="flex flex-wrap gap-3 items-center text-xs">
 <span>{labels[r.state]} · {r.by} {r.reviewer&&' ← '+r.reviewer}</span>
 {approve&&r.state==='draft'&&<>
 <button type="button" className={btn} onClick={()=>{if(confirm(kind==='claim'?'صورت‌وضعیت تصویب و سند قطعی صادر شود؟':'این مورد تصویب شود؟'))post('costing',{action:'approve',kind,id:r.id})}}>تصویب</button>
 <button type="button" className="text-red-500" onClick={()=>post('costing',{action:'reject',kind,id:r.id})}>رد</button></>}</div>;
 const stats=totals(rows);
 return <details id="costing" open={location.hash==='#costing'||undefined} className="rounded-2xl border border-indigo-200 p-4 space-y-4 dark:border-indigo-900">
 <summary className="cursor-pointer font-bold"><ChartNoAxesCombined className="inline ms-1 me-2 text-indigo-500" size={19}/>حسابداری پروژه و پیمان‌ها</summary>
 <div className="flex gap-2 flex-wrap">{['سود و زیان','مراکز هزینه','پیمان‌ها','صورت‌وضعیت','تسهیم'].map((v,i)=><button type="button" key={v} onClick={()=>pick(i)} className={i===tab?btn:'px-2 py-1'}>{v}</button>)}</div>
 {tab===0&&<>
 <select className={input} value={center} onChange={e=>filter(e.target.value)}><option value="">همه مراکز هزینه</option>{centerOpts}</select>
 <p className="text-xs leading-6">فقط ردیف‌های قطعی با تخصیص مصوب در بازه تاریخ قطعیت، به تومان. انتخاب مرکز شامل زیرمجموعه‌هاست. ارقام بر اساس اسناد قابل مشاهده شما هستند.</p>
 <p className="text-xs text-amber-700 dark:text-amber-300">در همه پروژه‌ها {fa(todo.length)} ردیف بدون تسهیم به ارزش ناخالص {fa(todo.reduce((a,s)=>a+s.debit+s.credit,0))} تومان در بازه انتخابی و {fa(unknown.length)} ردیف فاقد طبقه‌بندی در کل سوابق وجود دارد. این موارد در نتیجه لحاظ نشده‌اند.</p>
 <div className="grid gap-2 sm:grid-cols-3">{['درآمد','هزینه مستقیم','سربار','سود یا زیان','حاشیه سود'].map((k,i)=><div key={k} className="rounded-xl bg-indigo-500/5 p-3">{k}<b className="block text-lg">{typeof stats[i]==='number'?fa(Number(stats[i])):stats[i]}</b></div>)}</div>
 <div className="overflow-auto"><table className="w-full whitespace-nowrap text-right leading-9"><thead><tr>{['پروژه','درآمد','مستقیم','سربار','نتیجه','حاشیه'].map(v=><th key={v} className="px-2">{v}</th>)}</tr></thead><tbody>
 {projects.filter(p=>!project||p.id===project).map(p=>{const list=rows.filter(a=>a.project===p.id);return <tr key={p.id}><td className="px-2">{p.title}</td>{totals(list).map((v,i)=><td key={i} className={'px-2 '+(i===3?(Number(v)<0?'text-red-500':'text-teal-600'):'')}>{!list.length?'—':typeof v==='number'?fa(v):v}</td>)}</tr>})}
 </tbody></table></div>
 {!rows.length&&<p>هنوز برای این انتخاب گردش مصوبی ثبت نشده است.</p>}
 {rows.map((r,i)=><Link className="block text-xs leading-6 hover:text-indigo-500" key={i} to={'/deputies/finance/accounting#'+r.journal}>{date(r.date)} · {pname(r.project)} · {cname(r.center)} · {r.title} · {r.account} · {labels[r.side]} · {fa(r.amount)}</Link>)}
 </>}
 {tab===1&&<>
 {approve&&<form className={grid} onSubmit={submit('center')}><input name="code" placeholder="کد مرکز" className={input} required/><input name="name" placeholder="نام مرکز" className={input} required/><select name="parent" className={input}><option value="">مرکز اصلی</option>{centerOpts}</select><button className={btn}>ایجاد مرکز هزینه</button></form>}
 {centers.map(c=><p key={c.id} className={line}>{c.code} · {c.name} {c.parent&&' زیرمجموعه '+cname(c.parent)} · گردش هزینه {fa(activity.filter(a=>a.center===c.id&&a.side!=='income').reduce((n,a)=>n+a.amount,0))} تومان در کل دوره‌ها</p>)}</>}
 {tab===2&&<>
 {create&&<form className={grid} onSubmit={submit('contract')}>
 <input name="code" className={input} required placeholder="شماره پیمان"/><input name="title" className={input} required placeholder="موضوع"/>
 <input className={input} name="party" required placeholder="طرف پیمان"/>
 <select name="side" className={input}><option value="income">مجری هستیم · درآمد</option><option value="cost">کارفرما هستیم · هزینه</option></select>
 <select name="project" className={input} required defaultValue={project}><option value="">پروژه</option>{projectOpts}</select>
 <select name="center" className={input} required><option value="">مرکز هزینه</option>{centerOpts}</select>
 <label>شروع<CalendarInput className={input} name="start" type="date" required/></label><label>پایان<CalendarInput className={input} name="end" type="date" required/></label>
 <input name="limit" className={input} type="number" min={1} required placeholder="سقف پیمان بدون مالیات به تومان"/><button className={btn}>ثبت پیمان</button></form>}
 {contracts.map(c=>{const used=claims.filter(a=>a.contract===c.id&&a.state==='posted').reduce((n,a)=>n+a.gross,0);return <div key={c.id} className={line}>
 <b>{c.code} · {c.title} · {c.party}</b><p>{pname(c.project)} · {cname(c.center)} · {labels[c.side]} · {date(c.start)} تا {date(c.end)}</p>
 <progress className="w-full accent-teal-500" max={c.limit} value={used}/><p>سقف {fa(c.limit)} · کارکرد مصوب {fa(used)} · مانده {fa(c.limit-used)} تومان</p>{decision('contract',c)}</div>})}</>}
 {tab===3&&<>
 {create&&<form className={grid} onSubmit={submit('claim')}>
 <select name="contract" className={input} required><option value="">پیمان مصوب</option>{contracts.filter(c=>c.state==='posted').map(c=><option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}</select>
 <input name="serial" className={input} required placeholder="شماره صورت‌وضعیت"/>
 <label>پایان دوره کارکرد<CalendarInput type="date" className={input} required name="until"/></label>
 {numbers.map(k=><label key={k}>{labels[k]}<input className={input} type="number" name={k} required min={k==='adjust'?undefined:k==='work'?1:0} defaultValue={k==='work'?undefined:0}/></label>)}
 <button className={btn}>ثبت پیش‌نویس</button><p className="text-xs">ارقام به تومان، برای همین دوره و به‌صورت غیرتجمعی وارد شوند.</p></form>}
 {claims.map(c=><div key={c.id} className={line}>
 <b>پیمان {contracts.find(x=>x.id===c.contract)?.code} · شماره {c.serial} · {date(c.until)}</b>
 <p>{numbers.map(k=>labels[k]+' '+fa(c[k as keyof Claim] as number)).join(' · ')}</p>
 <p>کارکرد تعدیل‌شده {fa(c.gross)} · خالص {fa(c.net)} تومان</p>
 {c.journal&&<Link className={link} to={'/deputies/finance/accounting#'+c.journal}>مشاهده سند قطعی</Link>}
 {decision('claim',c)}</div>)}</>}
 {tab===4&&<>
 {approve&&!!unknown.length&&<details className="space-y-3"><summary>طبقه‌بندی حساب‌های جدید برای تسهیم</summary>
 <p>تصمیم برای تمام ردیف‌های همین نام اعمال می‌شود. حساب‌های ترازنامه‌ای را خارج از محاسبه بگذارید.</p>
 {[...new Map(unknown.map(s=>[s.account,s])).values()].map(s=><form key={s.key} className={grid} onSubmit={e=>{e.preventDefault();if(confirm('طبقه‌بندی این حساب ثبت شود؟'))post('costing',{action:'classify',journal:s.journal,index:s.index,side:new FormData(e.currentTarget).get('side')})}}>
 <b>{s.account}</b><select name="side" className={input}><option value="exclude">خارج از محاسبه</option><option value="income">درآمد</option><option value="cost">هزینه</option></select><button className={link}>ثبت طبقه‌بندی</button></form>)}</details>}
 {create&&<form className="space-y-3" onSubmit={submit('share')}>
 <p>فقط ردیف درآمد یا هزینه را انتخاب کنید. حساب بانک، بدهی و دریافتنی در محاسبه سود وارد نشوند.</p>
 <select required value={choice} onChange={e=>choose(e.target.value)} className={input}><option value="">ردیف قطعی سند</option>{sources.map(s=><option key={s.key} value={s.key}>{s.title} · {s.account} · {s.debit?'بدهکار':'بستانکار'} {fa(s.debit||s.credit)}</option>)}</select>
 <select className={input} name="side">{(current&&data.classes[current.account]==='income'?['income']:['cost','overhead']).map(k=><option key={k} value={k}>{labels[k]}</option>)}</select>
 <p>سهم هر مقصد از نسبت وزن آن به جمع وزن‌ها به دست می‌آید. برای تخصیص کامل یک مقصد کافی است.</p>
 {Array.from({length:count},(_,i)=><div className="grid sm:grid-cols-3 gap-2" key={i}>
 <select className={input} name={'p'+i} required defaultValue={project}><option value="">پروژه</option>{projectOpts}</select>
 <select className={input} name={'c'+i} required><option value="">مرکز</option>{centerOpts}</select>
 <input className={input} required name={'w'+i} type="number" min={1} max={1000000} placeholder="وزن"/></div>)}
 <div className="flex gap-4"><button className={link} type="button" disabled={count>=30} onClick={()=>size(count+1)}>＋ مقصد</button><button type="button" disabled={count===1} onClick={()=>size(count-1)}>حذف آخرین</button><button className={btn}>محاسبه و ثبت</button></div>
 </form>}
 {allocations.map(a=><div className={line} key={a.id}><b>{journals.find(j=>j.id===a.journal)?.title} · ردیف {a.index+1} · {labels[a.side]}</b>
 {a.parts.map((p,i)=><p key={i}>{pname(p.project)} · {cname(p.center)} · وزن {p.weight} · {fa(p.amount)} تومان</p>)}
 {decision('share',a)}</div>)}</>}
 </details>
}
