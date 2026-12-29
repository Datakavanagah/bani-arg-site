import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Download,
  FileSpreadsheet,
  Printer,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusLabel } from '../components/ui/StatusLabel';
import { CustomChartTooltip, formatPersianTick } from '../components/charts/ChartTooltip';
import { downloadCsv, formatCurrency, formatPercent, toPersianDigits } from '../utils/format';

const REPORT_TYPES = [
  { id: 'deputies', label: 'عملکرد معاونت‌ها' },
  { id: 'projects', label: 'وضعیت پروژه‌ها' },
  { id: 'finance', label: 'گزارش مالی' },
  { id: 'contracts', label: 'گزارش قراردادها' },
  { id: 'hr', label: 'گزارش منابع انسانی' },
  { id: 'requests', label: 'گزارش درخواست‌ها' },
  { id: 'resolutions', label: 'گزارش مصوبات' },
  { id: 'activity', label: 'فعالیت کاربران' },
  { id: 'audit', label: 'گزارش حسابرسی' },
] as const;

type ReportTypeId = (typeof REPORT_TYPES)[number]['id'];

export const ReportsPage: React.FC = () => {
  const {
    deputies,
    projects,
    contracts,
    personnel,
    requests,
    meetings,
    activities,
    auditLogs,
    accountingEntries,
    settings,
    theme,
    showToast,
  } = useApp();

  const [reportType, setReportType] = useState<ReportTypeId>('deputies');
  const [timeRange, setTimeRange] = useState('پاییز ۱۴۰۴');
  const [deputyFilter, setDeputyFilter] = useState('همه');
  const [statusFilter, setStatusFilter] = useState('همه');
  const [customTitle, setCustomTitle] = useState('گزارش ترکیبی عملکرد سه‌ماهه');
  const [includeCharts, setIncludeCharts] = useState(true);

  const filteredDeputies = useMemo(
    () => deputies.filter((d) => deputyFilter === 'همه' || d.title === deputyFilter),
    [deputies, deputyFilter]
  );

  const filteredProjects = useMemo(
    () =>
      projects
        .filter((p) => deputyFilter === 'همه' || p.deputyTitle === deputyFilter)
        .filter((p) => statusFilter === 'همه' || p.status === statusFilter),
    [projects, deputyFilter, statusFilter]
  );

  const filteredRequests = useMemo(
    () =>
      requests.filter((r) => {
        if (deputyFilter === 'همه') return true;
        const deputyMap: Record<string, string> = {
          'معاونت فنی': 'technical',
          'معاونت حقوقی': 'legal',
          'معاونت فناوری': 'technology',
          'معاونت بازرگانی': 'commercial',
          'معاونت اداری و مالی': 'finance',
        };
        return r.deputyKey === deputyMap[deputyFilter];
      }),
    [requests, deputyFilter]
  );

  const filteredResolutions = useMemo(
    () =>
      meetings
        .flatMap((m) => m.resolutions)
        .filter((res) => deputyFilter === 'همه' || res.deputy === deputyFilter)
        .filter((res) => statusFilter === 'همه' || res.status === statusFilter),
    [meetings, deputyFilter, statusFilter]
  );

  const filteredActivities = useMemo(
    () => activities.filter((act) => deputyFilter === 'همه' || act.deputy === deputyFilter),
    [activities, deputyFilter]
  );

  const tableHeaders = useMemo<[string, string, string, string, string]>(() => {
    switch (reportType) {
      case 'deputies':
        return ['معاونت', 'مسئول معاونت', 'سلامت سازمانی', 'پروژه‌ها و وظایف', 'روند عملکرد'];
      case 'projects':
        return ['کد پروژه', 'عنوان پروژه', 'معاونت متولی', 'درصد پیشرفت', 'وضعیت اجرا'];
      case 'finance':
        return ['شماره سند', 'عنوان حساب', 'تاریخ ثبت', 'مبلغ آرتیکل', 'وضعیت سند'];
      case 'contracts':
        return ['کد قرارداد', 'عنوان قرارداد', 'طرف قرارداد', 'مبلغ کل', 'وضعیت بررسی'];
      case 'hr':
        return ['کد پرسنلی', 'نام و نام خانوادگی', 'واحد سازمانی', 'حقوق مبنا', 'وضعیت'];
      case 'requests':
        return ['کد درخواست', 'عنوان درخواست', 'نوع درخواست', 'واحد متقاضی', 'وضعیت کارتابل'];
      case 'resolutions':
        return ['کد مصوبه', 'عنوان مصوبه', 'مسئول پیگیری', 'درصد پیشرفت', 'وضعیت مصوبه'];
      case 'activity':
        return ['معاونت', 'انجام‌دهنده', 'شرح اقدام', 'موضوع هدف', 'زمان ثبت'];
      case 'audit':
        return ['کاربر', 'شرح رویداد', 'ماژول سامانه', 'آی‌پی', 'زمان ثبت'];
    }
  }, [reportType]);

  const reportRows = useMemo(() => {
    switch (reportType) {
      case 'deputies':
        return filteredDeputies.map((d) => ({
          col1: d.title,
          col2: d.headName,
          col3: formatPercent(d.health),
          col4: `${toPersianDigits(d.activeProjects)} پروژه / ${toPersianDigits(d.openTasks)} وظیفه`,
          col5: d.trendDelta,
        }));
      case 'projects':
        return filteredProjects.map((p) => ({
          col1: p.code,
          col2: p.title,
          col3: p.deputyTitle,
          col4: formatPercent(p.progress),
          col5: p.status,
        }));
      case 'finance':
        return accountingEntries.map((a) => ({
          col1: a.docNumber,
          col2: a.accountTitle,
          col3: a.date,
          col4: formatCurrency(a.debit || a.credit, settings.currencyUnit),
          col5: a.status,
        }));
      case 'contracts':
        return contracts.map((c) => ({
          col1: c.code,
          col2: c.title,
          col3: c.party,
          col4: formatCurrency(c.amount, settings.currencyUnit),
          col5: c.reviewStatus,
        }));
      case 'hr':
        return personnel.map((p) => ({
          col1: p.code,
          col2: p.fullName,
          col3: p.unit,
          col4: formatCurrency(p.baseSalary, settings.currencyUnit),
          col5: p.status,
        }));
      case 'requests':
        return filteredRequests.map((r) => ({
          col1: r.code,
          col2: r.title,
          col3: r.type,
          col4: r.unit,
          col5: r.status,
        }));
      case 'resolutions':
        return filteredResolutions.map((res) => ({
          col1: res.code,
          col2: res.title,
          col3: res.assignee,
          col4: formatPercent(res.progress),
          col5: res.status,
        }));
      case 'activity':
        return filteredActivities.map((act) => ({
          col1: act.deputy,
          col2: act.actor,
          col3: act.action,
          col4: act.target,
          col5: act.time,
        }));
      case 'audit':
        return auditLogs.map((aud) => ({
          col1: aud.user,
          col2: aud.action,
          col3: aud.module,
          col4: aud.ip,
          col5: aud.timestamp,
        }));
    }
  }, [
    reportType,
    filteredDeputies,
    filteredProjects,
    accountingEntries,
    contracts,
    personnel,
    filteredRequests,
    filteredResolutions,
    filteredActivities,
    auditLogs,
    settings.currencyUnit,
  ]);

  const chartConfig = useMemo<{
    data: { name: string; مقدار: number; فرعی?: number }[];
    primaryLabel: string;
    secondaryLabel?: string;
    valueType: 'percent' | 'currency' | 'count';
    unit?: string;
    domain?: [number, number] | ['auto', 'auto'];
  }>(() => {
    switch (reportType) {
      case 'deputies':
        return {
          data: filteredDeputies.map((d) => ({
            name: d.title.replace('معاونت ', ''),
            مقدار: d.health,
            فرعی: d.budgetUtilization,
          })),
          primaryLabel: 'شاخص سلامت',
          secondaryLabel: 'جذب بودجه',
          valueType: 'percent',
          domain: [0, 100],
        };
      case 'projects':
        return {
          data: filteredProjects.map((p) => ({
            name: p.code,
            مقدار: p.progress,
            فرعی: Math.round((p.budgetSpent / Math.max(1, p.budgetTotal)) * 100),
          })),
          primaryLabel: 'پیشرفت فیزیکی',
          secondaryLabel: 'مصرف بودجه',
          valueType: 'percent',
          domain: [0, 100],
        };
      case 'finance':
        return {
          data: accountingEntries.slice(0, 8).map((a) => ({
            name: a.docNumber.replace('DOC-1404-', 'سند '),
            مقدار: a.debit,
            فرعی: a.credit,
          })),
          primaryLabel: 'بدهکار',
          secondaryLabel: 'بستانکار',
          valueType: 'currency',
          domain: ['auto', 'auto'],
        };
      case 'contracts':
        return {
          data: contracts.map((c) => ({
            name: c.code.replace('CTR-1404-', 'ق-'),
            مقدار: c.amount,
          })),
          primaryLabel: 'مبلغ قرارداد',
          valueType: 'currency',
          domain: ['auto', 'auto'],
        };
      case 'hr': {
        const grouped = personnel.reduce<Record<string, number>>((acc, p) => {
          acc[p.unit] = (acc[p.unit] || 0) + p.baseSalary;
          return acc;
        }, {});
        return {
          data: Object.entries(grouped).map(([unit, total]) => ({
            name: unit,
            مقدار: total,
          })),
          primaryLabel: 'جمع حقوق مبنای ماهانه',
          valueType: 'currency',
          domain: ['auto', 'auto'],
        };
      }
      case 'requests': {
        const grouped = filteredRequests.reduce<Record<string, number>>((acc, r) => {
          acc[r.status] = (acc[r.status] || 0) + 1;
          return acc;
        }, {});
        return {
          data: Object.entries(grouped).map(([status, count]) => ({
            name: status,
            مقدار: count,
          })),
          primaryLabel: 'تعداد درخواست',
          valueType: 'count',
          unit: 'درخواست',
          domain: ['auto', 'auto'],
        };
      }
      case 'resolutions':
        return {
          data: filteredResolutions.map((res) => ({
            name: res.code.replace('RES-404-', 'م-'),
            مقدار: res.progress,
          })),
          primaryLabel: 'درصد پیشرفت مصوبه',
          valueType: 'percent',
          domain: [0, 100],
        };
      case 'activity': {
        const grouped = filteredActivities.reduce<Record<string, number>>((acc, act) => {
          acc[act.deputy.replace('معاونت ', '')] =
            (acc[act.deputy.replace('معاونت ', '')] || 0) + 1;
          return acc;
        }, {});
        return {
          data: Object.entries(grouped).map(([name, count]) => ({
            name,
            مقدار: count,
          })),
          primaryLabel: 'تعداد فعالیت ثبت‌شده',
          valueType: 'count',
          unit: 'فعالیت',
          domain: ['auto', 'auto'],
        };
      }
      case 'audit': {
        const grouped = auditLogs.reduce<Record<string, number>>((acc, aud) => {
          acc[aud.module] = (acc[aud.module] || 0) + 1;
          return acc;
        }, {});
        return {
          data: Object.entries(grouped).map(([name, count]) => ({
            name,
            مقدار: count,
          })),
          primaryLabel: 'تعداد رویداد حسابرسی',
          valueType: 'count',
          unit: 'رویداد',
          domain: ['auto', 'auto'],
        };
      }
    }
  }, [
    reportType,
    filteredDeputies,
    filteredProjects,
    accountingEntries,
    contracts,
    personnel,
    filteredRequests,
    filteredResolutions,
    filteredActivities,
    auditLogs,
  ]);

  const handleExportExcel = () => {
    downloadCsv(
      `samanyar-report-${reportType}.csv`,
      tableHeaders,
      reportRows.map((r) => [r.col1, r.col2, r.col3, r.col4, r.col5])
    );
    showToast('success', 'خروجی Excel (CSV) دانلود شد');
  };

  const handleExportPdf = () => {
    showToast('info', 'آماده‌سازی نسخه چاپی / PDF', 'پنجره چاپ مرورگر باز می‌شود.');
    setTimeout(() => window.print(), 250);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="تحلیل و گزارش‌گیری کلان"
        title="گزارش‌های مدیریتی"
        subtitle="پایش جامع عملکرد معاونت‌ها، پروژه‌ها، امور مالی، مصوبات و گزارش‌ساز سفارشی"
        actions={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:hover:bg-[#171F38]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>چاپ</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:hover:bg-[#171F38]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#18B6A4]" />
              <span>خروجی Excel</span>
            </button>
            <a
              href="/app/showcase-guide.pdf"
              download="راهنمای-جامع-سامان‌یار.pdf"
              onClick={() => showToast('success', 'دانلود فایل PDF راهنمای جامع آغاز شد')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#6366F1]/35 bg-[#6366F1]/8 px-3.5 py-2 text-xs font-semibold text-[#4F46E5] brand-soft-hover dark:text-[#A5B4FC]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>PDF راهنمای کل سایت</span>
            </a>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>خروجی PDF</span>
            </button>
          </>
        }
      />

      {/* Report Types Strip */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E7EAF2] bg-white p-1.5 shadow-[0_1px_2px_rgba(11,16,32,0.03)] dark:border-[#1D2642] dark:bg-[#0F1526] no-print">
        {REPORT_TYPES.map((rt) => (
          <button
            key={rt.id}
            type="button"
            onClick={() => setReportType(rt.id)}
            className={`rounded-xl px-3 py-2 text-xs font-medium transition-all whitespace-nowrap ${
              reportType === rt.id
                ? 'bg-[#0B1020] text-white shadow-xs dark:bg-[var(--accent-primary)]'
                : 'text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:text-slate-400 dark:hover:bg-[#171F38] dark:hover:text-white'
            }`}
          >
            {rt.label}
          </button>
        ))}
      </div>

      {/* Filters & Custom Report Builder */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 no-print">
        <Card padding="sm" className="lg:col-span-7">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#6366F1]" />
            <span>فیلترهای گزارش</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
            >
              <option value="آذر ۱۴۰۴">آذر ۱۴۰۴</option>
              <option value="پاییز ۱۴۰۴">پاییز ۱۴۰۴</option>
              <option value="نه ماهه ۱۴۰۴">نه ماهه ۱۴۰۴</option>
              <option value="کل سال ۱۴۰۴">کل سال ۱۴۰۴</option>
            </select>
            <select
              value={deputyFilter}
              onChange={(e) => setDeputyFilter(e.target.value)}
              className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
            >
              <option value="همه">همه معاونت‌ها</option>
              <option value="معاونت فنی">معاونت فنی</option>
              <option value="معاونت حقوقی">معاونت حقوقی</option>
              <option value="معاونت فناوری">معاونت فناوری</option>
              <option value="معاونت بازرگانی">معاونت بازرگانی</option>
              <option value="معاونت اداری و مالی">معاونت اداری و مالی</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
            >
              <option value="همه">همه وضعیت‌ها</option>
              <option value="در حال اجرا">در حال اجرا</option>
              <option value="عقب‌افتاده">عقب‌افتاده</option>
              <option value="تکمیل‌شده">تکمیل‌شده</option>
            </select>
          </div>
        </Card>

        <Card padding="sm" className="lg:col-span-5">
          <div className="mb-2 flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5">
              <BarChart3 className="h-3.5 w-3.5 text-[#18B6A4]" />
              گزارش‌ساز سفارشی سریع
            </span>
            <label className="inline-flex items-center gap-1.5 font-normal text-[#667085] dark:text-slate-400">
              <input
                type="checkbox"
                checked={includeCharts}
                onChange={(e) => setIncludeCharts(e.target.checked)}
                className="accent-[#6366F1]"
              />
              <span>نمایش نمودار</span>
            </label>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              className="flex-1 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
            />
            <button
              type="button"
              onClick={() => showToast('success', 'قالب گزارش سفارشی اعمال شد', customTitle)}
              className="rounded-xl bg-[#0B1020] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1A213A] dark:bg-[var(--accent-primary)] dark:hover:bg-[var(--accent-primary-hover)]"
            >
              اعمال
            </button>
          </div>
        </Card>
      </div>

      {/* Chart */}
      {includeCharts && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">{customTitle}</h3>
              <p className="text-xs text-[#667085] dark:text-slate-400">
                {REPORT_TYPES.find((r) => r.id === reportType)?.label} · بازه زمانی: {timeRange}
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-[#667085] dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#6366F1]" />
                {chartConfig.primaryLabel}
              </span>
              {chartConfig.secondaryLabel && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#18B6A4]" />
                  {chartConfig.secondaryLabel}
                </span>
              )}
            </div>
          </div>
          {chartConfig.data.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#667085] dark:text-slate-400">
              با فیلترهای انتخاب‌شده داده‌ای برای ترسیم نمودار یافت نشد.
            </div>
          ) : (
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minHeight={240}>
                <BarChart data={chartConfig.data}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                  <YAxis
                    domain={chartConfig.domain}
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                    tickFormatter={(v) =>
                      formatPersianTick(v, chartConfig.valueType === 'percent' ? '٪' : '')
                    }
                  />
                  <Tooltip
                    content={
                      <CustomChartTooltip
                        valueType={chartConfig.valueType}
                        unit={chartConfig.unit}
                      />
                    }
                  />
                  <Bar dataKey="مقدار" name={chartConfig.primaryLabel} fill="#6366F1" radius={[6, 6, 0, 0]} />
                  {chartConfig.secondaryLabel && (
                    <Bar dataKey="فرعی" name={chartConfig.secondaryLabel} fill="#18B6A4" radius={[6, 6, 0, 0]} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      )}

      {/* Report Table */}
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-right">
            <thead>
              <tr className="border-b border-[#E7EAF2] bg-[#F5F7FB]/80 text-xs font-semibold text-[#667085] dark:border-[#1D2642] dark:bg-[#080C18]/70 dark:text-slate-400">
                {tableHeaders.map((h) => (
                  <th key={h} className="px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF2] text-xs dark:divide-[#1D2642]">
              {reportRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-xs text-[#667085] dark:text-slate-400">
                    هیچ رکوردی مطابق فیلترهای انتخاب‌شده برای این گزارش ثبت نشده است.
                  </td>
                </tr>
              ) : (
                reportRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#F5F7FB]/70 dark:hover:bg-[#171F38]/50 transition-colors">
                    <td className="px-4 py-3 font-medium">{row.col1}</td>
                    <td className="px-4 py-3 font-semibold text-[#151A2D] dark:text-white">{row.col2}</td>
                    <td className="px-4 py-3 text-[#667085] dark:text-slate-400">{row.col3}</td>
                    <td className="px-4 py-3 tabular-nums">{row.col4}</td>
                    <td className="px-4 py-3">
                      <StatusLabel label={row.col5} showIcon={false} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
