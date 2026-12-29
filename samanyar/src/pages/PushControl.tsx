import {useEffect,useState} from 'react'
import {BellRing,Send} from 'lucide-react'

export function PushControl({actor}:{actor:string}){
 const [active,set]=useState(false),[busy,wait]=useState(true),[info,tell]=useState('')
 const supported=isSecureContext&&'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window
 async function api(action:string,endpoint?:string){
  const r=await fetch('/app/api/device-push',{method:'POST',headers:{'X-Account':actor,'X-Samanyar':'projects','Content-Type':'application/json'},body:JSON.stringify({action,endpoint})})
  if(!r.ok)throw Error(r.status===429?'لطفاً ۳۰ ثانیه صبر کنید.':r.status===401?'دوباره وارد حساب شوید.':'ارتباط با سرویس اعلان برقرار نشد.')
  return r.status===204?null:r.json()
 }
 useEffect(()=>{
  if(!supported)return
  let dead=false
  async function check(){
   try{
    const reg=await navigator.serviceWorker.getRegistration('/app/')
    const sub=await reg?.pushManager.getSubscription()
    const result=sub&&await api('status',sub.endpoint)
    if(!dead)set(!!result?.enabled)
   }catch{if(!dead)tell('بررسی وضعیت اعلان ممکن نشد.')}
   finally{if(!dead)wait(false)}
  }
  void check()
  window.addEventListener('device-push-change',check)
  return ()=>{dead=true;window.removeEventListener('device-push-change',check)}
 },[actor,supported])
 async function change(action:'on'|'off'|'test'){
  wait(true);tell('')
  try{
   if(action==='on'&&await Notification.requestPermission()!=='granted'){
    tell('اجازه اعلان را در تنظیمات مرورگر و دستگاه فعال کنید.');return
   }
   const reg=await navigator.serviceWorker.getRegistration('/app/')
   if(!reg?.active){tell('صفحه را تازه کنید و دوباره تلاش کنید.');return}
   let sub=await reg.pushManager.getSubscription()
   if(action==='on'){
    const {key}=await api('status')
    const bytes=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
    if(sub&&new Uint8Array(sub.options.applicationServerKey||new ArrayBuffer(0)).join()!==bytes.join()){
     await sub.unsubscribe();sub=null
    }
    sub??=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes})
   }
   if(!sub){set(false);tell('ابتدا اعلان را فعال کنید.');return}
   await api(action,sub.endpoint)
   if(action==='test'){tell('سرویس ارسال، درخواست آزمایشی را پذیرفت. اعلان دستگاه را بررسی کنید.');return}
   if(action==='off')await sub.unsubscribe().catch(()=>false)
   set(action==='on')
   tell(action==='on'?'اعلان پس‌زمینه فعال شد.':'اعلان این دستگاه خاموش شد.')
  }catch(e){tell(e instanceof Error&&!(e instanceof DOMException)?e.message:'تنظیمات اعلان و اتصال به سرویس مرورگر را بررسی کنید.')}
  finally{wait(false);window.dispatchEvent(new Event('device-push-change'))}
 }
 return <div className="space-y-3 rounded-2xl border border-slate-400/25 p-4 text-sm">
 <div className="flex items-center gap-2"><BellRing size={19} className="brand-text"/><b>اعلان پس‌زمینه</b>{active&&<span className="ms-auto rounded-lg bg-emerald-500/10 px-2 py-1 text-xs text-emerald-600">فعال</span>}</div>
 <p className="text-xs leading-6 opacity-80">{supported?'حتی با بسته بودن برنامه، پیام عمومی بدون متن محرمانه دریافت کنید. با خروج یا پایان نشست، دریافت متوقف می‌شود. پس از ورود مجدد آن را فعال کنید.':'از مرورگر سازگار و اتصال امن استفاده کنید. در آیفون ابتدا وب‌اپ را به صفحه اصلی اضافه و از همان‌جا باز کنید.'}</p>
 {supported&&<div className="flex flex-wrap gap-2"><button type="button" className="brand-btn rounded-xl px-4 py-3 text-xs text-white disabled:opacity-50" disabled={busy} onClick={()=>change(active?'off':'on')}>{active?'غیرفعال کردن':'فعال کردن'} اعلان دستگاه</button>
 {active&&<button type="button" className="brand-soft flex items-center gap-2 rounded-xl px-4 py-3 text-xs" disabled={busy} onClick={()=>change('test')}><Send size={15}/>ارسال آزمایشی</button>}</div>}
 {info&&<p role="status" className="text-xs leading-6">{info}</p>}</div>
}
