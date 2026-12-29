import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Briefcase,
  CheckCircle2,
  Compass,
  Cpu,
  Download,
  FileDown,
  Keyboard,
  Landmark,
  Printer,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { SIDEBAR_NAVIGATION } from '../data/navigation';
import { ROLE_DEFINITIONS } from '../data/mockData';
import { formatCurrency, formatPercent, toPersianDigits } from '../utils/format';

const DEPUTY_META: Record<string, { icon: React.FC<{ className?: string }>; accent: string; highlights: string[] }> = {
  technical: {
    icon: Compass,
    accent: 'text-[#6366F1] bg-[#6366F1]/10',
    highlights: [
      'نمودار پیشرفت پروژه‌های فنی با کلیک مستقیم برای ورود به جزئیات پروژه',
      'دفتر فنی و تأیید آنی صورت‌وضعیت‌های پیمانکاران',
      'ثبت درخواست خرید تجهیز در بخش تدارکات و ارسال به کارتابل',
      'پایش ایمنی کارگاه‌ها (HSE) و خروجی Excel گزارش‌های فنی',
    ],
  },
  legal: {
    icon: Scale,
    accent: 'text-[#8B5CF6] bg-[#8B5CF6]/10',
    highlights: [
      'نمودار مبلغ قراردادها با کشوی بررسی، ثبت یادداشت و ارتقای ۴ مرحله تأیید',
      'مدیریت پرونده‌های حقوقی (باز/بسته) و ثبت قرارداد جدید',
      'پایش روزهای باقی‌مانده تا انقضای ضمانت‌نامه‌های بانکی و اسناد املاک',
      'پیگیری جلسات حقوقی، دسترس‌پذیری مشاوران و خروجی CSV',
    ],
  },
  technology: {
    icon: Cpu,
    accent: 'text-[#18B6A4] bg-[#18B6A4]/10',
    highlights: [
      'نمودار مصرف سامانه‌ها با جابه‌جایی بین کاربر فعال و تعداد عملیات',
      'تغییر وضعیت سرویس‌ها (پایدار، نگهداری، هشدار) و پایش تأخیر شبکه',
      'مدیریت درخواست‌های پشتیبانی (تیکت جدید و تغییر وضعیت حل‌شده)',
      'پایش مدل‌های هوش مصنوعی، اخبار روابط عمومی و گزارش‌های فناوری',
    ],
  },
  commercial: {
    icon: Briefcase,
    accent: 'text-amber-500 bg-amber-500/10',
    highlights: [
      'قیف فروش تعاملی که عرض مراحل و جمع مبالغ آن با معاملات به‌روز می‌شود',
      'نمودار مقایسه ارزش کل قیف در برابر ارزش وزنی پیش‌بینی فروش',
      'ثبت فرصت تجاری جدید و ارتقای مرحله معاملات تا برنده‌شدن ۱۰۰٪',
      'پرتفوی مشتریان، سرمایه‌گذاری داخلی/خارجی و املاک و مستغلات',
    ],
  },
  finance: {
    icon: Landmark,
    accent: 'text-[#34C99A] bg-[#34C99A]/10',
    highlights: [
      'ثبت سند جدید حسابداری با اثرگذاری لحظه‌ای بر نمودار جریان نقدی',
      'تسویه فاکتورهای دریافتنی/پرداختنی و تطبیق ردیف‌های مغایرت بانکی',
      'تحلیل بودجه معاونت‌ها، درآمد و هزینه، منابع انسانی و حقوق و دستمزد',
      'ثبت مکاتبات دبیرخانه و تأیید درخواست‌های خرید واحدها',
    ],
  },
};

