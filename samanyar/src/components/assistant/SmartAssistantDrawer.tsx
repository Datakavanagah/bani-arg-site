import {CloudChat,type ChatApi} from './CloudChat';
import {Link} from 'react-router-dom';
import {Drafts,draftIntent,type Draft} from './Drafts';
import React, { useEffect, useState } from 'react';
import { Copy,Check,Trash2,ArrowDownToLine,Bot, CheckCircle2, FileText, Send, Sparkles } from 'lucide-react';
import { Drawer } from '../ui/Drawer';
import { useApp } from '../../context/AppContext';
import { formatCurrency, toPersianDigits } from '../../utils/format';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  plan?:boolean;
  draft?:Draft;
  actionTaken?: string;
}

const QUICK_PROMPTS = [
  'خلاصه وضعیت امروز سازمان',
  'پیشنهاد اقدام بعدی برای مدیرعامل',
  'شناسایی پروژه‌های پرریسک',
  'خلاصه وضعیت قراردادهای نزدیک به انقضا',
  'تحلیل هزینه و جریان نقدی',
  'تولید گزارش مدیریتی خلاصه',
];

export const SmartAssistantDrawer = ({tools,answer,cloud,chatApi,chatAdmin}:{chatApi?:ChatApi;chatAdmin?:boolean;cloud?:()=>Promise<string>;tools?:React.ReactNode;answer?:(q:string)=>string|Promise<string>}) => {
  const {
    assistantOpen,
    setAssistantOpen,
    assistantInitialPrompt,
    requests,
    projects,
    contracts,
    meetings,
    deputies,
    addProjectTask,
    addResolutionToMeeting,
    settings,
  } = useApp();

  const [online,switchMode]=useState(false);
  const [category,choose]=useState(0)
  const [copied,mark]=useState('')
  const [waiting,wait]=useState(false)
  const prompts=[
   ['برنامه امروز','برنامه فردا','جلسات هفته آینده','وظایف معوق'],
   ['خلاصه وضعیت','پیش‌بینی تأخیر پروژه‌ها','ریسک پروژه‌ها','اسناد'],
   ['نامه رسمی بنویس','صورتجلسه بساز','گزارش بساز','یادداشت بنویس']
  ]
  const [input, setInput] = useState('');
  const [convertInput, setConvertInput] = useState('');
  const [convertMode, setConvertMode] = useState<'task' | 'resolution'>('task');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init',
      sender: 'assistant',
      text: answer?'سلام! درباره فعالیت‌ها، پروژه‌ها، جلسات، وظایف یا اسناد مجاز خود بپرسید. برای خلاصه، نوع و عنوان را بنویسید، مثلاً «خلاصه سند» به همراه کد سند.':'سلام! من دستیار هوشمند سامانه «سامان‌یار» هستم. می‌توانم وضعیت لحظه‌ای معاونت‌ها، ریسک پروژه‌ها، قراردادها و جریان نقدی را تحلیل کنم یا متن شما را مستقیم به وظیفه و مصوبه تبدیل کنم.',
    },
  ]);

  const buildSmartAnswer = (question: string): string|Promise<string> => {
    if(answer)return answer(question);
    const q = question.trim();
    const pendingReqs = requests.filter((r) => r.status === 'در انتظار تأیید');
    const urgentReqs = pendingReqs.filter((r) => r.priority === 'فوری');
    const delayedProjects = projects.filter((p) => p.status === 'عقب‌افتاده');
    const expiringContracts = contracts.filter((c) => c.expiryDaysLeft <= 30);
    const avgHealth = Math.round(
      deputies.reduce((acc, d) => acc + d.health, 0) / Math.max(1, deputies.length)
    );

    if (q.includes('خلاصه وضعیت') || q.includes('امروز')) {
      return `خلاصه هوشمند وضعیت امروز «${settings.organizationName}»:\n• سلامت کلی سازمان: ${toPersianDigits(avgHealth)}٪\n• درخواست‌های منتظر تصمیم: ${toPersianDigits(pendingReqs.length)} مورد (${toPersianDigits(urgentReqs.length)} مورد فوری)\n• پروژه‌های فعال: ${toPersianDigits(projects.length)} پروژه (${toPersianDigits(delayedProjects.length)} پروژه نیازمند جبران تأخیر)\n• قراردادهای نزدیک به انقضا: ${toPersianDigits(expiringContracts.length)} قرارداد در ۳۰ روز آینده.`;
    }

    if (q.includes('اقدام بعدی') || q.includes('پیشنهاد')) {
      const topUrgent = urgentReqs[0] || pendingReqs[0];
      return `اولویت‌های پیشنهادی امروز برای تصمیم‌گیری در ${settings.organizationName}:\n۱) ${topUrgent ? `بررسی و تعیین تکلیف «${topUrgent.title}» در کارتابل فوری.` : 'کارتابل شما در حال حاضر بدون درخواست منتظر تصمیم است.'}\n۲) ${expiringContracts[0] ? `پیگیری تمدید قرارداد «${expiringContracts[0].title}» (${expiringContracts[0].code}) با ${toPersianDigits(expiringContracts[0].expiryDaysLeft)} روز مهلت باقی‌مانده.` : 'قرارداد در آستانه انقضایی ثبت نشده است.'}\n۳) بازبینی پیشرفت پروژه‌ها و مصوبات جلسات هفته جاری.`;
    }

    if (q.includes('پرریسک') || q.includes('ریسک') || q.includes('پروژه')) {
      const highRisk = delayedProjects[0] || projects[0];
      if (!highRisk) {
        return 'در حال حاضر هیچ پروژه‌ای در سامانه ثبت نشده است. از بخش «پروژه‌ها» نخستین پروژه سازمان را تعریف کنید.';
      }
      return `تحلیل ریسک سبد پروژه‌ها:\n• پروژه با بالاترین اولویت پایش: «${highRisk.title}» با پیشرفت ${toPersianDigits(highRisk.progress)}٪ (${highRisk.status}).\n• عامل اصلی ریسک: ${highRisk.risks[0]?.title || 'در انتظار ثبت ریسک‌های اجرایی'}.\n• اقدام پیشنهادی: ${highRisk.risks[0]?.mitigation || 'بازنگری برنامه پیشرفت هفتگی با سرپرست پروژه'}.`;
    }

    if (q.includes('قرارداد')) {
      if (contracts.length === 0) {
        return 'هنوز قراردادی در معاونت حقوقی ثبت نشده است. از بخش «معاونت حقوقی > قراردادها» نخستین قرارداد را ثبت کنید.';
      }
      const focusContract = expiringContracts[0] || contracts[0];
      return `خلاصه تحلیلی قراردادهای حساس:\n• ${toPersianDigits(expiringContracts.length)} قرارداد کمتر از ۳۰ روز تا سررسید دارند؛ در رأس آن‌ها «${focusContract.title}» با مبلغ ${formatCurrency(focusContract.amount, settings.currencyUnit)}.\n• توصیه حقوقی: پیش‌نویس الحاقیه یا بررسی کارشناسی در گردش تأیید قرارداد پیگیری شود.`;
    }

    if (q.includes('هزینه') || q.includes('نقد') || q.includes('مالی')) {
      return `تحلیل جریان نقدی و هزینه (${settings.organizationName} · سال مالی ${settings.fiscalYear}):\n• بررسی اسناد مالی و فاکتورهای ثبت‌شده در بخش معاونت اداری و مالی قابل رصد است.\n• پیشنهاد مدیریتی: ثبت منظم فاکتورها، اسناد حسابداری و مغایرت بانکی دقت پیش‌بینی نقدینگی را افزایش می‌دهد.`;
    }

    if (q.includes('گزارش')) {
      return `گزارش مدیریتی آماده شد:\n«سازمان ${settings.organizationName} در سال مالی ${settings.fiscalYear} با سلامت عملیاتی ${toPersianDigits(avgHealth)}٪ دارای ${toPersianDigits(projects.length)} پروژه ثبت‌شده، ${toPersianDigits(contracts.length)} قرارداد و ${toPersianDigits(pendingReqs.length)} درخواست منتظر تصمیم در کارتابل است.»`;
    }

    return `بر اساس داده‌های زنده سامانه: هم‌اکنون ${toPersianDigits(pendingReqs.length)} درخواست در کارتابل منتظر اقدام، ${toPersianDigits(projects.length)} پروژه و ${toPersianDigits(meetings.length)} جلسه ثبت‌شده در سامانه وجود دارد. می‌توانید از دکمه‌های سریع بالا یا بخش تبدیل متن به وظیفه/مصوبه در پایین استفاده کنید.`;
  };

  useEffect(() => {
    if (assistantOpen && assistantInitialPrompt) {
      void handleSend(assistantInitialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistantOpen, assistantInitialPrompt]);

  const log = React.useRef<HTMLDivElement>(null);
  useEffect(()=>{if(assistantOpen&&messages.length>1)log.current?.lastElementChild?.scrollIntoView({block:'start'});},[messages,assistantOpen]);

  const handleSend = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed||waiting) return;
    wait(true);
    setInput('');
    const last=messages.slice().reverse().find(m=>m.sender==='user'&&/جلس|کارها|وظایف|برنامه|تقویم/.test(m.text));
    const follow=/^(پس |و )?(فردا|امروز|این هفته|هفته آینده)( چی)?[ ؟?]*$/.test(trimmed);
    const question=answer&&follow?(last&&/جلس/.test(last.text)?'جلسات ':last&&/کارها|وظایف/.test(last.text)?'وظایف ':'برنامه ')+trimmed:trimmed;
    const draft=draftIntent(trimmed);
    let reply:string;
    try{reply=draft?(draft.kind?'مشخصات را بررسی و موضوع را تکمیل کنید.':'چه نوع سندی و با چه موضوعی می‌خواهید؟')+' پیش‌نویس‌ها فقط در این پنجره هستند و ثبت یا ارسال نمی‌شوند.':await buildSmartAnswer(question)}catch{reply='دریافت اطلاعات ممکن نشد. صفحه را تازه کنید.'}
    wait(false);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: trimmed },
      { id: `a-${Date.now() + 1}`, sender: 'assistant', text: reply,draft,plan:/\n\n(عقب‌افتاده|جلسات|موعد کارهای باز|مصوبات واگذارشده به من) \(/.test(reply) },
    ]);
  };

  const handleConvertText = (e: React.FormEvent) => {
    e.preventDefault();
    const text = convertInput.trim();
    if (!text) return;

    if (convertMode === 'task' && projects[0]) {
      addProjectTask(projects[0].id, {
        title: text,
        assignee: 'مهندس فرهاد شریعتی',
        dueDate: '۱۴۰۴/۰۹/۲۸',
        priority: 'بالا',
        status: 'انجام‌نشده',
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `c-${Date.now()}`,
          sender: 'assistant',
          text: `متن شما با موفقیت به وظیفه جدید در پروژه «${projects[0].title}» تبدیل و ذخیره شد.`,
          actionTaken: 'وظیفه ایجاد شد',
        },
      ]);
    } else if (convertMode === 'resolution' && meetings[0]) {
      addResolutionToMeeting(meetings[0].id, {
        title: text,
        assignee: 'دکتر مریم کاظمی',
        deputy: 'معاونت حقوقی',
        deadline: '۱۴۰۴/۰۹/۳۰',
        progress: 0,
        status: 'در حال اجرا',
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `c-${Date.now()}`,
          sender: 'assistant',
          text: `متن شما به عنوان مصوبه جدید در جلسه «${meetings[0].title}» ثبت شد.`,
          actionTaken: 'مصوبه ثبت شد',
        },
      ]);
    }
    setConvertInput('');
  };

  return (
    <Drawer
      open={assistantOpen}
      onClose={() => setAssistantOpen(false)}
      title="دستیار هوشمند سامان‌یار"
      subtitle={online?'گفت‌وگوی آزاد با Cloudflare Workers AI':answer?'تحلیل داخلی بر اساس آخرین به‌روزرسانی حساب شما':'تحلیل مدیریتی داده‌های زنده سازمان و تبدیل دستورات به وظیفه و مصوبه'}
      widthClass="max-w-lg"
    >
      <div className="flex h-full flex-col gap-4">
        {chatApi&&<nav className="cloud-tabs" aria-label="نوع دستیار">
          <button type="button" aria-pressed={!online} onClick={()=>switchMode(false)}>دستیار داخلی</button>
          <button type="button" aria-pressed={online} onClick={()=>switchMode(true)}><Sparkles size={16}/>گفت‌وگوی ابری</button>
        </nav>}
        {online&&chatApi?<CloudChat api={chatApi} admin={!!chatAdmin}/>:<>
        {assistantOpen&&tools&&<details className="shrink-0"><summary className="cursor-pointer text-sm brand-text">ابزارهای نگارش و تنظیمات ابری</summary>{tools}</details>}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#667085] dark:text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-[#6366F1]" />
            <span>دسترسی سریع</span>
            {messages.length>1&&<button type="button" className="ms-auto flex items-center gap-1" disabled={waiting} onClick={()=>{if(confirm('گفتگو و پیش‌نویس‌های این پنجره پاک شوند؟'))setMessages(m=>m.slice(0,1))}}><Trash2 size={14}/>پاک کردن گفتگو</button>}
          </div>
          {answer&&<div className="mb-2 flex rounded-2xl bg-slate-400/10 p-1">{['برنامه‌ریزی','تحلیل سازمان','نگارش'].map((name,i)=><button type="button" key={name} onClick={()=>choose(i)} aria-pressed={i===category} className={'flex-1 rounded-xl py-2 text-xs '+(category===i?'bg-white font-bold shadow-sm dark:bg-slate-700':'')}>{name}</button>)}</div>}
          <div className="flex flex-wrap gap-1.5">
            {(answer?prompts[category]:QUICK_PROMPTS).map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => handleSend(qp)}
                className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-2.5 py-1.5 text-[11px] font-medium text-[#151A2D] transition-all hover:border-[#6366F1] hover:bg-[#6366F1]/8 dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-200 dark:hover:border-[#6366F1]"
              >
                {qp}
              </button>
            ))}
          </div>
        </div>

        <div ref={log} role="log" aria-label="گفتگو با دستیار" className="min-h-36 flex-1 space-y-3 overflow-y-auto rounded-2xl border border-[#E7EAF2] bg-[#F5F7FB]/70 p-3.5 dark:border-[#1D2642] dark:bg-[#080C18]/70">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.sender === 'user' ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`${m.draft||m.plan?'w-full':'max-w-[92%]'} whitespace-pre-line rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-xs ${
                  m.sender === 'user'
                    ? 'bg-[#6366F1] text-white'
                    : 'border border-[#E7EAF2] bg-white text-[#151A2D] dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-100'
                }`}
              >
                {m.sender === 'assistant' && (
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[#6366F1] dark:text-[#A5B4FC]">
                    <Bot className="h-3.5 w-3.5" />
                    <span>{m.draft?'نگارش دستیار هوشمند':'تحلیل دستیار هوشمند'}</span>
                  </div>
                )}
                {m.plan?<div className="space-y-2">
                  {m.text.split('\n\n').map((part,i)=>{
                    if(!i)return <p key={i} className="mb-3 text-xs font-bold">{part}</p>
                    const [title,...rows]=part.split('\n')
                    return <section key={i} className="rounded-xl border border-slate-400/20 p-3">
                     <div className="mb-2 flex items-center gap-2 font-bold"><span className={'size-2 rounded-full '+(title.includes('عقب')?'bg-rose-500':title.includes('جلسات')?'bg-indigo-500':'bg-teal-500')}/>{title}</div>
                     {rows.map((row,k)=><p key={k} className="py-0.5 leading-6 opacity-80">{row}</p>)}
                    </section>
                  })}
                  <Link to="/meetings" className="brand-soft block rounded-xl p-3 text-center font-bold" onClick={()=>setAssistantOpen(false)}>ورود به جلسات و وظایف ←</Link>
                </div>:m.text}
                {m.sender==='assistant'&&!m.draft&&m.id.startsWith('a-')&&<div className="mt-3 flex gap-3 border-t border-slate-400/20 pt-2 text-[11px]">
                 <button className="flex items-center gap-1" onClick={async()=>{try{await navigator.clipboard.writeText(m.text);mark(m.id)}catch{mark('!'+m.id)}}}>{copied===m.id?<Check size={14}/>:<Copy size={14}/>}{copied===m.id?'کپی شد':copied==='!'+m.id?'متن را دستی کپی کنید':'کپی'}</button>
                 <button className="flex items-center gap-1" onClick={()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',m.text],{type:'text/plain;charset=utf-8'}));a.download='Samanyar.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}}><ArrowDownToLine size={14}/>ذخیره متن</button>
                </div>}
                {m.draft&&<Drafts seed={m.draft} cloud={cloud}/>}
                {m.actionTaken && (
                  <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-[#18B6A4]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{m.actionTaken}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {answer&&<div className="flex flex-wrap gap-2 text-xs">{['فردا چی؟','اعلان‌ها','راهنما'].map(q=><button key={q} className="brand-soft rounded-xl p-2" disabled={waiting} onClick={()=>handleSend(q)}>{q}</button>)}</div>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            aria-label="سؤال از دستیار" value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={waiting} placeholder={waiting?"در حال بررسی…":"سؤال مدیریتی یا درخواست نگارش…"}
            className="min-w-0 flex-1 rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2.5 text-xs text-[#151A2D] focus:border-[#6366F1] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-100"
          />
          <button
            type="submit" disabled={waiting||!input.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#6366F1] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#5558E6]"
          >
            <Send className="h-3.5 w-3.5" />
            <span>ارسال</span>
          </button>
        </form>

        {!answer&&<form
          onSubmit={handleConvertText}
          className="rounded-2xl border border-[#E7EAF2] bg-[#F5F7FB] p-3.5 dark:border-[#1D2642] dark:bg-[#080C18]"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#151A2D] dark:text-slate-100">
              <FileText className="h-3.5 w-3.5 text-[#18B6A4]" />
              تبدیل سریع متن به وظیفه یا مصوبه
            </span>
            <div className="flex rounded-lg border border-[#E7EAF2] bg-white p-0.5 dark:border-[#1D2642] dark:bg-[#0F1526]">
              <button
                type="button"
                onClick={() => setConvertMode('task')}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  convertMode === 'task'
                    ? 'bg-[#6366F1] text-white'
                    : 'text-[#667085] dark:text-slate-400'
                }`}
              >
                وظیفه پروژه
              </button>
              <button
                type="button"
                onClick={() => setConvertMode('resolution')}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  convertMode === 'resolution'
                    ? 'bg-[#18B6A4] text-white'
                    : 'text-[#667085] dark:text-slate-400'
                }`}
              >
                مصوبه جلسه
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={convertInput}
              onChange={(e) => setConvertInput(e.target.value)}
              placeholder={
                convertMode === 'task'
                  ? 'مثال: بررسی گزارش بتن‌ریزی سقف دهم تا سه‌شنبه...'
                  : 'مثال: الزام پیمانکار به ارائه برنامه جبرانی تا پایان هفته...'
              }
              className="flex-1 rounded-xl border border-[#E7EAF2] bg-white px-3 py-2 text-xs text-[#151A2D] focus:border-[#6366F1] focus:outline-none dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-100"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#0B1020] px-3 py-2 text-xs font-semibold text-white hover:bg-[#151C36] dark:bg-[#6366F1] dark:hover:bg-[#5558E6] whitespace-nowrap"
            >
              ثبت در سامانه
            </button>
          </div>
        </form>}
        </>}
      </div>
    </Drawer>
  );
};
