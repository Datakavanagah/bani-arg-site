import './refine.css';
import './workspace.css';
import {Security} from './Security';
import {GuideIndex} from './Interior';
import {briefing} from './Briefing';
import {PushControl} from './PushControl';
import {WebApp} from './WebApp';
import './preferences.css';

import {Studio,Tiles,FormReport,dashboard,type StudioEntry} from './Studio';
import {Mobile} from './Mobile';
import {Copilot} from './Copilot';

import {Intelligence,insight,lookup} from './Intelligence';
import {Queue} from './Coordination';
import {CentralTopbar} from '../showcase/components/layout/Topbar';
import {CommandDialog,type CommandItem} from '../showcase/components/layout/CommandPalette';
import {ContextualHelpModal} from '../showcase/components/guide/ContextualHelpModal';
import {TableDisplay} from '../components/ui/DataTable';
import {Palette,Compass,HelpCircle,UserRound,KeyRound,ChevronDown,Eye,EyeOff,FileText,FolderKanban} from 'lucide-react';
import {apiBase,sampleMode} from '../environment';
import {Notices,type Feed} from './Notices';
import {officeLinks,answer,type OfficeData} from './Office';
import {SmartAssistantDrawer} from '../components/assistant/SmartAssistantDrawer';
import {Bot} from 'lucide-react';
import {Agenda,emptySchedule,type Schedule} from './Agenda';
import {Workflow,roles,type Data} from './Workflow';
import {lazy,Suspense,createContext,useContext,useEffect,useRef,useState} from 'react';
import {Link,Routes,Route,Navigate,useLocation,useNavigate} from 'react-router-dom';
import {Menu, Moon, Sun, LogOut, RefreshCw, Search, BookOpen} from 'lucide-react';
import {WorkspaceSidebar} from '../showcase/components/layout/Sidebar';
import {UserAvatar} from '../showcase/components/ui/UserAvatar';
import {SIDEBAR_STYLES,ACCENT_PALETTES} from '../showcase/utils/theme';
import type {DeskModel} from './DeskPage';
import {LoginPage} from './LoginPage';
import type {NavItem} from '../data/navigation';
import {useApp} from '../context/AppContext';
import type {Project} from '../types';

const Connect=lazy(()=>import('./Connect').then(m=>({default:m.Connect})));
const CompanyProfile=lazy(()=>import('./CompanyProfile').then(m=>({default:m.CompanyProfile})));
const DeskPage=lazy(()=>import('./DeskPage').then(m=>({default:m.DeskPage})));
const Supply=lazy(()=>import('./Supply').then(m=>({default:m.Supply})));
const Personnel=lazy(()=>import('./Personnel').then(m=>({default:m.Personnel})));
const ReportsHub=lazy(()=>import('./ReportsHub'));
const Management=lazy(()=>import('./ManagementHome'));
const CEODashboardPage=lazy(()=>import('./CEODashboardPage').then(m=>({default:m.CEODashboardPage})));
const Organization=lazy(()=>import('./Organization').then(m=>({default:m.Organization})));
const DocumentsPage=lazy(()=>import('./DocumentsPage').then(m=>({default:m.DocumentsPage})));
const ProjectsPage=lazy(()=>import('./ProjectsPage').then(m=>({default:m.ProjectsPage})));
const ProjectDetailPage=lazy(()=>import('./ProjectDetailPage').then(m=>({default:m.ProjectDetailPage})));
const Department=lazy(()=>import('./Department').then(m=>({default:m.Department})));
const Executive=lazy(()=>import('./Department').then(m=>({default:m.Executive})));

