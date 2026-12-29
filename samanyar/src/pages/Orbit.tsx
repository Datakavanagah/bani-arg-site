import {useState,useRef,useEffect} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {Maximize2,Minimize2,ZoomIn,ZoomOut,RotateCcw,Network,ChevronLeft,Compass,Scale,Cpu,BriefcaseBusiness,Landmark,ArrowUpLeft,Search,LayoutDashboard,ChevronDown} from 'lucide-react';
import type {Project} from '../types';
import type {NavItem} from '../data/navigation';
import type {Structure} from './Organization';

const groups=[
 ['technical','فنی','مدیر پروژه|دفتر فنی|طراحی و محاسبات|تدارکات و انبار|متره و برآورد|HSE','#00958d'],
 ['legal','حقوقی','امور پیمان و قراردادها|کارشناس حقوقی|کارشناس املاک|مستندسازی','#1479a4'],
 ['technology','فناوری','هوش مصنوعی|IT|آمار و ساماندهی|ارتباطات|روابط عمومی','#336bc4'],
 ['commercial','بازرگانی','املاک و مستغلات|سرمایه‌گذاری داخلی|سرمایه‌گذاری خارجی|خرید و فروش پروژه|توسعه','#08869e'],
 ['finance','اداری و مالی','دبیرخانه|حسابداری|پرسنلی|اداری','#008371']
];
const icons=[Compass,Scale,Cpu,BriefcaseBusiness,Landmark];
const destinations=[
 ['tech-pm','tech-office','tech-design','supply','tech-boq','tech-hse'],
 ['legal-contracts','legal-cases','legal-realestate','documents'],
 ['it-ai','it-services','it-stats','it-infra','it-pr'],
 ['com-property','com-domestic','com-foreign','com-sales','com-market'],
 ['inbox','fin-acc','fin-personnel','hr']
];
const samples=['شبکه ملی زنجیره‌سازی مجتمع‌های صنفی','سایت جامع صنوف مزاحم اراک','مجتمع صنفی سامان','اکوسیستم جامع خدمات خودرویی','پایش هوشمند شهری و لجستیک','ساماندهی کارگران ساختمانی'];
const fa=(n:number)=>n.toLocaleString('fa-IR');
const point=(deg:number,r:number)=>[r*Math.cos(deg*Math.PI/180),r*Math.sin(deg*Math.PI/180)];
function Caption({title,width,size,color='#102f50'}:{title:string;width:number;size:number;color?:string}){
 const lines:string[]=[];
 for(const word of title.split(' ')){
 const prev=lines.at(-1);
 if(prev&&(prev.length+word.length+1)*size*.52<=width)lines[lines.length-1]+=' '+word;
 else lines.push(word)
 }
 const rows=lines.length>3?[...lines.slice(0,2),lines[2].slice(0,10)+'…']:lines;
 return <text textAnchor="middle" fill={color} fontSize={size} fontWeight="bold" pointerEvents="none">{rows.map((s,i)=><tspan key={i} x="0" y={(i-(rows.length-1)/2)*size*1.35+size*.31} textLength={s.length*size*.54>width?width:undefined} lengthAdjust="spacingAndGlyphs">{s}</tspan>)}</text>
}
type Props={org:string;nodes:Structure['nodes'];people:Structure['people'];projects:Project[];items:NavItem[];tree:(id:string)=>void};
export function Orbit({org,nodes,people,projects,items,tree}:Props){
 const [active,focus]=useState(''),[zoom,scale]=useState(1),[full,expand]=useState(false),[sample,preview]=useState(true),[offset,page]=useState(0);
 const view=useRef<HTMLDivElement>(null);
 const dragging=useRef<{x:number;y:number;l:number;t:number}|null>(null);
 const moved=useRef(false);
 useEffect(()=>{const v=view.current;if(v){v.scrollLeft=(v.scrollWidth-v.clientWidth)/2;v.scrollTop=(v.scrollHeight-v.clientHeight)/2}},[zoom,full]);
 useEffect(()=>{if(!full)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')expand(false)};document.addEventListener('keydown',close);const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=old;document.removeEventListener('keydown',close)}},[full]);
 const current=groups.find(g=>g[0]===active);
 const navigate=useNavigate();
 const [query,search]=useState('');
 const [hover,light]=useState('');
 const links:Pick<NavItem,'id'|'path'|'label'|'subItems'>[]=items.flatMap(i=>[i,...(i.subItems??[])]);
 const get=(id:string)=>links.find(i=>i.id===id);
 const dashboard=(id:string)=>get(id)?.subItems?.find(s=>s.path.endsWith('/dashboard'));
 const matches=links.filter(i=>!i.subItems?.length&&i.label.includes(query.trim())&&i.id!=='organization');
 const selected=hover||active;
 const unit=nodes.find(n=>n.department===active);
 const children=nodes.filter(n=>n.parent===unit?.id);
 const project=projects.find(p=>'p'+p.id===active);
 const shown=sample?samples:projects.slice(offset,offset+6).map(p=>p.title);
 const click=(key:string,path?:string,unitId?:string)=>{
 const go=()=>{if(unitId)tree(unitId);else if(path)navigate(path);else focus(key===active?'':key)};
 return {role:path?'link':'button',tabIndex:0,onPointerEnter:()=>light(key),onPointerLeave:()=>light(''),onClick:()=>{if(!moved.current)go()},onKeyDown:(e:React.KeyboardEvent)=>{if(['Enter',' '].includes(e.key)){e.preventDefault();go()}}}
 };
 const tips=active==='advisors'?'تیم مشاوران':current?'معاونت '+current[1]:project?.title??(active.startsWith('s:')?samples[+active.slice(2)]:sample?'بانی ارگ مشاغل':org);
 const action='rounded-xl p-2 hover:bg-indigo-500/10 transition';
 return <section className={'orbit-panel bg-white dark:bg-[#10192c] overflow-hidden border border-slate-200 dark:border-slate-700 '+(full?'fixed inset-0 z-[100] overflow-y-auto':'rounded-3xl')}>
 <style>{`
 .orbit-map{background:radial-gradient(ellipse at center,#e1f4f3 0%,#f6fbfe 60%,#eef4fc 100%);direction:ltr}
 .orbit-map svg{direction:rtl;user-select:none;display:block;margin:auto}
 .orbit-map g[role]{cursor:pointer;outline:none}
 .orbit-map .pulse{transition:transform .28s cubic-bezier(.2,.8,.2,1);transform-box:fill-box;transform-origin:center}
 .orbit-map g[role]:is(:hover,:focus-visible) .pulse{transform:scale(1.075)}
 .orbit-map g[role]:focus-visible circle{stroke:#7553de;stroke-width:6}
 .orbit-map g[role=link]:hover .pulse,.orbit-map g[role=link]:focus-visible .pulse{filter:drop-shadow(0 5px 10px #0f55774a)}
 .orbit-map g[role=link]:hover .pulse>circle:first-child{stroke:#f99a30}
 .orbit-map g[role=link]:hover .go{fill:#fb8620}
 .orbit-map .sector{transition:opacity .3s ease}
 .orbit-map .spin{animation:orbit-turn 110s linear infinite}
 @keyframes orbit-turn{to{transform:rotate(360deg)}}
 @media(prefers-reduced-motion:reduce){.orbit-map *{animation:none!important;transition:none!important}}
 @media(max-width:900px){.orbit-panel{overflow-y:auto}.orbit-map{height:clamp(330px,86vw,670px)!important}}
 `}</style>
 <header className="flex items-center flex-wrap gap-2 p-3 border-b dark:border-slate-700">
 <Network size={20} className="text-teal-500"/><b className="me-auto">{sample?'طرح مرجع بانی ارگ مشاغل':org}</b>
 <button className={action+' text-xs text-indigo-500'} onClick={()=>{preview(!sample);focus('')}}>{sample?'نمایش اطلاعات سازمان':'نمای طرح مرجع'}</button>
 <button className={action} aria-label="بزرگ‌نمایی" onClick={()=>scale(Math.min(3,zoom+.4))}><ZoomIn size={18}/></button>
 <button className={action} aria-label="کوچک‌نمایی" onClick={()=>scale(Math.max(.6,zoom-.4))}><ZoomOut size={18}/></button>
 <button className={action} aria-label="بازنشانی" onClick={()=>{focus('');scale(1);page(0)}}><RotateCcw size={17}/></button>
 <button className={action} aria-label={full?'خروج از تمام‌صفحه':'تمام‌صفحه'} onClick={()=>expand(!full)}>{full?<Minimize2 size={18}/>:<Maximize2 size={18}/>}</button>
 </header>
 <div className="grid lg:grid-cols-[minmax(0,1fr)_260px]" dir="ltr">
 <div ref={view} className="orbit-map overflow-auto min-w-0" style={{height:full?'calc(100dvh - 74px)':'clamp(490px,76vh,920px)',cursor:'grab'}}
 onPointerDown={e=>{moved.current=false;const v=e.currentTarget;dragging.current={x:e.clientX,y:e.clientY,l:v.scrollLeft,t:v.scrollTop}}}
 onPointerMove={e=>{const d=dragging.current;if(!d||e.pointerType!=='mouse'||!e.buttons)return;const v=e.currentTarget;if(Math.abs(e.clientX-d.x)+Math.abs(e.clientY-d.y)>5){moved.current=true;v.setPointerCapture(e.pointerId);v.scrollLeft=d.l+d.x-e.clientX;v.scrollTop=d.t+d.y-e.clientY}}}
 onPointerUp={()=>dragging.current=null} onPointerCancel={()=>dragging.current=null}>
 <svg viewBox="-650 -565 1300 1130" style={{height:zoom*100+'%',width:zoom*100+'%',minWidth:'min(100%,520px)',maxWidth:'none'}} aria-label="نقشه شعاعی معاونت‌ها و پروژه‌ها">
 <defs>
 <linearGradient id="navy" x2="0.8" y2="1"><stop stopColor="#164e76"/><stop offset="1" stopColor="#071d3b"/></linearGradient>
 <linearGradient id="sun" x2="0.25" y2="1"><stop stopColor="#ffba46"/><stop offset=".55" stopColor="#f78317"/><stop offset="1" stopColor="#d8540a"/></linearGradient>
 <filter id="lift" x="-60%" y="-60%" width="220%" height="230%"><feDropShadow dx="0" dy="7" stdDeviation="9" floodColor="#082448" floodOpacity=".18"/></filter>
 </defs>
 <defs><pattern id="orbitDots" width="21" height="21" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.25" fill="#699db8" opacity=".23"/></pattern></defs>
 <rect x="-650" y="-565" width="1300" height="1130" fill="url(#orbitDots)"/>
 <circle r="483" fill="#ffffff" stroke="#133858" strokeWidth="5"/>
 <circle r="469" className="spin" stroke="#a8bdce" strokeDasharray="2 12" strokeWidth="5" fill="none"/>
 <circle r="316" fill="none" stroke="#bcd7df" strokeDasharray="5 8"/>
 {groups.map(([key,title,refs,color],i)=>{
 const a=-90+i*72,[x,y]=point(a,218),start=point(a-35.5,454),end=point(a+35.5,454);
 const Icon=icons[i];
 const dept=nodes.find(n=>n.department===key);
 const units=nodes.filter(n=>n.parent===dept?.id);
 const leaves=!sample&&units.length?units.slice(0,6).map(n=>n.name):refs.split('|');
 return <g key={key} className="sector" opacity={groups.some(g=>g[0]===selected)&&selected!==key?.49:1}>
 <path d={'M0 0 L'+start.join(' ')+' A454 454 0 0 1 '+end.join(' ')+' Z'} fill={color} opacity={selected===key?.24:.105}/>
 <line x2={x} y2={y} stroke="#143959" strokeWidth="10"/>
 {leaves.map((text,j)=>{
 const angle=a+(j-(leaves.length-1)/2)*Math.min(17,(leaves.length===6?62:56)/(leaves.length-1||1));
 const [cx,cy]=point(angle,391);
 const sub=!sample?units[j]:undefined;
 const dest=sub?undefined:get(destinations[i][j]);
 return <g key={j}>
 <line x1={x} y1={y} x2={cx} y2={cy} stroke={color} strokeWidth="3.5"/>
 <g transform={'translate('+cx+' '+cy+')'} {...click(key,dest?.path,sub?.id)} aria-label={text}>
 <title>{dest?'ورود به '+dest.label:sub?'مشاهده '+text:text}</title><g className="pulse"><circle r="40" fill="#fff" stroke={color} strokeWidth="3.5"/><Caption title={text} width={69} size={text.length>14?13:15}/>{(dest||sub)&&<g transform="translate(29 -29)"><circle className="go" r="11" fill={color} stroke="white" strokeWidth="2"/><ArrowUpLeft x={-7} y={-7} size={14} color="white" strokeWidth={3}/></g>}</g>
 </g></g>})}
 <g transform={'translate('+x+' '+y+')'} {...click(key,dashboard(key)?.path)} aria-label={'معاونت '+title}>
 <title>{dashboard(key)?.label||title}</title><g>
 <g className="pulse"><circle r="84" fill={color} filter="url(#lift)"/><circle r="77" fill="url(#navy)" stroke="white" strokeWidth="2"/>
 <text textAnchor="middle" y="-13" fontSize="18" fill="#b3ebf2">معاونت</text><text textAnchor="middle" y="23" fontWeight="bold" fontSize={i===4?21:26} fill="white">{title}</text>
 <circle cy="-75" r="23" fill={selected===key?'#ff9635':color} stroke="white" strokeWidth="3"/><Icon x={-13} y={-88} size={26} color="white"/></g></g></g></g>})}
 <path d="M0 0V251" stroke="#f08e24" strokeWidth="6"/>
 <g transform="translate(0 251)" {...click('advisors',get('legal-advisors')?.path)} aria-label="تیم مشاوران"><g className="pulse"><circle r="55" fill="#fff7e9" stroke="#f39830" strokeWidth="4"/><Caption width={85} size={19} title="تیم مشاوران"/></g></g>
 <g {...click('',get('ceo')?.path)} aria-label="مدیرعامل"><g className="pulse">
 <circle r="111" fill="white" filter="url(#lift)" stroke="#ffac46" strokeWidth="3"/><circle r="100" fill="url(#sun)"/>
 <LayoutDashboard x={-17} y={-62} size={34} color="white"/><text fontSize="33" fill="white" textAnchor="middle" fontWeight="bold" y="9">مدیرعامل</text>
 <path d="M-25 34H25" stroke="#fff9" strokeWidth="3"/></g></g>
 <g transform="translate(0 -493)" {...click('projects',get('projects')?.path)} aria-label="پروژه‌های شرکت"><rect x="-135" y="-29" width="270" height="58" rx="28" fill="url(#sun)" filter="url(#lift)"/>
 <text textAnchor="middle" fill="white" y="8" fontWeight="bold" fontSize="22">پروژه‌های شرکت</text></g>
 {shown.map((name,i)=>{
 const deg=[-60,0,60,120,180,240][i], [x,y]=point(deg,527),[cx,cy]=point(deg,462);
 const key=sample?'s:'+i:'p'+projects[offset+i].id;
 return <g key={key}><line x1={x} y1={y} x2={cx} y2={cy} stroke="#ee952e" strokeWidth="5"/>
 <circle cx={cx} cy={cy} r="8" fill="#ee952e"/>
 <g transform={'translate('+x+' '+y+')'} {...click(key,sample?undefined:'/projects/'+projects[offset+i].id)} aria-label={name}><title>{name}</title><g className="pulse">
 <rect x="-101" y="-45" width="202" height="90" rx="35" stroke="#f09029" strokeWidth="4" fill={active===key?'#ffdc9e':'#fff8ea'} filter="url(#lift)"/>
 <Caption width={175} size={17} title={name}/></g></g></g>})}
 </svg></div>
 <aside dir="rtl" className="p-4 space-y-3 overflow-auto lg:max-h-[85vh] text-sm">
 <div className="rounded-2xl bg-gradient-to-bl from-[#154b68] to-[#0b1c3e] p-4 text-white">
 <span className="text-[11px] text-teal-200">{sample?'طرح مرجع · دسترسی‌های حساب شما':'ساختار ثبت‌شده'}</span>
 <h2 className="font-bold text-base my-2">{tips}</h2>
 {active.startsWith('s:')?<p className="text-xs leading-6">عنوان نمونه در طرح مرجع</p>:<p className="text-xs leading-6 text-slate-200">برای ورود، روی بخش‌های فلش‌دار یا نام معاونت مجاز کلیک کنید.</p>}
 {get('ceo')&&<Link className="mt-3 flex gap-2 items-center text-xs font-bold rounded-lg bg-white/15 p-2" to="/ceo"><LayoutDashboard size={16}/>داشبورد مدیرعامل<ArrowUpLeft className="ms-auto" size={15}/></Link>}
 </div>
 <label className="flex items-center gap-1 rounded-xl p-2 border border-slate-200 dark:border-slate-700"><Search size={16} className="text-slate-400"/><input className="w-full min-w-0 bg-transparent outline-none text-xs" placeholder="جست‌وجوی بخش‌ها" value={query} onChange={e=>search(e.target.value)}/></label>
 {query.trim()?<div>{matches.length===0&&<p>بخشی پیدا نشد.</p>}{matches.map(s=><Link className="flex justify-between p-2 rounded-lg hover:bg-teal-500/10" key={s.path} to={s.path}>{s.label}<ArrowUpLeft size={15}/></Link>)}</div>:<>
 {groups.map(([k,t,,color],i)=>{
 const Icon=icons[i],list=get(k)?.subItems||[];
 return <div key={k}>
 <button onClick={()=>focus(active===k?'':k)} onMouseEnter={()=>light(k)} onMouseLeave={()=>light('')} className={'flex items-center gap-2 px-2 py-1.5 w-full rounded-xl '+(selected===k?'bg-teal-500/10':'hover:bg-indigo-500/5')} aria-expanded={active===k}>
 <span className="p-2 rounded-xl" style={{background:color+'17',color}}><Icon size={17}/></span>
 <span className="font-bold text-xs">معاونت {t}</span>
 {active===k?<ChevronDown className="ms-auto" size={15}/>:<ChevronLeft className="ms-auto" size={15}/>}</button>
 {active===k&&<div className="ms-5 ps-3 border-s border-teal-500/40 text-xs">
 {list.map(s=><Link key={s.path} className="flex justify-between items-center py-2 hover:text-teal-600" to={s.path}>{s.label}<ArrowUpLeft size={14}/></Link>)}
 {!list.length&&<p className="text-slate-500 py-2">دسترسی مستقیم ندارید.</p>}
 {!sample&&unit&&<button className="text-indigo-500 py-2" onClick={()=>tree(unit.id)}>مشاهده در ساختار درختی</button>}
 {!sample&&children.map(c=><button key={c.id} onClick={()=>tree(c.id)} className="block py-1">{c.name}</button>)}
 {!sample&&people.filter(p=>p.unit===unit?.name).map(p=><p key={p.id}>{p.fullName||p.id} · {p.position||p.unit}</p>)}
 </div>}</div>})}
 <div className="grid grid-cols-2 gap-2 border-t pt-3 dark:border-slate-700">
 {['projects','hr','inbox','supply','documents','reports'].map(k=>{const target=get(k);return target&&<Link key={k} className="text-[11px] font-bold p-2 rounded-lg bg-slate-100 dark:bg-white/5 hover:text-teal-600" to={target.path}>{target.label}</Link>})}</div>
 <p className="text-xs leading-6 text-slate-500">{sample?'پروژه‌های حلقه بیرونی نمونه‌اند. برای ورود به پروژه واقعی، نمایش اطلاعات سازمان را بزنید.':fa(nodes.length)+' واحد · '+fa(projects.length)+' پروژه مجاز'}</p>
 {!sample&&projects.length>6&&<button className="text-indigo-500" onClick={()=>{page(offset+6>=projects.length?0:offset+6);focus('')}}>پروژه‌های بعدی</button>}
 </>}
 </aside></div>
 </section>
}
