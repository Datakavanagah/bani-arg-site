import {persianDate} from './PersianField';
import {useId,type ReactNode} from 'react';
import {Boxes,CalendarDays,Inbox,Users,ShieldCheck,Files,ChartNoAxesCombined,Layers,BriefcaseBusiness,Scale,Cpu,Wrench,Wallet,FolderKanban,Network,LockKeyhole,ArrowUpLeft} from 'lucide-react';
import type {Project} from '../types';
import {Link} from 'react-router-dom';
import {formatCurrency} from '../utils/format';
import './module.css';

const styles:Record<string,[typeof Boxes,string,string]>={
 connect:[Inbox,'#155d74','#54d7cc'],
 projects:[FolderKanban,'#4435b4','#9688ff'],supply:[Boxes,'#125f68','#33cfb7'],
 meetings:[CalendarDays,'#3253b0','#77baff'],hr:[Users,'#6437aa','#c097ff'],
 users:[ShieldCheck,'#214c9b','#68c4ff'],documents:[Files,'#176667','#61d8cb'],
 reports:[ChartNoAxesCombined,'#43399c','#9994ff'],inbox:[Inbox,'#393bb5','#9096ff'],
 commercial:[BriefcaseBusiness,'#99471a','#ffb957'],legal:[Scale,'#6237a6','#c792ff'],
 technology:[Cpu,'#076275','#3edacb'],technical:[Wrench,'#254998','#7cbeff'],
 finance:[Wallet,'#106157','#48c7ab'],organization:[Network,'#234989','#70bbff'],
 password:[LockKeyhole,'#33449b','#98a9ff'],ceo:[Layers,'#333399','#9b9dff']
};
export function Module({area,title,hint,kicker,children,actions,subtitle}:{area:string;title:string;hint?:ReactNode;kicker?:ReactNode;children?:ReactNode;actions?:ReactNode;subtitle?:ReactNode}){
 const [Icon,primary,light]=styles[area]??styles.ceo;
 const id=useId().replace(/:/g,'');
 return <section className="modHero" style={{'--tone':primary,'--shine':light} as React.CSSProperties}>
  <svg className="modArt" viewBox="0 0 340 164" aria-hidden="true" fill="none">
   <defs>
    <linearGradient id={id+'p'} x2=".8" y2="1"><stop stopColor="#fff" stopOpacity=".84"/><stop offset="1" stopColor={light} stopOpacity=".32"/></linearGradient>
    <pattern id={id+'g'} width="28" height="16" patternUnits="userSpaceOnUse"><path d="M0 8 14 0 28 8 14 16Z" stroke="white" opacity=".14" strokeWidth=".6"/></pattern>
   </defs>
   <path d="M0 0H330V164H0Z" fill={'url(#'+id+'g)'}/>
   {[0,1,2].map(n=><g key={n} transform={'translate(0 '+(37-n*18)+')'}>
     <path d="M69 68Q60 63 69 58L138 19Q146 14 155 19L224 58Q233 63 224 68L155 108Q146 113 138 108Z" fill={n===2?'url(#'+id+'p)':primary} stroke="white" strokeOpacity=".7"/>
     <path d="M65 64V71L138 114Q146 119 155 114L228 71V64L155 107Q146 112 138 107Z" fill={light} opacity=".7"/>
   </g>)}
   <path d="M0 113H52L86 133M202 35L235 16H302M201 132L240 110H285" stroke="white" strokeOpacity=".6" strokeDasharray="4 4"/>
   {[[52,113],[235,16],[240,110]].map(([x,y])=><circle key={x} cx={x} cy={y} r="4" fill="white"/>)}
   <Icon x="120" y="35" width="54" height="54" stroke="white" strokeWidth="1.6"/>
  </svg>
  <div className="modText"><small>{kicker}</small><h1>{title}</h1><div>{hint??subtitle}</div></div>
  {(actions||children)&&<div className="modActions">{actions}{children}</div>}
 </section>
}

export function PortfolioCard({p,base,unit}:{p:Project;base:string;unit:'تومان'|'ریال'}){
 const [Icon,tone]=styles[p.deputyKey]??styles.projects;
 const tasks=p.tasks.filter(t=>t.status!=='تکمیل‌شده');
 const next=tasks.find(t=>t.priority==='بالا')??tasks[0];
 return <Link to={base+'/'+p.id} className="portfolioTile" style={{'--tone':tone} as React.CSSProperties}>
  <div className="flex items-center gap-3"><span className="tileIcon"><Icon size={20}/></span><bdi className="text-xs opacity-70">{p.code}</bdi>
   <span className={'ms-auto text-xs '+(p.status==='عقب‌افتاده'?'text-rose-500':'text-teal-600 dark:text-teal-300')}>● {p.status}</span></div>
  <h3>{p.title}</h3><span className="text-xs opacity-80">{p.manager} · {p.location}</span>
  <div className="flex justify-between mt-6 text-xs"><span>پیشرفت پروژه</span><b>{p.progress.toLocaleString('fa')}٪</b></div>
  <div className="tileLine"><div style={{width:p.progress+'%'}}/></div>
  <div className="text-xs mb-3 opacity-80">{tasks.length.toLocaleString('fa')} کار باز · پایان {persianDate(p.endDate)}</div>
  <div className="text-xs mb-4">{formatCurrency(p.budgetTotal,unit)} بودجه · {p.budgetTotal?Math.round(p.budgetSpent*100/p.budgetTotal).toLocaleString('fa')+'٪ مصرف‌شده':'بدون سقف ثبت‌شده'}</div>
  <span className="text-xs opacity-70 mb-4">{p.deputyTitle} · {p.description}</span>
  <div className="mt-auto border-t border-slate-400/20 pt-4 flex gap-2 items-center text-xs">
    <span className="truncate">{next?'پیگیری · '+next.title:'مشاهده جزئیات پروژه'}</span><ArrowUpLeft className="ms-auto shrink-0" size={17}/>
  </div>
 </Link>
}