const GENERAL_TOOL_GUIDES = [
  {
    id: 'inbox',
    title: 'کارتابل و درخواست‌ها',
    route: '/inbox',
    summary: 'مدیریت نامه‌ها، صورت‌وضعیت‌ها و درخواست‌های خرید با گردش کار مرحله‌ای',
    steps: 'از تب‌های ورودی/خروجی/فوری فیلتر کنید، روی ردیف کلیک کنید و با توجه به نقش خود تأیید، ارجاع، برگشت یا رد ثبت نمایید.',
  },
  {
    id: 'projects',
    title: 'پروژه‌ها و کانبان وظایف',
    route: '/projects',
    summary: 'چهار نمای کارتی، جدولی، برد کانبان ۴ ستونه و تایم‌لاین زمان‌بندی',
    steps: 'وظایف را در کانبان جابه‌جا کنید یا در جزئیات پروژه نقاط عطف را تیک بزنید تا درصد پیشرفت فیزیکی خودکار به‌روز شود.',
  },
  {
    id: 'meetings',
    title: 'جلسات و مصوبات',
    route: '/meetings',
    summary: 'ثبت صورت‌جلسات، پیگیری مصوبات و هشدار مصوبات عقب‌افتاده',
    steps: 'جلسه جدید بسازید، مصوبه اضافه کنید و درصد پیشرفت هر مصوبه را با اسلایدر لحظه‌ای تا ۱۰۰٪ پیش ببرید.',
  },
  {
    id: 'documents',
    title: 'اسناد سازمانی',
    route: '/documents',
    summary: 'مخزن پوشه‌بندی‌شده با سطوح محرمانگی، تاریخچه نسخه‌ها و اشتراک‌گذاری',
    steps: 'سند جدید بارگذاری کنید، نسخه‌های قبلی را ببینید، با واحد دیگر به اشتراک بگذارید یا فایل نمونه را دانلود نمایید.',
  },
  {
    id: 'reports',
    title: 'گزارش‌های مدیریتی',
    route: '/reports',
    summary: '۹ نوع گزارش تحلیلی با نمودار پویا، فیلترهای سه‌گانه و گزارش‌ساز سفارشی',
    steps: 'نوع گزارش و فیلتر معاونت/وضعیت را انتخاب کنید و با یک کلیک خروجی Excel (CSV فارسی) یا نسخه چاپی PDF بگیرید.',
  },
  {
    id: 'users',
    title: 'کاربران و دسترسی‌ها',
    route: '/users',
    summary: '۶ تب شامل کاربران، نقش‌ها، ماتریس مجوز، تاریخچه ورود، فعالیت‌ها و ممیزی امنیتی',
    steps: 'کاربر جدید تعریف کنید، حساب‌ها را فعال/غیرفعال کنید یا مستقیم نقش آزمایشی را برای تست سامانه تغییر دهید.',
  },
  {
    id: 'settings',
    title: 'تنظیمات و بازنشانی داده‌ها',
    route: '/settings',
    summary: 'تنظیم نام سازمان، سال مالی، واحد پول (تومان/ریال)، تم روشن/تاریک و امنیت',
    steps: 'تغییرات شما در حافظه مرورگر ذخیره می‌شود و با دکمه «بازنشانی داده‌های آزمایشی» به حالت اولیه برمی‌گردد.',
  },
];

