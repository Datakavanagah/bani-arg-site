import {persianDate} from './PersianField';
import {useState} from 'react';
import {ledger,digits} from '../finance.mjs';
import type {Operation} from './Office';
type Node={code:string;name:string;parent:string;level:number;nature:string;policy:string;types:string[];active:number};
type Detail={code:string;name:string;kind:string;active:number};
export type Tree={strict:boolean;nodes:Node[];details:Detail[];links:{label:string;code:string;detail:string}[]};
const label:Record<string,string>={debit:'بدهکار',credit:'بستانکار',both:'دوماهیتی',none:'بدون تفصیلی',required:'الزامی',optional:'اختیاری',person:'شخص',vendor:'تأمین‌کننده',customer:'مشتری',bank:'بانک',project:'پروژه',other:'سایر'};
const levels=['','گروه','کل','معین','تفصیلی شناور'];
const kinds=['person','vendor','customer','bank','project','other'];
const options=(a:string[])=>a.map(v=><option key={v} value={v}>{label[v]}</option>);
const input='min-w-0 w-full rounded-xl border border-slate-300 p-2 dark:bg-slate-900';
const btn='text-indigo-500 font-semibold';
const title=(a:{code:string;name:string})=>a.code+' · '+a.name;
export const choices=(tree:Tree,n:Node)=>tree.details.filter(d=>d.active&&n.types.includes(d.kind)).map(d=><option key={d.code} value={d.code}>{title(d)}</option>);
export function resolve(t:Tree,l:{account:string;code?:string;detail?:string}){
 const name=digits(l.account.trim()),a=t.links.find(x=>x.label===name);
 return {code:l.code||a?.code||t.nodes.find(n=>n.level===3&&n.name===name)?.code||'',detail:l.code?l.detail||'':a?.detail||''}
}
export function Chart({t,manage,post,records,start,end}:{t:Tree;manage:boolean;post:(s:string,b:object)=>Promise<boolean>;records:Operation[];start:string;end:string}){
 const [mode,show]=useState('node'),[parent,select]=useState(''),[policy,rule]=useState('none'),[lookup,search]=useState(''),[level,setLevel]=useState(3),[code,choose]=useState(''),[dimension,filter]=useState('');
 const {nodes,details,links}=t;
 const parentNode=nodes.find(n=>n.code===parent);
 const n=nodes.find(x=>x.code===code);
 const active=nodes.filter(x=>x.active);
 const lines=ledger(records,'',end).entries;
 const legacy=[...new Set<string>(lines.filter(l=>!resolve(t,l).code).map(l=>l.account))];
 const totals=new Map<string,number[]>();
 const trail=lines.filter(l=>{
 const id=resolve(t,l);
 if(dimension&&id.detail!==dimension)return false;
 let item=nodes.find(a=>a.code===id.code);
 while(item&&item.level>level){const p=item.parent;item=nodes.find(a=>a.code===p)}
 const key=level===4?details.find(d=>d.code===id.detail):item;
 const name=key?title(key):level===4?'بدون تفصیلی':'فاقد نگاشت';
 const v=totals.get(name)??[0,0,0];
 if(start&&l.date<start)v[0]+=l.debit-l.credit;else{v[1]+=l.debit;v[2]+=l.credit}
 totals.set(name,v);
 return !start||l.date>=start;
 });
 return <div className="space-y-4">
 <p>{t.strict?'کدینگ الزامی است':'حالت سازگار با اسناد قدیمی'} · {legacy.length} نام حساب بدون نگاشت در گزارش</p>
 {manage&&<>
 {!nodes.length&&<button type="button" className={btn} onClick={()=>post('chart',{action:'seed'})}>ساخت الگوی اولیه حساب‌های سازمان</button>}
 <div className="flex gap-4 flex-wrap">{Object.entries({node:'تعریف حساب',detail:'تفصیلی شناور',link:'نگاشت مبدأ'}).map(([v,k])=><button key={v} className={mode===v?btn:''} onClick={()=>show(v)}>{k}</button>)}</div>
 <form key={mode} className="grid gap-3 sm:grid-cols-2" onSubmit={async e=>{
 e.preventDefault();const f=e.currentTarget,d=new FormData(f);
 if(await post('chart',{action:mode,...Object.fromEntries(d),types:d.getAll('types'),detail:d.get('detail')||''})){f.reset();rule('none');select('');choose('')}
 }}>
 {mode==='node'&&<><select name="parent" className={input} value={parent} onChange={e=>select(e.target.value)}><option value="">گروه جدید</option>{active.filter(x=>x.level<3).map(x=><option key={x.code} value={x.code}>{title(x)} ← {levels[x.level+1]} جدید</option>)}</select>
 <select name="nature" className={input}>{options(['debit','credit','both'])}</select>
 {parentNode?.level===2&&<><select className={input} name="policy" value={policy} onChange={e=>rule(e.target.value)}>{options(['none','optional','required'])}</select>
 {policy!=='none'&&<div>{kinds.map(k=><label key={k} className="me-2"><input name="types" type="checkbox" value={k}/> {label[k]}</label>)}</div>}</>}</>}
 {mode==='detail'&&<select className={input} name="kind">{options(kinds)}</select>}
 {mode!=='link'?<input className={input} required name="code" placeholder={parent?'کد با پیشوند '+parent:'کد عددی'}/>:<>
 <select required name="code" className={input} value={code} onChange={e=>choose(e.target.value)}><option value="">معین مقصد</option>{active.filter(x=>x.level===3).map(x=><option key={x.code} value={x.code}>{title(x)}</option>)}</select>
 {n&&n.policy!=='none'&&<select name="detail" className={input} required={n.policy==='required'}><option value="">تفصیلی</option>{choices(t,n)}</select>}
 <datalist id="legacy">{legacy.map(v=><option key={v}>{v}</option>)}</datalist></>}
 <input required className={input} name="name" list={mode==='link'?'legacy':undefined} placeholder={mode==='link'?'نام دقیق حساب قدیمی یا خودکار':'عنوان'}/>
 <button className={btn}>ثبت</button></form>
 {!t.strict&&active.some(x=>x.level===3)&&<button className="text-orange-600" onClick={()=>confirm('الزام کدینگ برای همه اسناد جدید فعال شود؟ این تنظیم برگشت‌پذیر نیست. حساب‌های بدون نگاشت مانع صدور سند خودکار خواهند شد.')&&post('chart',{action:'activate'})}>الزام کدینگ در کل سازمان</button>}
 </>}
 <details><summary>درخت حساب‌ها، تفصیلی‌ها و نگاشت‌ها</summary>
 <input className={input} value={lookup} onChange={e=>search(e.target.value)} placeholder="جست‌وجوی کد یا عنوان"/>
 {[...nodes,...details].filter(v=>title(v).includes(lookup)).map(v=><div key={('level'in v?'n':'d')+v.code} className="flex flex-wrap gap-2 py-2 border-b" style={{paddingInlineStart:'level'in v?(v.level-1)*16:0}}>
 <b>{title(v)}</b>{'level'in v?[levels[v.level],label[v.nature],v.level===3?label[v.policy]:'',...v.types.map(k=>label[k])].join(' '):'تفصیلی '+label[v.kind]}
 {manage?<button className={btn+' ms-auto'} onClick={()=>post('chart',{action:'toggle',dimension:!('level'in v),code:v.code,active:v.active})}>{v.active?'غیرفعال‌سازی':'فعال‌سازی'}</button>:!v.active&&'غیرفعال'}</div>)}
 {links.map(l=><p key={l.label}>{l.label} ← {l.code} {l.detail}</p>)}</details>
 <div className="grid sm:grid-cols-2 gap-3">
 <select className={input} value={level} onChange={e=>setLevel(+e.target.value)}>{levels.slice(1).map((v,i)=><option key={v} value={i+1}>تراز در سطح {v}</option>)}</select>
 <select className={input} value={dimension} onChange={e=>filter(e.target.value)}><option value="">همه تفصیلی‌ها</option>{details.map(d=><option key={d.code} value={d.code}>{title(d)}</option>)}</select></div>
 <div className="overflow-auto"><table className="w-full text-start whitespace-nowrap leading-9"><thead><tr>{['حساب','افتتاحیه','بدهکار','بستانکار','مانده'].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>
 {[...totals].map(([key,[a,b,c]])=><tr key={key}><td>{key}</td>{[a,b,c,a+b-c].map((v,i)=><td key={i} className="text-center" dir="ltr">{v.toLocaleString('fa-IR')}</td>)}</tr>)}</tbody></table></div>
 {dimension&&trail.map((l,i)=><p key={i}>{persianDate(l.date)} · {l.title} · {l.account} · {l.debit?'بدهکار':'بستانکار'} {(l.debit||l.credit).toLocaleString('fa-IR')}</p>)}
 </div>
}
