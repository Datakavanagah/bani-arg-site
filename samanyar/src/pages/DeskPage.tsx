import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpLeft, ChevronLeft, Check, SlidersHorizontal, CalendarDays, FolderKanban, Inbox, Files, ChartColumn, Wallet, Landmark, LayoutDashboard, Compass, Boxes, MessagesSquare, Users, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SIDEBAR_NAVIGATION } from '../data/navigation';
import { Modal } from '../components/ui/Modal';
import { Card } from '../components/ui/Card';
import { toPersianDigits as fa } from '../utils/format';
import type { UserRole } from '../types';

const profiles = {
  ceo: ['تصمیم‌های پیش رو', '#4338ca', 'ceo inbox reports meetings'],
  deputy: ['وضعیت معاونت‌ها', '#036679', 'inbox meetings projects reports'],
  unit_manager: ['کارهای باز واحدها', '#6941b8', 'meetings projects inbox documents'],
  expert: ['پیگیری درخواست‌ها', '#1657a7', 'inbox documents it-support meetings'],
  accountant: ['اسناد موقت حسابداری', '#07675f', 'fin-acc fin-treasury fin-budget reports'],
  project_manager: ['پیشرفت پروژه‌ها', '#98461f', 'projects tech-office tech-boq meetings'],
  viewer: ['پروژه‌های راهبردی', '#384e92', 'reports projects documents meetings'],
} satisfies Record<UserRole, string[]>;

const icons = {supply:Boxes,connect:MessagesSquare,hr:Users,users:ShieldCheck,projects:FolderKanban, meetings:CalendarDays, inbox:Inbox, documents:Files,
  reports:ChartColumn, 'fin-acc':Wallet, 'fin-treasury':Landmark, ceo:LayoutDashboard};
type Row = { title:string; detail:string; path:string; value:string; progress?:number };

export type DeskModel={displayName?:string;id:string;org:string;role:UserRole;roleTitle:string;rows:Row[];title:string;
  links:{id:string;label:string;path:string}[];today:{id:string;title:string;time:string}[]};
export function DeskPage({central}:{central?:DeskModel}) {
  const {currentRole, currentUserName, settings} = useApp();
  const storage = central ? JSON.stringify(['server-desk',central.org,central.id,central.role]) : JSON.stringify(['desk-v1',settings.organizationName,currentRole,currentUserName]);
  return <Workspace central={central} key={storage} storage={storage}/>;
}