export const GuidePage: React.FC = () => {
  const { deputies, projects, requests, meetings, settings, showToast } = useApp();
  const navigate = useNavigate();

  const avgHealth = Math.round(
    deputies.reduce((sum, d) => sum + d.health, 0) / Math.max(1, deputies.length)
  );
  const totalBudget = projects.reduce((sum, p) => sum + p.budgetTotal, 0);
  const pendingRequests = requests.filter((r) => r.status === 'در انتظار تأیید').length;
  const totalResolutions = meetings.reduce((sum, m) => sum + m.resolutions.length, 0);
  const deputyNavs = SIDEBAR_NAVIGATION.filter((n) => n.section === 'deputy');

  const handlePrintLive = () => {
    showToast('info', 'آماده‌سازی نسخه چاپی / PDF زنده', 'در پنجره چاپ مرورگر گزینه Save as PDF را انتخاب کنید.');
    setTimeout(() => window.print(), 250);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="مستند جامع و راهنمای سامانه"
        title="راهنمای کامل و فایل PDF معرفی سایت سامان‌یار"
        subtitle={`مرور ساختار یکپارچه ${settings.organizationName}، جزئیات پنج معاونت، هفت ابزار عمومی، ماتریس نقش‌ها و راهنمای عملی کار با بخش‌ها`}
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handlePrintLive}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2 text-xs font-medium text-[#151A2D] hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-100 dark:hover:bg-[#171F38]"
            >
              <Printer className="h-3.5 w-3.5 text-[#18B6A4]" />
              <span>چاپ / PDF آمار لحظه‌ای</span>
            </button>
            <a
              href="/app/showcase-guide.pdf"
              download="راهنمای-جامع-سامان‌یار.pdf"
              onClick={() =>
                showToast('success', 'دانلود فایل PDF آغاز شد', 'راهنمای جامع ۷ صفحه‌ای سامان‌یار در حال دریافت است.')
              }
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <FileDown className="h-4 w-4" />
              <span>دانلود فایل PDF راهنمای جامع</span>
            </a>
          </div>
        }
      />

      {/* Download Banner */}
      <Card className="border-[#6366F1]/25 bg-gradient-to-l from-[#0B1020] to-[#11162A] text-white">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18B6A4]">
              <BookOpen className="h-4 w-4" />
              <span>نسخه ۷ صفحه‌ای آماده چاپ و ارائه مدیریتی (A4 فارسی)</span>
            </div>
            <h2 className="text-base font-extrabold sm:text-lg">
              کاتالوگ معرفی کامل ساختار و راهنمای کاربری «{settings.organizationName}»
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-300">
              این فایل PDF شامل نمای کلی معماری سامانه، نحوه ورود و تست نقش‌های کاربری، توضیح دقیق تمام زیربخش‌های ۵ معاونت، ابزارهای عمومی، میانبرها و راهنمای گام‌به‌گام استفاده از نمودارها و گزارش‌هاست.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0 no-print">
            <a
              href="/app/showcase-guide.pdf"
              download="راهنمای-جامع-سامان‌یار.pdf"
              className="inline-flex items-center gap-2 rounded-xl bg-[#18B6A4] px-4 py-2.5 text-xs font-bold text-[#0B1020] hover:bg-[#14a393] transition-colors"
            >
              <Download className="h-4 w-4" />
              <span>دریافت مستقیم PDF (۷ صفحه)</span>
            </a>
          </div>
        </div>
      </Card>

      {/* Live Snapshot Stats */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card padding="sm">
          <div className="text-xs text-[#667085] dark:text-slate-400">سلامت میانگین سازمان</div>
          <div className="mt-1 text-xl font-extrabold text-[#6366F1] tabular-nums">
            {formatPercent(avgHealth)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#667085] dark:text-slate-400">محاسبه از ۵ معاونت فعال</div>
        </Card>
        <Card padding="sm">
          <div className="text-xs text-[#667085] dark:text-slate-400">پروژه‌های ثبت‌شده</div>
          <div className="mt-1 text-xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
            {toPersianDigits(projects.length)} پروژه
          </div>
          <div className="mt-0.5 text-[11px] text-[#18B6A4] tabular-nums">
            بودجه کل: {formatCurrency(totalBudget, settings.currencyUnit)}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs text-[#667085] dark:text-slate-400">درخواست‌های کارتابل</div>
          <div className="mt-1 text-xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
            {toPersianDigits(requests.length)} درخواست
          </div>
          <div className="mt-0.5 text-[11px] text-[#F26B6B] tabular-nums">
            {toPersianDigits(pendingRequests)} مورد منتظر تأیید
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs text-[#667085] dark:text-slate-400">جلسات و مصوبات</div>
          <div className="mt-1 text-xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
            {toPersianDigits(meetings.length)} جلسه · {toPersianDigits(totalResolutions)} مصوبه
          </div>
          <div className="mt-0.5 text-[11px] text-[#667085] dark:text-slate-400">سال مالی {settings.fiscalYear}</div>
        </Card>
      </div>

      {/* Section 1: CEO & Assistant Quick Guide */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#6366F1]" />
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">راهنمای مرکز فرماندهی مدیرعامل</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/ceo')}
              className="inline-flex items-center gap-1 text-xs font-semibold brand-text hover:underline no-print"
            >
              <span>ورود به داشبورد</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="space-y-2 text-xs leading-relaxed text-[#667085] dark:text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#18B6A4]" />
              <span><strong>تغییر بازه و معیار نقدینگی:</strong> در نمودار جریان نقدی می‌توانید بین بازه‌های «۹ ماهه»، «۶ ماهه» و «پاییز» و حالت‌های «درآمد و هزینه» یا «موجودی نقد» جابه‌جا شوید.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#18B6A4]" />
              <span><strong>معاونت‌های کلیک‌پذیر:</strong> کلیک روی میله‌های نمودار یا کارت‌های پنج معاونت شما را مستقیماً به داشبورد همان معاونت هدایت می‌کند.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#18B6A4]" />
              <span><strong>تأیید سریع کارتابل:</strong> درخواست‌های فوری مدیرعامل از همان صفحه داشبورد قابل تأیید یا بررسی در کارتابل هستند.</span>
            </li>
          </ul>
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Bot className="h-4 w-4 text-[#18B6A4]" />
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">دستیار هوشمند و میانبرهای سریع</h3>
          </div>
          <ul className="space-y-2 text-xs leading-relaxed text-[#667085] dark:text-slate-300">
            <li className="flex items-start gap-2">
              <Keyboard className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6366F1]" />
              <span><strong>پالت فرمان سریع (<span className="font-mono" dir="ltr">Ctrl + K</span> / <span className="font-mono" dir="ltr">⌘K</span>):</strong> جست‌وجوی آنی بین صفحات، پروژه‌ها، قراردادها، اسناد و تغییر تم.</span>
            </li>
            <li className="flex items-start gap-2">
              <Bot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6366F1]" />
              <span><strong>تبدیل متن به وظیفه یا مصوبه:</strong> در پایین کشوی «دستیار هوشمند» دستور خود را بنویسید تا مستقیم به وظیفه پروژه یا مصوبه جلسه تبدیل شود.</span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6366F1]" />
              <span><strong>تست نقش‌های سازمانی:</strong> از منوی تغییر نقش در هدر بالا بدون خروج از سامانه، رفتار دکمه‌ها و دسترسی‌ها را در ۷ نقش آزمایش کنید.</span>
            </li>
          </ul>
        </Card>
      </div>

      {/* Section 2: Five Deputies Detailed Directory */}
      <Card>
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
            ساختار پنج معاونت تخصصی و راهنمای کارکرد هر شاخه (۴۴ زیربخش)
          </h3>
          <p className="mt-0.5 text-xs text-[#667085] dark:text-slate-400">
            برای باز کردن مستقیم هر معاونت، روی عنوان آن کلیک کنید.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {deputyNavs.map((nav) => {
            const meta = DEPUTY_META[nav.id];
            const Icon = meta?.icon || Compass;
            const summary = deputies.find((d) => d.key === nav.id);
            return (
              <div
                key={nav.id}
                className="rounded-2xl border border-[#E7EAF2] bg-[#F5F7FB]/55 p-4 dark:border-[#1D2642] dark:bg-[#080C18]/70"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#E7EAF2] pb-3 dark:border-[#1D2642]">
                  <button
                    type="button"
                    onClick={() => navigate(nav.subItems?.[0]?.path || nav.path)}
                    className="flex items-center gap-2.5 text-right hover:text-[#6366F1] transition-colors"
                  >
                    <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${meta?.accent}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#151A2D] dark:text-white">{nav.label}</div>
                      <div className="text-[11px] text-[#667085] dark:text-slate-400">
                        سرپرست: {summary?.headName} · سلامت {formatPercent(summary?.health || 0)}
                      </div>
                    </div>
                  </button>
                  <span className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6366F1] border border-[#E7EAF2] dark:bg-[#0F1526] dark:border-[#1D2642]">
                    {toPersianDigits(nav.subItems?.length || 0)} زیربخش
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {nav.subItems?.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => navigate(sub.path)}
                      className="rounded-lg border border-[#E7EAF2] bg-white px-2 py-1 text-[11px] text-[#151A2D] hover:border-[var(--accent-primary)] hover:text-[#6366F1] transition-colors dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-200"
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>

                <ul className="mt-3 space-y-1.5 text-xs text-[#667085] dark:text-slate-300">
                  {meta?.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Section 3: Seven General Tools */}
      <Card>
        <h3 className="mb-4 text-sm font-bold text-[#151A2D] dark:text-white">
          راهنمای ابزارهای عمومی سازمان (۷ ماژول کلیدی)
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {GENERAL_TOOL_GUIDES.map((tool, index) => (
            <div
              key={tool.id}
              onClick={() => navigate(tool.route)}
              className="cursor-pointer rounded-2xl border border-[#E7EAF2] bg-[#F5F7FB]/50 p-4 transition-all brand-border-hover hover:bg-white dark:border-[#1D2642] dark:bg-[#080C18]/60 dark:hover:bg-[#0F1526]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#151A2D] dark:text-white">
                  {toPersianDigits(index + 1)}. {tool.title}
                </span>
                <span className="font-mono text-[10px] text-[#6366F1]" dir="ltr">
                  {tool.route}
                </span>
              </div>
              <p className="mt-1.5 text-xs font-medium text-[#18B6A4]">{tool.summary}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#667085] dark:text-slate-400">
                {tool.steps}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Section 4: Roles Matrix */}
      <Card padding="none">
        <div className="border-b border-[#E7EAF2] px-5 py-4 dark:border-[#1D2642]">
          <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
            ماتریس نقش‌ها و سطوح دسترسی آزمایشی (۷ نقش)
          </h3>
          <p className="mt-0.5 text-xs text-[#667085] dark:text-slate-400">
            حساب‌های نمونه در صفحه ورود: <span className="font-mono" dir="ltr">b.pouria</span> (مدیرعامل)،{' '}
            <span className="font-mono" dir="ltr">f.shariati</span> (معاون فنی) و{' '}
            <span className="font-mono" dir="ltr">n.farhadi</span> (حسابدار)
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-right text-xs">
            <thead>
              <tr className="border-b border-[#E7EAF2] bg-[#F5F7FB]/80 text-[#667085] dark:border-[#1D2642] dark:bg-[#080C18]/70 dark:text-slate-400">
                <th className="px-4 py-3 font-semibold">نقش</th>
                <th className="px-4 py-3 font-semibold">توضیحات</th>
                <th className="px-4 py-3 font-semibold">تأیید نهایی</th>
                <th className="px-4 py-3 font-semibold">ویرایش</th>
                <th className="px-4 py-3 font-semibold">مالی</th>
                <th className="px-4 py-3 font-semibold">مدیریت کاربران</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF2] dark:divide-[#1D2642]">
              {ROLE_DEFINITIONS.map((role) => (
                <tr key={role.id} className="hover:bg-[#F5F7FB]/60 dark:hover:bg-[#171F38]/40">
                  <td className="px-4 py-3 font-bold text-[#151A2D] dark:text-white whitespace-nowrap">{role.title}</td>
                  <td className="px-4 py-3 text-[#667085] dark:text-slate-400">{role.description}</td>
                  <td className="px-4 py-3 font-semibold">
                    <span className={role.canApprove ? 'text-[#34C99A]' : 'text-[#F26B6B]'}>
                      {role.canApprove ? 'دارد' : 'ندارد'}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    <span className={role.canEdit ? 'text-[#34C99A]' : 'text-[#F26B6B]'}>
                      {role.canEdit ? 'دارد' : 'ندارد'}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    <span className={role.canViewFinance ? 'text-[#34C99A]' : 'text-[#F26B6B]'}>
                      {role.canViewFinance ? 'دارد' : 'ندارد'}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    <span className={role.canManageUsers ? 'text-[#34C99A]' : 'text-[#F26B6B]'}>
                      {role.canManageUsers ? 'دارد' : 'ندارد'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
