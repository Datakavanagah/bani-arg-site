import {PushControl} from './PushControl';
import {WebApp} from './WebApp';
import {useEffect,useRef,useState} from 'react';
import {NavLink} from 'react-router-dom';
import {Home,CalendarDays,Inbox,MessagesSquare,Settings2,WifiOff} from 'lucide-react';
import type {Feed} from './Notices';
import './mobile.css';

export function Mobile({actor,inbox,feed,update,expire}:{actor:string;inbox:boolean;feed?:Feed;update:(f:Feed)=>void;expire:()=>void}){
 const [panel,open]=useState(false),[lost,offline]=useState(false),[hint,note]=useState('');
 const latest=useRef({feed,expire});
 latest.current={feed,expire};
 const reconnect=useRef(()=>{});
 useEffect(()=>{
  let dead=false,reading=false,pending=false,delay=0,msg=0;
  let stream:EventSource|undefined;
  const refresh=async()=>{
   if(dead)return;
   if(reading){pending=true;return}
   reading=true;
   try{
    const response=await fetch('/app/api/notices',{headers:{'X-Account':actor,'X-Samanyar':'projects'},cache:'no-store',signal:AbortSignal.timeout(6000)});
    if(dead)return;
    if(response.status===401){latest.current.expire();return}
    if(!response.ok)throw Error();
    const f:Feed=await response.json();
    if(dead)return;
    offline(false);
    const old=latest.current.feed;
    if(old&&f.items.some(i=>!i.read&&!old.items.some(p=>i.id===p.id))){
      note('اعلان تازه دارید');
      clearTimeout(msg);msg=window.setTimeout(()=>note(''),5500);

    }
    update(f);
   }catch{if(!dead)offline(true)}
   finally{reading=false;if(pending&&!dead){pending=false;void refresh()}}
  };
  reconnect.current=()=>void refresh();
  function queue(){if(!delay)delay=window.setTimeout(()=>{delay=0;void refresh()},450)}
  function connect(){
    stream?.close();
    if('EventSource' in window){
     stream=new EventSource('/app/api/notices/live?actor='+encodeURIComponent(actor));
     stream.onmessage=queue;stream.onopen=queue;stream.onerror=queue;
    }
    void refresh();
  }
  function check(){if(!document.hidden)void refresh()}
  connect();
  const timer=setInterval(()=>{if(!stream||stream.readyState!==1)check()},15000);
  window.addEventListener('offline',check);window.addEventListener('online',connect);
  document.addEventListener('visibilitychange',check);
  return ()=>{dead=true;stream?.close();clearTimeout(delay);clearTimeout(msg);clearInterval(timer);window.removeEventListener('online',connect);window.removeEventListener('offline',check);document.removeEventListener('visibilitychange',check)};
 },[actor]);
 const links=[{path:'/desk',label:'میز کار',Icon:Home},...(inbox?[{path:'/inbox',label:'کارتابل',Icon:Inbox}]:[]),{path:'/meetings',label:'جلسات',Icon:CalendarDays},{path:'/connect',label:'ارتباطات',Icon:MessagesSquare}];
 return <>
 {(lost||hint)&&<div role="status" className="fixed top-3 left-1/2 z-[80] flex w-max max-w-[94vw] -translate-x-1/2 items-center gap-2 rounded-2xl bg-slate-900 p-3 text-xs text-white shadow-xl">{lost?<><WifiOff size={18}/>ارتباط با سرور قطع است. تغییرات ثبت‌نشده را نگه دارید.<button className="shrink-0 rounded-lg bg-indigo-600 p-2" onClick={()=>reconnect.current()}>تلاش مجدد</button></>:hint}</div>}
 <nav aria-label="دسترسی موبایل" className="mobile-dock fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white px-1 pt-1 text-slate-500 lg:hidden dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
 {links.map(({path,label,Icon})=><NavLink key={path} to={path} className={({isActive})=>'flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[11px] '+(isActive?'bg-indigo-50 font-bold text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300':'')}><Icon size={20}/>{label}</NavLink>)}
 <button className="flex flex-1 flex-col items-center gap-1 py-2 text-[11px]" onClick={()=>open(true)}><Settings2 size={20}/>دستگاه</button></nav>
 {panel&&<div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/50" onClick={()=>open(false)}>
 <section role="dialog" aria-label="تنظیمات دستگاه" onClick={e=>e.stopPropagation()} className="max-h-[90dvh] overflow-y-auto w-full max-w-md space-y-4 rounded-t-3xl bg-white p-6 pb-10 text-sm dark:bg-slate-900">
 <div className="flex justify-between"><b>سامان‌یار روی گوشی</b><button onClick={()=>open(false)}>بستن</button></div>
 <p>{lost?'ارتباط قطع است':'متصل به سامانه'} · {location.host}</p>
 <WebApp compact/>
 <PushControl actor={actor}/></section></div>}
 </>
}
