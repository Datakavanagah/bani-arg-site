import React, { useEffect, useState } from 'react';
import { Bot, CheckCircle2, FileText, Send, Sparkles } from 'lucide-react';
import { Drawer } from '../ui/Drawer';
import { useApp } from '../../context/AppContext';
import { formatCurrency, toPersianDigits } from '../../utils/format';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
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

export const SmartAssistantDrawer: React.FC = () => {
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

  const [input, setInput] = useState('');
  const [convertInput, setConvertInput] = useState('');
  const [convertMode, setConvertMode] = useState<'task' | 'resolution'>('task');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init',
      sender: 'assistant',
      text: 'سلام! من دستیار هوشمند سامانه «سامان‌یار» هستم. می‌توانم وضعیت لحظه‌ای معاونت‌ها، ریسک پروژه‌ها، قراردادها و جریان نقدی را تحلیل کنم یا متن شما را مستقیم به وظیفه و مصوبه تبدیل کنم.',
    },
  ]);

  const buildSmartAnswer = (question: string): string => {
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
      const reply = buildSmartAnswer(assistantInitialPrompt);
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, sender: 'user', text: assistantInitialPrompt },
        { id: `a-${Date.now() + 1}`, sender: 'assistant', text: reply },
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistantOpen, assistantInitialPrompt]);

  const handleSend = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const reply = buildSmartAnswer(trimmed);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: trimmed },
      { id: `a-${Date.now() + 1}`, sender: 'assistant', text: reply },
    ]);
    setInput('');
  };

  const handleConvertText = (e: React.FormEvent) => {
    e.preventDefault();
    const text = convertInput.trim();
    if (!text) return;

    if (convertMode === 'task' && projects[0]) {
      addProjectTask(projects[0].id, {
        title: text,
        assignee: projects[0].manager || 'مدیر پروژه',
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
        assignee: meetings[0].attendees?.[0] || 'مسئول مصوبه',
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
      subtitle="تحلیل مدیریتی داده‌های زنده سازمان و تبدیل دستورات به وظیفه و مصوبه"
      widthClass="max-w-lg"
    >
      <div className="flex h-full flex-col gap-4">
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#667085] dark:text-slate-400">
            <Sparkles className="h-3.5 w-3.5 brand-text" />
            <span>پرسش‌های آماده مدیریتی</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => handleSend(qp)}
                className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-2.5 py-1.5 text-[11px] font-medium text-[#151A2D] transition-all brand-border-hover hover:bg-white dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-200 dark:hover:bg-[#0F1526]"
              >
                {qp}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-[#E7EAF2] bg-[#F5F7FB]/70 p-3.5 dark:border-[#1D2642] dark:bg-[#080C18]/70">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.sender === 'user' ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`max-w-[92%] whitespace-pre-line rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-xs ${
                  m.sender === 'user'
                    ? 'brand-btn'
                    : 'border border-[#E7EAF2] bg-white text-[#151A2D] dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-100'
                }`}
              >
                {m.sender === 'assistant' && (
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold brand-text">
                    <Bot className="h-3.5 w-3.5" />
                    <span>تحلیل دستیار هوشمند</span>
                  </div>
                )}
                {m.text}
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

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="سؤال مدیریتی خود را بپرسید..."
            className="flex-1 rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2.5 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-100"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-semibold brand-btn"
          >
            <Send className="h-3.5 w-3.5" />
            <span>ارسال</span>
          </button>
        </form>

        <form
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
                    ? 'brand-btn'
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
              className="flex-1 rounded-xl border border-[#E7EAF2] bg-white px-3 py-2 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-100"
            />
            <button
              type="submit"
              className="shrink-0 whitespace-nowrap rounded-xl bg-[#0B1020] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#151C36] dark:brand-btn"
            >
              ثبت در سامانه
            </button>
          </div>
        </form>
      </div>
    </Drawer>
  );
};
