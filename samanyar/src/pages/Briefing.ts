import type {Schedule} from './Agenda'
import {persianDate} from './PersianField'
const tehran=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'})
export function briefing(q:string,s:Schedule,id:string){
 const key=q.replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s‌؟?]/g,'')
 const today=tehran.format(new Date())
 const day=(n:number)=>new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10)
 const tomorrow=key.includes('فردا')
 const week=/هفته|هفتروز|۷روز|7روز/.test(key)
 const overdue=/معوق|عقبافتاده|گذشتهازموعد/.test(key)
 const plan=/برنامه|دستورکار|اولویت|چیکار|چهکار/.test(key)
 const meeting=/جلسه|جلسات/.test(key)
 const task=/وظایف|وظیفه|کارها|مصوب/.test(key)
 if(/پروژه/.test(key)&&!task&&!meeting)return
 if(!overdue&&!plan&&!((meeting||task)&&/امروز|فردا|آینده|هفته|۷روز|7روز/.test(key)))return
 if(/سند|نامه|پروژه.*تاخیر|جستجو/.test(key.replaceAll("برنامه","")))return
 const from=tomorrow?day(1):today,to=week||(!tomorrow&&key.includes('آینده'))?day(6):from
 const inRange=(d:string)=>d>=from&&d<=to
 const rows=[...s.work.filter(w=>w.progress<100).map(w=>({date:w.deadline,title:w.title+' · '+w.assignee,own:w.owner===id})),...s.tasks.filter(t=>t.status!=='تکمیل‌شده').map(t=>({date:t.dueDate,title:t.title+' · '+t.projectTitle,own:false}))]
 .filter(t=>/^\d{4}-\d{2}-\d{2}$/.test(t.date)).sort((a,b)=>a.date.localeCompare(b.date))
 const mine=/وظایفمن|کارهایمن/.test(key)
 const work=rows.filter(t=>!mine||t.own)
 const show=(label:string,lines:string[])=>label+' ('+lines.length.toLocaleString('fa-IR')+')\n'+(lines.length?lines.slice(0,12).map(l=>'• '+l).join('\n')+(lines.length>12?'\nادامه در جلسات و وظایف':''):'موردی ثبت نشده است.')
 const line=(t:typeof rows[number])=>persianDate(t.date)+' · '+t.title
 const parts=[overdue?'تا پیش از '+persianDate(today):persianDate(from)+(to!==from?' تا '+persianDate(to):'')]
 if(overdue||(plan&&!tomorrow&&!meeting))parts.push(show('عقب‌افتاده',work.filter(t=>t.date<today).map(line)))
 if(!overdue&&(meeting||plan&&!task))parts.push(show('جلسات',s.meetings.filter(m=>inRange(m.day)).sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time)).map(m=>persianDate(m.day)+' · '+m.time+' · '+m.title+(m.place?' · '+m.place:''))))
 if(!overdue&&!meeting)parts.push(show(mine?'مصوبات واگذارشده به من':'موعد کارهای باز',work.filter(t=>inRange(t.date)).map(line)))
 return parts.join('\n\n')
}
