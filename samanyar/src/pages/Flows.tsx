import {CalendarInput} from './PersianField';
import {Drawer} from '../components/ui/Drawer';
import {apiBase} from '../environment';
import {Module} from './Module';
import {useLocation} from 'react-router-dom';
import { useEffect,useState } from 'react';
import { createPortal } from 'react-dom';
import type { Data } from './Workflow';
import {applies} from '../flowRules.mjs';
import {Choices} from './Choices';
import {BellRing,Clock3,Route as RouteIcon} from 'lucide-react';
import './tracking.css';

const step = () => ({
  condition: undefined as undefined | {index:number;op:string;value:string},
  target: 'own',
  label: 'بررسی مدیر واحد',
  days: 2,
  min: 0,
  node: '',
  person: '',
  members: [] as string[],
  signed: false,
  hours: 0,
  backup: '',
});
type Step = ReturnType<typeof step>;
type Field = { when?:{index:number;value:string};help?:string;min?:number;max?:number; label: string; type: string; required: boolean; options?:string[] };
type Route = {
  id?: string;
  version?: number;
  name: string;
  category: string;
  enabled: number;
  steps: Step[];
  fields: Field[];
};
type RecordItem = Route & {
  id: string;
  number: string;
  author: string;
  unit: string;
  organization: string;
  title: string;
  body: string;
  party: string;
  priority: string;
  value: number;
  state: string;
  index: number;
  due: number;
  stageStarted?: number;
  reminder?:{sent:number;next:number}|null;
  actionable: boolean;
  delegates?:string[];
 registry?:{classification:string;reference:string;folder:string;letterDate:string;cc:string[]};copied:boolean;filed:boolean;receipts:{member:string;at:number}[];
  votes?: string[];
  notice?: string;
  blocked: boolean;
  doc?: { id: string; title: string };
  answers: string[];
  log: {
    actor: string;
    delegated?: boolean;
    at: number;
    action: string;
    note: string;
    signature?: { valid: boolean; fingerprint: string };
    previous?: string;
    from?: number;
  }[];
};
export type FlowData = { revisions?:Route[]; forms: Route[]; cases: RecordItem[] };
type Props = {
  data: Data;
  actor: string;
  role: string;
  rights: string[];
  post: (path: string, body: object) => Promise<boolean>;
};
const box =
  'rounded-2xl border border-slate-200 bg-white p-5 dark:bg-slate-900 dark:border-slate-700 space-y-4';
const field = 'max-w-full rounded-xl border border-slate-300 px-3 py-2 bg-transparent min-w-0 dark:border-slate-600';
const primary = 'rounded-xl brand-btn px-4 py-2 text-white font-semibold hover:bg-indigo-700';
const grid = 'grid gap-3 sm:grid-cols-2';
const date = (v: number) => new Date(v).toLocaleString('fa-IR',{timeZone:'Asia/Tehran',dateStyle:'short',timeStyle:'short'});
const labels: Record<string, string> = {
  waiting: 'در گردش',
  approved: 'تأیید نهایی',
  returned: 'نیاز به اصلاح',
  withdrawn: 'انصراف',
  rejected: 'رد شده',
};
const blank = (): Route => ({ name: '', category: 'درخواست', enabled: 1, fields: [], steps: [step()] });
const options = (a: string[]) => a.map((v) => <option key={v}>{v}</option>);

const targets: Record<string,string> = {
  own:'مدیر واحد ثبت‌کننده', unit:'مدیر واحد مشخص', person:'کاربر مشخص',
  parallel:'تأیید موازی', ceo:'مدیرعامل',
};

