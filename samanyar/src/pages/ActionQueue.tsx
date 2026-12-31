import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft,Inbox,RefreshCw,Search,PenLine,Clock3} from 'lucide-react';
import {apiBase} from '../environment';
import type {Item} from './Papers';
import type {Data} from './Workflow';

type Entry={id:string;title:string;kind:string;by:string;url:string;sign:boolean;due?:number};
export function ActionQueue({actor,data,actionable}:{actor:string;data:Data;actionable:(t:Data['tickets'][number])=>boolean}){
 const [tick,refreshNow]=useState(0),[flows,setFlows]=useState(data.flows),[tickets,setTickets]=useState(data.tickets);
 const [items,set]=useState<Item[]>([]),[docs,update]=useState<Data['docs']>(data.docs),[query,search]=useState(''),[filter,choose]=useState('همه'),[error,warn]=useState(false);
 useEffect(()=>{
  let current=true;
  const read=async(path:string)=>{
   const r=await fetch(apiBase+path,{headers:{'X-Account':actor},cache:'no-store'});
   if(!r.ok)throw Error();
   return r.json()
  };
  const refresh=async()=>{
   if(document.hidden)return;
   try{
    const [papers,f,t]=await Promise.all([read('papers/queue'),read('flows'),read('inbox')]);
    if(current){setFlows(f);setTickets(t);set(papers.items);update(papers.documents);warn(false)}
   }catch{if(current)warn(true)}
  };
  const poll=setInterval(refresh,60000);void refresh();window.addEventListener('focus',refresh);
  return ()=>{current=false;clearInterval(poll);window.removeEventListener('focus',refresh)};
 },[actor,data.docs,tick]);
 const rows:Entry[]=[];
 for(const p of items)if(p.required&&!p.signed&&(!p.next||p.next===actor))rows.push({id:String(p.id),title:p.title,by:p.author,kind:p.meeting?'صورت‌جلسه':'گزارش',sign:true,due:p.due,url:'/connect#paper-'+p.id});
 for(const d of docs||[]){
  const c=d.lifecycle;
  if(c?.pending||c?.state==='review'&&c.reviewer===actor)rows.push({id:'DOC-'+d.id.slice(0,8),kind:'سند',by:d.owner,title:d.title,sign:true,url:'/documents?open='+d.id,due:c.expires?Date.parse(c.expires+'T23:59:59+03:30'):0});
 }
 for(const t of tickets)if(actionable(t))rows.push({id:t.id.slice(0,8),title:t.title,kind:'درخواست',by:t.author,url:'/inbox#'+t.id,sign:false});
 for(const c of flows?.cases||[])if(c.actionable||c.state==='returned'&&c.author===actor)rows.push({id:c.number,kind:c.state==='returned'?'اصلاح':c.category,title:c.title,sign:!!(c.actionable&&c.steps[c.index]?.signed),by:c.author,due:c.due,url:'/inbox#'+c.id});
 const late=(r:Entry)=>!!r.due&&r.due<Date.now();
 const visible=rows.filter(r=>(filter==='همه'||(filter==='امضا'?r.sign:late(r)))&&[r.title,r.kind,r.id,r.by].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>(a.due||Infinity)-(b.due||Infinity));
 return <section className="sy-box sy-actions">
 <header className="flex gap-3 items-center"><Inbox size={22}/><h1 className="font-bold text-lg">کارتابل یکپارچه</h1>
 <button className="ms-auto p-2" aria-label="تازه‌سازی کارتابل" onClick={()=>refreshNow(n=>n+1)}><RefreshCw size={16}/></button></header>
 <div className="flex flex-wrap gap-2">{([['همه',rows.length,Inbox],['امضا',rows.filter(r=>r.sign).length,PenLine],['معوق',rows.filter(late).length,Clock3]] as const).map(([name,n,Icon])=><button className="flex flex-1 justify-center items-center gap-2 py-3 px-2 rounded-xl bg-slate-400/10 aria-pressed:bg-blue-900 aria-pressed:text-white" key={name} aria-pressed={filter===name} onClick={()=>choose(name)}><Icon size={15}/>{name} <b>{n.toLocaleString('fa')}</b></button>)}</div>
 <label className="flex gap-2 items-center rounded-xl border border-slate-400/25 p-3"><Search size={16}/><input className="flex-1 min-w-0 bg-transparent" type="search" aria-label="جست‌وجوی کارتابل" placeholder="عنوان، شماره یا فرستنده" value={query} onChange={e=>search(e.target.value)}/></label>
 {error&&<p role="alert">تازه‌سازی اسناد و گزارش‌ها انجام نشد.</p>}
 {!visible.length&&!error&&<p className="text-center opacity-70 p-3">{query||filter!=='همه'?'موردی با این فیلتر پیدا نشد.':'اقدامی در انتظار شما نیست.'}</p>}
 <div className="max-h-96 overflow-auto">{visible.map(r=><Link key={r.url} className="flex items-center gap-3 border-b border-slate-400/20 py-4 hover:bg-slate-400/5" to={r.url}>
 <span className="flex-1 min-w-0"><small>{r.kind} · <bdi>{r.id}</bdi> · {r.by}</small><b className="block">{r.title}</b>
 {!!r.due&&<small className={late(r)?'text-rose-500':''}>{late(r)?'گذشته از مهلت':'مهلت'} · {new Date(r.due).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'})}</small>}</span>
 <span className="text-xs font-bold brand-text">{r.sign?'بررسی و امضا':'رسیدگی'}</span><ArrowLeft size={15}/></Link>)}</div></section>
}
