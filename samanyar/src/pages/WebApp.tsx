import {useEffect,useState} from 'react'
import {Download,Monitor,Smartphone,CheckCircle2} from 'lucide-react'

type Prompt=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>}
let pending:Prompt|undefined
let installed=false
const mode=matchMedia('(display-mode: standalone)')
const notify=()=>window.dispatchEvent(new Event('samanyar-install'))
window.addEventListener('beforeinstallprompt',event=>{
 if(/^\/(demo|preview|classic)(\/|$)/.test(location.pathname))return
 event.preventDefault()
 pending=event as Prompt
 notify()
})
window.addEventListener('appinstalled',()=>{installed=true;pending=undefined;notify()})
const tips=[
 ['ویندوز','در Chrome یا Edge از نماد نصب کنار نوار آدرس یا گزینه نصب برنامه در منوی مرورگر استفاده کنید. سپس سامان‌یار را از منوی Start باز کنید.'],
 ['اندروید','در Chrome منوی سه‌نقطه را باز کنید، «افزودن به صفحه اصلی» و سپس «نصب» را بزنید.'],
 ['آیفون و آیپد','در Safari روی اشتراک‌گذاری بزنید، Add to Home Screen را انتخاب کنید. اگر Open as Web App را می‌بینید، آن را روشن کنید و Add را بزنید.']
]
export function WebApp({compact=false}:{compact?:boolean}){
 const [device,select]=useState(/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?2:/Android/i.test(navigator.userAgent)?1:0)
 const [help,show]=useState(false),[busy,setBusy]=useState(false),[message,say]=useState('')
 const [,refresh]=useState(0)
 useEffect(()=>{
  const update=()=>refresh(n=>n+1)
  window.addEventListener('samanyar-install',update)
  mode.addEventListener('change',update)
  return ()=>{window.removeEventListener('samanyar-install',update);mode.removeEventListener('change',update)}
 },[])
 const ready=installed||mode.matches||(navigator as Navigator&{standalone?:boolean}).standalone
 async function start(){
  if(!pending){show(true);return}
  const event=pending
  pending=undefined;setBusy(true);say('')
  try{
   await event.prompt()
   if((await event.userChoice).outcome==='accepted')say('درخواست نصب پذیرفته شد.')
   else show(true)
  }catch{show(true)}finally{setBusy(false);notify()}
 }
 return <div className={compact?'space-y-3':'install-box space-y-3'}>
 <div className="flex flex-wrap items-center gap-3">
 {!compact&&<><img src="/app/samanyar-192.png" width="46" height="46" className="rounded-2xl" alt=""/><div className="grow"><b>وب‌اپ سامان‌یار</b><p className="mt-1 text-xs opacity-75">دسترسی از صفحه اصلی گوشی یا دسکتاپ</p></div></>}
 {ready?<span role="status" className="flex items-center gap-2 text-emerald-600"><CheckCircle2 size={18}/>نصب شده</span>:<button type="button" disabled={busy} className="brand-btn flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm text-white" onClick={start}><Download size={17}/>{compact?'نصب روی گوشی':pending?'نصب سامان‌یار':'راهنمای نصب'}</button>}
 </div>
 {!ready&&pending&&!help&&<button type="button" className="brand-text text-xs" onClick={()=>show(true)}>راهنمای نصب روی دستگاه‌های دیگر</button>}
 {!ready&&message&&<p role="status">{message}</p>}
 {!ready&&(!isSecureContext?<p className="text-sm">برای نصب، سامانه را با اتصال امن HTTPS باز کنید.</p>:help&&<div className="space-y-3 text-xs">
 <div className="flex flex-wrap gap-1">{tips.map(([name],i)=><button type="button" key={name} onClick={()=>select(i)} aria-pressed={i===device} className={'flex items-center gap-1 rounded-xl p-2 '+(i===device?'brand-soft font-bold':'')}>{i?<Smartphone size={15}/>:<Monitor size={15}/>}{name}</button>)}</div>
 <p className="leading-6">{tips[device][1]}</p><p className="opacity-75">برای مشاهده و ثبت اطلاعات شرکت، اتصال به سامانه لازم است.</p></div>)}
 </div>
}
