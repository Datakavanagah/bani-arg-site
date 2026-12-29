import {apiBase} from '../environment';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
type Person={id:string;unit:string;fullName:string};
type Entry={id:string;title:string;kind:string;member:string;ref:string;unit:string;state:string;candidate:string;linked:string;hours:number;provider:string;grade?:number;amount:number;score:number;metrics:{label:string;target:number;actual:number;weight:number}[];history:{state:string;note:string;by:string}[]};
type Feed={activity:{unit:string;ref:string;kind:number;extra:number;night:number}[];admin:boolean;manage:boolean;people:Person[];items:Entry[];units:string[]};
const names:Record<string,string>={review:'ارزیابی عملکرد',course:'آموزش',hire:'استخدام',draft:'منتظر تصویب',approved:'مصوب',rejected:'رد شده',assigned:'تخصیص یافته',submitted:'منتظر بررسی',complete:'اتمام دوره',applied:'متقاضی',interview:'مصاحبه',offer:'پیشنهاد همکاری',hired:'استخدام شده',submit:'ارسال گزارش دوره',return:'برگشت',approve:'تصویب و انتقال پاداش',reject:'رد'};
const field='rounded-xl border border-slate-300 p-2 min-w-0 w-full bg-transparent';
const btn='px-3 py-2 brand-btn text-white rounded-xl';
const grid='grid gap-3 sm:grid-cols-2';
const fa=(n:number)=>n.toLocaleString('fa-IR');
export function Talent({actor,member,version,post}:{actor:string;member?:string;version:object;post?:(path:string,data:object)=>Promise<boolean>}){
 const [weights,setWeights]=useState<number[]>([]);
 const sum=weights.reduce((a,b)=>a+b,0);
 const resetMetrics=()=>{size(1);setWeights([])};
 const [data,set]=useState<Feed>(),[kind,pick]=useState('review'),[count,size]=useState(1),[unit,filter]=useState(''),[period,month]=useState(''),[err,error]=useState(false);
 useEffect(()=>{const c=new AbortController();fetch(apiBase+'talent',{headers:{'X-Account':actor},signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{if(!c.signal.aborted){set(d);error(false)}}).catch(()=>{if(!c.signal.aborted)error(true)});return ()=>c.abort()},[actor,version]);
 if(err)return <p>دریافت اطلاعات سرمایه انسانی ممکن نشد.</p>;
 if(!data)return null;
 const {admin,manage,people,items,units}=data;
 const person=(id:string)=>people.find(m=>m.id===id)?.fullName||id;
 const subset=items.filter(r=>(!unit||r.unit===unit)&&(!period||r.ref===period));
 const reviews=subset.filter(r=>r.state==='approved'),courses=subset.filter(r=>r.kind==='course'),complete=courses.filter(r=>r.state==='complete'),hires=subset.filter(r=>r.kind==='hire');
 const activity=data.activity.filter(r=>(!unit||r.unit===unit)&&(!period||r.ref===period));
 const stats={'نفرروز حضور':activity.filter(a=>a.kind===0).length,'نفرروز مرخصی':activity.filter(a=>[1,2].includes(a.kind)).length,'نفرروز مأموریت':activity.filter(a=>a.kind===3).length,'ساعت اضافه‌کار':activity.reduce((s,a)=>s+a.extra,0)/60,'ساعت شب‌کاری':activity.reduce((s,a)=>s+a.night,0)/60,'پرسنل فعال':people.filter(p=>!unit||unit===p.unit).length,'ارزیابی‌های مصوب':reviews.length,'میانگین امتیاز از ۱۰۰':reviews.length?reviews.reduce((s,r)=>s+r.score,0)/reviews.length:null,'پاداش مصوب به تومان':reviews.reduce((s,r)=>s+r.amount,0),'منتظر تصویب':subset.filter(r=>r.state==='draft').length,'نفرساعت آموزش تکمیل‌شده':complete.reduce((s,r)=>s+r.hours,0),'درصد تکمیل آموزش':courses.length?100*complete.length/courses.length:null,'متقاضیان':hires.length,'جذب نهایی':hires.filter(r=>r.state==='hired').length};
 const list=subset.filter(r=>r.kind===kind);
 const card='rounded-2xl bg-white border border-slate-200 p-5 dark:bg-slate-900 dark:border-slate-700 space-y-4 text-sm';
 const filters=<div className={grid}>{admin&&<select className={field} value={unit} onChange={e=>filter(e.target.value)}><option value="">همه واحدها</option>{units.map(v=><option key={v}>{v}</option>)}</select>}<select className={field} value={period} onChange={e=>month(e.target.value)}><option value="">همه دوره‌ها</option>{[...new Set([...items,...data.activity].map(i=>i.ref))].sort().reverse().map(v=><option key={v}>{v}</option>)}</select></div>;
 if(!post)return <details className={card}><summary className="font-bold cursor-pointer">سرمایه انسانی · عملکرد، جذب و آموزش</summary>{filters}
 <div className="grid grid-cols-2 md:grid-cols-3 gap-3">{Object.entries(stats).map(([k,v])=><div key={k} className="p-3 bg-indigo-500/5 rounded-xl">{k}<b className="block text-lg">{v==null?'—':fa(v)}</b></div>)}</div>
 {['applied','interview','offer','hired','rejected'].map(s=><div key={s}>{names[s]} · {fa(hires.filter(r=>r.state===s).length)} <progress className="w-full accent-indigo-500" max={hires.length||1} value={hires.filter(r=>r.state===s).length}/></div>)}
 <Link className="text-indigo-500" to="/hr">مدیریت پرونده‌ها و قراردادها</Link></details>;
 const members=(team?:string)=>people.filter(p=>team?p.unit===team:p.id!==actor).map(p=><option key={p.id} value={p.id}>{person(p.id)} · {p.unit}</option>);
 return <details className={card}><summary className="cursor-pointer font-bold">عملکرد، پاداش و آموزش {admin&&'و استخدام'}</summary>
 <div className="flex flex-wrap gap-2">{['review','course',...(admin?['hire']:[])].map(k=><button key={k} className={kind===k?btn:'px-3'} onClick={()=>{if(k!==kind)resetMetrics();pick(k)}}>{names[k]}</button>)}</div>
 {manage&&<details key={kind+member}><summary className="text-indigo-500 cursor-pointer">ثبت {names[kind]}</summary>
 <form className="space-y-3 mt-4" onSubmit={async e=>{
 e.preventDefault();const form=e.currentTarget,d=new FormData(form);
 const metrics=Array.from({length:count},(_,i)=>({label:d.get('label'+i),weight:Number(d.get('weight'+i)),target:Number(d.get('target'+i)),actual:Number(d.get('actual'+i))}));
 if(kind==='review'&&metrics.reduce((s,k)=>s+k.weight,0)!==100){alert('مجموع وزن‌ها باید ۱۰۰ باشد');return}
 if(await post('talent',{...Object.fromEntries(d),action:'create',kind,metrics,cap:Number(d.get('cap')),hours:Number(d.get('hours'))})){form.reset();resetMetrics();month('');filter('')}
 }}>
 <div className={grid}>
 {kind==='hire'?<><input className={field} required name="candidate" maxLength={100} placeholder="نام متقاضی"/><select className={field} name="unit" required>{units.map(u=><option key={u}>{u}</option>)}</select></>:<select className={field} key={people.some(p=>p.id===member)?member:"none"} name="member" required defaultValue={member===actor?'':member}><option value="">انتخاب کارمند دارای پرونده</option>{members()}</select>}
 <input required className={field} name="title" maxLength={100} placeholder={kind==='hire'?'عنوان شغلی':kind==='course'?'عنوان دوره':'عنوان ارزیابی'}/>
 <input required className={field} name="ref" placeholder="دوره مانند 1405/01" pattern="14[0-9]{2}/(0[1-9]|1[0-2])"/>
 {kind==='course'&&<><input name="provider" maxLength={100} className={field} required placeholder="برگزارکننده"/><input type="number" name="hours" min={1} max={1000} required className={field} placeholder="مدت دوره به ساعت"/></>}
 </div>
 {kind==='review'&&<>
 <p>شاخص‌های افزایشی · مجموع وزن ۱۰۰ · تحقق هر هدف تا ۱۰۰٪ در پاداش محاسبه می‌شود.</p>
 {Array.from({length:count},(_,i)=><div className="grid grid-cols-2 sm:grid-cols-4 gap-2" key={i}>
 <input name={'label'+i} maxLength={100} placeholder="شاخص KPI" className={field} required/>
 <input type="number" name={'weight'+i} onChange={e=>{const next=weights.slice();next[i]=Number(e.target.value);setWeights(next)}} placeholder="وزن درصد" className={field} min={1} max={100} required/>
 <input type="number" name={'target'+i} placeholder="هدف" step="any" min={0.00001} className={field} required/>
 <input type="number" name={'actual'+i} placeholder="عملکرد واقعی" step="any" min={0} className={field} required/></div>)}
 <button type="button" disabled={count>=12} onClick={()=>size(count+1)}>＋ شاخص</button> <button type="button" disabled={count===1} onClick={()=>{setWeights(weights.slice(0,count-1));size(count-1)}}>حذف آخرین</button>
 <div aria-live="polite" className={'rounded-xl p-3 '+(sum===100?'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300':'brand-soft')}>
 مجموع وزن‌ها {fa(sum)}٪ · {sum===100?'آماده ثبت':fa(Math.abs(100-sum))+'٪ '+(sum>100?'کم کنید':'اضافه کنید')}
 </div>
 <input className={field} required name="cap" type="number" min={0} max={1e11} placeholder="سقف پاداش به تومان"/>
 </>}
 <button disabled={kind==='review'&&sum!==100} className={btn+' disabled:opacity-50'}>ثبت</button></form></details>}
 {filters}
 {!list.length&&<p>رکوردی برای نمایش وجود ندارد.</p>}
 {list.map(r=>{
 const actions=r.state==='draft'&&admin?['approve','reject']:r.state==='assigned'&&r.member===actor?['submit']:r.state==='submitted'&&manage&&r.member!==actor?['complete','return']:r.state==='applied'?['interview','rejected']:r.state==='interview'?['offer','rejected']:r.state==='offer'?['hired','rejected']:[];
 return <details key={r.id+r.state} className="space-y-3 border-t pt-3">
 <summary className="cursor-pointer">{r.title} · {r.candidate||person(r.member)} · {r.ref} · {names[r.state]}</summary>
 <p>{r.unit} {r.linked&&person(r.linked)}</p>
 {r.metrics&&<><b>امتیاز {fa(r.score)} · پاداش {fa(r.amount)} تومان</b>{r.metrics.map((k,i)=><p key={i}>{k.label} · وزن {k.weight}٪ · تحقق {k.actual} از {k.target}</p>)}</>}
 {r.provider&&<p>{r.provider} · {r.hours} ساعت · نمره {r.grade??'—'}</p>}
 {r.history.map((h,i)=><p key={i}>{names[h.state]} · {h.by} · {h.note}</p>)}
 {!!actions.length&&<form className="space-y-2" onSubmit={async e=>{e.preventDefault();const d=new FormData(e.currentTarget);const action=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)?.value;if(action)await post('talent',{...Object.fromEntries(d),grade:Number(d.get('grade')),id:r.id,action})}}>
 <input className={field} name="note" placeholder="توضیح اقدام یا گزارش" required maxLength={400}/>
 {r.state==='submitted'&&<input className={field} name="grade" type="number" placeholder="نمره از ۱۰۰" min={0} max={100} required/>}
 {r.state==='offer'&&<select name="member" className={field}><option value="">اتصال به پرونده ساخته‌شده در همین واحد</option>{members(r.unit)}</select>}
 {actions.map(a=><button key={a} value={a} className={btn+' ms-2'}>{names[a]}</button>)}</form>}
 </details>})}
 </details>
}
