import {showQuickStart} from '../../quickStart';
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpLeft,
  BookOpen,
  Bot,
  Briefcase,
  Calendar,
  Check,
  Clock,
  Compass,
  Cpu,
  FolderKanban,
  Landmark,
  Scale,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { MONTHLY_CASHFLOW_DATA } from '../data/mockData';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusLabel } from '../components/ui/StatusLabel';
import { CustomChartTooltip, formatPersianTick } from '../components/charts/ChartTooltip';
import { DeputyKey } from '../types';
import { formatCurrency, formatPercent, toPersianDigits } from '../utils/format';

const DEPUTY_ICONS: Record<DeputyKey, React.FC<{ className?: string }>> = {
  technical: Compass,
  legal: Scale,
  technology: Cpu,
  commercial: Briefcase,
  finance: Landmark,
};

const DEPUTY_ICON_BG: Record<DeputyKey, string> = {
  technical: 'bg-[#6366F1]/12 text-[#4F46E5] dark:bg-[#6366F1]/20 dark:text-[#A5B4FC]',
  legal: 'bg-[#8B5CF6]/12 text-[#7C3AED] dark:bg-[#8B5CF6]/20 dark:text-[#C4B5FD]',
  technology: 'bg-[#18B6A4]/12 text-[#0F9686] dark:bg-[#18B6A4]/20 dark:text-[#2DD4BF]',
  commercial: 'bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300',
  finance: 'bg-[#34C99A]/12 text-[#1E9E75] dark:bg-[#34C99A]/20 dark:text-[#34C99A]',
};