function Workspace({storage,central}:{storage:string;central?:DeskModel}) {
  const {currentRole: role, currentRoleDef, currentUserName, deputies, deputyTasks, projects, requests, accountingEntries, meetings, showToast} = useApp();
  const [defaultTitle, color, defaults] = profiles[central?.role ?? role];
  const title=central?.title ?? defaultTitle;
  const allowed = (id:string) => central ? central.links.some(l=>l.id===id) : currentRoleDef.allowedSections.includes(id);
  const links = central?.links.filter(i=>i.id!=='desk') ?? SIDEBAR_NAVIGATION.filter(i=>allowed(i.id)).flatMap(i=>i.subItems || [i]);
  const valid = (id:string) => links.some(l=>l.id===id);
  const initial = central ? links.slice(0,4).map(l=>l.id) : defaults.split(' ').filter(valid);
  const [pins,setPins] = useState<string[]>(()=>{
    try {
      const saved = JSON.parse(localStorage.getItem(storage) || 'null');
      const items = Array.isArray(saved) && saved.filter(valid).slice(0,4);
      if (items && items.length) return items;
    } catch { /* use role defaults */ }
    return initial;
  });
  const [draft,setDraft] = useState<string[]|null>(null);
  const [expanded,setExpanded] = useState(false);
  const [query,setQuery] = useState('');
  function save() {
    if (!draft?.length) return;
    setPins(draft);
    try { localStorage.setItem(storage, JSON.stringify(draft)); }
    catch { showToast('info','ذخیره انجام نشد','تغییرات فقط تا خروج از این صفحه باقی می‌ماند.'); }
    setDraft(null);
  }
  const today = central?.today ?? meetings.filter(m=>m.status==='امروز');
  function focus(): Row[] {
    switch(role) {
      case 'accountant': return accountingEntries.filter(e=>e.status==='موقت').map(e=>({
        title:e.description || e.accountTitle,detail:e.accountTitle+' · '+e.date,value:e.docNumber,path:'/deputies/finance/accounting'}));
      case 'deputy': return deputies.filter(d=>allowed(d.key)).sort((a,b)=>a.health-b.health).map(d=>({
        title:d.title,detail:fa(d.openTasks)+' کار باز',path:d.route,value:fa(d.health)+'٪ سلامت',progress:d.health}));
      case 'unit_manager': return deputyTasks.filter(t=>allowed(t.deputyKey)&&t.status!=='تکمیل‌شده').sort((a,b)=>Number(b.priority==='فوری')-Number(a.priority==='فوری')).map(t=>({
        title:t.title,detail:t.assignee+' · '+t.dueDate,value:t.priority,path:'/deputies/'+t.deputyKey+'/dashboard'}));
      case 'project_manager':
      case 'viewer': return projects.filter(p=>role==='viewer'?p.isStrategic:p.status!=='تکمیل‌شده')
        .sort((a,b)=>Number(b.status==='عقب‌افتاده')-Number(a.status==='عقب‌افتاده')).map(p=>({
          title:p.title,detail:p.status+' · '+p.manager,path:'/projects/'+p.id,value:fa(p.progress)+'٪',progress:p.progress}));
      default: return requests.filter(r=>role==='ceo'?r.status==='در انتظار تأیید':r.requester===currentUserName || r.box==='درخواست‌های من')
        .sort((a,b)=>Number(b.priority==='فوری')-Number(a.priority==='فوری')).map(r=>({
          title:r.title,detail:r.code+' · '+r.unit,value:role==='ceo'?r.priority:r.status,path:'/inbox?request='+encodeURIComponent(r.id)}));
    }
  }
  const rows=central?.rows ?? focus();
  const date=new Intl.DateTimeFormat('fa-IR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Tehran'}).format(new Date());
  return <div className="space-y-6">
    <section className="relative isolate overflow-hidden rounded-3xl p-6 text-white sm:p-8" style={{background:'radial-gradient(at 0 0,rgba(var(--accent-primary-rgb),.45),transparent 60%),#0B1020'}}>
      <svg aria-hidden="true" viewBox="0 0 480 210" className="absolute -left-10 top-0 -z-10 h-full opacity-20 sm:opacity-65" fill="none">
        {Array.from({length:24},(_,i)=><path key={i} d={`M-20 ${35+i*8} C120 ${320-i*11} 200 ${-155+i*9} 490 ${115+i*8}`} stroke="white" strokeOpacity=".44"/>)}
      </svg>
      <p className="flex flex-wrap items-center gap-2 text-xs text-white/85"><CalendarDays size={16}/>{date}</p>
      {central&&<Link className="sy-layout-link" to="/settings#team-settings" aria-label="چیدمان میز کار"><LayoutDashboard size={16}/><span>چیدمان میز کار</span></Link>}
      <h1 className="mt-4 text-xl font-black sm:text-2xl">سلام، <bdi>{central?.displayName || central?.id || currentUserName}</bdi></h1>
      <p className="mt-2 text-sm text-white/90">میز کار {central?.roleTitle ?? currentRoleDef.title}</p>
    </section>
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold">دسترسی سریع</h2>
        <button onClick={()=>{setDraft(pins);setQuery('')}} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-bold hover:bg-indigo-500/10"><SlidersHorizontal size={15}/>ویرایش میان‌برها</button>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {pins.map(id=>{
          const link=links.find(l=>l.id===id);
          const Icon=icons[id as keyof typeof icons] || Compass;
          return link && <Link key={id} to={link.path} className="sy-shortcut group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm font-bold transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-[#0F1526]">
            <span className="rounded-xl p-2.5 text-white" style={{color}}><Icon size={21}/></span>
            <span>{link.label}</span><ArrowUpLeft className="mr-auto hidden text-slate-400 group-hover:text-indigo-500 sm:block" size={16}/>
          </Link>
        })}
      </div>
    </section>
    <div className="grid items-start gap-5 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <h2 className="mb-2 flex items-center gap-3 font-bold">{title}<span className="rounded-lg bg-slate-100 px-2 py-1 text-xs dark:bg-slate-800">{fa(rows.length)}</span></h2>
        {!rows.length && <p className="sy-empty text-sm"><Check size={18}/>موردی برای پیگیری وجود ندارد.</p>}
        {(expanded?rows:rows.slice(0,4)).map((r,i)=><Link key={r.path+i} to={r.path} className="flex items-center gap-3 border-b border-slate-100 py-4 last:border-none hover:text-indigo-500 dark:border-slate-800">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold leading-6">{r.title}</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{r.detail}</p>
            {r.progress!==undefined && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"><div className="h-full rounded-full" style={{width:r.progress+'%',background:color}}/></div>}
          </div>
          <span className="text-xs font-bold">{r.value}</span><ChevronLeft size={16} className="text-slate-400"/>
        </Link>)}
        {rows.length>4 && <button className="pt-4 text-sm font-bold text-indigo-600 dark:text-indigo-300" onClick={()=>setExpanded(!expanded)}>{expanded?'نمایش کمتر':'نمایش همه'}</button>}
      </Card>
      <Card>
        {allowed('meetings') ? <>
          <h2 className="mb-4 font-bold flex items-center gap-2"><CalendarDays size={18} className="brand-text"/>جلسات امروز</h2>
          {today.map(m=><Link className="mb-5 block border-r-2 pr-3" style={{borderColor:color}} key={m.id} to="/meetings">
            <span className="text-xs text-slate-500 dark:text-slate-300">{m.time}</span>
            <p className="mt-1 text-sm font-semibold leading-6">{m.title}</p>
          </Link>)}
          {!today.length && <p className="mb-4 text-sm">برای امروز جلسه‌ای ثبت نشده.</p>}
          <Link className="text-sm font-bold text-indigo-600 dark:text-indigo-300" to="/meetings">تقویم جلسات</Link>
        </> : <>
          <h2 className="mb-4 font-bold">دفتر حسابداری</h2>
          {['موقت','تأییدشده'].map(s=><Link className="flex justify-between py-3 text-sm" key={s} to="/deputies/finance/accounting">{s}<b>{fa(accountingEntries.filter(e=>e.status===s).length)} سند</b></Link>)}
        </>}
      </Card>
    </div>
    <Modal open={draft!==null} onClose={()=>setDraft(null)} title="ویرایش میان‌برها" subtitle="تا چهار میان‌بر برای این نقش در همین مرورگر انتخاب کنید.">
      {draft && <div className="space-y-4">
        <input aria-label="جست‌وجوی بخش‌ها" className="w-full rounded-xl border border-slate-300 p-3 text-sm" value={query} onChange={e=>setQuery(e.target.value)} placeholder="جست‌وجوی بخش‌ها"/>
        <div className="grid max-h-[40vh] grid-cols-2 gap-2 overflow-auto">
          {links.filter(l=>l.label.includes(query.trim())).map(l=>{
            const active=draft.includes(l.id);
            return <button key={l.id} aria-pressed={active} disabled={!active&&draft.length>=4} onClick={()=>setDraft(active?draft.filter(id=>id!==l.id):[...draft,l.id])} className="flex items-center justify-between gap-1 rounded-xl border border-slate-300 p-3 text-right text-sm aria-pressed:border-indigo-500 aria-pressed:bg-indigo-500/10 disabled:opacity-50">{l.label}{active&&<Check size={16}/>}</button>
          })}
        </div>
        <div className="flex items-center justify-between text-sm">
          <button onClick={()=>{setDraft(initial);setQuery('')}}>پیش‌فرض نقش</button>
          <button disabled={!draft.length} onClick={save} className="rounded-xl brand-btn px-5 py-2 text-white disabled:opacity-40">ذخیره ({fa(draft.length)} از ۴)</button>
        </div>
      </div>}
    </Modal>
  </div>
}
