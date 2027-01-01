import {useEffect,useRef,useState} from 'react';
import {Cloud,RefreshCw,Send,Trash2,Settings2} from 'lucide-react';
import './cloud-chat.css';

type Status={ready:boolean;chatEnabled:boolean;cap:number;used:number;verifiedAt?:number;tested?:boolean};
type Turn={question:string;reply:string};
export type ChatApi=(body?:object)=>Promise<Status & {reply?:string}>;
const fa=(n:number)=>n.toLocaleString('fa-IR');
const errors:Record<number,string>={
  401:'نشست شما پایان یافته است. دوباره وارد شوید.',
  403:'دسترسی به گفت‌وگوی ابری فعال نیست. وضعیت را تازه کنید.',
  409:'درخواست قبلی هنوز در حال پردازش است.',
  413:'متن طولانی است. آن را کوتاه کنید.',
  424:'مجوز اتصال Cloudflare را در سرور بررسی کنید.',
  429:'سقف روزانه یا محدودیت سرویس ابری فعال است.',
  502:'پاسخ معتبری از مدل دریافت نشد.',
  503:'ارتباط با سرویس ابری برقرار نشد. دستیار داخلی در دسترس است.'
};

export function CloudChat({api,admin}:{api:ChatApi;admin:boolean}){
 const [status,set]=useState<Status>(),[busy,lock]=useState(true),[notice,say]=useState('');
 const [draft,write]=useState(''),[turns,update]=useState<Turn[]>([]),[sending,wait]=useState(false);
 const list=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  let alive=true;
  api().then(s=>{if(alive)set(s)}).catch(()=>{if(alive)say('دریافت وضعیت ممکن نشد.')}).finally(()=>{if(alive)lock(false)});
  return ()=>{alive=false};
 },[]);
 useEffect(()=>{const el=list.current;if(el)el.scrollTop=el.scrollHeight},[turns,sending]);
 const available=status?.ready&&status.chatEnabled&&status.used<status.cap;
 async function run(body?:{action:string;[k:string]:unknown}){
  if(busy)return;
  lock(true);say('');wait(body?.action==='chat');
  try{
   const result=await api(body);
   if(body?.action==='chat'){
    if(!result.reply)throw 502;
    update(prev=>[...prev.slice(-19),{question:String(body.question),reply:result.reply!}]);
    write('');
    set(prev=>prev&&({...prev,used:result.used,cap:result.cap,verifiedAt:Date.now()}));
   }else{
    set(result);
    say(result.tested?'اتصال به Cloudflare تأیید شد.':body?'تنظیمات ذخیره شد.':'وضعیت تازه شد.');
   }
  }catch(e){
   say(errors[Number(e)]||'پاسخ دریافت نشد. اتصال را بررسی کنید.');
   if(body)try{set(await api())}catch{}
  }finally{lock(false);wait(false)}
 }
 function send(){
  const question=draft.trim();
  if(!question||busy||!available)return;
  const history=turns.slice(-3).map(t=>({question:t.question.slice(0,500),reply:t.reply.slice(0,700)}));
  void run({action:'chat',confirm:true,question,turns:history});
 }
 return <section className="cloud-chat">
  <header><Cloud size={18}/><b>Cloudflare Workers AI</b>
    <button disabled={busy} aria-label="تازه‌سازی وضعیت ابری" onClick={()=>run()}><RefreshCw size={16}/></button>
    <button disabled={busy||!turns.length} aria-label="پاک کردن گفت‌وگوی ابری" onClick={()=>{update([]);write('');say('')}}><Trash2 size={16}/></button>
  </header>
  {status&&<div className="cloud-info">
    <p>{!status.ready?'کلید یا شناسهٔ Cloudflare روی سرور تنظیم نشده است.':!status.chatEnabled?'مدیرعامل هنوز گفت‌وگوی ابری را فعال نکرده است.':!status.cap?'سقف روزانه صفر است.':status.used>=status.cap?'سهمیه امروز تمام شد.':status.verifiedAt?'آخرین پاسخ موفق · '+new Date(status.verifiedAt).toLocaleString('fa-IR'):'آمادهٔ ارسال · اتصال هنوز آزموده نشده است.'}</p>
    <small>مصرف امروز سازمان · {fa(status.used)} از {fa(status.cap)} درخواست</small>
    {admin&&<details><summary><Settings2 size={16}/>تنظیمات مدیرعامل</summary>
      <p>این گزینه ارسال متن آزاد به Cloudflare را برای کارکنان دارای دسترسی دستیار مجاز می‌کند.</p>
      <button disabled={busy} className="brand-text" onClick={()=>run({action:'chat-policy',enabled:!status.chatEnabled})}>{status.chatEnabled?'خاموش کردن گفت‌وگوی ابری':'فعال‌سازی گفت‌وگوی ابری'}</button>
      <form key={status.cap} onSubmit={e=>{e.preventDefault();run({action:'policy',cap:Number(new FormData(e.currentTarget).get('cap'))})}}>
        <label>سقف مشترک نگارش و گفتگو<input name="cap" required type="number" min={0} max={100} defaultValue={status.cap}/></label>
        <button disabled={busy}>ذخیره</button>
      </form>
      <button className="brand-text" disabled={busy||!status.ready||status.used>=status.cap} onClick={()=>run({action:'test'})}>تست اتصال (یک درخواست)</button>
    </details>}
  </div>}
  <div ref={list} role="log" className="cloud-thread">
   {!turns.length&&!sending&&<><h3>برای چه کاری کمک می‌خواهید؟</h3>
    {['یک نامه رسمی برای پیگیری مصوبات جلسه بنویس','چطور تأخیر پروژه را کمتر کنیم؟','یک نمونه گزارش هفتگی مدیریت آماده کن'].map(q=>
      <button key={q} onClick={()=>write(q)}>{q}</button>)}</>}
   {turns.map((t,i)=><div key={i}><p dir="auto">{t.question}</p><p dir="auto">{t.reply}</p></div>)}
   {sending&&<p>در حال دریافت پاسخ…</p>}
  </div>
  {notice&&<p role="status">{notice}</p>}
  <form className="cloud-compose" onSubmit={e=>{e.preventDefault();send()}}>
   <small>با ارسال، متن شما و بخشی از ۳ پرسش و پاسخ اخیر همین تب به Cloudflare می‌رود. اطلاعات محرمانه وارد نکنید. مدل به پرونده‌ها دسترسی ندارد.</small>
   <textarea aria-label="پیام ابری" maxLength={1800} rows={3} disabled={sending} placeholder="پرسش خود را بنویسید…" value={draft} onChange={e=>write(e.target.value)}/>
   <button className="brand-btn" disabled={!available||busy||!draft.trim()}><Send size={16}/>ارسال به Cloudflare</button>
  </form>
 </section>;
}