function FlowMap({steps, fields, change}:{steps:Step[];fields:Field[];change:(steps:Step[])=>void}) {
  const [answers,answer]=useState<string[]>([]);
  const [drag,dragFrom]=useState<number|null>(null);
  const [over,highlight]=useState<number|null>(null);
  const [amount,simulate]=useState('');
  const testing=amount!==''||answers.some(Boolean);
  const simulated=fields.map((f,i)=>f.when&&answers[f.when.index]!==f.when.value?'':answers[i]??'');
  const active=steps.filter(s=>applies(s,Number(amount),simulated));
  function move(from:number,to:number){
    if(from===to||!steps[from]||!steps[to])return;
    const next=steps.slice();
    next.splice(to,0,...next.splice(from,1));
    change(next);
  }
  function clear(){dragFrom(null);highlight(null)}
  return <section className="min-w-0 rounded-2xl bg-slate-950 text-white p-4 space-y-4">
    <div className="flex flex-wrap justify-between gap-3 items-center">
      <div><h3 className="font-bold">مسیر درخواست</h3>
        <p className="text-xs text-slate-300 mt-1">کارت را به جایگاه دلخواه بکشید. برای ویرایش روی نام مرحله بزنید.</p>
      </div>
      <label className="text-xs">آزمایش مبلغ (تومان)
        <input type="number" min="0" placeholder="اختیاری" className="ms-2 w-32 bg-slate-800 rounded-lg p-2" value={amount}
          onChange={e=>simulate(e.target.value)}/>
      </label>
    </div>
    {!!fields.length&&<div className={grid+' text-xs'}>
      {fields.map((f,i)=>{
        if(f.when&&answers[f.when.index]!==f.when.value)return null;
        const props={className:'block w-full mt-1 rounded-lg bg-slate-800 p-2',value:answers[i]??'',
          onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement>)=>{const next=answers.slice();next[i]=e.target.value;answer(next)}};
        return <label key={i}>{f.label||'پرسش'}{f.required?' *':''} · پیش‌نمایش
          {f.type==='select'?<select {...props}><option value="">انتخاب کنید</option>{options(f.options??[])}</select>:
            <CalendarInput {...props} type={f.type} min={f.min} max={f.max} step="any"/>}</label>
      })}
    </div>}
    <div className="flex gap-2 items-center overflow-x-auto pb-2 text-xs" dir="rtl">
      <span className="text-teal-300">ثبت</span>
      {steps.map((s,i)=>{
        const skip=testing&&!active.includes(s);
        return <div key={i} className="flex items-center gap-2 shrink-0">
          <span aria-hidden>←</span>
          <div draggable onDragStart={e=>{dragFrom(i);e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move'}}
            onDragEnd={clear}
            onDragOver={e=>{if(drag!==null){e.preventDefault();highlight(i)}}}
            onDrop={e=>{e.preventDefault();if(drag!==null)move(drag,i);clear()}}
            className={'cursor-grab w-48 rounded-xl p-3 border space-y-2 '+(over===i?'border-teal-300 bg-teal-950':skip?'border-dashed border-slate-500 text-slate-400':'border-slate-600 bg-slate-800')}>
            <div className="flex justify-between text-teal-300"><span>⠿ مرحله {(i+1).toLocaleString('fa')}</span>
              <span>{skip?'عبور':s.days.toLocaleString('fa')+' روز'}</span></div>
            <button type="button" className="block text-start font-bold break-words hover:underline"
              onClick={()=>document.getElementById('flow-label-'+i)?.focus()}>{s.label||'بدون نام'}</button>
            <p>{targets[s.target]} {s.signed?' · امضا':''}</p>
            <p>{s.min?'از '+s.min.toLocaleString('fa')+' تومان':!s.condition?'همیشگی':''}</p>
            {s.condition&&<p className="break-words">{fields[s.condition.index]?.label} {s.condition.op==='eq'?'برابر':s.condition.op==='lt'?'کمتر از':s.condition.op==='lte'?'حداکثر':s.condition.op==='gt'?'بیشتر از':s.condition.op==='equal'?'برابر':'حداقل'} {s.condition.value}</p>}
            <div className="flex justify-between">
              <button type="button" disabled={!i} className="disabled:opacity-30 p-1" onClick={()=>move(i,i-1)}>→ قبلی</button>
              <button type="button" disabled={i===steps.length-1} className="disabled:opacity-30 p-1" onClick={()=>move(i,i+1)}>بعدی ←</button>
            </div>
          </div>
        </div>
      })}
      <span className="text-teal-300 whitespace-nowrap">← پایان</span>
    </div>
    {testing&&<p aria-live="polite" className="text-xs text-teal-200">مسیر آزمایشی بدون ثبت درخواست · {active.map(s=>s.label).join(' ← ')||'بدون مرحله'}</p>}
    <div className="flex flex-wrap gap-2">
      {Object.entries(targets).map(([target,label])=><button type="button" key={target}
        className="rounded-lg bg-white/10 hover:bg-indigo-600 px-3 py-2 text-xs disabled:opacity-40"
        disabled={steps.length>=12} onClick={()=>change([...steps,{...step(),target,label}])}>＋ {label}</button>)}
    </div>
  </section>;
}

const count = (n:number)=>n.toLocaleString('fa-IR');
function duration(ms:number) {
  const minutes=Math.floor(Math.max(0,ms)/60000);
  if(minutes<60)return minutes?count(minutes)+' دقیقه':'کمتر از یک دقیقه';
  const hours=Math.floor(minutes/60);
  return hours<24?count(hours)+' ساعت':count(Math.floor(hours/24))+' روز و '+count(hours%24)+' ساعت';
}

function FlowMonitor({rows,visit}:{rows:RecordItem[];visit:(id:string)=>void}) {
  const [now,setNow]=useState(Date.now);
  const [unit,choose]=useState('');
  const [onlyLate,toggle]=useState(false);
  useEffect(()=>{
    const timer=setInterval(()=>setNow(Date.now()),60000);
    return ()=>clearInterval(timer);
  },[]);
  const scope=rows.filter(r=>!unit||r.unit===unit);
  const waiting=scope.filter(r=>r.state==='waiting'&&r.steps[r.index]);
  const overdue=(r:RecordItem)=>!!r.due&&r.due<now;
  const groups=new Map<string,RecordItem[]>();
  for(const row of waiting){
    if(onlyLate&&!overdue(row))continue;
    const key=JSON.stringify([row.name,row.steps[row.index].label]);
    const group=groups.get(key)??[];
    group.push(row);
    groups.set(key,group);
  }
  const ordered=[...groups.values()].map(group=>({
    rows:group.sort((a,b)=>a.due-b.due),late:group.filter(overdue).length
  })).sort((a,b)=>b.late-a.late||b.rows.length-a.rows.length||a.rows[0].due-b.rows[0].due);
  const stats=[
    ['در انتظار بررسی',waiting.length],
    ['گذشته از مهلت',waiting.filter(overdue).length],
    ['در انتظار اصلاح',scope.filter(r=>r.state==='returned').length],
    ['اقدام جانشین',scope.reduce((n,r)=>n+r.log.filter(h=>h.delegated).length,0)]
  ] as const;
  return <section className="space-y-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
    <div className="flex flex-wrap gap-3 items-center">
      <select aria-label="واحد ثبت‌کننده" className={field} value={unit} onChange={e=>choose(e.target.value)}>
        <option value="">همه واحدهای ثبت‌کننده</option>
        {options([...new Set(rows.map(r=>r.unit))])}
      </select>
      <span className="text-xs">بر اساس پرونده‌های قابل مشاهده در کارتابل</span>
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
      {stats.map(([title,n])=><div key={title} className="rounded-xl bg-white dark:bg-slate-900 p-3 text-xs">
        {title}<b className={'block mt-2 text-xl '+(title==='گذشته از مهلت'&&n?'text-rose-500':'text-teal-600')}>{count(n)}</b>
      </div>)}
    </div>
    <div className="flex flex-wrap justify-between gap-2 text-sm">
      <b>گزارش تأخیر تأیید درخواست‌ها</b>
      {waiting.some(overdue)&&<span>میانگین تأخیر موارد معوق · {duration(waiting.filter(overdue).reduce((s,r)=>s+now-r.due,0)/waiting.filter(overdue).length)}</span>}
      <label><input type="checkbox" checked={onlyLate} onChange={e=>toggle(e.target.checked)}/> فقط معوق‌ها</label>
    </div>
    {!ordered.length&&<p className="text-sm">پرونده‌ای با این وضعیت وجود ندارد.</p>}
    {ordered.map(({rows:group,late})=>{
      const first=group[0],label=first.steps[first.index].label;
      return <details key={JSON.stringify([first.name,label])} className="rounded-xl bg-white dark:bg-slate-900 p-3 text-sm">
        <summary className="cursor-pointer">{first.name} ← {label} · {count(group.length)} پرونده
          {!!late&&<span className="text-rose-500"> · {count(late)} معوق · بیشترین تأخیر {duration(now-first.due)}</span>}
        </summary>
        {group.map(row=><button type="button" key={row.id} onClick={()=>visit(row.id)}
          className="w-full text-start border-t mt-2 pt-2 flex flex-wrap gap-2 items-center hover:text-indigo-500">
          <span className="me-auto">{row.number} · {row.title}</span>
          {!!row.stageStarted&&<small>توقف در مرحله {duration(now-row.stageStarted)}</small>}
          <small className={overdue(row)?'text-rose-500':''}>مهلت {date(row.due)}</small>
        </button>)}
      </details>
    })}
  </section>
}

function Tracking({r,actor,data,post,now}:Pick<Props,'actor'|'data'|'post'>&{r:RecordItem;now:number}){
  const [sending,setSending]=useState(false);
  const [error,fail]=useState(false);
  const s=r.steps[r.index];
  if(r.state==='returned')return <section className="sy-track">
    <b>بازگشت برای اصلاح · {actor===r.author?'نوبت شماست':r.author}</b>
    <p>{r.log.at(-1)?.note}</p>
    {actor===r.author&&<small>متن را در فرم پایین اصلاح کنید و دوباره بفرستید.</small>}
  </section>;
  if(!s||r.state!=='waiting')return null;
  const name=(id:string)=>data.users.find(m=>m.id===id)?.fullName||id;
  const target=s.target==='parallel'?s.members.filter(id=>!r.votes?.includes(id)).map(name).join('، '):
    s.target==='ceo'?'مدیرعامل':s.target==='person'?name(s.person):
    'مدیر واحد '+(data.nodes?.find(n=>n.id===s.node)?.name||(s.target==='own'?r.unit:'تعیین‌شده'));
  const cooldown=r.reminder&&r.reminder.next>now;
  async function remind(){
    setSending(true);
    try{fail(!await post('flows/'+r.id+'/remind',{version:r.version}))}
    finally{setSending(false)}
  }
  return <section className="sy-track" aria-label="پیگیری مکاتبه">
    <header><RouteIcon size={18}/>مرحله {count(r.index+1)} از {count(r.steps.length)} · {s.label}</header>
    <div aria-hidden="true">{r.steps.map((step,i)=><i key={i} data-state={i<r.index?'past':i===r.index?'now':'next'}/>)}</div>
    <p>در انتظار {s.signed?'امضای':'بررسی'} <b>{target}</b></p>
    {r.actionable&&<p className="brand-text">نوبت شماست. پس از مطالعه، تصمیم خود را پایین همین صفحه ثبت کنید.</p>}
    {r.blocked&&<p role="alert">مسئول فعال برای این مرحله وجود ندارد. ارجاع پرونده را بررسی کنید.</p>}
    {!!r.due&&<p data-late={r.due<now}><Clock3 size={15}/> {duration(Math.abs(r.due-now))} {r.due<now?'تأخیر':'تا مهلت'} · {date(r.due)}</p>}
    {r.reminder&&<small>آخرین پیگیری فرستنده · {date(r.reminder.sent)}</small>}
    {actor===r.author&&<footer>
      {cooldown?<span>پیگیری بعدی از {date(r.reminder!.next)}</span>:
        <><button className={primary} type="button" onClick={remind} disabled={sending}><BellRing size={16}/>{sending?'در حال ثبت…':'ارسال یادآوری'}</button>
        <small>اعلان داخلی برای مسئول این مرحله، هر ۲۴ ساعت یک بار</small></>}
      {error&&!cooldown&&<p role="alert">یادآوری ثبت نشد. وضعیت پرونده و مسئول مرحله را بررسی کنید.</p>}
    </footer>}
  </section>
}

const normalize=(s:string)=>s.replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s‌]/g,'').toLowerCase();

