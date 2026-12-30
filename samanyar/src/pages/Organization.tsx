import {Permissions,unitLabel} from './Permissions';
import {CalendarInput} from './PersianField';
import {Module} from './Module';
import {Choices} from './Choices';
import {useState,type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {Network,Users,ChevronDown,ShieldCheck,Building2,UserRound} from 'lucide-react';
import {PageHeader} from '../components/ui/PageHeader';
import {roles,type Data,type Member} from './Workflow';

type Unit={id:string;name:string;parent:string|null;kind:string;department:string|null};
type Custom={id:string;name:string;rights:string[]};
type Profile={fullName?:string;position?:string;phone?:string;email?:string};
type Cover={scope?:string;leader:string;substitute:string;start:string;finish:string};
export type Structure={company?:import('./CompanyProfile').Company;nodes:Unit[];people:(Member&Profile)[];profile?:Profile;roles?:Custom[];matrix?:Record<string,string[]>;cover?:Cover[]};
import {Orbit} from './Orbit';
type Props={projects:import('../types').Project[];items:import('../data/navigation').NavItem[];data:Data;user:{name:string;role:string;id:string;assigned:string[]};post:(url:string,b:object)=>Promise<boolean>};
const names:Record<string,string>={technical:'فنی',technology:'فناوری',finance:'اداری و مالی',legal:'حقوقی',commercial:'بازرگانی',projects:'پروژه‌ها',meetings:'جلسات و وظایف',inbox:'کارتابل',reports:'گزارش‌ها',assistant:'دستیار',documents:'اسناد',supply:'انبار و تدارکات',payroll:'پرسنلی و حقوق'};
const ops:Record<string,string>={read:'مشاهده',create:'ثبت',edit:'ویرایش',approve:'تأیید',cancel:'لغو',share:'اشتراک',download:'دانلود',export:'خروجی'};
const field='rounded-xl p-2.5 bg-slate-50 border border-slate-200 dark:bg-slate-950 dark:border-slate-700 w-full min-w-0 text-sm';
const card='rounded-2xl bg-white border border-[#E7EAF2] dark:bg-[#10162A] dark:border-slate-800 p-5 space-y-4';
const btn='rounded-xl bg-indigo-500 text-white font-bold text-xs px-4 py-2.5 hover:bg-indigo-600';
const link='text-indigo-500 text-xs font-bold hover:underline';
const muted='text-xs text-slate-500 dark:text-slate-400 leading-6';
const grid='grid gap-3 sm:grid-cols-2 items-end';
const fa=(v:number)=>v.toLocaleString('fa-IR');
export function Organization({data,user,post,projects,items}:Props){
 const admin=user.role==='ceo';
 const memberId=new URLSearchParams(window.location.search).get('member');
 const requested=admin&&data.users.find(u=>u.id===memberId)?.id||'';
 const [page,show]=useState(requested?'members':admin&&window.location.search==='?cover=1'?'cover':'orbit'),[query,search]=useState(''),[target,choose]=useState(requested);
 const [parent,under]=useState('');
 const {nodes=[],people=[],matrix={},roles:custom=[],cover=[]}=data;
 const node=nodes.find(n=>n.id===target);
 const selected=data.users.find(m=>m.id===target);
 const [coverStart,setCoverStart]=useState('');
 const [missingRead,setMissingRead]=useState<string[]>([]);
 const excluded=new Set<string>();
 if(node){
   const queue=[node.id];
   while(queue.length){
     const key=queue.pop()!;
     if(excluded.has(key))continue;
     excluded.add(key);
     for(const child of nodes)if(child.parent===key)queue.push(child.id);
   }
 }
 const role=custom.find(r=>r.id===target);
 const tabs=[['orbit','چارت سازمانی'],['tree','ساختار درختی'],...(admin?[['members','اعضای سازمان'],['roles','نقش‌ها و مجوزها'],['cover','جانشینی'],['org','سازمان']]:[]),['profile','پروفایل من']];
 const start=(id:string,p='')=>{choose(id);under(p);setMissingRead([]);setCoverStart('')};
 const navigate=(k:string,id='')=>{show(k);start(id);search('')};
 const save=(action:string,id='')=>async(e:FormEvent<HTMLFormElement>)=>{
   e.preventDefault();
   const form=e.currentTarget,d=new FormData(form);
   const payload={action,id,...(action==='profile'&&selected?.role!=='ceo'?{contactUnits:d.getAll('contactUnits'),personal:d.has('individual')?d.getAll('personal'):null}:{}),...Object.fromEntries(d),rights:d.getAll('rights'),roles:d.getAll('roles')};
   if(await post('organization',payload)){form.reset();start('')}
 };
 const contact=(m?:Profile)=><>
   <label>تلفن<input name="phone" className={field} maxLength={30} dir="ltr" defaultValue={m?.phone??''}/></label>
   <label>ایمیل<input type="email" name="email" className={field} maxLength={120} dir="ltr" defaultValue={m?.email??''}/></label>
 </>;
 function branch(n:Unit){
   const children=nodes.filter(c=>c.parent===n.id);
   const staff=people.filter(p=>p.unit===n.name);
   const leads=staff.filter(m=>m.role==='unit_manager');
   return <details key={n.id} open className="my-2">
     <summary className="flex items-center gap-2 flex-wrap cursor-pointer p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
       <ChevronDown size={15}/><Building2 size={17} className="text-indigo-500"/><b>{n.name}</b>
       <span className={muted}>{n.kind} {n.department?'· '+names[n.department]:''}</span>
       {admin&&<span className="mr-auto flex gap-3 items-center"><span className={muted}>{fa(staff.length)} عضو فعال</span>
         <button className={link} onClick={e=>{e.preventDefault();start(n.id)}}>ویرایش</button>
         <button className={link} onClick={e=>{e.preventDefault();start('new',n.id)}}>+ زیرواحد</button></span>}
     </summary>
     <div className="border-r-2 border-indigo-100 dark:border-slate-700 mr-3 pr-3">
      {!!staff.length&&<div className="flex flex-wrap gap-2 py-2">{[...leads,...staff.filter(p=>p.role!=='unit_manager')].map(p=>
       <button key={p.id} disabled={!admin} onClick={()=>navigate('members',p.id)} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-xs">
        {p.fullName||p.id} · {p.position||roles[p.role]}</button>)}</div>}
      {children.map(branch)}
     </div>
   </details>
 }
 return <div className="space-y-4 text-sm">
  <Module area="organization" kicker={user.name} title="ساختار سازمانی" subtitle={admin?'مدیریت واحدها، مسئولیت‌ها و دسترسی‌ها':'چارت سازمان و اعضای فعال واحد شما'} actions={admin&&<Link className={btn} to="/users">ایجاد حساب و مدیریت نشست‌ها</Link>}/>
  <Choices items={tabs.map(([k,n])=>[k,n,k==='tree'?nodes.length:k==='members'?people.length:k==='cover'?cover.length:undefined])} value={page} onChange={k=>navigate(k)}/>
  {page==='orbit'&&<Orbit {...{nodes,people,items,projects}} org={user.name} tree={id=>navigate('tree',id)}/>}
  {page==='tree'&&<div className={'grid gap-4 items-start '+(target?'xl:grid-cols-[1fr_320px]':'')}>
   <section className={card+' min-w-0 overflow-auto'}>
    <div className="flex gap-3 items-center rounded-xl bg-gradient-to-l from-[#0B1020] to-[#202854] p-5 text-white"><Network size={24}/><div><h2 className="font-bold">{user.name}</h2><p className="text-xs text-slate-300">{fa(nodes.length)} بخش {admin?'· '+fa(people.length)+' عضو فعال':''}</p></div>
     {admin&&<button className={btn+' mr-auto'} onClick={()=>start('new')}>+ واحد اصلی</button>}</div>
    {nodes.filter(n=>!n.parent).map(branch)}
   </section>
   {admin&&target&&<form key={target+parent} className={card+' grid gap-2 xl:sticky xl:top-20'} onSubmit={save('node',node?.id)}>
    <h2 className="font-bold">{node?'ویرایش واحد':'افزودن واحد'}</h2>
    <label>عنوان<input name="name" required maxLength={60} className={field} defaultValue={node?.name}/></label>
    <label>سطح<select className={field} name="kind" defaultValue={node?.kind??'واحد'}>{['معاونت','مدیریت','اداره','واحد','تیم'].map(n=><option key={n}>{n}</option>)}</select></label>
    <label>بالادست<select className={field} name="parent" defaultValue={node?.parent??parent}><option value="">مستقیم زیر سازمان</option>{nodes.filter(n=>!excluded.has(n.id)).map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
    <label>حوزه کاری<select className={field} name="department" defaultValue={node?.department??''}><option value="">ارث‌بری از بالادست</option>{['technical','finance','technology','commercial','legal'].map(k=><option key={k} value={k}>{names[k]}</option>)}</select></label>
    <p className={muted}>تغییر حوزه روی مجوز پیش‌فرض تمام زیرواحدها اثر دارد. اعضای این شاخه باید دوباره وارد شوند.</p>
    <button className={btn}>ذخیره واحد</button><button type="button" onClick={()=>start('')}>بستن</button>
    {node&&<button className="text-red-500" type="button" onClick={async()=>{if(confirm('واحد خالی حذف شود؟')&&await post('organization',{action:'removeNode',id:node.id}))start('')}}>حذف واحد خالی</button>}
   </form>}
  </div>}
  {admin&&page==='members'&&<>
   {selected&&<form key={selected.id} className={card} onSubmit={save('profile',selected.id)}>
    <h2 className="flex items-center gap-2 font-bold"><UserRound size={18}/>{selected.id}</h2>
    <div className={grid}>
     <label>نام و نام خانوادگی<input className={field} name="fullName" maxLength={80} defaultValue={selected.fullName??''}/></label>
     <label>سمت<input className={field} name="position" maxLength={80} defaultValue={selected.position??''}/></label>
     {contact(selected)}
     <label>واحد<select className={field} name="unit" defaultValue={selected.unit}>{nodes.map(n=><option key={n.id} value={n.name}>{unitLabel(n.name)}</option>)}</select></label>
     <label>نقش پایه<select className={field} name="role" defaultValue={selected.role}>{Object.entries(roles).filter(([r])=>(r==='ceo')===(selected.role==='ceo')).map(([id,n])=><option key={id} value={id}>{n}</option>)}</select></label>
    </div>
    {selected.role!=='ceo'&&<>
     <Permissions selected={selected} matrix={matrix} nodes={nodes}/>
     <p className={muted}>بدون نقش اختصاصی، دسترسی پیش‌فرض اعمال می‌شود. در صورت انتخاب، مجموع مجوزهای تیک‌خورده جایگزین فهرست پیش‌فرض می‌شود. محدودیت‌های نقش پایه و مالکیت همچنان برقرارند. ذخیره، نشست‌ها و جانشینی این فرد را می‌بندد.</p>
     <div className="flex flex-wrap gap-4">{custom.map(r=><label key={r.id}><input type="checkbox" name="roles" value={r.id} defaultChecked={selected.roles?.includes(r.id)}/> {r.name}</label>)}</div>
    </>}
    <button className={btn}>ذخیره اطلاعات و دسترسی</button> <button type="button" onClick={()=>start('')}>انصراف</button>
   </form>}
   <section className={card}>
    <h2 className="font-bold flex gap-2"><Users size={18}/>اعضا · {fa(data.users.length)}</h2>
    <input className={field} value={query} onChange={e=>search(e.target.value)} placeholder="جستجوی نام، شناسه، سمت یا واحد"/>
    {data.users.filter(m=>[m.id,m.fullName,m.position,m.unit].join(' ').toLowerCase().includes(query.trim().toLowerCase())).map(m=>
     <div className="flex gap-3 flex-wrap items-center border-t border-slate-200 dark:border-slate-700 pt-3" key={m.id}>
      <b>{m.fullName||m.id}</b><span className={muted}>{m.id} · {m.position||roles[m.role]} · {m.unit}</span>
      {custom.filter(r=>m.roles?.includes(r.id)).map(r=><span key={r.id} className="text-xs rounded-lg bg-indigo-500/10 text-indigo-500 px-2 py-1">{r.name}</span>)}
      {!m.active&&<span className="text-red-500">غیرفعال</span>}
      <button className={link+' mr-auto'} onClick={()=>{start(m.id);window.scrollTo(0,0)}}>ویرایش و دسترسی</button>
     </div>)}
   </section>
  </>}
  {admin&&page==='roles'&&<section className={card}>
    <div className="flex flex-wrap gap-3 items-center"><ShieldCheck size={18}/><b>نقش‌های اختصاصی</b><button className={btn} onClick={()=>start('new')}>+ نقش جدید</button>
    {custom.map(r=><button className={link} key={r.id} onClick={()=>start(r.id)}>{r.name} · {fa(data.users.filter(m=>m.roles?.includes(r.id)).length)} نفر</button>)}</div>
    {target&&<form className="space-y-4" key={target} onChange={e=>{
        const rights=new FormData(e.currentTarget).getAll('rights').map(String);
        setMissingRead([...new Set(rights.map(v=>v.split('.')[0]).filter(k=>!rights.includes(k+'.read')))]);
      }} onSubmit={save('role',role?.id)}>
      <input className={field} name="name" placeholder="نام نقش" maxLength={60} required defaultValue={role?.name}/>
      <p className={muted}>برای هر عملیات، مشاهده همان بخش را هم انتخاب کنید. مجوز معاونت به داده‌های همان حوزه در کل سازمان دسترسی می‌دهد. پرسنلی و حقوق علاوه بر حوزه مالی، نقش پایه مدیر واحد را لازم دارد.</p>
      {Object.entries(matrix).map(([k,actions])=><div key={k} className="flex gap-3 flex-wrap border-t border-slate-200 dark:border-slate-700 pt-3">
       <b className="w-36">{names[k]}</b>{actions.map(a=><label className="text-xs" key={a}><input type="checkbox" aria-label={names[k]+' '+ops[a]} name="rights" value={k+'.'+a} defaultChecked={role?.rights.includes(k+'.'+a)}/> {ops[a]}</label>)}
      </div>)}
      {!!missingRead.length&&<p role="alert" className="text-sm text-rose-500">مجوز مشاهده را هم انتخاب کنید · {missingRead.map(k=>names[k]).join('، ')}</p>}
      <button disabled={!!missingRead.length} className={btn+' disabled:opacity-50'}>ذخیره نقش</button> {role&&<button type="button" className="text-red-500" onClick={async()=>{if(confirm('نقش بدون عضو حذف شود؟')&&await post('organization',{action:'removeRole',id:role.id}))start('')}}>حذف نقش بدون عضو</button>}
    </form>}
  </section>}
  {admin&&page==='cover'&&<section className={card}><h2 className="font-bold">جانشین موقت کارتابل</h2>
   <p className={muted}>فقط بررسی درخواست‌های واحد، از شروع تا پایان روز انتخابی به وقت تهران. جانشین نمی‌تواند درخواست خودش را تأیید کند.</p>
   <form onSubmit={save('cover')} className={grid}>
    <label>دامنه جانشینی<select className={field} name="scope"><option value="all">همه درخواست‌های واحد</option><option value="flows">فقط گردش‌های فرم‌ساز</option><option value="tickets">فقط درخواست‌های عادی</option></select></label>
    <label>مدیر واحد<select className={field} required name="leader" value={target} onChange={e=>start(e.target.value)}><option value="">انتخاب مدیر</option>{people.filter(m=>m.role==='unit_manager').map(m=><option key={m.id} value={m.id}>{m.id} · {m.unit}</option>)}</select></label>
    <label>جانشین<select className={field} required name="substitute" key={target}><option value="">انتخاب همکار</option>{people.filter(m=>m.unit===selected?.unit&&['expert','project_manager'].includes(m.role)).map(m=><option key={m.id}>{m.id}</option>)}</select></label>
    <label>از تاریخ<CalendarInput name="start" type="date" required value={coverStart} onChange={e=>setCoverStart(e.target.value)} className={field}/></label><label>تا تاریخ<CalendarInput name="finish" key={target} type="date" min={coverStart} required className={field}/></label>
    <button className={btn}>ثبت جانشینی</button>
   </form>
   {cover.map(c=><p key={c.leader}>{c.leader} ← {c.substitute} · {c.scope==="flows"?"گردش‌های فرم‌ساز":c.scope==="tickets"?"درخواست‌های عادی":"همه درخواست‌ها"} · {new Date(c.start).toLocaleDateString('fa-IR')} تا {new Date(c.finish).toLocaleDateString('fa-IR')} <button className={link} onClick={()=>post('organization',{action:'cover',leader:c.leader,substitute:''})}>لغو جانشینی</button></p>)}
  </section>}
  {admin&&page==='org'&&<>
   <form className={card} onSubmit={save('rename')}><h2 className="font-bold">نام سازمان فعلی</h2><input name="name" className={field} required defaultValue={user.name} maxLength={100}/><button className={btn}>ذخیره نام</button></form>
   <form className={card} onSubmit={save('createOrg')}><h2 className="font-bold">ایجاد سازمان مستقل</h2>
   <p className={muted}>ورود با حساب مدیرعامل جدید انجام می‌شود. داده‌ها و دسترسی‌های سازمان فعلی منتقل نمی‌شوند.</p>
   <input required name="name" className={field} maxLength={100} placeholder="نام سازمان جدید"/>
   <input required name="id" className={field} placeholder="شناسه انگلیسی مدیرعامل جدید" autoComplete="off"/>
   <input required name="value" className={field} type="password" autoComplete="new-password" minLength={10} maxLength={128} placeholder="رمز مدیرعامل جدید، حداقل ۱۰ نویسه"/>
   <button className={btn}>ایجاد سازمان و مدیرعامل</button></form>
  </>}
  {page==='profile'&&<form className={card} onSubmit={save('contact')}><b>{data.profile?.fullName||user.id} · {data.profile?.position||roles[user.role]}</b>
    <p>{user.assigned.join(' · ')}</p><div className={grid}>{contact(data.profile)}</div><button className={btn}>ذخیره اطلاعات تماس</button></form>}
 </div>
}