type Row=Project & {version:number};
const guideText:Record<string,string>={
  desk:'کارهای امروز، مهلت‌ها و موارد منتظر تصمیم را از اینجا دنبال کنید.',
  ceo:'وضعیت معاونت‌ها و پیشرفت پروژه‌ها را مرور کنید و برای بررسی بیشتر وارد جزئیات شوید.',
  inbox:'درخواست را باز کنید، سابقه ارجاع را بخوانید و اقدام مجاز را انجام دهید.',
  projects:'پروژه را انتخاب کنید و در تابلوی وظایف با جابه‌جایی کارت، وضعیت کار را تغییر دهید.',
  meetings:'جلسه و مصوبات را مرور کنید و برای پیگیری هر کار، مسئول و مهلت آن را بررسی کنید.',
  organization:'برای دیدن واحدهای زیرمجموعه و دسترسی به بخش‌های مجاز، روی گره‌های چارت بزنید.',
  supply:'موجودی کالا و سوابق ورود و خروج را پیش از ثبت درخواست خرید بررسی کنید.',
  hr:'پرونده پرسنل، تردد، مرخصی و کارکرد ماهانه را از این بخش دنبال کنید.',
  documents:'از پوشه‌ها و جست‌وجو برای یافتن سند استفاده کنید و پیش از دانلود، نسخه آن را بررسی کنید.',
  reports:'گزارش مورد نظر را انتخاب کنید و بازه و فیلترهای آن را تنظیم کنید.',
  users:'پیش از تخصیص دسترسی، واحد سازمانی و نقش کاربر را بررسی کنید.',
  password:'رمز فعلی و رمز جدید را وارد کنید. پس از تغییر، دوباره وارد سامانه شوید.',
  settings:'رنگ، سبک منو و فاصله سطرهای جدول را متناسب با صفحه نمایش انتخاب کنید.',
  profile:'مشخصات سازمانی خود را ببینید و از گزینه تغییر رمز برای مدیریت رمز حساب استفاده کنید.'
};
type Display={accent:string;sidebar:string;density:string};
type User={studio?:StudioEntry[];logins?:{id:number;at:number;browser:string;device?:string;last?:number;current:number;active:number;expires?:number;ip?:string}[];display?:Display;rights:string[];assigned:string[];fullName?:string;acting:{leader:string;scope?:string}[];unit:string;id:string;name:string;role:DeskModel['role'];sections:string[]};
const navigation:NavItem[]=[
  ['inbox','کارتابل و درخواست‌ها','Inbox'],
  ['projects','پروژه‌ها','FolderKanban'],
  ['meetings','تقویم، جلسات و وظایف','CalendarCheck'],
  ['supply','انبار و تدارکات','Package'],
  ['hr','منابع انسانی و تردد','Users'],
  ['organization','چارت و ساختار سازمانی','Network'],
  ['users','کاربران و دسترسی‌ها','ShieldCheck'],
  ['password','تغییر رمز','Settings'],
].map(([id,label,iconName])=>({id,label,iconName,path:'/'+id,section:'tools'}));
type Actions=Pick<ReturnType<typeof useApp>,'moveProjectTask'|'addProjectTask'|'toggleProjectMilestone'|'updateProjectStatus'|'createProject'>;
type Remote={ [K in keyof Actions]:(...args:Parameters<Actions[K]>)=>Promise<boolean> };
const Context=createContext<(Remote & {people:Schedule['people'];projects:Row[];user:User;busy:boolean})|null>(null);
export function useProjects(){
  const local=useApp(), remote=useContext(Context);
  if(!remote) return {...local,remoteMode:false,people:emptySchedule.people,base:'/projects'};
  return {...local,...remote,remoteMode:true,base:'/projects',
    settings:{...local.settings,organizationName:remote.user.name,currencyUnit:'تومان' as const},
    currentRoleDef:{...local.currentRoleDef,canEdit:remote.user.role!=='viewer'&&remote.user.rights.includes('projects.edit')&&!remote.busy,canCreate:remote.user.role!=='viewer'&&remote.user.rights.includes('projects.create')&&!remote.busy}};
}
async function request(path:string,method='GET',data?:unknown,account=''){
  const res=await fetch(apiBase+path,{method,headers:{'Content-Type':'application/json','X-Samanyar':'projects','X-Account':account},
    body:method==='GET'?undefined:JSON.stringify(data??{}),signal:AbortSignal.timeout(path==="copilot"?35000:10000)});
  if(!res.ok) throw res.status;
  if(res.status===204)return null;
  if(res.headers.get('content-type')?.includes('application/json'))return res.json();
  // Some successful writes use Express sendStatus(201) with a text body.
  if(method!=='GET'&&res.status===201)return null;
  throw new Error('Unexpected API response');
}
export function Central(){
  const [enroll,requireSetup]=useState('');
  const [user,setUser]=useState<User|null>(null);
  const shell=useApp();
  const layout=dashboard(user?.studio??[],user?.sections??[]);
  const brand=layout.brand?.value;
  const display=user?.display??{accent:user&&localStorage.getItem('central-accent:'+user.id)||brand?.accent||'indigo',sidebar:'dark',density:'comfortable'};
  const {accent}=display;
  function changeDisplay(patch:Partial<Display>){
    if(!user)return;
    const next={...display,...patch};
    void run(async()=>{
      await request('display','POST',next,user.id);
      setUser({...user,display:next});
      setMessage('ظاهر حساب ذخیره شد.');
    });
  }
  const [projects,setProjects]=useState<Row[]>([]);
  const [error,setError]=useState('');
  useEffect(()=>{
    if(error&&document.querySelector('[role="dialog"]')&&!document.querySelector('[role="dialog"] [role="alert"]')){
      shell.showToast('error','ثبت تغییرات انجام نشد',error);
    }
  },[error]);
  const [busy,setBusy]=useState(true);
  const lock=useRef(false);
  const {theme,toggleTheme,setMobileSidebarOpen,setAssistantOpen}=useApp();
  const location=useLocation(), navigate=useNavigate();
  const [menu,setMenu]=useState<'search'|'colors'|'profile'|'tour'|'page'|null>(null);
  const [second,challenge]=useState(false);
  const [reveal,setReveal]=useState(false);
  useEffect(()=>{
    document.documentElement.dataset.accent=accent;
    return ()=>{delete document.documentElement.dataset.accent};
  },[accent]);
  const [ready,setReady]=useState(false);
  const [data,setData]=useState<Data>({users:[],events:[],tickets:[]});
  const [schedule,setSchedule]=useState(emptySchedule);
  const [message,setMessage]=useState('');
  useEffect(()=>{
    const handler=(e:Event)=>setMessage((e as CustomEvent<string>).detail);
    window.addEventListener('sy-success',handler);
    return ()=>window.removeEventListener('sy-success',handler);
  },[]);
  useEffect(()=>{if(message){const timer=setTimeout(()=>setMessage(''),4300);return ()=>clearTimeout(timer)}},[message]);
  const [office,setOffice]=useState<OfficeData>({activities:[],documents:[],schemas:{},records:[]});
  const [feed,setFeed]=useState<Feed>();
  const clear=()=>{requireSetup('');try{for(const k of Object.keys(sessionStorage))if(k.startsWith('agenda:'))sessionStorage.removeItem(k)}catch{}setFeed(undefined);setOffice({activities:[],documents:[],schemas:{},records:[]});setAssistantOpen(false);setSchedule(emptySchedule);setUser(null);setReveal(false);challenge(false);setProjects([]);setMenu(null);setData({users:[],events:[],tickets:[]})};
  useEffect(()=>{
    if(!user||location.pathname!=='/documents')return;
    let current=true;
    request('office','GET',undefined,user.id).then(d=>{if(current&&!lock.current)setOffice(d)}).catch(()=>{if(current)setError('تازه‌سازی اسناد انجام نشد.')});
    return ()=>{current=false}
  },[location.pathname,location.search,user?.id]);
  async function load(){
    const member:User & {enroll?:boolean}=await request('session');
    if(member.enroll){clear();requireSetup(member.id);return}
    requireSetup('');
    const read=(path:string)=>request(path,'GET',undefined,member.id);
    const [rows,tickets,admin,agenda,extra,structure,flows,notifications]=await Promise.all([
      member.sections.includes('projects')?read('projects'):[],
      member.sections.includes('inbox')?read('inbox'):[],
      member.sections.includes('users')?read('users'):{users:[],events:[]},
      member.sections.includes('meetings')?read('agenda'):emptySchedule,read('office'),read('organization'),member.sections.includes('inbox')?read('flows'):undefined,read('notices')
    ]);
    const include=(id:string)=>sampleMode||!["p1","p2"].includes(id)||sessionStorage.getItem("legacy-projects:"+member.id)==="1";
    setFeed(notifications);setOffice(extra);setSchedule({...agenda,tasks:agenda.tasks.filter((t:{project:string})=>include(t.project))});setData({...admin,...structure,tickets,flows,docs:extra.documents});setProjects(rows.filter((p:Row)=>include(p.id)));setUser(member);
  }
  async function run(fn:()=>Promise<void>,login=false){
    if(lock.current)return false;
    lock.current=true;setBusy(true);setError('');setMessage('');
    try{await fn();return true}
    catch(e){
      if(e===401)clear();
      if(e===409) {try{await load()}catch{clear()}}
      setError(login&&e===428?'کد برنامه احراز هویت یا کد بازیابی را وارد کنید.':login&&e===422?'کد تأیید نامعتبر یا قبلاً استفاده شده است.':e===401?(login?'نام حساب یا رمز مرکزی نادرست است.':''):e===424?'کدینگ حساب‌ها کامل نیست یا تغییر کرده است. نگاشت حساب‌های مبدأ و فعال بودن معین و تفصیلی را بررسی کنید.':e===423?'دوره مالی تاریخ ثبت بسته است.':e===406?'رمز امضای تصمیم صحیح نیست.':e===425?'ابتدا فیش‌های باز ماه‌های قبل را تعیین تکلیف کنید.':e===428?'فیش قدیمی است. به مرحله اول برگردانید و پس از بررسی محاسبات دوباره ذخیره کنید.':e==='review'?'ابتدا متن و فایل همین نسخه را دریافت و مطالعه کنید و تیک تأیید را بزنید.':e===412?'برای این کد پرسنلی در این دوره قبلاً فیش ثبت شده است.':e===422?'برای یکی از مراحل، مسئول فعال و مجاز پیدا نشد. ثبت‌کننده نمی‌تواند تأییدکننده باشد.':e===417?'زمان جلسه با برنامه یکی از شرکت‌کنندگان تداخل دارد. زمان دیگری انتخاب کنید.':e===409?'نام یا شناسه تکراری است، مورد انتخابی وابستگی دارد یا اطلاعات تغییر کرده‌اند.':e===403?'مجوز تغییر ندارید.':e===429?'یک دقیقه بعد دوباره تلاش کنید.':e===400?'اطلاعات واردشده را بررسی کنید.':'ارتباط با سرور برقرار نشد. دوباره تلاش کنید.');
      return false;
    }finally{setBusy(false);lock.current=false}
  }
  useEffect(()=>{
    void run(async()=>{if(sampleMode)await request('enter','POST',{});await load()}).finally(()=>setReady(true));
    function shortcut(e:KeyboardEvent){
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault();setMenu('search');
      }
      if(e.key==='Escape')setMenu(null);
    }
    window.addEventListener('keydown',shortcut);
    return ()=>window.removeEventListener('keydown',shortcut);
  },[]);
  useEffect(()=>{
    if(!user)return;
    let stopped=false;
    const verify=async()=>{
      if(lock.current||document.hidden)return;
      try{
        const current:User=await request('session','GET',undefined,user.id);
        if(stopped||lock.current)return;
        const permissions=(member:User)=>JSON.stringify([
          member.role,member.unit,member.rights,member.sections,member.assigned,member.acting
        ]);
        if(permissions(current)!==permissions(user)){
          clear();
          await run(load);
          return;
        }
        if(location.pathname.endsWith('/profile'))setUser(current);
        const updates=await request("notices","GET",undefined,user.id);if(stopped||lock.current)return;setFeed(updates);if(!user.sections.includes("inbox"))return;
        const flows=await request("flows","GET",undefined,user.id);
        if(!stopped&&!lock.current)setData(d=>({...d,flows}));
      }
      catch(e){if(!stopped&&e===401)clear()}
    };
    const timer=setInterval(verify,30000);
    window.addEventListener('focus',verify);
    return ()=>{stopped=true;clearInterval(timer);window.removeEventListener('focus',verify)};
  },[user,location.pathname]);
  useEffect(()=>{setMenu(null);setError('');setMessage('');window.scrollTo(0,0)},[location.pathname]);
  useEffect(()=>{
    if(!['#sessions','#team-settings'].includes(location.hash))return;
    const frame=requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView({block:'center'}));
    return ()=>cancelAnimationFrame(frame);
  },[location.key,user?.id]);
  function save(id:string,data:object){
    return run(async()=>{
      const row:Row=id?await request('projects/'+id,'PATCH',{...data,version:projects.find(p=>p.id===id)?.version},user?.id):await request('projects','POST',data,user?.id);
      setProjects(old=>id?old.map(p=>p.id===id?row:p):[row,...old]);
      if(user?.sections.includes('meetings'))setSchedule(await request('agenda','GET',undefined,user?.id));
    });
  }
  const post=(url:string,body:object)=>run(async()=>{
          try{await request(url,'POST',body,user?.id)}catch(e){
            if(e===412&&(url==='lifecycle'||url==='doc-sign'||url.startsWith('flows/')))throw 'review';
            throw e
          }
          if(url==='password'){clear();setMessage('رمز تغییر کرد. دوباره وارد شوید.');return}
          await load();setMessage('تغییرات ثبت شد.');
        });
  const alert=error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>;
  if(!ready)return <main className="sy-loader" role="status" aria-label="بررسی نشست"><i/><i/><i/></main>;
  if(enroll)return <main dir="rtl" className="mx-auto max-w-lg p-6 space-y-4">
    <h1 className="font-bold text-xl">محافظت از حساب سازمانی</h1>
    <p>برای ورود به بخش مدیریت و مالی، ورود دومرحله‌ای را با برنامه‌ای مانند Google Authenticator فعال کنید. پس از تأیید، کدهای بازیابی را جدا از گوشی ذخیره کنید.</p>
    {alert}<Security actor={enroll} complete={()=>void run(load)}/>
    <button onClick={()=>void run(async()=>{await request('logout','POST',{},enroll);clear()})}>خروج از حساب</button>
  </main>
  if(!user&&sampleMode)return <main className="p-10 text-center">{alert}<a href="/">بازگشت به نسخه اصلی</a></main>;
  if(!user)return <LoginPage central={
    <form className="space-y-5" onSubmit={e=>{
      e.preventDefault();
      const fields=Object.fromEntries(new FormData(e.currentTarget));
      void run(async()=>{try{await request('login','POST',fields)}catch(e){if(e===428||e===422)challenge(true);throw e}challenge(false);await load()},true);
    }}>
      <p className="sy-auth-tag text-xs font-bold"><KeyRound size={15}/> ورود یکپارچه سازمانی</p>
      <h1 className="text-xl font-black">ورود به سامانه سامان‌یار</h1>
      <p className="text-sm leading-6 text-slate-500 dark:text-slate-300">با حساب مرکزی خود وارد شوید تا میز کار و بخش‌های مجازتان را ببینید.</p>
      {alert}{message&&<p>{message}</p>}
      <label className="block text-sm">نام کاربری<input dir="ltr" autoComplete="username" required name="username" className="mt-2 w-full rounded-xl border border-slate-300 p-3"/></label>
      <label className="block text-sm">رمز عبور<span className="relative block"><input dir="ltr" autoComplete="current-password" required type={reveal?"text":"password"} name="password" className="mt-2 w-full rounded-xl border border-slate-300 p-3 pr-12"/><button type="button" aria-label="نمایش رمز" aria-pressed={reveal} className="absolute right-3 top-6" onClick={()=>setReveal(!reveal)}>{reveal?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>
      {second&&<label className="block text-sm">کد دومرحله‌ای یا بازیابی<input autoFocus autoComplete="one-time-code" name="token" required dir="ltr" className="mt-2 w-full rounded-xl border p-3" maxLength={20}/></label>}
      <button disabled={busy} className="w-full rounded-xl brand-btn p-3 font-semibold">{busy?'در حال بررسی…':'ورود به سامانه'}</button>
      
    </form>}/>;
  const can=(id:string)=>user.sections.includes(id);
  const model={office,user,projects,schedule,data};
  const items:NavItem[]=[...navigation,...officeLinks].filter(i=>can(i.id)).map(i=>({...i,subItems:i.subItems?.filter(s=>{
    const kind=s.path.split('/').pop()!;
    return ['dashboard','reports'].includes(kind)||!!office.schemas[i.id]?.[kind];
  })}));
  items.unshift({id:'desk',section:'top',path:'/desk',label:'میز کار من',iconName:'LayoutDashboard'});
  items.push(...[['connect','ارتباطات سازمانی','Inbox'],['profile','پروفایل من','UserRound'],['settings','تنظیمات ظاهر','Settings'],['guide','راهنمای سامانه','BookOpen']].map(([id,label,iconName])=>({id,label,iconName,path:'/'+id,section:'tools' as const})));
  const deadlines=[
    ...office.records.filter(r=>!['accounting','payroll'].includes(r.kind)&&r.step>=0&&r.step+1<(office.schemas[r.deputy]?.[r.kind]?.steps.length??0)).map(r=>({day:r.deadline,title:r.title,path:'/deputies/'+r.deputy+'/'+r.kind+'#'+r.id})),
    ...(data.flows?.cases??[]).filter(f=>f.state==='waiting'&&f.due).map(f=>({day:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(f.due),title:f.title,path:'/inbox#'+f.id}))
  ];
  const pending=[...(data.flows?.cases.filter(f=>f.actionable||f.state==="returned"&&f.author===user.id)??[]),...data.tickets.filter(t=>user.role==='ceo'?t.stage==='final':(user.role==='unit_manager'||user.acting.some(c=>c.scope!=='flows'))?t.stage==='review'&&t.author!==user.id:false)];
  const rows:DeskModel['rows']=[
    ...pending.map(t=>({title:t.title,detail:t.author+' · '+t.unit,value:('notice' in t&&t.notice)||'نیازمند بررسی',path:'/inbox'})),
    ...schedule.work.filter(w=>w.assignee===user.id&&w.progress<100).map(w=>({title:w.title,detail:'مهلت '+new Date(w.deadline).toLocaleDateString('fa-IR'),value:w.progress+'٪',progress:w.progress,path:'/meetings#mine'})),
    ...schedule.tasks.filter(t=>t.status!=='تکمیل‌شده').map(t=>({title:t.title,detail:t.projectTitle,value:t.status,path:'/meetings#mine'})),
    ...projects.map(p=>({title:p.title,detail:p.status,value:p.progress+'٪',progress:p.progress,path:'/projects/'+p.id}))
  ];
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(new Date());
  const desk:DeskModel={displayName:user.fullName,id:user.id,role:user.role,org:user.name,roleTitle:roles[user.role]+' · '+user.unit,
    title:'کارهای من و پروژه‌ها',links:items,rows,today:schedule.meetings.filter(m=>m.day===day)};
  const subItems=items.flatMap(i=>i.subItems??[]);
  const destinations=new Map(subItems.map(i=>[i.path,i.label]));
  const matches=[
    ...items,...subItems,
    ...projects.map(p=>({label:'پروژه · '+p.title,path:'/projects/'+p.id})),
    ...lookup(model),
    ...office.records.flatMap(r=>{
      const path='/deputies/'+r.deputy+'/'+r.kind;
      return destinations.has(path)?[{label:destinations.get(path)+' · '+r.title,path:path+'#'+r.id}]:[];
    }),
  ];
  const current=matches.find(i=>i.path===location.pathname)??items.find(i=>location.pathname.startsWith(i.path+'/'));
  const commands:CommandItem[]=menu==='search'?[
    ...(user.role==='ceo'?[{id:'cover',title:'جانشین موقت در مرخصی',keywords:'تفویض اختیار جانشینی کارتابل',category:'سازمان',icon:FileText,action:()=>{setMenu(null);navigate('/organization?cover=1')}}]:[]),
    {id:'customize',title:'چیدمان ویجت‌های میز کار',keywords:'شخصی سازی داشبورد جابه‌جایی تنظیمات',category:'حساب',icon:FileText,action:()=>{setMenu(null);navigate('/settings#team-settings')}},
    {id:'alerts',title:'اعلان‌ها و ساعات سکوت',keywords:'پیام هشدار اطلاعیه یادآوری نوتیفیکیشن',category:'حساب',icon:FileText,action:()=>{setMenu(null);navigate('/desk?alerts=1')}},
    {id:'sessions',title:'ورودهای موفق و دستگاه‌های من',keywords:'امنیت لاگ نشست ورود خروج دستگاه تاریخچه آی پی',category:'حساب',icon:FileText,action:()=>{setMenu(null);navigate('/profile#sessions')}},
    ...(can('meetings')?[{id:'calendar',title:'تقویم سازمانی',keywords:'برنامه روزانه هفتگی ماهانه جلسه جلسات وظیفه مرخصی سررسید تقویم',category:'برنامه',icon:FileText,action:()=>{setMenu(null);navigate('/meetings#calendar')}}]:[]),
    {id:'tour',title:'تور آشنایی با سامانه',category:'راهنما',icon:Compass,action:()=>setMenu('tour')},
    {id:'theme',title:theme==='light'?'فعال کردن حالت تاریک':'فعال کردن حالت روشن',category:'ظاهر',icon:Moon,action:()=>{toggleTheme();setMenu(null)}},
    ...(can('assistant')?[{id:'assistant',title:'دستیار هوشمند',category:'اقدام سریع',icon:Bot,action:()=>{setAssistantOpen(true);setMenu(null)}}]:[]),
    ...matches.map(i=>({id:i.path,title:i.label,keywords:'terms' in i?String(i.terms):'',category:i.path.startsWith('/projects/')?'پروژه':i.path.includes('?open=')?'بایگانی':i.path.includes('#')?'پرونده':'صفحه',icon:i.path.startsWith('/projects/')?FolderKanban:FileText,action:()=>{setMenu(null);navigate(i.path)}}))
  ]:[];
  const legacy=location.hash==='#agenda'?'/meetings':location.pathname.replace(/^\/central/,'');
  return <Context.Provider value={{user,projects,busy,people:schedule.people,
    createProject:({title,manager,budgetTotal,deputyKey,location})=>save('',{title,manager,budgetTotal,deputyKey,location}),
    updateProjectStatus:(id,status)=>save(id,{action:'status',status}),
    addProjectTask:(id,{title,assignee})=>save(id,{action:'task',title,assignee}),
    moveProjectTask:(pid,id,status)=>save(pid,{action:'move',id,status}),
    toggleProjectMilestone:(pid,id)=>save(pid,{action:'milestone',id})}}>
    <TableDisplay.Provider value={{value:display.density,change:density=>changeDisplay({density})}}>
    <CommandDialog open={menu==='search'} onClose={()=>setMenu(null)} allItems={commands}/>
    <ContextualHelpModal open={menu==='page'||menu==='tour'} initialMode={menu==='tour'?'tour':'page'} onClose={()=>setMenu(null)} allowedPaths={matches.map(i=>i.path)}/>
    <div key={user.id} data-accent={accent} data-density={display.density} className="central-ui app-canvas-bg flex min-h-screen text-[#151A2D] dark:text-slate-100">
      {can('assistant')&&<SmartAssistantDrawer key={user.id} cloud={sampleMode?undefined:async()=>(await request('copilot','POST',{action:'ask',job:'letter',scope:'general'},user.id)).reply} tools={!sampleMode&&<Copilot admin={user.role==='ceo'} schedule={schedule} post={post} create={user.rights.includes('meetings.create')} api={body=>request('copilot',body?'POST':'GET',body,user.id)}/>} answer={async q=>{
        const plain=q.replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[؟?‌]/g,' ').trim();
        if(/^(سلام|درود|راهنما|کمک|چه کار می کنی|چیکار میکنی)$/.test(plain))return 'سلام! می‌خواهید برنامه امروز را ببینیم، کارهای عقب‌افتاده را مرور کنیم یا یک سند پیدا کنیم؟';
        if(/نشست|دستگاه|ورودهای/.test(plain))return 'از پروفایل من ← ورودهای موفق اخیر، دستگاه و زمان ورود را ببینید. برای بستن دسترسی دستگاه دیگر «پایان نشست» را بزنید.';
        if(/تقویم|جلسه/.test(plain)&&/کجا|چطور|چگونه|ثبت کنم/.test(plain))return 'در «تقویم، جلسات و وظایف» نمای تقویم سازمانی را باز کنید. برای ثبت، تاریخ و ساعت را انتخاب کنید و «بررسی زمان آزاد همکاران» را بزنید.';
        if(/اعلان|نوتیف|ساعت سکوت/.test(plain))return 'از زنگ بالای صفحه ← تنظیمات، سطح اعلان و ساعات سکوت را تعیین کنید. '+(feed?.items.filter(n=>!n.read&&(!n.until||n.until<=Date.now())).length??0).toLocaleString('fa')+' اعلان خوانده‌نشده دارید.';
        if(/^(جلسات|جلسه|کارها|وظایف|برنامه|تقویم)( من)?$/.test(plain))q=plain.replace('تقویم','برنامه')+' امروز';
        if(q.startsWith('جستجوی سند ')&&user.rights.includes('documents.download')){
          const term=q.slice('جستجوی سند '.length).trim().slice(0,180);
          const hits:{doc:string}[]=await request('archive/read','POST',{action:'search',q:term},user.id);
          return office.documents.filter(d=>d.title.includes(term)||hits.some(h=>h.doc===d.id)).slice(0,10).map(d=>d.code+' · '+d.title).join('\n')||'موردی در اسناد نمایه‌شده پیدا نشد.'
        }
        const key=q.replace(/خلاصه|سند|کنید|کن$/g,'').trim();
        if(key&&q.includes('سند')&&q.includes('خلاصه')){
          const docs=office.documents.filter(d=>d.title.includes(key)||d.code===key);
          if(docs.length===1){
            const d=docs[0];
            if(user.rights.includes('documents.download')&&d.indexSource){
              const result=await request('archive/read','POST',{action:'digest',doc:d.id,base:d.versions[0].rev},user.id);
              return d.title+' · خلاصه استخراجی\n'+result.summary;
            }
            return 'توضیحات سند · '+(d.description||'بدون توضیح')+'\nمتن قابل خلاصه‌سازی در دسترس نیست.';
          }
          if(docs.length>1)return 'کد سند را مشخص کنید · '+docs.map(d=>d.code).slice(0,6).join('، ');
        }
        return briefing(q,schedule,user.id)||insight(model,q)||answer(model,q)
      }}/>}
      {!sampleMode&&<Mobile actor={user.id} inbox={can('inbox')} feed={feed} update={setFeed} expire={clear}/>}
      <WorkspaceSidebar state={shell} central={{style:display.sidebar,items,pending:pending.length,org:brand?.title||user.name,unit:user.unit}}/>
      <div className="flex min-w-0 flex-1 flex-col">
        <CentralTopbar theme={theme} toggleTheme={toggleTheme} setMobileSidebarOpen={setMobileSidebarOpen}
          currentUserName={user.fullName||user.id} currentRoleDef={{title:roles[user.role]}} sample={sampleMode}
          settings={{organizationName:sampleMode?'نمایشی · داده آزمایشی':brand?.title||user.name,accentTheme:accent as typeof ACCENT_PALETTES[number]['id'],sidebarStyle:display.sidebar as typeof SIDEBAR_STYLES[number]['id'],tableDensity:display.density==='compact'?'compact':'comfortable'}}
          updateSettings={prefs=>changeDisplay({accent:prefs.accentTheme??accent,sidebar:prefs.sidebarStyle??display.sidebar,density:prefs.tableDensity??display.density})}
          assistant={can('assistant')} setAssistantOpen={setAssistantOpen} search={()=>setMenu('search')}
          refresh={()=>void run(async()=>{await load();setMessage('اطلاعات حساب و کارتابل تازه شد · '+new Date().toLocaleTimeString('fa-IR'))})} openHelpModal={mode=>setMenu(mode??'page')}
          notices={feed&&<Notices feed={feed} nodes={data.nodes??[]} actor={user.id} admin={user.role==='ceo'} post={post}/>}
          logout={()=>void run(async()=>{await request('logout','POST',{},user.id);clear();navigate('/login',{replace:true})})}/>
        <main data-workspace={location.pathname.split('/')[1]} className="flex-1 p-4 sm:p-6 lg:p-7">{(brand?.logo||brand?.title)&&<div className="mx-auto mb-4 flex max-w-[1440px] items-center gap-3 text-sm font-bold">{brand.logo&&<img alt="نشان سازمان" width="36" src={brand.logo}/>}{brand.title||user.name}</div>}
          <div key={location.pathname} className="mx-auto max-w-[1440px] animate-page-enter space-y-4">
          {sampleMode&&<span className="sr-only">نسخه نمایشی مشترک · اطلاعات واقعی وارد نکنید</span>}

          {alert}{message&&<p role="status" className="sy-toast"><span>✓</span>{message}<button aria-label="بستن" onClick={()=>setMessage('')}>×</button></p>}
          <Suspense fallback={<div role="status" aria-label="در حال بارگذاری بخش" className="sy-loader"><i/><i/><i/></div>}>
          <Routes>
            <Route path="/guide" element={<section className="space-y-5">
              <div className="rounded-3xl bg-slate-950 p-7 text-white">
                <h1 className="text-xl font-black">راهنمای {user.name}</h1>
                <p className="my-3 text-sm">{roles[user.role]} · {user.unit}</p>
                <div className="flex flex-wrap gap-3 text-sm">
                  <a download href="/app/samanyar-comprehensive-guide.pdf" className="brand-btn rounded-xl p-3">دانلود راهنمای سامانه</a>
                  <a download href="/app/showcase-guide.pdf" className="rounded-xl border border-white/30 p-3">دانلود کاتالوگ نسخه نمایشی</a>
                </div>
              </div>
              <GuideIndex>{q=>items.filter(i=>i.id!=='guide'&&[i.label,guideText[i.id],...(i.subItems??[]).map(t=>t.label)].join(' ').includes(q)).map(i=>
                <article key={i.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
                  <Link className="brand-text font-bold" to={i.subItems?.[0]?.path||i.path}>{i.label} ←</Link>
                  <p className="my-3 text-sm leading-7">{guideText[i.id]||'برای ورود مستقیم به هر بخش، عنوان آن را انتخاب کنید.'}</p>
                  <div className="flex flex-wrap gap-2">{i.subItems?.map(sub=><Link className="brand-soft rounded-lg px-3 py-2 text-xs" key={sub.path} to={sub.path}>{sub.label}</Link>)}</div>
                </article>)}</GuideIndex>
            </section>}/>
            {["/profile","/settings"].map(path=><Route key={path} path={path} element={<section className="preferences mx-auto max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-4 p-7 text-white" style={{background:'linear-gradient(115deg,#101933,var(--accent-primary))'}}>
                <UserAvatar size="xl" name={user.fullName||user.id}/>
                <div><h1 className="text-xl font-black">{path==='/settings'?'تنظیمات سامان‌یار':user.fullName||user.id}</h1><p className="mt-2 text-sm">{[roles[user.role],user.unit,user.name].filter(Boolean).join(' · ')}</p></div>
                <Link className="ms-auto rounded-xl bg-white/15 px-4 py-2 text-sm" to="/password">تغییر رمز</Link>
              </div>
              <div className="space-y-4 p-6">
                {path==='/profile'&&<>
                  <div className="identity-strip">{[['شناسه کاربری',user.id],['نقش سازمانی',roles[user.role]],['واحد',user.unit]].map(([label,v])=><div key={label}><small>{label}</small><b>{v||'—'}</b></div>)}</div>
                  <h2 className="font-bold">اطلاعات تماس</h2>
                  <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{
                    e.preventDefault();void post('organization',{action:'contact',...Object.fromEntries(new FormData(e.currentTarget))});
                  }}>
                    <label>تلفن<input className="mt-1 block w-full rounded-xl border bg-transparent p-3" dir="ltr" name="phone" type="tel" maxLength={30} defaultValue={data.profile?.phone??''}/></label>
                    <label>ایمیل<input className="mt-1 block w-full rounded-xl border bg-transparent p-3" dir="ltr" name="email" type="email" maxLength={120} defaultValue={data.profile?.email??''}/></label>
                    <button className="brand-btn rounded-xl p-3" disabled={busy}>ذخیره اطلاعات تماس</button>
                    <Link to="/settings" className="brand-soft rounded-xl p-3 text-center">تنظیمات ظاهر</Link>
                  </form>
                  <details id="sessions" open={location.hash==="#sessions"||undefined}><summary className="cursor-pointer font-bold">ورودهای موفق اخیر</summary>
                    {user.logins?.length?user.logins.map((login,i)=><div key={i} className="login-history flex flex-wrap justify-between gap-2 border-b py-3 text-sm"><div><b dir="ltr">{login.browser} / {login.device||'—'}</b>
                    <p className={login.active?'text-emerald-600':'opacity-75'}>{login.current?'دستگاه فعلی':login.active?'فعال':!login.expires?'وضعیت نامشخص':login.expires<=Date.now()?'منقضی':'پایان‌یافته'}</p></div>
                    <div className="space-y-1"><p>آخرین درخواست · {login.last?new Date(login.last).toLocaleString('fa-IR'):'—'}</p>
                    <details><summary className="cursor-pointer brand-text">جزئیات ورود</summary>ورود · {new Date(login.at).toLocaleString('fa-IR')}<p>IP اتصال (احتمالاً پراکسی) · <bdi>{login.ip||'—'}</bdi></p></details></div>
                    {!!login.active&&!login.current&&<button disabled={busy} className="text-rose-600" onClick={()=>{if(confirm('نشست این دستگاه پایان یابد؟'))void post('session/end',{id:login.id})}}>پایان نشست</button>}</div>):<p>هنوز ورودی ثبت نشده است.</p>}
                    <button disabled={busy} className="mt-4 text-sm text-rose-500" onClick={()=>{if(confirm('نشست‌های دیگر حساب شما بسته شوند؟'))void post('logout-others',{})}}>خروج از سایر دستگاه‌ها</button>
                  </details>
                </>}
                {path==='/settings'&&<>{!sampleMode&&<><nav className="pref-links" aria-label="دسترسی سریع تنظیمات">{[['device-settings','نصب و اعلان'],['team-settings',user.role==='ceo'?'سازمان و میز کار':'میز کار'],['look-settings','رنگ و نمایش']].map(([id,label])=><button type="button" key={id} onClick={()=>document.getElementById(id)?.scrollIntoView({block:'start'})}>{label} ↓</button>)}</nav><div id="device-settings" className="device-settings"><WebApp/><PushControl actor={user.id}/></div></>}<div id="team-settings" className="pref-stack">{user.role==='ceo'&&data.company&&<h2 className="font-bold">تنظیمات سازمان</h2>}{user.role==='ceo'&&data.company&&<CompanyProfile name={user.name} company={data.company} post={post}/>}{!sampleMode&&<Studio admin={user.role==='ceo'} layout={layout} post={post}/>}</div><div id="look-settings" className="pref-colors"><h2 className="font-bold">رنگ حساب کاربری</h2>
                <div className="grid gap-3 sm:grid-cols-2">{ACCENT_PALETTES.map(p=>
                  <button key={p.id} aria-pressed={accent===p.id} disabled={busy} onClick={()=>changeDisplay({accent:p.id})}
                    className="flex items-center gap-3 rounded-2xl border p-4 text-start text-sm hover:shadow-md" style={{borderColor:accent===p.id?p.swatch:'#94a3b844'}}>
                    <span className="grid size-10 place-items-center rounded-full text-white" style={{background:p.swatch}}>{accent===p.id?'✓':''}</span>
                    <span>{p.label}<small className="mt-1 block opacity-70">{p.description}</small></span>
                  </button>)}</div></div>
                <h2 className="font-bold">سبک منوی کناری</h2>
                <div className="grid gap-3 sm:grid-cols-3">{SIDEBAR_STYLES.map(style=><button key={style.id} disabled={busy} aria-pressed={display.sidebar===style.id} className={'rounded-xl border p-3 text-sm '+(display.sidebar===style.id?'brand-soft brand-ring':'')} onClick={()=>changeDisplay({sidebar:style.id})}>{style.label}<small className="mt-1 block">{style.desc}</small></button>)}</div>
                <h2 className="font-bold">فاصله سطرهای جدول</h2>
                <div className="flex gap-2">{[['compact','فشرده'],['comfortable','استاندارد']].map(([id,title])=><button disabled={busy} key={id} aria-pressed={display.density===id} className={'rounded-xl border px-5 py-2 text-sm '+(display.density===id?'brand-soft brand-ring':'')} onClick={()=>changeDisplay({density:id})}>{title}</button>)}</div>
                </>}
              </div>
            </section>}/>)}
            <Route path="/central/*" element={<Navigate to={legacy||'/desk'} replace/>}/>
            {can('ceo')&&<><Route path="/ceo" element={<Management model={model}><Intelligence compact model={model} post={post}/><CEODashboardPage model={model}/></Management>}/><Route path="/ceo/details" element={<Executive model={model}/>}/></>}
            {['/','/login'].map(path=><Route key={path} path={path} element={<Navigate to={'/'+layout.start} replace/>}/>)}
            {can('supply')&&<Route path="/supply" element={<fieldset disabled={busy}><Supply notice={error} key={user.id} user={user} post={post}/></fieldset>}/>}
            {can('hr')&&<Route path="/hr" element={<fieldset disabled={busy}><Personnel key={user.id} user={user} post={post}/></fieldset>}/>}
            <Route path="/organization" element={<fieldset disabled={busy} className="min-w-0"><Organization key={location.search} projects={projects} items={items} user={user} data={data} post={post}/></fieldset>}/>
            <Route path="/connect" element={<Connect key={user.id} actor={user.id} admin={user.role==='ceo'}/>}/>
            <Route path="/desk" element={<><Tiles layout={layout} counts={{projects:projects.length,meetings:desk.today.length,work:schedule.work.filter(w=>w.assignee===user.id&&w.progress<100).length,inbox:pending.length,documents:office.documents.length,notices:feed?.items.filter(x=>!x.read&&(!x.until||x.until<=Date.now())).length??0}}/><DeskPage central={desk}/></>}/>
            {can('documents')&&<Route path="/documents" element={<DocumentsPage key={location.search+office.documents.some(d=>d.id===new URLSearchParams(location.search).get("open"))} remote={{people:data.people??[],provider:office.provider,documentControl:office.documentControl,folders:office.folders??[],rights:user.rights,documents:office.documents,id:user.id,viewer:user.role==='viewer'||!user.rights.includes('documents.create'),post,error,busy,
              download:(id,name)=>run(async()=>{
                const res=await fetch(apiBase+'documents/'+id,{headers:{'X-Account':user.id}});
                if(!res.ok)throw res.status;
                const a=document.createElement('a');a.href=URL.createObjectURL(await res.blob());a.download=name;a.click();
                setTimeout(()=>URL.revokeObjectURL(a.href),30000);
              })}}/>}/>}
            {items.filter(i=>i.section==='deputy'||i.id==='reports').map(i=><Route key={i.id} path={i.path+'/*'} element={<fieldset disabled={busy} className="min-w-0">{i.section==='deputy'?<Department key={location.pathname+location.search} model={model} item={i} post={post} busy={busy} error={error}/>:<ReportsHub model={model} forms={!sampleMode&&data.flows?<FormReport entries={user.studio??[]} flows={data.flows} post={post}/>:null}><Intelligence model={model} post={post}/></ReportsHub>}</fieldset>}/>)}
            {can('projects')&&<><Route path="/projects" element={<ProjectsPage initialToggle={!sampleMode&&location.pathname==="/projects"&&<button className="brand-soft rounded-xl px-3 py-2 text-xs" onClick={()=>{const k="legacy-projects:"+user.id;sessionStorage.setItem(k,sessionStorage.getItem(k)==="1"?"0":"1");void run(load)}}>{sessionStorage.getItem("legacy-projects:"+user.id)==="1"?"پنهان کردن پروژه‌های اولیه":"نمایش پروژه‌های اولیه"}</button>}/>}/><Route path="/projects/:id" element={<ProjectDetailPage/>}/></>}
            {can('meetings')&&<Route path="/meetings" element={<fieldset disabled={busy} className="min-w-0"><Agenda ceo={user.role==='ceo'} error={error} calendarSlot={<Queue model={model}/>} rights={user.rights} key={location.hash} data={{...schedule,deadlines}} user={user.id} post={post}/></fieldset>}/>}
            {items.filter(i=>['users','password','inbox'].includes(i.id)).map(i=><Route key={i.id} path={i.path} element={
              <fieldset disabled={busy} className="min-w-0"><Workflow actor={user.id} acting={!!user.acting.some(c=>c.scope!=='flows')} rights={user.rights} key={i.id+location.hash} tab={i.id} role={user.role} data={data} post={post}/></fieldset>
            }/>)}
            <Route path="*" element={<div className="space-y-5 rounded-2xl bg-white p-8 text-center dark:bg-slate-900">
              <h1 className="font-bold">این بخش برای حساب شما در دسترس نیست.</h1>
              <Link className="block text-indigo-500" to="/desk">بازگشت به میز کار</Link>
            </div>}/>
          </Routes>
          </Suspense>
          </div>
        </main>
      </div>
    </div>
    </TableDisplay.Provider>
  </Context.Provider>
}
