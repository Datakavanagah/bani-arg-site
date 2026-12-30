import {Metrics,EmptyPanel} from './Interior';
import {Drawer} from '../components/ui/Drawer';
import {apiBase} from '../environment';
import {Module} from './Module';
import {Choices} from './Choices';
import {useEffect,useState} from 'react';
import {Assets} from './Assets';
import {assetNames,methods} from '../assets.mjs';
import {Link} from 'react-router-dom';
const box='rounded-2xl border border-slate-200 bg-white p-5 dark:bg-slate-900 dark:border-slate-700 space-y-4';
const field='rounded-xl border border-slate-300 p-2 min-w-0 w-full bg-transparent';
const btn='rounded-xl brand-btn px-4 py-2 text-white';
const grid='grid gap-3 sm:grid-cols-2';
const names:Record<string,string>={...assetNames,sale:'فروش',saleReturn:'برگشت فروش',purchaseReturn:'برگشت خرید',consume:'مصرف تولید',output:'رسید تولید',surplus:'اضافه انبار',shortage:'کسری انبار',customer:'مشتری',vendor:'تأمین‌کننده',warehouse:'انبار',stock:'کالای مصرفی',asset:'دارایی ثابت',buy:'خرید',move:'انتقال کل محموله',issue:'حواله مصرف',assign:'تحویل اموال',depreciate:'استهلاک',retire:'اسقاط',waiting:'در گردش',approved:'مصوب',rejected:'رد شده',returned:'برگشتی',withdrawn:'انصراف'};
type Cat={id:string;name:string;code:string;kind:string;detail:string;minimum:number;life:number};
type Lot={method?:keyof typeof methods;acquired:number;version:number;rate?:number;start?:string;residual?:number;next?:string;sold?:number;value:number;id:string;item:string;warehouse:string;price:number;qty:number;life:number;tag:string;owner:string;months:number;book:number;ref:string};
type Entry=Lot&{lot?:string;items?:{lot:string;amount:number}[];buyer?:string;gain?:number;title:string;number:string;type:string;state:string;amount:number;author:string;receipt:string;vendor:string;to:string;actor:string;at:number};
export type Data={needsApprover:boolean;alternatives:{id:string;unit:string}[];month:string;assetApprove:boolean;journals:Record<string,string>;catalog:Cat[];people:{id:string;unit:string}[];orders:Entry[];events:Entry[];lots:Lot[];manage:boolean;create:boolean;execute:boolean};
const fa=(v:number)=>v.toLocaleString('fa-IR');
export function Supply({user,post,notice}:{notice?:string;user:{id:string};post:(url:string,b:object)=>Promise<boolean>}){
 const [amount,total]=useState(0);
 const [product,setProduct]=useState(''),[source,setSource]=useState('');
 function resetOrder(){total(0);setProduct('');setSource('')}
 const [selected,inspect]=useState('');
 const [data,set]=useState<Data>(),[tab,pick]=useState(location.hash==='#assets'?'اموال':'درخواست‌ها'),[kind,category]=useState('warehouse'),[type,choose]=useState('buy'),[search,query]=useState(''),[err,error]=useState(false);
 useEffect(()=>{const c=new AbortController();fetch(apiBase+'supply',{signal:c.signal,headers:{'X-Account':user.id}}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{if(!c.signal.aborted){set(d);error(false)}}).catch(()=>{if(!c.signal.aborted)error(true)});return ()=>c.abort()},[user]);
 if(err)return <p>دسترسی به اطلاعات انبار ممکن نشد.</p>;
 if(!data)return <p>در حال دریافت اطلاعات انبار…</p>;
 const {catalog,lots,events,orders,manage,execute,create}=data;
 const staff=manage||execute;
 const missing=['stock','warehouse','vendor'].filter(k=>!catalog.some(c=>c.kind===k||k==='stock'&&c.kind==='asset'));
 const blocked=type==='buy'&&(missing.length>0||data.needsApprover&&!data.alternatives.length);
 const lot=staff?lots.find(l=>l.id===selected):undefined;
 const event=staff?events.find(e=>e.id===selected):undefined;
 const item=lot?.item??event?.item;
 const movements=item?events.filter(e=>e.item===item).slice().sort((a,b)=>b.at-a.at):[];
 const stock=lots.filter(l=>l.item===item&&l.qty>0);
 const ready=orders.filter(r=>!r.receipt&&r.state==='approved');
 const find=(id:string)=>catalog.find(c=>c.id===id);
 const name=(id:string)=>find(id)?.name||'';
 const active=lots.filter(l=>l.qty);
 const low=catalog.filter(c=>c.kind==='stock'&&active.filter(l=>l.item===c.id).reduce((s,l)=>s+l.qty,0)<=c.minimum);
 const options=(arr:string[])=>arr.map(k=><option key={k} value={k}>{names[k]}</option>);
 const asset=type==='buy'&&find(product)?.kind==='asset'?find(product):undefined;
 const origin=active.find(l=>l.id===source);
 const select=(key:string,label:string,kinds:string[])=><select name={key} aria-label={label} className={field} required
   key={key==='to'?source:key} onChange={e=>{if(key==='item')setProduct(e.target.value)}}><option value="">{label}</option>{catalog.filter(c=>kinds.includes(c.kind)&&(key!=='to'||c.id!==origin?.warehouse)).map(c=><option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}</select>;
 const match=(...v:string[])=>v.join(' ').includes(search.trim());
 return <main className="space-y-4 text-sm">
 <Module area="supply" kicker="تأمین و دارایی‌ها" title="انبار و تدارکات" hint={staff?fa(low.length)+' قلم در آستانه تأمین · '+fa(orders.filter(r=>!r.receipt&&r.state==='approved').length)+' درخواست تأییدشده در انتظار اجرا':'وضعیت درخواست‌ها و رسیدهای خود را از اینجا پیگیری کنید.'}>
 {create&&<button onClick={()=>{if(tab!=='ثبت درخواست')resetOrder();pick('ثبت درخواست');query('')}}>＋ درخواست جدید</button>}
 {staff&&<button onClick={()=>{pick('موجودی');query('')}}>بررسی موجودی</button>}
 {staff&&!!ready.length&&<button onClick={()=>{pick('منتظر اجرا');query('')}}>منتظر اجرا · {fa(ready.length)}</button>}
 </Module>
 {staff&&<section className="space-y-3">
 <Metrics items={[
 ['Warehouse','موجودی مصرفی · تومان',active.reduce((s,l)=>s+(l.life?0:l.value),0),()=>{resetOrder();pick('موجودی');query('')}],
 ['PackageOpen','ارزش دفتری اموال · تومان',active.reduce((s,l)=>s+(l.life?l.book:0),0),()=>{resetOrder();pick('اموال');query('')}],
 ['AlarmClock','زیر حداقل موجودی',low.length]
 ]}/>
 <details className={box+' stock-alert'}><summary>نیاز به تأمین · {fa(low.length)}</summary>{!low.length&&<p>کالایی زیر حداقل موجودی نیست.</p>}{low.map(c=><p key={c.id}>{c.name} · حداقل {c.minimum}</p>)}</details></section>}
 <section className={box}>
 <Choices value={tab} onChange={v=>{if(tab!==v)resetOrder();pick(v);query('')}} items={['درخواست‌ها',...(create?['ثبت درخواست']:[]),...(staff?['موجودی','اموال','گردش']:[]),'اطلاعات پایه'].map(k=>[k,k,k==='درخواست‌ها'?orders.length:undefined])}/>
 {tab!=='ثبت درخواست'&&tab!=='اموال'&&<input className={field} placeholder="جست‌وجو در این بخش" value={search} onChange={e=>query(e.target.value)}/>}
 {tab==='اطلاعات پایه'&&<>
 {manage&&<form key={kind} className={grid} onSubmit={async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f);if(await post('supply',{action:'catalog',kind,...Object.fromEntries(d),minimum:Number(d.get('minimum')),life:Number(d.get('life'))}))f.reset()}}>
 <select className={field} aria-label="نوع اطلاعات پایه" value={kind} onChange={e=>category(e.target.value)}>{options(['warehouse','vendor','stock','asset'])}</select>
 <input className={field} name="code" pattern=".*\S.*" placeholder="کد یکتا" maxLength={40} required/>
 <input className={field} name="name" maxLength={100} pattern=".*\S.*" placeholder="نام" required/>
 <input className={field} name="detail" maxLength={200} placeholder={kind==='vendor'?'اطلاعات تماس و شناسه تأمین‌کننده':'نشانی، واحد شمارش یا توضیح'}/>
 {kind==='stock'&&<label>حداقل موجودی<input className={field} type="number" min={0} max={1e7} defaultValue={0} name="minimum" required/></label>}
 {kind==='asset'&&<label>عمر مفید به ماه<input className={field} name="life" type="number" min={1} max={1200} required/></label>}
 <button className={btn}>ثبت {names[kind]}</button></form>}
 {catalog.filter(c=>match(c.name,c.code,c.detail)).map(c=><p className="border-t py-2" key={c.id}>{names[c.kind]} · {c.code} · {c.name} · {c.detail} {c.life>0&&c.life+' ماه'}</p>)}</>}
 {tab==='ثبت درخواست'&&<>
 <select className={field} aria-label="نوع درخواست" value={type} onChange={e=>{resetOrder();choose(e.target.value)}}>{options(staff?['buy','issue','move','assign','depreciate','retire']:['buy'])}</select>
 <form key={type} className={grid} onChange={e=>{const d=new FormData(e.currentTarget);total(Number(d.get('price'))*Number(d.get('qty')))}} onSubmit={async e=>{e.preventDefault();const d=new FormData(e.currentTarget);if(await post('supply',{type,...Object.fromEntries(d),qty:Number(d.get('qty')),price:Number(d.get('price'))})){resetOrder();query('');pick('درخواست‌ها')}}}>
 {type==='buy'?<>
 <section className="sm:col-span-2 rounded-2xl bg-slate-400/10 p-4 space-y-3">
 <h2 className="font-bold">درخواست خرید کالا یا دارایی</h2>
 {!!missing.length&&<div role="status">ابتدا اطلاعات پایه را تکمیل کنید. {manage?missing.map(k=><button type="button" className="brand-text p-2" key={k} onClick={()=>{category(k);pick('اطلاعات پایه');query('')}}>+ تعریف {names[k]}</button>):'موارد لازم برای ثبت توسط مسئول انبار · '+missing.map(k=>names[k]).join('، ')}</div>}
 {data.needsApprover&&(data.alternatives.length?<label>مدیر تأییدکننده خرید<select className={field} name="approver" required><option value="">انتخاب مدیر واحد</option>{data.alternatives.map(p=><option key={p.id} value={p.id}>{p.id} · {p.unit}</option>)}</select></label>:<p role="alert">تأییدکننده مستقلی پیدا نشد. یک مدیر واحد فعال با مجوز تأیید کارتابل لازم است.</p>)}
 </section>
 {select('item','کالا یا دارایی',['stock','asset'])}{select('warehouse','انبار تحویل',['warehouse'])}{select('vendor','تأمین‌کننده',['vendor'])}
 <input className={field} name="price" aria-label="قیمت هر واحد به تومان" type="number" min={asset?.life||1} max={1e11} required placeholder="فی به تومان"/>
 {asset&&<label>پلاک یکتای دارایی<input key={asset.id} className={field} name="tag" required maxLength={50} pattern=".*\S.*" placeholder="شماره پلاک"/>
 <small className="block mt-1">هر پلاک برای یک دارایی است. حداقل مبلغ خرید {fa(asset.life)} تومان است.</small></label>}
 </>:<select className={field} name="lot" aria-label="رسید مبنا" required onChange={e=>setSource(e.target.value)}><option value="">انتخاب رسید مبنا</option>{active.filter(l=>type==='move'||(type==='issue'?!l.life:l.life)).map(l=><option key={l.id} value={l.id}>{name(l.item)} · {name(l.warehouse)} · {l.tag||events.find(e=>e.id===l.id)?.receipt} · مانده {l.qty}</option>)}</select>}
 {['buy','issue'].includes(type)&&<input className={field} key={asset?'single':'many'} name="qty" aria-label="تعداد" type="number" min={1} max={asset?1:type==='issue'?origin?.qty:1e7} readOnly={!!asset} defaultValue={asset?1:undefined} placeholder="تعداد" required/>}
 {type==='move'&&select('to','انبار مقصد',['warehouse'])}
 {type==='assign'&&<select className={field} required name="owner"><option value="">تحویل‌گیرنده</option>{data.people.map(m=><option key={m.id} value={m.id}>{m.id} · {m.unit}</option>)}</select>}
 {type==='depreciate'&&<input className={field} name="ref" required pattern="14[0-9]{2}/(0[1-9]|1[0-2])" dir="ltr" placeholder="دوره مانند 1405/01"/>}
 <textarea className={field} name="note" required aria-label="شرح درخواست و مستندات" placeholder="شرح درخواست و مستندات" maxLength={500}/>
 {type==='buy'&&<output className="sm:col-span-2 rounded-xl brand-soft p-3">مبلغ کل · {fa(amount)} تومان{amount>1e14&&' · بیش از سقف مجاز درخواست'}</output>}
 {notice&&<p role="alert" className="sm:col-span-2 text-rose-500">{notice}</p>}
 <button disabled={blocked||type==='buy'&&amount>1e14} className={btn+" disabled:opacity-40"}>ارسال به کارتابل</button></form></>}
 {(tab==='درخواست‌ها'||tab==='منتظر اجرا')&&<>
 {tab==='منتظر اجرا'&&<h2 className="font-bold">درخواست‌های تأییدشده بدون رسید · {fa(ready.length)}</h2>}
 {!orders.length&&<EmptyPanel icon="Warehouse" title="هنوز درخواستی ثبت نشده است." detail={manage?'انبار، تأمین‌کننده و کالا را در اطلاعات پایه بررسی کنید.':'وضعیت درخواست‌های خرید و تأمین شما اینجا نمایش داده می‌شود.'} action={manage?'بررسی اطلاعات پایه':create?'شروع درخواست':undefined} run={()=>{resetOrder();query('');pick(manage?'اطلاعات پایه':'ثبت درخواست')}}/>}
 {(tab==='منتظر اجرا'?ready:orders).filter(r=>match(r.title,r.number,r.author,r.receipt,r.tag)).map(r=><article className="border-t pt-3 space-y-2" key={r.id}>
 <b>{r.number} · {r.title} · {r.receipt?'اجرا شده':names[r.state]}</b>
 <p>{r.author} · {name(r.warehouse)} {name(r.to)} {name(r.vendor)} {r.owner} {r.tag} {r.ref} · تعداد {r.qty} · {fa(r.amount)} تومان {r.receipt}</p>
 <Link className="text-indigo-500" to={'/inbox#'+r.id}>پیگیری در کارتابل</Link>
 {execute&&(!['plan','batch','service','improve','dispose'].includes(r.type)||data.assetApprove)&&!r.receipt&&r.state==='approved'&&<form className={grid} onSubmit={e=>{e.preventDefault();if(confirm('عملیات قطعی و در صورت لزوم سند حسابداری ثبت شود؟'))post('supply',{action:'execute',request:r.id,receipt:new FormData(e.currentTarget).get('receipt')})}}>
 <input required className={field} name="receipt" placeholder="شماره یکتای رسید یا حواله"/><button className={btn}>ثبت اجرای قطعی</button></form>}</article>)}</>}
 {staff&&tab==='اموال'&&<Assets data={data} post={post} done={()=>pick('درخواست‌ها')}/>}
 {tab==='موجودی'&&active.filter(l=>!l.life&&match(name(l.item),name(l.warehouse),l.tag,l.owner)).map(l=><button type="button" aria-haspopup="dialog" key={l.id} onClick={()=>inspect(l.id)} className="block w-full rounded-xl border p-4 text-start brand-card-hover"><b>{name(l.item)} · {name(l.warehouse)} · {events.find(e=>e.id===l.id)?.receipt}</b><p>{l.life?'پلاک '+l.tag+' · تحویل '+(l.owner||'انبار')+' · استهلاک '+l.months+' از '+l.life+' ماه · مانده دفتری '+fa(l.book):'موجودی '+l.qty+' · میانگین ارزش واحد '+fa(l.value/l.qty)+' · ارزش '+fa(l.value)} تومان</p><span className="brand-text text-xs">مشاهده گردش کالا ←</span></button>)}
 {tab==='گردش'&&events.filter(r=>match(name(r.item),r.receipt,r.tag,r.actor)).map(r=><button type="button" aria-haspopup="dialog" onClick={()=>inspect(r.id)} className="block w-full rounded-xl border p-3 text-start brand-card-hover" key={r.id}>{new Date(r.at).toLocaleDateString('fa-IR')} · {r.receipt} · {names[r.type]} · {name(r.item)} · {name(r.warehouse)} {name(r.to)} {r.tag} {r.owner} · {r.qty} عدد · {fa(r.amount)} تومان · {r.actor}</button>)}
 <Drawer open={!!(event||lot)} title={item?name(item)||'جزئیات گردش':'گردش کالا'} subtitle={item?find(item)?.code:''} onClose={()=>inspect('')}>
   <div className="space-y-4 text-sm">
    {event&&<section className="brand-soft space-y-2 rounded-xl p-4"><b>{names[event.type]} · {event.receipt}</b><p>{name(event.warehouse)} {event.to&&'← '+name(event.to)}</p><p>{fa(event.qty)} عدد · {fa(event.amount)} تومان</p><p>{event.actor} · {new Date(event.at).toLocaleString('fa-IR')}</p></section>}
    <h3 className="font-bold">مانده به تفکیک انبار</h3>
    {!stock.length&&<p>مانده‌ای ثبت نشده است.</p>}
    {[...new Set(stock.map(l=>l.warehouse))].map(w=>{const group=stock.filter(l=>l.warehouse===w);return <div className={box} key={w}><b>{name(w)}</b><p>{fa(group.reduce((n,l)=>n+l.qty,0))} عدد · {fa(group.reduce((n,l)=>n+l.value,0))} تومان</p></div>})}
    <h3 className="font-bold">گردش ثبت‌شده کالا</h3>
    {movements.map(e=><button key={e.id} onClick={()=>inspect(e.id)} className={'block w-full rounded-xl p-3 text-start '+(selected===e.id?'brand-soft':'border')}><b>{names[e.type]} · {e.receipt}</b><p>{new Date(e.at).toLocaleDateString('fa-IR')} · {fa(e.qty)} عدد · {fa(e.amount)} تومان</p></button>)}
   </div>
 </Drawer>
 </section></main>
}