export function Flows({ data, actor, role, rights, post }: Props) {
  const { forms, cases: rows } = data.flows ?? { forms: [], cases: [] };
  const live = forms.filter((f) => f.enabled);
  const [mode, show] = useState('');
  const [choicesByField,selectAnswer]=useState<Record<number,string>>({});

  const [draft, set] = useState<Route>(blank);
  const linked=(i:number)=>draft.fields.some(f=>f.when?.index===i);
  const invalidList=draft.fields.some(f=>f.type==='select'&&(!f.options||f.options.length<2||f.options.length>20||
    f.options.some(v=>!v.trim()||v.trim()!==v||v.length>60)||new Set(f.options).size!==f.options.length));
  const validation=draft.fields.some(f=>f.when&&!draft.fields[f.when.index]?.options?.includes(f.when.value))?'شرط نمایش را دوباره انتخاب کنید.':invalidList?'برای هر فهرست ۲ تا ۲۰ گزینه متفاوت، بدون فاصله در ابتدا و انتها، با حداکثر ۶۰ حرف در هر خط وارد کنید.':
    !draft.steps.some(s=>!s.condition&&!s.min)?'یک مرحله بدون شرط با حداقل مبلغ صفر لازم است.':
    draft.steps.some(s=>s.condition?.op==='eq'&&!draft.fields[s.condition.index].options?.includes(s.condition.value))?'گزینه شرط را دوباره انتخاب کنید.':'';
  const [choice, choose] = useState('');
  const [selected, open] = useState('');
  const [filter, filterBy] = useState('همه');
  const [query, search] = useState('');
  const hash=useLocation().hash;
 useEffect(()=>{if(hash){open(hash.slice(1));filterBy('همه');search('');show('');requestAnimationFrame(()=>document.getElementById(hash.slice(1))?.scrollIntoView())}},[hash]);
 const admin = role === 'ceo';
  const route = live.find((f) => f.id === choice) ?? live[0];
  useEffect(()=>selectAnswer({}),[route?.id,route?.version,mode]);
  const update = (i: number, patch: Partial<Step>) =>
    set({ ...draft, steps: draft.steps.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const edit = (i: number, patch: Partial<Field>) =>
    set({ ...draft, fields: draft.fields.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const people = (except = '') =>
    data.users
      .filter((m) => m.active && m.id !== except && m.role !== 'viewer')
      .map((m) => (
        <option key={m.id} value={m.id}>
          {m.fullName || m.id} · {m.unit}
        </option>
      ));
  const mine = (r: RecordItem) => r.actionable || (r.state === 'returned' && actor === r.author);
  const [now,tick]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>tick(Date.now()),30000);return ()=>clearInterval(timer)},[]);
  const late = (r: RecordItem) => r.state==='waiting'&&!!r.due && r.due < now;
  const soon=(r:RecordItem)=>r.state==='waiting'&&r.due>=now&&r.due<=now+86400000;
  const following=(r:RecordItem)=>r.author===actor&&r.state==='waiting';
  const key=normalize(query);
  const items = rows.filter(
    (r) =>
      (filter === 'همه'||filter==='در انتظار پاسخ'&&following(r)||filter==='تا ۲۴ ساعت'&&soon(r)||filter==='رونوشت‌ها'&&r.copied||filter==='بایگانی'&&r.filed||filter===r.category||filter===r.registry?.classification ||
        (filter === 'برای اقدام'
          ? mine(r)
          : filter === 'معوق'
            ? late(r)
            : filter === 'ثبت من'
              ? r.author === actor
              : labels[r.state] === filter)) &&
      normalize([r.registry?.folder,r.registry?.reference,r.registry?.letterDate,r.title, r.number, r.party, r.author, r.name, r.category,r.steps[r.index]?.label].join(' ')).includes(key),
  );
  const r = items.find((v) => v.id === selected);
  const docs = data.docs?.filter((d) => d.owner === actor);
  if (!admin && !live.length && !rows.length) return null;
  return (
    <section className={box}>
      <Module area="inbox" title="دبیرخانه و گردش کار" kicker="کارتابل من" hint={count(rows.filter(mine).length)+' مورد برای اقدام شما · '+count(rows.filter(late).length)+' مورد معوق'}>
        {rows.some(mine)&&<button onClick={()=>{show("");filterBy("برای اقدام");search("");open(rows.find(mine)!.id)}}>بررسی اولین درخواست</button>}
        {live.length > 0 && role !== 'viewer' && rights.includes('inbox.create') && (
          <button className={primary} onClick={() => show(mode === 'new' ? '' : 'new')}>
            {mode === 'new' ? 'بستن' : '＋ ثبت جدید'}
          </button>
        )}
        {admin && (
          <button className={field} onClick={() => show(mode === 'edit' ? '' : 'edit')}>
            {mode === 'edit' ? 'بستن' : 'طراحی گردش کار'}
          </button>
        )}
        {(admin||role==='unit_manager')&&<button className={field} aria-expanded={mode==='monitor'}
          onClick={()=>show(mode==='monitor'?'':'monitor')}>تحلیل فرایندها</button>}
      </Module>
      {mode==='monitor'&&(admin||role==='unit_manager')&&<FlowMonitor rows={rows} visit={id=>{
        search('');filterBy('همه');open(id);
        requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:'start'}));
      }}/>}
      {mode === 'edit' && admin && (
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!validation && await post('flows/forms', { ...draft, enabled: !!draft.enabled })) {
              show('');
              set(blank());
            }
          }}
        >
          <select
            aria-label="انتخاب الگو"
            className={field}
            value={draft.id || ''}
            onChange={(e) => set(forms.find((f) => f.id === e.target.value) ?? blank())}
          >
            <option value="">الگوی جدید</option>
            {forms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
                {!f.enabled ? ' (غیرفعال)' : ''}
              </option>
            ))}
          </select>
          <div className={grid}>
            <input
              className={field}
              placeholder="نام گردش، مثلاً درخواست خرید"
              required
              maxLength={80}
              value={draft.name}
              onChange={(e) => set({ ...draft, name: e.target.value })}
            />
            <select
              className={field}
              value={draft.category}
              onChange={(e) => set({ ...draft, category: e.target.value })}
            >
              {options(['درخواست', 'نامه داخلی', 'نامه وارده', 'نامه صادره'])}
            </select>
          </div>
          {draft.id&&<div className="flex flex-wrap items-center gap-3 rounded-xl bg-indigo-50 p-3 text-sm dark:bg-slate-800">
            <span>نسخه {draft.version}</span>
            <button type="button" className={field} onClick={()=>set({...draft,id:undefined,version:undefined,name:('رونوشت '+draft.name).slice(0,80),enabled:0})}>ساخت رونوشت</button>
            {data.flows?.revisions?.filter(x=>x.id===draft.id).map(x=><button key={x.version} className={field} type="button" onClick={()=>set({...x,version:draft.version})}>بارگذاری نسخه {x.version}</button>)}
            <small>برای اعمال تغییرات، الگو را ذخیره کنید. پرونده‌های قبلی دست‌نخورده می‌مانند.</small></div>}
          <h3 className="font-bold">پرسش‌های فرم</h3>
          {draft.fields.map((f, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={!i||draft.fields.some(x=>x.when)} title="برای تغییر ترتیب، ابتدا شرط نمایش را بردارید" className="disabled:opacity-30" aria-label="انتقال پرسش به بالا" onClick={()=>{
                const fields=draft.fields.slice();
                fields.splice(i-1,0,...fields.splice(i,1));
                set({...draft,fields,steps:draft.steps.map(s=>{
                  const c=s.condition;
                  return c&&(c.index===i||c.index===i-1)?{...s,condition:{...c,index:c.index===i?i-1:i}}:s
                })})
              }}>↑</button>
              <input
                className={field}
                required
                placeholder="عنوان فیلد"
                maxLength={60}
                value={f.label}
                onChange={(e) => edit(i, { label: e.target.value })}
              />
              <select aria-label="نوع پرسش" disabled={linked(i)||draft.steps.some(s=>s.condition?.index===i)} className={field} value={f.type} onChange={(e) => edit(i, { type: e.target.value,min:undefined,max:undefined })}>
                <option value="select">فهرست انتخابی</option>
                <option value="text">متن</option>
                <option value="date">تاریخ</option>
                <option value="number">عدد</option>
              </select>
              {!linked(i)&&draft.fields.slice(0,i).some(p=>p.required&&p.type==='select'&&!p.when)&&<select className={field} aria-label={'نمایش شرطی '+f.label} value={f.when?JSON.stringify(f.when):''} onChange={e=>edit(i,{when:e.target.value?JSON.parse(e.target.value):undefined})}>
              <option value="">نمایش همیشگی</option>
              {draft.fields.slice(0,i).flatMap((p,index)=>p.required&&p.type==='select'&&!p.when?p.options?.map((value,k)=><option key={index+'-'+k} value={JSON.stringify({index,value})}>{p.label} = {value}</option>)??[]:[])}
              </select>}
              <input className={field} placeholder="راهنمای پاسخ" maxLength={150} value={f.help??''} onChange={e=>edit(i,{help:e.target.value})}/>
              {f.type==='number'&&(['min','max'] as const).map(k=><input key={k} className={field+' w-32'} type="number" step="any" placeholder={k==='min'?'حداقل':'حداکثر'} value={f[k]??''} min={k==='max'?f.min:undefined} onChange={e=>edit(i,{[k]:e.target.value===''?undefined:Number(e.target.value)})}/>)}
              {f.type==='select'&&<textarea className={field} required placeholder="هر گزینه در یک خط" value={f.options?.join('\n')??''}
                onChange={e=>edit(i,{options:e.target.value.split('\n')})}/>}
              <label>
                <input
                  type="checkbox"
                  disabled={linked(i)||draft.steps.some(s=>s.condition?.index===i)}
                  checked={f.required}
                  onChange={(e) => edit(i, { required: e.target.checked })}
                />{' '}
                الزامی
              </label>
              <button
                type="button"
                disabled={linked(i)||draft.steps.some(s=>s.condition?.index===i)}
                onClick={() => set({ ...draft, fields: draft.fields.filter((_, k) => k !== i).map(x=>x.when&&x.when.index>i?{...x,when:{...x.when,index:x.when.index-1}}:x),
                  steps:draft.steps.map(s=>s.condition&&s.condition.index>i?{...s,condition:{...s.condition,index:s.condition.index-1}}:s) })}
              >
                حذف
              </button>
            </div>
          ))}
          <button
            className={field}
            type="button"
            disabled={draft.fields.length >= 12}
            onClick={() =>
              set({ ...draft, fields: [...draft.fields, { label: '', type: 'text', required: true }] })
            }
          >
            ＋ فیلد فرم
          </button>
          <p className="text-xs">
            شرط پاسخ برای پرسش عددی یا انتخابی الزامی فعال است. برای تغییر نوع یا حذف پرسش، ابتدا شرط آن را بردارید. حداقل یک مرحله بدون شرط و با مبلغ صفر لازم است.
          </p>
          <FlowMap key={JSON.stringify([draft.id,draft.fields])} fields={draft.fields} steps={draft.steps} change={steps=>set({...draft,steps})}/>
          {draft.steps.map((s, i) => (
            <div key={i} className={grid + ' rounded-xl bg-slate-50 p-3 dark:bg-slate-800'}>
              <input
                required
                className={field}
                maxLength={60}
                id={'flow-label-'+i}
                placeholder="نام مرحله"
                value={s.label}
                onChange={(e) => update(i, { label: e.target.value })}
              />
              <select
                className={field}
                value={s.target}
                onChange={(e) => update(i, { target: e.target.value })}
              >
                <option value="own">مدیر واحد ثبت‌کننده</option>
                <option value="unit">مدیر واحد مشخص</option>
                <option value="person">کاربر مشخص</option>
                <option value="parallel">تأیید موازی همه اعضا</option>
                <option value="ceo">مدیرعامل</option>
              </select>
              {s.target === 'parallel' && (
                <div className="sm:col-span-2">
                  <p>۲ تا ۱۲ تأییدکننده انتخاب کنید</p>
                  <div className="grid gap-2 sm:grid-cols-3 max-h-40 overflow-auto py-2">
                    {data.users
                      .filter((m) => m.active && m.role !== 'viewer')
                      .map((m) => (
                        <label key={m.id}>
                          <input
                            type="checkbox"
                            checked={s.members?.includes(m.id) ?? false}
                            onChange={(e) =>
                              update(i, {
                                members: e.target.checked
                                  ? [...(s.members ?? []), m.id]
                                  : s.members.filter((id) => id !== m.id),
                              })
                            }
                          />{' '}
                          {m.fullName || m.id} · {m.unit}
                        </label>
                      ))}
                  </div>
                </div>
              )}
              <details className="sm:col-span-2 space-y-3">
                <summary className="cursor-pointer text-indigo-500">
                  امضای دیجیتال، یادآوری و ارجاع تأخیر
                </summary>
                <label className="block">
                  <input
                    type="checkbox"
                    checked={!!s.signed}
                    onChange={(e) => update(i, { signed: e.target.checked })}
                  />{' '}
                  امضای داخلی با رمز حساب برای تأیید، رد یا بازگشت الزامی باشد
                </label>
                <div className={grid}>
                  <label>
                    یادآوری چند ساعت قبل؟ (صفر برای خاموش)
                    <input
                      type="number"
                      className={field + ' w-full'}
                      min={0}
                      max={s.days * 24 - 1}
                      value={s.hours ?? 0}
                      onChange={(e) => update(i, { hours: Number(e.target.value) })}
                    />
                  </label>
                  <label>
                    ارجاع پس از پایان مهلت
                    <select
                      className={field + ' w-full'}
                      value={s.backup ?? ''}
                      onChange={(e) => update(i, { backup: e.target.value })}
                    >
                      <option value="">فقط هشدار در کارتابل</option>
                      {people()}
                    </select>
                  </label>
                </div>
                <p className="text-xs">
                  جایگزین باید با ثبت‌کننده و مسئولان مرحله متفاوت باشد. ارجاع خودکار یک بار با مهلت تازه
                  انجام می‌شود. در تأیید موازی فقط اولین عضو منتظر جایگزین می‌شود.
                </p>
              </details>
              {s.target === 'unit' && (
                <select
                  required
                  className={field}
                  value={s.node}
                  onChange={(e) => update(i, { node: e.target.value })}
                >
                  <option value="">واحد</option>
                  {data.nodes?.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
                </select>
              )}
              {s.target === 'person' && (
                <select
                  required
                  className={field}
                  value={s.person}
                  onChange={(e) => update(i, { person: e.target.value })}
                >
                  <option value="">مسئول</option>
                  {people()}
                </select>
              )}
              <label>
                مهلت به روز
                <input
                  className={field + ' w-full'}
                  type="number"
                  min={1}
                  max={365}
                  required
                  value={s.days || ''}
                  onChange={(e) => update(i, { days: +e.target.value })}
                />
              </label>
              <label>
                حداقل مبلغ به تومان
                <input
                  className={field + ' w-full'}
                  type="number"
                  min={0}
                  required
                  value={s.min}
                  onChange={(e) => update(i, { min: +e.target.value })}
                />
              </label>
              <label>شرط پاسخ
                <select className={field+' w-full'} value={s.condition?.index??''} onChange={e=>{
                  const index=Number(e.target.value);
                  update(i,{condition:e.target.value===''?undefined:{index,op:draft.fields[index].type==='select'?'eq':'gte',value:''}})
                }}>
                  <option value="">بدون شرط پاسخ</option>
                  {draft.fields.map((f,j)=>f.required&&['select','number'].includes(f.type)&&<option key={j} value={j}>{j+1} · {f.label}</option>)}
                </select>
              </label>
              {s.condition&&<div className="grid min-w-0 gap-2 sm:grid-cols-2 items-end">
                {s.condition.op==='eq'?<select required className={field} value={s.condition.value}
                  onChange={e=>update(i,{condition:{...s.condition!,value:e.target.value}})}>
                  <option value="">برابر با…</option>{options(draft.fields[s.condition.index].options??[])}
                </select>:<>
                  <select className={field} value={s.condition.op} onChange={e=>update(i,{condition:{...s.condition!,op:e.target.value}})}>
                    <option value="gte">حداقل</option><option value="lt">کمتر از</option><option value="lte">حداکثر</option><option value="gt">بیشتر از</option><option value="equal">برابر عددی</option>
                  </select>
                  <input required type="number" step="any" className={field} value={s.condition.value} onChange={e=>update(i,{condition:{...s.condition!,value:e.target.value}})}/>
                </>}
              </div>}
              <div className="flex gap-4">
                {i > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const steps = [...draft.steps];
                      steps.splice(i, 1);
                      steps.splice(i - 1, 0, s);
                      set({ ...draft, steps });
                    }}
                  >
                    ↑ جابه‌جایی
                  </button>
                )}
                {draft.steps.length > 1 && (
                  <button
                    type="button"
                    className="text-red-500"
                    onClick={() => set({ ...draft, steps: draft.steps.filter((_, k) => k !== i) })}
                  >
                    حذف مرحله
                  </button>
                )}
              </div>
            </div>
          ))}
          <div className="flex gap-3 items-center flex-wrap">
            <button
              type="button"
              disabled={draft.steps.length >= 12}
              className={field}
              onClick={() =>
                set({ ...draft, steps: [...draft.steps, { ...step(), target: 'ceo', label: 'تأیید نهایی' }] })
              }
            >
              ＋ مرحله
            </button>
            <label>
              <input
                type="checkbox"
                checked={!!draft.enabled}
                onChange={(e) => set({ ...draft, enabled: +e.target.checked })}
              />{' '}
              فعال
            </label>
            <button disabled={!!validation} className={primary+' disabled:opacity-50'}>ذخیره الگو</button>
            {validation&&<span role="alert" className="text-sm text-rose-500">{validation}</span>}
          </div>
          <p className="text-xs">
            با فعال شدن اولین الگو، ثبت جدید از طریق الگوها انجام می‌شود. پرونده‌های قبلی مسیر خود را حفظ
            می‌کنند.
          </p>
        </form>
      )}
      {mode === 'new' && route && (
        <form
          key={route.id + '-' + route.version}
          className={grid}
          onSubmit={async (e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            if (
              await post('flows', {
                ...Object.fromEntries(d),
                form: route.id,
                version: route.version,
                value: Number(d.get('value')),cc:d.getAll('cc'),
                answers: route.fields.map((_, i) => d.get('answer' + i)??''),
              })
            ) {
              show('');
              search('');
              filterBy('ثبت من');
            }
          }}
        >
          <select className={field} value={route.id} onChange={(e) => choose(e.target.value)}>
            {live.map((f) => (
              <option key={f.id} value={f.id}>
                {f.category} · {f.name}
              </option>
            ))}
          </select>
          <select name="priority" className={field}>
            {options(['عادی', 'فوری', 'خیلی فوری'])}
          </select>
          <input required className={field} name="title" placeholder="موضوع" maxLength={150} />
          <input
            required
            className={field}
            name="party"
            placeholder="طرف مکاتبه یا واحد مرتبط"
            maxLength={120}
          />
          <textarea
            required
            className={field + ' sm:col-span-2'}
            name="body"
            placeholder="متن"
            rows={4}
            maxLength={3000}
          />
          <label>
            مبلغ به تومان
            <input
              name="value"
              className={field + ' w-full'}
              type="number"
              min={0}
              defaultValue={0}
              required
            />
          </label>
          {rights.includes('documents.share') && !!docs?.length && (
            <label>
              پیوست برای اعضای مسیر
              <select className={field + ' w-full'} name="attachment">
                <option value="">بدون پیوست</option>
                {docs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <details className="sm:col-span-2 space-y-3">
 <summary className="text-indigo-500 cursor-pointer">مشخصات دبیرخانه، محرمانگی و رونوشت</summary>
 <div className={grid}><select name="classification" className={field}>{options(['عادی','محرمانه','خیلی محرمانه'])}</select>
 <input name="reference" className={field} maxLength={80} placeholder="شماره مرجع یا عطف"/>
 <input className={field} name="folder" maxLength={60} placeholder="موضوع بایگانی"/>
 <label>تاریخ نامه <CalendarInput className={field} type="date" name="letterDate"/></label></div>
 <p className="text-xs leading-6">نامه محرمانه فقط برای ثبت‌کننده، افراد مسیر و رونوشت‌های مجاز است. خیلی محرمانه رونوشت ندارد. سطح نامه نباید پایین‌تر از پیوست باشد. دسترسی مستقل اسناد تغییر نمی‌کند.</p>
 <p>رونوشت پس از تأیید نهایی، بدون پیوست و یادداشت داخلی</p>
 <div className="grid gap-2 sm:grid-cols-2 max-h-40 overflow-auto">{data.people?.filter(m=>m.id!==actor&&m.role!=='viewer').map(m=><label key={m.id}><input type="checkbox" name="cc" value={m.id}/> {m.fullName||m.id} · {m.unit}</label>)}</div>
 </details>
 {route.fields.map((f, i) => f.when&&choicesByField[f.when.index]!==f.when.value?null:(
            <label key={i}>
              {f.label}
              {f.required ? ' *' : ''}
              {f.help&&<small className="block text-slate-500">{f.help}</small>}
              {f.type==='select'?<select className={field+' w-full'} name={'answer'+i} onChange={e=>selectAnswer({...choicesByField,[i]:e.target.value})} required={f.required}>
                <option value="">انتخاب کنید</option>{options(f.options??[])}
              </select>:<CalendarInput
                className={field + ' w-full'}
                name={'answer' + i} min={f.min} max={f.max}
                step="any"
                required={f.required}
                type={f.type}
                maxLength={300}
              />}
            </label>
          ))}
          <button className={primary + ' sm:col-span-2'}>ثبت و ارسال</button>
        </form>
      )}
      {!!rows.length && (
        <>
          <Choices value={filter} onChange={filterBy} items={[['همه','همه',rows.length],['برای اقدام','اقدام من',rows.filter(mine).length],['معوق','معوق',rows.filter(late).length],['در انتظار پاسخ','در انتظار پاسخ',rows.filter(following).length],['تا ۲۴ ساعت','تا ۲۴ ساعت',rows.filter(soon).length],['ثبت من','ارسالی من',rows.filter(r=>r.author===actor).length]]}/>
          <div className={grid}>
            <input
              className={field}
              placeholder="جستجوی موضوع، طرف یا شماره"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select aria-label="فیلتر کارتابل" className={field} value={filter} onChange={(e) => filterBy(e.target.value)}>
              {options(['همه', 'برای اقدام', 'معوق','در انتظار پاسخ','تا ۲۴ ساعت', 'ثبت من','رونوشت‌ها','بایگانی','نامه داخلی','نامه وارده','نامه صادره','عادی','محرمانه','خیلی محرمانه', ...Object.values(labels)])}
            </select>
          </div>
          {items.length === 0 && <p>موردی پیدا نشد.</p>}
          {items.map((item) => (
            <div id={item.id} key={item.id} className="scroll-mt-24 border-t border-slate-200 pt-3 space-y-3">
              <button aria-expanded={item===r} className={'w-full text-start space-y-2 border-r-4 rounded-xl p-3 hover:bg-indigo-500/5 '+(late(item)?'border-rose-400':mine(item)?'border-indigo-500':'border-slate-200')} onClick={() => open(item === r ? '' : item.id)}>
                <div className="flex flex-wrap gap-2">
                  <b className="me-auto">{item.title}</b>
                  {item.priority !== 'عادی' && <span className="text-orange-600">{item.priority}</span>}
                  <span className="text-indigo-500">
                    {mine(item) ? 'برای اقدام · ' : ''}
                    {labels[item.state]}
                  </span>
                </div>
                <div className="text-xs opacity-80">
                  {item.notice && <b className="text-amber-600">{item.notice} · </b>}
                  {item.state === 'waiting' && item.steps[item.index].target === 'parallel' && (
                    <b>
                      تأیید {item.votes?.length ?? 0} از {item.steps[item.index].members.length} ·{' '}
                    </b>
                  )}
                  {item.copied&&'رونوشت · '}{item.filed&&'بایگانی · '}{item.registry&&item.registry.classification+' · '}{item.number} · {item.name} · {item.party}{' '}
                  {item.state === 'waiting' && (
                    <>
                      {' '}
                      · {item.steps[item.index].label} ·{' '}
                      <span className={late(item) ? 'text-red-500' : ''}>
                        {late(item) ? 'معوق' : 'مهلت'} {date(item.due)}
                      </span>
                    </>
                  )}{' '}
                  {item.blocked && ' · مسئول فعال ندارد'}
                </div>
              </button>
              {r === item && (
                <Drawer open title={r.title} subtitle={r.number+' · '+labels[r.state]} onClose={()=>open('')}>
                <article className="space-y-3 break-words text-sm">
                  <Tracking key={r.id+':'+r.index} {...{r,actor,data,post,now}}/>
                  <Letter r={r} />
                  {r.copied&&!r.receipts.length&&<button className={field} onClick={()=>post('registry/'+r.id,{action:'receipt'})}>تأیید دریافت رونوشت</button>}
 {r.receipts.map(n=><p key={n.member}>دریافت توسط {n.member} · {date(n.at)}</p>)}
 {r.author===actor&&!!r.registry?.cc.length&&<p>رونوشت برای {r.registry.cc.join('، ')}</p>}
 {['approved','rejected','withdrawn'].includes(r.state)&&<button className={field} onClick={()=>post('registry/'+r.id,{action:r.filed?'restore':'file'})}>{r.filed?'خروج از بایگانی':'بایگانی شخصی'}</button>}
 {r.doc && rights.includes('documents.download') && (
                    <a className="text-indigo-500" href={apiBase+'flows/' + r.id + '/file'} download>
                      دانلود {r.doc.title}
                    </a>
                  )}
                  <button className={field + ' mx-2'} onClick={() => window.print()}>
                    چاپ نامه
                  </button>
                  {createPortal(
                    <div dir="rtl" className="case-print hidden print:block">
                      <style>
                        {
                          '@media print{body:has(.case-print) #root{display:none!important}.case-print{display:block!important;color:black;background:white;padding:2cm}}'
                        }
                      </style>
                      <Letter r={r} />
                    </div>,
                    document.body,
                  )}
                  <p>
                    {r.steps.map((s, i) => (
                      <span key={i} className={r.index === i ? 'font-bold text-indigo-500' : ''}>
                        {i ? ' ← ' : ''}
                        {s.label} {s.signed && ' · امضای الزامی '}{' '}
                        {s.target === 'parallel'
                          ? s.members
                              .map((m) => m + (i === r.index && r.votes?.includes(m) ? ' ✓' : ''))
                              .join('، ')
                          : s.person || data.nodes?.find((n) => n.id === s.node)?.name}
                      </span>
                    ))}
                  </p>
                  <ol className="space-y-2">
                    {r.log.map((h, i) => (
                      <li className="border-s-2 ps-3 text-xs leading-6" key={i}>
                        {h.signature && (
                          <b
                            className={h.signature.valid ? 'text-emerald-600' : 'text-red-600'}
                            title={h.signature.fingerprint}
                          >
                            {h.signature.valid ? 'امضای معتبر' : 'امضای نامعتبر'} ·{' '}
                          </b>
                        )}
                        {date(h.at)} · {h.actor} {h.delegated&&' (جانشین واحد)'} · {h.action} {h.from != null && r.steps[h.from]?.label}{' '}
                        {h.note}
                        {h.previous && (
                          <details>
                            <summary>متن پیشین</summary>
                            {h.previous}
                          </details>
                        )}
                      </li>
                    ))}
                  </ol>
                  {((r.author === actor && ['waiting', 'returned'].includes(r.state)) ||
                    r.actionable ||
                    (admin && r.state === 'waiting' && actor !== r.author)) && (
                    <form
                      key={r.id + '-' + r.index + '-' + r.state}
                      className="space-y-3"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const d = new FormData(e.currentTarget);
                        const secret = e.currentTarget.elements.namedItem('signPassword');
                        if (secret instanceof HTMLInputElement) secret.value = '';
                        const action = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)?.value;
                        if (action === 'redirect') d.delete('signPassword');
                        if (
                          r.actionable &&
                          r.steps[r.index]?.signed &&
                          action !== 'redirect' &&
                          !d.get('signPassword')
                        ) {
                          alert('برای امضا رمز ورود را وارد کنید');
                          return;
                        }
                        if ((action === 'redirect'||action==='delegate') && !d.get('person')) {
                          alert('مسئول را انتخاب کنید');
                          return;
                        }
                        if (
                          action &&
                          (await post('flows/' + r.id, {
                            ...Object.fromEntries(d),
                            version: r.version,
                            action,
                          }))
                        )
                          open('');
                      }}
                    >
                      {actor === r.author && r.state === 'returned' && (
                        <textarea
                          className={field + ' w-full'}
                          name="body"
                          defaultValue={r.body}
                          maxLength={3000}
                        />
                      )}
                      <input
                        className={field + ' w-full'}
                        required
                        maxLength={600}
                        name="note"
                        placeholder="توضیح اقدام"
                      />
                      <div className="flex gap-2 flex-wrap">
                        {r.actionable && (
                          <>
                            {r.steps[r.index]?.signed && (
                              <label className="w-full">
                                <input type="checkbox" name="reviewed" value="yes"/> متن و پیوست‌ها را کامل مطالعه کردم. برای امضا رمز ورود را وارد کنید.
                                <input
                                  className={field + ' w-full'}
                                  name="signPassword"
                                  type="password"
                                  autoComplete="current-password"
                                  maxLength={256}
                                  placeholder="رمز حساب برای امضای تصمیم"
                                />
                              </label>
                            )}
                            <button className={primary} value="approve">
                              تأیید
                            </button>
                            <button className={field} value="return">
                              برگشت برای اصلاح
                            </button>
                            <button className={field + ' text-red-500'} value="reject">
                              رد
                            </button>
                          </>
                        )}
                        {r.author === actor && (
                          <>
                            {r.state === 'returned' && rights.includes('inbox.create') && (
                              <button className={primary} value="resubmit">
                                ارسال مجدد از ابتدا
                              </button>
                            )}
                            <button value="withdraw" className={field}>
                              انصراف از درخواست
                            </button>
                          </>
                        )}
                        {!!r.delegates?.length&&!admin&&<>
                          <select className={field} name="person" aria-label="همکار برای تفویض">
                            <option value="">انتخاب همکار همین واحد</option>{options(r.delegates)}
                          </select>
                          <button className={field} value="delegate">تفویض فقط این مرحله</button>
                        </>}
                        {admin && actor !== r.author && (
                          <>
                            {r.steps[r.index]?.target === 'parallel' && (
                              <select className={field} name="replace">
                                <option value="">عضو منتظر</option>
                                {options(r.steps[r.index].members.filter((m) => !r.votes?.includes(m)))}
                              </select>
                            )}
                            <select className={field} name="person">
                              <option value="">مسئول جایگزین</option>
                              {people(r.author)}
                            </select>
                            <button className={field} value="redirect">
                              ارجاع مرحله
                            </button>
                          </>
                        )}
                      </div>
                    </form>
                  )}
                </article></Drawer>
              )}
            </div>
          ))}
        </>
      )}
    </section>
  );
}

