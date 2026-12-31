import {useState,type ReactNode} from 'react';
import {BarChart3,Files,Layers,Printer,Search,ChevronLeft} from 'lucide-react';
import {groups,type Model} from './Office';
import './reports.css';

const fa=(n:number)=>n.toLocaleString('fa-IR');
const norm=(s:string)=>s.trim().toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s‌]/g,'');
export default function ReportsHub({model,children,forms}:{model:Model;children:ReactNode;forms:ReactNode}){
  const [view,setView]=useState('performance');
  const [query,search]=useState(''),[section,choose]=useState('');
  const key=norm(query);
  const filtered=groups(model).map(g=>({...g,rows:g.rows.filter(r=>!key||norm(r).includes(key))}));
  const shown=filtered.filter(g=>g.rows.length&&(!section||section===g.name));
  const tabs=[
    {id:'performance',title:'عملکرد',icon:BarChart3},
    {id:'sections',title:'بخش‌ها',icon:Layers},
    ...(forms?[{id:'forms',title:'فرم‌ها',icon:Files}]:[])
  ];
  return <div className="rp">
    <header className="rp-head">
      <div><small>{model.user.name} · {new Date().toLocaleDateString('fa-IR',{dateStyle:'long',timeZone:'Asia/Tehran'})}</small>
        <h1>گزارش‌های مدیریتی</h1></div>
      <button type="button" onClick={()=>window.print()} className="print:hidden"><Printer size={17}/>چاپ و PDF</button>
    </header>
    <nav aria-label="نوع گزارش" className="print:hidden">{tabs.map(({id,title,icon:Icon})=>
      <button key={id} aria-pressed={id===view} onClick={()=>setView(id)}><Icon size={17}/>{title}</button>)}</nav>
    <div hidden={view!=='performance'}>{children}</div>
    <div hidden={view!=='forms'}>{forms}</div>
    <div hidden={view!=='sections'}>
      <section className="rp-card">
        <div className="rp-line"><h2>مرور بخش‌ها</h2>
          <label className="rp-search print:hidden"><Search size={17}/><input type="search" aria-label="جستجو در بخش‌ها" placeholder="جستجو در عنوان‌ها" value={query} onChange={e=>search(e.target.value)}/></label>
        </div>
        <div className="rp-categories print:hidden">
          {[{name:'',rows:filtered.flatMap(g=>g.rows)},...filtered].map(g=>
            <button key={g.name} aria-pressed={section===g.name} onClick={()=>choose(g.name)}>
              {g.name||'همه'} <b>{fa(g.rows.length)}</b>
            </button>)}
        </div>
        {!shown.length&&<p className="sy-empty">برای این انتخاب گزارشی پیدا نشد.</p>}
        {shown.map(g=><div className="rp-list" key={g.name}><h3>{g.name} · {fa(g.rows.length)}</h3>
          {g.rows.map((row,i)=><p key={i}><ChevronLeft size={14}/>{row}</p>)}
        </div>)}
      </section>
    </div>
  </div>
}
