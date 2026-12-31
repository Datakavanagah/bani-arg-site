import {ActivityLog,Handover} from './Continuity';
import {ActionQueue} from './ActionQueue';
import {Find} from './Interior';
import {Permissions,unitLabel} from './Permissions';
import {Security,Health} from './Security';
import {Support} from './Coordination';
import {Drawer} from '../components/ui/Drawer';
import {Module} from './Module';
import {Choices} from './Choices';
import type {Structure} from './Organization';
import {Link} from 'react-router-dom';
import {useState} from 'react';

export const roles:Record<string,string>={ceo:'مدیرعامل',unit_manager:'مدیر واحد',expert:'کارشناس',viewer:'مشاهده‌گر',project_manager:'مدیر پروژه'};
const stages:Record<string,string>={review:'در انتظار مدیر واحد',final:'در انتظار مدیرعامل',approved:'تأیید نهایی',rejected:'رد شده'};
type Event={actor:string;action:string;target:string;at:number};
type Ticket={id:string;title:string;body:string;author:string;stage:string;unit:string;history:{actor:string;at:number;stage:string;note?:string}[]};
export type Member={contactUnits?:string[];personal?:string[]|null;roles?:string[];fullName?:string;position?:string;phone?:string;email?:string;id:string;unit:string;role:string;active:number};
import {Flows,type FlowData} from './Flows';
export type Data=Partial<Structure>&{users:Member[];events:Event[];flows?:FlowData;docs?:{id:string;title:string;owner:string;lifecycle?:import('./Lifecycle').State}[];tickets:Ticket[]};
const input='rounded-xl border border-slate-300 px-3 py-2.5 bg-transparent min-w-0 dark:border-slate-600';
const btn='rounded-xl brand-btn px-4 py-2.5 text-white font-semibold hover:bg-indigo-700';
const card='rounded-2xl border border-slate-200 bg-white p-5 dark:bg-slate-900 dark:border-slate-700 space-y-4';
const date=(n:number)=>new Date(n).toLocaleString('fa-IR');
function Secret(){
  const [visible,toggle]=useState(false);
  return <div className="flex gap-2 items-center min-w-0"><input className={input+' min-w-0 flex-1'} name="value" aria-label="رمز جدید" type={visible?'text':'password'} autoComplete="new-password" placeholder="رمز جدید، حداقل ۱۰ نویسه" minLength={10} maxLength={128} required/>
    <button type="button" className="text-xs text-indigo-500" aria-pressed={visible} onClick={()=>toggle(!visible)}>{visible?'پنهان کردن':'نمایش رمز'}</button></div>
}
export function Workflow({tab,data,role,post,actor,acting,rights}:{actor:string;acting:boolean;rights:string[];tab:string;data:Data;role:string;post:(url:string,body:object)=>Promise<boolean>}){
  const [opened,openTicket]=useState(()=>window.location.hash.slice(1));
  const [mode,setMode]=useState('list'),[query,search]=useState('');
  const [account,showAccount]=useState('');
  const [reset,setReset]=useState('');
  function submit(url:string){
    return async (e:React.FormEvent<HTMLFormElement>)=>{
      e.preventDefault();
      const form=e.currentTarget;
      const fields=Object.fromEntries(new FormData(form));
      const button=(e.nativeEvent as SubmitEvent).submitter;
      if(button instanceof HTMLButtonElement && button.name)fields[button.name]=button.value;
      if(await post(url,url==='users'?{...fields,roles:new FormData(form).getAll('roles'),contactUnits:new FormData(form).getAll('contactUnits'),personal:new FormData(form).has('individual')?new FormData(form).getAll('personal'):null}:fields)){form.reset();setReset('');if(url==='users')setMode('list')}
    };
  }
  const [status,pickStatus]=useState('all')
  const members=(data.users||[]).filter(u=>(status==='all'||!!u.active===(status==='active'))&&[u.id,u.fullName,u.unit,roles[u.role],u.position].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  if(tab==='password')return <section className="security-area"><Module area="password" kicker="امنیت حساب" title="تغییر رمز" hint={actor}/><div className="security-grid"><form onSubmit={submit('password')} className={card+' flex flex-col text-sm'}>
    <h2 className="font-bold text-base">رمز ورود به سامانه</h2><label htmlFor="current-secret">رمز فعلی</label>
    <input id="current-secret" required name="old" type="password" autoComplete="current-password" className={input} placeholder="رمز فعلی"/>
    <b>رمز جدید</b><Secret/><p className="brand-soft rounded-xl p-3 text-xs leading-6">بعد از تغییر رمز، همه نشست‌های شما بسته می‌شوند.</p><button className={btn}>ذخیره رمز و خروج</button>
    <button type="button" className={input} onClick={()=>{if(confirm('نشست‌های دیگر حساب شما بسته شوند؟'))void post('logout-others',{})}}>خروج از سایر دستگاه‌ها</button>
  </form><div className="security-secondary"><h2 className="font-bold">محافظت از حساب</h2><p className="my-3 text-sm leading-7 opacity-75">با فعال‌سازی ورود دومرحله‌ای، هنگام ورود علاوه بر رمز به کد دستگاه خود نیاز دارید. کدهای بازیابی را در جای امن نگه دارید.</p><Security actor={actor}/></div></div></section>;
  if(tab==='users')return <div className="space-y-5 text-sm">
    <Module area="users" title="کاربران و دسترسی‌ها" kicker="مدیریت سازمان" hint={data.users.filter(u=>u.active).length.toLocaleString('fa')+' حساب فعال · '+data.users.filter(u=>!u.active).length.toLocaleString('fa')+' غیرفعال'}><button onClick={()=>setMode('add')}>＋ ساخت حساب</button><Link to="/organization">نقش‌ها و ساختار</Link></Module>
    {role==='ceo'&&<Health actor={actor}/>}
    <Choices items={[[ 'list','اعضای سازمان',data.users.length],['add','ایجاد حساب'],['history','تاریخچه تغییرات']]} value={mode} onChange={setMode}/>
    {mode==="add"&&<section className={card}>
      <h2 className="text-xl font-bold">ساخت حساب مرکزی</h2>
      <form className="flex flex-wrap gap-3" onSubmit={submit('users')}>
        <input required aria-label="شناسه حساب" name="id" className={input} placeholder="شناسه انگلیسی" autoComplete="off" pattern="[a-zA-Z][a-zA-Z0-9._\-]{2,39}"/>
        <select required aria-label="واحد سازمانی" name="unit" className={input} defaultValue=""><option value="">انتخاب واحد سازمانی</option>
          {data.nodes?.map(n=><option key={n.id} value={n.name}>{unitLabel(n.name)}</option>)}
        </select>
        <select name="role" className={input} aria-label="نقش" defaultValue="expert">{Object.entries(roles).filter(([id])=>id!=='ceo').map(([id,label])=><option value={id} key={id}>{label}</option>)}</select>
        <Secret/>
        {!!data.roles?.length&&<div className="w-full flex flex-wrap gap-3"><span>نقش‌های اختصاصی جایگزین پیش‌فرض</span>{data.roles.map(r=><label key={r.id}><input type="checkbox" name="roles" value={r.id}/> {r.name}</label>)}</div>}
        <Permissions selected={{id:'حساب جدید',role:'expert',unit:'',active:1}} nodes={data.nodes??[]} matrix={data.matrix??{}}/>
        <button className={btn}>ایجاد حساب</button>
      </form>
      <p>برای گردش درخواست، نام واحد کارشناس و مدیر واحد باید یکسان باشد.</p>
    </section>}
    {mode==="list"&&<section className={card}><div className="flex flex-wrap gap-2"><Find label="جست‌وجوی کاربر، نقش یا واحد" value={query} onChange={search}/><select aria-label="وضعیت حساب" className={input} value={status} onChange={e=>pickStatus(e.target.value)}><option value="all">همه حساب‌ها</option><option value="active">فعال</option><option value="inactive">غیرفعال</option></select></div>
    {!members.length&&<p className="inside-empty">حسابی با این مشخصات پیدا نشد.</p>}
    {members.map(u=><div key={u.id} className="member-row flex flex-wrap items-center gap-4 border-t border-slate-200 pt-4">
      <button className="flex flex-1 items-center gap-3 text-start" aria-haspopup="dialog" onClick={()=>showAccount(u.id)}><span aria-hidden="true" className="member-badge">{(u.fullName||u.id).slice(0,1)}</span><span className="grid gap-1"><b>{u.fullName||u.id}</b><small className="opacity-70">{u.fullName?u.id+' · ':''}{roles[u.role]} · {u.unit}</small></span><span className="brand-text text-xs">جزئیات ←</span></button>
      <Drawer open={account===u.id} title={u.fullName||u.id} subtitle={roles[u.role]+' · '+u.unit} onClose={()=>showAccount('')}>
        <div className="space-y-4 text-sm">
          <div className="brand-soft rounded-xl p-4">{u.id} · {u.active?'فعال':'غیرفعال'}</div>
          <p>سمت · {u.position||'ثبت نشده'}</p><p>ایمیل · {u.email||'ثبت نشده'}</p><p>تلفن · {u.phone||'ثبت نشده'}</p>
          {role==='ceo'&&<Link className="brand-soft block rounded-xl p-3" to={'/organization?member='+encodeURIComponent(u.id)}>ویرایش مشخصات، واحد و دسترسی‌ها ←</Link>}
          {account===u.id&&<Handover actor={actor} user={u} users={data.users} post={post} close={()=>showAccount('')}/>}
          <p>نقش‌های تکمیلی · {u.roles?.join('، ')||'ندارد'}</p>
          {u.role!=='ceo'&&<button className={btn} onClick={()=>{showAccount('');setReset(u.id)}}>تعیین رمز جدید</button>}
        </div>
      </Drawer>
      <span className={u.active?'member-state bg-teal-500/10 text-teal-600':'member-state bg-rose-500/10 text-red-500'}>{u.active?'فعال':'غیرفعال'}</span>
      {u.role!=='ceo'&&<><button className="mr-auto" onClick={()=>setReset(reset===u.id?'':u.id)}>تعیین رمز</button>
        <button onClick={()=>post('users/'+u.id,{action:'revoke'})}>بستن نشست‌ها</button>
        <button className="text-indigo-500" onClick={()=>u.active?showAccount(u.id):post('users/'+u.id,{action:'enable'})}>{u.active?'غیرفعال‌سازی':'فعال‌سازی'}</button>
        {reset===u.id&&<form className="flex flex-wrap gap-2" onSubmit={submit('users/'+u.id)}><input type="hidden" name="action" value="reset"/><Secret/><button className={btn}>ذخیره و بستن نشست‌ها</button></form>}
      </>}
    </div>)}</section>}
    {mode==="history"&&    <section className={card}><h2 className="font-bold">آخرین فعالیت‌های حساب‌ها و کارتابل</h2>
      <ActivityLog actor={actor} users={data.users}/>
    </section>}
  </div>;
  const canSubmit=rights.includes('inbox.create')&&['expert','project_manager'].includes(role);
  const actionable=(t:Ticket)=>rights.includes('inbox.approve')&&((role==='unit_manager'||acting)&&t.author!==actor&&t.stage==='review'||role==='ceo'&&t.stage==='final');
  return <div className="mx-auto max-w-4xl space-y-4 text-sm">
    <ActionQueue {...{actor,data,actionable}}/>
    {acting&&<p className="rounded-xl bg-indigo-50 text-indigo-800 p-3">جانشینی موقت بررسی درخواست‌های این واحد فعال است.</p>}
    {role!=='viewer'&&rights.includes('inbox.create')&&<Support actor={actor} post={post}/>}
    <Flows {...{data,role,rights,actor,post}}/>
    {canSubmit&&!data.flows?.forms.some(f=>f.enabled)&&<form onSubmit={submit('inbox')} className={card+' flex flex-col'}>
      <h2 className="text-lg font-bold">درخواست جدید</h2>
      <input required name="title" maxLength={120} className={input} placeholder="موضوع درخواست"/>
      <textarea required name="body" maxLength={1500} className={input} placeholder="شرح و دلیل درخواست"/>
      <button className={btn+' self-start'}>ارسال به مدیر واحد</button>
    </form>}
    {data.flows?.forms.some(f=>f.enabled)?(data.tickets.length>0&&<h2 className="text-xl font-bold">درخواست‌های قبلی</h2>):<h2 className="text-xl font-bold">{canSubmit?'درخواست‌های من':'کارتابل بررسی'}</h2>}
    {!data.flows?.forms.some(f=>f.enabled)&&!data.tickets.length&&<p className={card}>هنوز درخواستی در این کارتابل نیست.</p>}
    {[...data.tickets].sort((a,b)=>Number(actionable(b))-Number(actionable(a))).map(t=><article key={t.id}>
      <button aria-haspopup="dialog" className={card+' w-full text-start break-words brand-card-hover'} onClick={()=>openTicket(t.id)}>
        <span className="flex justify-between gap-3"><strong>{t.title}</strong><span className="brand-text">{stages[t.stage]}</span></span>
        <span className="block text-xs">{t.author} · {t.unit}</span>
      </button>
      <Drawer open={opened===t.id} title={t.title} subtitle={stages[t.stage]} onClose={()=>openTicket('')}>
      <div className="space-y-4 break-words">
      <p>{t.author} · {t.unit}</p><p className="whitespace-pre-wrap leading-7">{t.body}</p>
      <details><summary className="cursor-pointer">تاریخچه بررسی</summary>
      {t.history.map(h=><p key={h.at} className="mt-3 border-r-2 border-indigo-400 pr-3">{date(h.at)} · {h.actor} · {stages[h.stage]} {h.note&&' — '+h.note}</p>)}</details>
      {actionable(t)&&<form onSubmit={submit('inbox/'+t.id)} className="flex flex-wrap gap-3">
        <input className={input+' flex-1'} name="note" required maxLength={500} placeholder="توضیح تصمیم"/>
        <button name="decision" value="accept" className={btn}>{role==='ceo'?'تأیید نهایی':'ارجاع به مدیرعامل'}</button>
        <button name="decision" value="reject" className="rounded-xl border border-red-300 px-4 text-red-600">رد درخواست</button>
      </form>}
      </div></Drawer>
    </article>)}
  </div>
}