function Letter({ r }: { r: RecordItem }) {
  return (
    <div className="leading-8 space-y-2">
      <p>
        {r.organization} · {r.category} · {r.number} · {date(r.log[0].at)} · {labels[r.state]}
      </p>
      {r.registry&&<p>{[r.registry.classification,r.registry.reference,r.registry.folder,r.registry.letterDate].filter(Boolean).join(' · ')}</p>}<b>{r.title}</b>
      <p>
        طرف مکاتبه ـ {r.party} | ثبت‌کننده ـ {r.author}، {r.unit}
      </p>
      <p className="whitespace-pre-wrap">{r.body}</p>
      {r.value > 0 && <p>{r.value.toLocaleString('fa-IR')} تومان</p>}
      {r.fields.map((f, i) => (
        <p key={i}>
          {f.label} ـ {r.answers[i]}
        </p>
      ))}
      {r.log
        .filter((h) => h.signature)
        .map((h, i) => (
          <p key={i} className="text-xs break-all">
            {h.actor} {h.delegated&&' (جانشین واحد)'} · {h.action} · {date(h.at)} ·{' '}
            {h.signature!.valid ? 'امضای داخلی معتبر' : 'امضای نامعتبر'} ·{' '}
            {h.signature!.fingerprint.slice(0, 16)}
          </p>
        ))}
      {r.doc && <p>پیوست ـ {r.doc.title}</p>}
      {r.state === 'approved' && (
        <p>
          تأیید نهایی توسط {r.log.at(-1)?.actor} در {date(r.log.at(-1)!.at)}
        </p>
      )}
    </div>
  );
}