const RadialGauge: React.FC<{ value: number; size?: number; strokeWidth?: number; label?: string }> = ({
  value,
  size = 96,
  strokeWidth = 8,
  label,
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-white/10 dark:text-white/10"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="url(#gaugeGradient)"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
        <defs>
          <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" style={{ stopColor: 'var(--accent-secondary)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--accent-primary)' }} />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-extrabold text-white tabular-nums leading-none">
          {formatPercent(value)}
        </span>
        {label && <span className="mt-1 text-[10px] text-slate-300">{label}</span>}
      </div>
    </div>
  );
};

export const CEODashboardPage: React.FC = () => {
  const {
    deputies,
    projects,
    requests,
    meetings,
    notifications,
    activities,
    contracts,
    accountingEntries,
    settings,
    isCustomSetup,
    theme,
    handleRequestAction,
    openAssistantWithPrompt,
    openHelpModal,
    currentRoleDef,
  } = useApp();

  const navigate = useNavigate();
  const [cashflowRange, setCashflowRange] = useState<'9m' | '6m' | '3m'>('9m');
  const [cashflowMode, setCashflowMode] = useState<'flow' | 'cash'>('flow');
  const [welcomeDismissed, setWelcomeDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('samanyar_welcome_dismissed_v1') === '1';
    } catch {
      return false;
    }
  });

  const dismissWelcome = () => {
    setWelcomeDismissed(true);
    try {
      localStorage.setItem('samanyar_welcome_dismissed_v1', '1');
    } catch {
      // ignore
    }
  };

  const avgHealth = Math.round(
    deputies.reduce((sum, d) => sum + d.health, 0) / Math.max(1, deputies.length)
  );
  const activeProjects = projects.filter((p) => p.status !== 'تکمیل‌شده');
  const pendingRequests = requests.filter((r) => r.status === 'در انتظار تأیید');
  const urgentRequests = pendingRequests.slice(0, 4);
  const strategicProjects = projects.filter((p) => p.isStrategic);
  const todayMeetings = meetings.filter((m) => m.status === 'امروز');
  const allResolutionsThisWeek = meetings.flatMap((m) => m.resolutions);
  const criticalRisksCount =
    projects.flatMap((p) => p.risks).filter((r) => r.severity === 'بحرانی').length +
    contracts.filter((c) => c.expiryDaysLeft <= 15).length;

  const cashflowSeries = useMemo(() => {
    if (isCustomSetup) {
      const liveNet = accountingEntries.reduce((sum, e) => sum + (e.credit - e.debit), 0);
      const base = MONTHLY_CASHFLOW_DATA.map((item, idx) => ({
        ...item,
        income: idx === MONTHLY_CASHFLOW_DATA.length - 1 ? Math.max(0, liveNet) : 0,
        expense: 0,
        cash: idx === MONTHLY_CASHFLOW_DATA.length - 1 ? Math.max(0, liveNet) : 0,
      }));
      if (cashflowRange === '3m') return base.slice(-3);
      if (cashflowRange === '6m') return base.slice(-6);
      return base;
    }
    const extraNet = accountingEntries
      .slice(0, Math.max(0, accountingEntries.length - 6))
      .reduce((sum, e) => sum + (e.credit - e.debit), 0);
    const enriched = MONTHLY_CASHFLOW_DATA.map((item, idx) =>
      idx === MONTHLY_CASHFLOW_DATA.length - 1 && extraNet !== 0
        ? { ...item, cash: Math.max(0, item.cash + extraNet) }
        : item
    );
    if (cashflowRange === '3m') return enriched.slice(-3);
    if (cashflowRange === '6m') return enriched.slice(-6);
    return enriched;
  }, [cashflowRange, accountingEntries, isCustomSetup]);

  const deputyChartData = deputies.map((d) => ({
    name: d.title.replace('معاونت ', ''),
    route: d.route,
    سلامت: d.health,
    بهره‌وری: d.budgetUtilization,
  }));

  const topPending = pendingRequests[0];
  const expiringContract = [...contracts]
    .filter((c) => c.expiryDaysLeft <= 30)
    .sort((a, b) => a.expiryDaysLeft - b.expiryDaysLeft)[0];
  const delayedProject = projects.find((p) => p.status === 'عقب‌افتاده') || projects[0];

  const assistantSuggestions = useMemo(() => {
    if (!isCustomSetup && contracts.length > 0 && projects.length > 0) {
      return [
        {
          title: `پایش ریسک پروژه «${delayedProject?.title || 'اصلی سازمان'}»`,
          detail: delayedProject?.risks[0]?.title
            ? `${delayedProject.risks[0].title} — پیشنهاد بازنگری برنامه هفتگی.`
            : 'بررسی پیشرفت فیزیکی و تأمین پیش‌دستانه اقلام کلیدی پروژه.',
          prompt: 'شناسایی پروژه‌های پرریسک',
        },
        {
          title: expiringContract
            ? `تمدید فوری «${expiringContract.title}»`
            : 'مرور قراردادهای فعال سازمان',
          detail: expiringContract
            ? `مهلت ${toPersianDigits(expiringContract.expiryDaysLeft)} روز باقی‌مانده · مبلغ ${formatCurrency(expiringContract.amount, settings.currencyUnit)}.`
            : 'پایش تعهدات حقوقی و سررسیدهای آتی قراردادها.',
          prompt: 'خلاصه وضعیت قراردادهای نزدیک به انقضا',
        },
        {
          title: 'تحلیل نقدینگی و جریان مالی ماهانه',
          detail: 'جمع‌بندی نسبت درآمد به هزینه و پیشنهاد بهینه‌سازی نقدینگی سازمان.',
          prompt: 'تحلیل هزینه و جریان نقدی',
        },
      ];
    }
    return [
      {
        title: topPending ? `تعیین تکلیف «${topPending.title}»` : 'ثبت نخستین درخواست در کارتابل',
        detail: topPending
          ? `درخواست از ${topPending.unit} با اولویت ${topPending.priority} منتظر تصمیم است.`
          : 'برای راه‌اندازی جریان تأیید، درخواست‌ها را از بخش کارتابل ثبت کنید.',
        prompt: 'پیشنهاد اقدام بعدی برای مدیرعامل',
      },
      {
        title: delayedProject ? `بازبینی «${delayedProject.title}»` : 'تعریف نخستین پروژه کلان',
        detail: delayedProject
          ? `پیشرفت فعلی ${formatPercent(delayedProject.progress)} با وضعیت ${delayedProject.status}.`
          : 'پروژه‌ها و وظایف اجرایی را در بخش پروژه‌ها تعریف نمایید.',
        prompt: 'شناسایی پروژه‌های پرریسک',
      },
      {
        title: expiringContract ? `پیگیری «${expiringContract.title}»` : 'گزارش مدیریتی وضعیت امروز',
        detail: expiringContract
          ? `فقط ${toPersianDigits(expiringContract.expiryDaysLeft)} روز تا انقضا باقی مانده است.`
          : `تولید خلاصه اجرایی وضعیت «${settings.organizationName}».`,
        prompt: 'خلاصه وضعیت امروز سازمان',
      },
    ];
  }, [isCustomSetup, contracts, projects, delayedProject, expiringContract, topPending, settings.currencyUnit, settings.organizationName]);

  const kpiCards = [
    {
      label: 'سلامت کلی سازمان',
      value: formatPercent(avgHealth),
      sub: isCustomSetup ? `سال مالی ${settings.fiscalYear}` : '+۳.۲٪ نسبت به ماه گذشته',
      subTone: 'text-[#1E9E75] dark:text-[#34C99A]',
      Icon: TrendingUp,
      iconBg: 'bg-[#34C99A]/12 text-[#1E9E75] dark:text-[#34C99A]',
      onClick: undefined,
    },
    {
      label: 'پروژه‌های فعال',
      value: `${toPersianDigits(activeProjects.length)} پروژه`,
      sub: `${toPersianDigits(strategicProjects.length)} پروژه راهبردی کلان`,
      subTone: 'text-[#667085] dark:text-slate-400',
      Icon: FolderKanban,
      iconBg: 'brand-soft',
      onClick: () => navigate('/projects'),
    },
    {
      label: 'منتظر تصمیم شما',
      value: `${toPersianDigits(pendingRequests.length)} مورد`,
      sub: `${toPersianDigits(pendingRequests.filter((r) => r.priority === 'فوری').length)} درخواست فوری`,
      subTone: 'text-[#D64545] dark:text-[#F26B6B]',
      Icon: Clock,
      iconBg: 'bg-[#8B5CF6]/12 text-[#7C3AED] dark:bg-[#8B5CF6]/20 dark:text-[#C4B5FD]',
      onClick: () => navigate('/inbox'),
    },
    {
      label: 'جریان نقدی خالص',
      value: formatCurrency(
        isCustomSetup
          ? accountingEntries.reduce((sum, e) => sum + (e.credit - e.debit), 0)
          : 27200,
        settings.currencyUnit
      ),
      sub: isCustomSetup ? `سال مالی ${settings.fiscalYear}` : 'مازاد عملیاتی آذرماه',
      subTone: 'text-[#1E9E75] dark:text-[#34C99A]',
      Icon: Wallet,
      iconBg: 'bg-[#18B6A4]/12 text-[#0F9686] dark:text-[#2DD4BF]',
      onClick: () => navigate('/deputies/finance/dashboard'),
    },
    {
      label: 'ریسک‌های مهم',
      value: `${toPersianDigits(criticalRisksCount)} هشدار`,
      sub: criticalRisksCount > 0 ? 'تأمین مصالح و ضمانت‌نامه' : 'بدون هشدار بحرانی فعال',
      subTone: 'text-[#667085] dark:text-slate-400',
      Icon: ShieldAlert,
      iconBg: 'bg-[#F26B6B]/12 text-[#D64545] dark:text-[#F26B6B]',
      onClick: () => navigate('/deputies/legal/contracts'),
    },
    {
      label: 'مصوبات این هفته',
      value: `${toPersianDigits(allResolutionsThisWeek.length)} مصوبه`,
      sub: `${toPersianDigits(allResolutionsThisWeek.filter((r) => r.overdue).length)} مورد نیازمند پیگیری`,
      subTone: 'text-amber-600 dark:text-amber-400',
      Icon: Calendar,
      iconBg: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
      onClick: () => navigate('/meetings'),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={
          isCustomSetup
            ? `نمای راهبردی مدیرعامل · ${settings.organizationName} · سال مالی ${settings.fiscalYear}`
            : 'نمای راهبردی مدیرعامل · پنج‌شنبه ۲۰ آذر ۱۴۰۴'
        }
        title="مرکز فرماندهی مدیرعامل"
        subtitle="تصویر یکپارچه عملکرد سازمان و تصمیم‌های کلیدی"
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/inbox')}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2 text-xs font-semibold text-[#151A2D] transition-colors hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-100 dark:hover:bg-[#171E38]"
            >
              <span>کارتابل تصمیم ({toPersianDigits(pendingRequests.length)})</span>
            </button>
            <button
              type="button"
              onClick={() => openAssistantWithPrompt('خلاصه وضعیت امروز سازمان')}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold brand-btn"
            >
              <Bot className="h-4 w-4" />
              <span>تحلیل هوشمند امروز</span>
            </button>
          </>
        }
      />

      {/* Slim Quick-Start Orientation Bar */}
      {showQuickStart && !welcomeDismissed && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7EAF2] bg-white/80 px-4 py-2.5 text-xs backdrop-blur-xs dark:border-[#1D2642] dark:bg-[#0F1526]/80">
          <div className="flex min-w-0 items-center gap-2 text-[#151A2D] dark:text-slate-200">
            <Sparkles className="h-4 w-4 shrink-0 brand-text" />
            <span className="font-semibold">راهنمای شروع سریع:</span>
            <span className="truncate text-[#667085] dark:text-slate-400">
              با <span className="font-mono text-[#151A2D] dark:text-slate-200" dir="ltr">Ctrl+K</span> بین بخش‌ها بپرید یا تور ۵ مرحله‌ای سامانه را ببینید.
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => openHelpModal('tour')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold brand-soft transition-opacity hover:opacity-85"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>تور آشنایی</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/guide')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E7EAF2] bg-[#F5F7FB] px-2.5 py-1 text-[11px] font-medium text-[#151A2D] transition-colors brand-border-hover dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-200"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#18B6A4]" />
              <span>راهنما و PDF</span>
            </button>
            <button
              type="button"
              onClick={dismissWelcome}
              aria-label="بستن راهنمای شروع سریع"
              className="rounded-lg p-1 text-[#667085] transition-colors hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:text-slate-400 dark:hover:bg-[#171F38] dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Executive Briefing Hero Card */}
      <div
        className="relative overflow-hidden rounded-2xl border border-[#1D2642] bg-[#0B1020] p-6 text-white shadow-[0_14px_34px_-18px_rgba(11,16,32,0.75)]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 12% 18%, rgba(var(--accent-primary-rgb), 0.28), transparent 44%), radial-gradient(circle at 86% 88%, rgba(24, 182, 164, 0.16), transparent 42%)',
        }}
      >
        {/* Subtle geometric accent */}
        <svg
          className="pointer-events-none absolute left-0 top-0 h-full w-80 opacity-20"
          viewBox="0 0 320 180"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="60" cy="40" r="110" stroke="var(--accent-primary)" strokeWidth="1" />
          <circle cx="60" cy="40" r="72" stroke="var(--accent-secondary)" strokeWidth="1" />
        </svg>

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="shrink-0">
              <RadialGauge value={avgHealth} size={102} strokeWidth={8} label="سلامت کل" />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#18B6A4]">
                <Bot className="h-4 w-4" />
                <span>خلاصه هوشمند وضعیت امروز سازمان</span>
              </div>
              <p className="max-w-3xl text-sm leading-relaxed text-slate-200">
                وضعیت کلی «{settings.organizationName}» با شاخص سلامت{' '}
                <span className="font-bold text-white tabular-nums">{formatPercent(avgHealth)}</span>{' '}
                در مدار رشد پایدار است. امروز{' '}
                <span className="font-bold text-white tabular-nums">
                  {toPersianDigits(pendingRequests.length)}
                </span>{' '}
                درخواست منتظر تصمیم نهایی و{' '}
                <span className="font-bold text-white tabular-nums">
                  {toPersianDigits(todayMeetings.length)}
                </span>{' '}
                نشست راهبردی در دستور کار قرار دارد.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-300">
                <span>
                  اولویت نخست:{' '}
                  {topPending
                    ? topPending.title
                    : isCustomSetup
                      ? 'ثبت درخواست‌ها و وظایف جاری'
                      : 'صورت‌وضعیت فاز ۲ مجتمع ارگ'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {expiringContract
                    ? `تمدید «${expiringContract.title}» (${toPersianDigits(expiringContract.expiryDaysLeft)} روز)`
                    : isCustomSetup
                      ? `پروژه‌های فعال: ${toPersianDigits(activeProjects.length)} مورد`
                      : 'تمدید ضمانت‌نامه قرارداد تأسیسات'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openAssistantWithPrompt('پیشنهاد اقدام بعدی برای مدیرعامل')}
              className="whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              پیشنهاد اقدام بعدی
            </button>
          </div>
        </div>
      </div>

      {/* 6 Executive KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpiCards.map((kpi) => {
          const Icon = kpi.Icon;
          return (
            <Card key={kpi.label} padding="sm" onClick={kpi.onClick}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#667085] dark:text-slate-400">
                  {kpi.label}
                </span>
                <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${kpi.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {kpi.value}
              </div>
              <div className={`mt-1 text-[11px] font-medium ${kpi.subTone}`}>{kpi.sub}</div>
            </Card>
          );
        })}
      </div>

      {/* 5 Core Deputies Section */}
      <section className="space-y-3.5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[#151A2D] dark:text-white">
              وضعیت پنج معاونت تخصصی سازمان
            </h2>
            <p className="text-xs text-[#667085] dark:text-slate-400">
              پایش لحظه‌ای سلامت، بار کاری، درخواست‌های باز و هشدار کلیدی هر معاونت
            </p>
          </div>
          <span className="text-[11px] font-medium text-[#667085] dark:text-slate-400">
            کلیک روی هر کارت برای ورود مستقیم به داشبورد معاونت
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {deputies.map((dep) => {
            const sparkData = dep.trend.map((v, i) => ({ idx: i, val: v }));
            const DepIcon = DEPUTY_ICONS[dep.key];
            return (
              <Card key={dep.key} className="flex flex-col justify-between gap-4">
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${DEPUTY_ICON_BG[dep.key]}`}
                      >
                        <DepIcon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-[#151A2D] dark:text-white">
                          {dep.title}
                        </h3>
                        <p className="truncate text-[11px] text-[#667085] dark:text-slate-400">
                          {dep.headName}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-left">
                      <span className="text-base font-extrabold brand-text tabular-nums">
                        {formatPercent(dep.health)}
                      </span>
                    </div>
                  </div>

                  {/* Health Progress */}
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F5F7FB] dark:bg-[#080C18]">
                    <div
                      className="h-full rounded-full brand-gradient"
                      style={{ width: `${dep.health}%` }}
                    />
                  </div>

                  {/* 3 core metrics */}
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F5F7FB] py-2.5 text-center dark:bg-[#080C18]">
                    <div>
                      <div className="text-sm font-bold text-[#151A2D] dark:text-slate-100 tabular-nums">
                        {toPersianDigits(dep.openTasks)}
                      </div>
                      <div className="text-[10px] text-[#667085] dark:text-slate-400">وظیفه باز</div>
                    </div>
                    <div className="border-x border-[#E7EAF2] dark:border-[#1D2642]">
                      <div className="text-sm font-bold text-[#151A2D] dark:text-slate-100 tabular-nums">
                        {toPersianDigits(dep.pendingApprovals)}
                      </div>
                      <div className="text-[10px] text-[#667085] dark:text-slate-400">منتظر تأیید</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#151A2D] dark:text-slate-100 tabular-nums">
                        {toPersianDigits(dep.activeProjects)}
                      </div>
                      <div className="text-[10px] text-[#667085] dark:text-slate-400">پروژه فعال</div>
                    </div>
                  </div>

                  {/* Mini Sparkline */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#18B6A4]">
                      {dep.trendDelta}
                    </span>
                    <div className="h-8 w-20 min-w-[72px]">
                      <ResponsiveContainer width="100%" height="100%" minWidth={72} minHeight={28}>
                        <AreaChart data={sparkData}>
                          <Tooltip content={<CustomChartTooltip valueType="percent" />} />
                          <Area
                            type="monotone"
                            dataKey="val"
                            name="روند سلامت"
                            stroke="#6366F1"
                            strokeWidth={2}
                            fill="#6366F1"
                            fillOpacity={0.16}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Key Alert */}
                  <div className="flex items-start gap-2 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/50 p-2.5 text-[11px] leading-relaxed text-[#667085] dark:border-[#1D2642] dark:bg-[#080C18]/70 dark:text-slate-300">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <span className="line-clamp-2">{dep.topAlert}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate(dep.route)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B1020] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary)] dark:bg-[#171E38] dark:hover:bg-[var(--accent-primary)]"
                >
                  <span>ورود به معاونت</span>
                  <ArrowUpLeft className="h-3.5 w-3.5" />
                </button>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                روند جریان نقدی و درآمد و هزینه (۱۴۰۴)
              </h3>
              <p className="text-xs text-[#667085] dark:text-slate-400">
                مقایسه ماهانه درآمد، هزینه و مانده نقدی (میلیون {settings.currencyUnit})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-0.5 text-[11px] dark:border-[#1D2642] dark:bg-[#080C18]">
                {(
                  [
                    { id: 'flow', label: 'درآمد و هزینه' },
                    { id: 'cash', label: 'موجودی نقد' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setCashflowMode(m.id)}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      cashflowMode === m.id
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="inline-flex rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-0.5 text-[11px] dark:border-[#1D2642] dark:bg-[#080C18]">
                {(
                  [
                    { id: '9m', label: '۹ ماهه' },
                    { id: '6m', label: '۶ ماهه' },
                    { id: '3m', label: 'پاییز' },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setCashflowRange(r.id)}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      cashflowRange === r.id
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[#171F38] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="mb-3 flex items-center gap-4 text-[11px] text-[#667085] dark:text-slate-400">
            {cashflowMode === 'flow' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#6366F1]" />
                  درآمد ماهانه
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#18B6A4]" />
                  هزینه ماهانه
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#18B6A4]" />
                مانده نقدی پایان ماه
              </span>
            )}
          </div>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minHeight={240}>
              <AreaChart data={cashflowSeries}>
                <defs>
                  <linearGradient id="ceoIncome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="ceoExpense" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#18B6A4" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#18B6A4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                  tickFormatter={(v) => formatPersianTick(v)}
                />
                <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                {cashflowMode === 'flow' ? (
                  <>
                    <Area
                      type="monotone"
                      dataKey="income"
                      name="درآمد"
                      stroke="#6366F1"
                      strokeWidth={2.2}
                      fill="url(#ceoIncome)"
                    />
                    <Area
                      type="monotone"
                      dataKey="expense"
                      name="هزینه"
                      stroke="#18B6A4"
                      strokeWidth={2.2}
                      fill="url(#ceoExpense)"
                    />
                  </>
                ) : (
                  <Area
                    type="monotone"
                    dataKey="cash"
                    name="موجودی نقد"
                    stroke="#18B6A4"
                    strokeWidth={2.4}
                    fill="url(#ceoExpense)"
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                مقایسه سلامت و جذب بودجه معاونت‌ها
              </h3>
              <p className="text-xs text-[#667085] dark:text-slate-400">
                برای ورود به داشبورد هر معاونت روی ستون آن کلیک کنید
              </p>
            </div>
          </div>
          <div className="mb-3 flex items-center gap-4 text-[11px] text-[#667085] dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#6366F1]" />
              شاخص سلامت
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#8B5CF6]" />
              جذب بودجه
            </span>
          </div>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minHeight={240}>
              <BarChart
                data={deputyChartData}
                onClick={(state) => {
                  const label = state?.activeLabel;
                  const target = deputyChartData.find((d) => d.name === label);
                  if (target) navigate(target.route);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                  domain={[0, 100]}
                  tickFormatter={(v) => formatPersianTick(v, '٪')}
                />
                <Tooltip content={<CustomChartTooltip valueType="percent" />} />
                <Bar dataKey="سلامت" fill="#6366F1" radius={[6, 6, 0, 0]} className="cursor-pointer" />
                <Bar dataKey="بهره‌وری" fill="#8B5CF6" radius={[6, 6, 0, 0]} className="cursor-pointer" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Urgent Requests + Strategic Projects */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                درخواست‌های فوری مدیرعامل
              </h3>
              <p className="text-xs text-[#667085] dark:text-slate-400">
                تصمیم‌گیری سریع روی درخواست‌های کلیدی منتظر امضا
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/inbox')}
              className="shrink-0 whitespace-nowrap text-xs font-semibold brand-text hover:underline"
            >
              همه درخواست‌ها
            </button>
          </div>

          {urgentRequests.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#667085] dark:text-slate-400">
              درخواست فوری منتظر تصمیمی در کارتابل باقی نمانده است.
            </div>
          ) : (
            <div className="divide-y divide-[#E7EAF2] dark:divide-[#1D2642]">
              {urgentRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                      <span className="font-mono">{req.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{req.type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{req.unit}</span>
                      <span aria-hidden="true">·</span>
                      <StatusLabel label={req.priority} />
                    </div>
                    <p className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                      {req.title}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                      <span>ثبت‌کننده: {req.requester}</span>
                      {req.amount && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-bold brand-text tabular-nums">
                            {formatCurrency(req.amount, settings.currencyUnit)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {currentRoleDef.canApprove && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRequestAction(req.id, 'تأییدشده', 'تأیید سریع مدیرعامل')}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#34C99A]/15 px-3 py-1.5 text-xs font-semibold text-[#1E9E75] transition-colors hover:bg-[#34C99A]/25 dark:text-[#34C99A]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>تأیید</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequestAction(req.id, 'ردشده', 'رد درخواست توسط مدیرعامل')}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#F26B6B]/15 px-3 py-1.5 text-xs font-semibold text-[#D64545] transition-colors hover:bg-[#F26B6B]/25 dark:text-[#F26B6B]"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>رد</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate('/inbox')}
                      className="rounded-xl border border-[#E7EAF2] px-3 py-1.5 text-xs font-medium text-[#667085] transition-colors hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:text-slate-300 dark:hover:bg-[#171E38]"
                    >
                      جزئیات
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                پیشرفت پروژه‌های راهبردی
              </h3>
              <p className="text-xs text-[#667085] dark:text-slate-400">
                پروژه‌های اولویت‌دار مصوب هیئت‌مدیره
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="shrink-0 whitespace-nowrap text-xs font-semibold brand-text hover:underline"
            >
              همه پروژه‌ها
            </button>
          </div>

          {strategicProjects.length === 0 ? (
            <div className="rounded-xl bg-[#F5F7FB] py-10 text-center text-xs text-[#667085] dark:bg-[#080C18] dark:text-slate-400">
              هنوز پروژه راهبردی ثبت نشده است.
            </div>
          ) : (
            <div className="space-y-3">
              {strategicProjects.map((prj) => (
                <div
                  key={prj.id}
                  onClick={() => navigate(`/projects/${prj.id}`)}
                  className="cursor-pointer rounded-xl border border-[#E7EAF2] p-3.5 transition-all brand-border-hover hover:bg-[#F5F7FB]/50 dark:border-[#1D2642] dark:hover:bg-[#080C18]/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[#151A2D] dark:text-slate-100">
                        {prj.title}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                        <span>{prj.deputyTitle}</span>
                        <span aria-hidden="true">·</span>
                        <span>{prj.manager}</span>
                      </div>
                    </div>
                    <StatusLabel label={prj.status} />
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F5F7FB] dark:bg-[#080C18]">
                      <div
                        className={`h-full rounded-full ${
                          prj.status === 'عقب‌افتاده'
                            ? 'bg-[#F26B6B]'
                            : 'brand-gradient'
                        }`}
                        style={{ width: `${prj.progress}%` }}
                      />
                    </div>
                    <span className="text-xs font-extrabold text-[#151A2D] dark:text-slate-100 tabular-nums">
                      {formatPercent(prj.progress)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom 4-block row */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">جلسات امروز</h3>
            <button
              type="button"
              onClick={() => navigate('/meetings')}
              className="text-xs font-semibold brand-text hover:underline"
            >
              تقویم
            </button>
          </div>
          {todayMeetings.length === 0 ? (
            <div className="rounded-xl bg-[#F5F7FB] py-6 text-center text-xs text-[#667085] dark:bg-[#080C18] dark:text-slate-400">
              جلسه‌ای برای امروز ثبت نشده است.
            </div>
          ) : (
            <div className="space-y-2.5">
              {todayMeetings.map((mtg) => (
                <div
                  key={mtg.id}
                  onClick={() => navigate('/meetings')}
                  className="cursor-pointer rounded-xl bg-[#F5F7FB] p-3 transition-colors hover:bg-slate-100 dark:bg-[#080C18] dark:hover:bg-[#171E38]"
                >
                  <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                    {mtg.title}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                    <span className="font-medium brand-text tabular-nums">
                      {mtg.time}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{mtg.location}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">هشدارهای مهم</h3>
            <span className="text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
              {toPersianDigits(notifications.filter((n) => !n.read).length)} جدید
            </span>
          </div>
          {notifications.length === 0 ? (
            <div className="rounded-xl bg-[#F5F7FB] py-6 text-center text-xs text-[#667085] dark:bg-[#080C18] dark:text-slate-400">
              هشدار فعالی وجود ندارد.
            </div>
          ) : (
            <div className="space-y-2.5">
              {notifications.slice(0, 3).map((n) => (
                <div
                  key={n.id}
                  onClick={() => navigate(n.route)}
                  className="cursor-pointer rounded-xl border border-[#E7EAF2] p-2.5 transition-colors brand-border-hover dark:border-[#1D2642]"
                >
                  <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                    {n.title}
                  </div>
                  <div className="mt-1 line-clamp-2 text-[11px] text-[#667085] dark:text-slate-400">
                    {n.detail}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
              پیشنهادهای دستیار هوشمند
            </h3>
            <Bot className="h-4 w-4 brand-text" />
          </div>
          <div className="space-y-2.5">
            {assistantSuggestions.map((sug, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => openAssistantWithPrompt(sug.prompt)}
                className="w-full rounded-xl p-2.5 text-right brand-soft transition-opacity hover:opacity-85"
              >
                <div className="text-xs font-semibold">
                  {sug.title}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#667085] dark:text-slate-300">
                  {sug.detail}
                </p>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
              آخرین فعالیت‌های سازمان
            </h3>
          </div>
          {activities.length === 0 ? (
            <div className="rounded-xl bg-[#F5F7FB] py-6 text-center text-xs text-[#667085] dark:bg-[#080C18] dark:text-slate-400">
              هنوز فعالیتی ثبت نشده است.
            </div>
          ) : (
            <div className="space-y-3">
              {activities.slice(0, 4).map((act) => (
                <div
                  key={act.id}
                  className="border-b border-[#E7EAF2] pb-2.5 last:border-0 last:pb-0 dark:border-[#1D2642]"
                >
                  <div className="text-xs text-[#151A2D] dark:text-slate-100">
                    <span className="font-semibold">{act.actor}</span> {act.action}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                    <span>{act.target}</span>
                    <span aria-hidden="true">·</span>
                    <span>{act.time}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
