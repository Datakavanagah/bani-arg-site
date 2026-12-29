import React, { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Briefcase,
  Building,
  FileSpreadsheet,
  Globe2,
  Plus,
  Trash2,
  TrendingUp,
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
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusLabel } from '../../components/ui/StatusLabel';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SubmenuBar } from '../../components/ui/SubmenuBar';
import { DeputyCommandBoard, DeputyCommandHero } from '../../components/deputy/DeputyCommandWorkspace';
import { ClientCompany, RealEstateItem } from '../../types';
import { CustomChartTooltip, formatPersianTick } from '../../components/charts/ChartTooltip';
import { downloadCsv, formatCurrency, formatPercent, toPersianDigits } from '../../utils/format';

const SUBMENUS = [
  { id: 'dashboard', label: 'داشبورد بازرگانی' },
  { id: 'market', label: 'توسعه بازار' },
  { id: 'sales', label: 'فروش پروژه‌ها' },
  { id: 'clients', label: 'مشتریان و شرکت‌ها' },
  { id: 'opportunities', label: 'فرصت‌های تجاری' },
  { id: 'domestic', label: 'سرمایه‌گذاری داخلی' },
  { id: 'foreign', label: 'سرمایه‌گذاری خارجی' },
  { id: 'realestate', label: 'املاک و مستغلات' },
  { id: 'reports', label: 'گزارش‌های بازرگانی' },
];

const FORECAST_DATA = [
  { month: 'دی', پیش‌بینی: 58000, قطعی: 42000 },
  { month: 'بهمن', پیش‌بینی: 74000, قطعی: 49000 },
  { month: 'اسفند', پیش‌بینی: 96000, قطعی: 61000 },
  { month: 'فروردین', پیش‌بینی: 82000, قطعی: 38000 },
];

export const CommercialDeputyPage: React.FC = () => {
  const { section = 'dashboard' } = useParams();
  const {
    opportunities,
    clients,
    realEstate,
    isCustomSetup,
    currentUserName,
    settings,
    theme,
    createOpportunity,
    updateOpportunityStage,
    deleteOpportunity,
    createClient,
    deleteClient,
    createRealEstate,
    deleteRealEstate,
    showToast,
  } = useApp();

  const [oppModal, setOppModal] = useState(false);
  const [oppTitle, setOppTitle] = useState('');
  const [oppClient, setOppClient] = useState('');
  const [oppValue, setOppValue] = useState('45000');
  const [chartView, setChartView] = useState<'forecast' | 'pipeline'>('forecast');

  const [clientModal, setClientModal] = useState(false);
  const [cliName, setCliName] = useState('');
  const [cliIndustry, setCliIndustry] = useState('');
  const [cliContact, setCliContact] = useState('');
  const [cliPhone, setCliPhone] = useState('');
  const [cliVolume, setCliVolume] = useState('15000');
  const [cliTier, setCliTier] = useState<ClientCompany['tier']>('جدید');

  const [estateModal, setEstateModal] = useState(false);
  const [estTitle, setEstTitle] = useState('');
  const [estLocation, setEstLocation] = useState('');
  const [estArea, setEstArea] = useState('400');
  const [estDeed, setEstDeed] = useState<RealEstateItem['deedStatus']>('سند تک‌برگ');
  const [estValue, setEstValue] = useState('25000');

  const totalPipeline = opportunities.reduce((s, o) => s + o.value, 0);
  const weightedForecast = Math.round(
    opportunities.reduce((s, o) => s + (o.value * o.probability) / 100, 0)
  );
  const wonTotal = opportunities
    .filter((o) => o.stage === 'برنده شده')
    .reduce((s, o) => s + o.value, 0);

  const stageNames = ['شناسایی', 'ارزیابی فنی', 'پیشنهاد قیمت', 'مذاکره نهایی', 'برنده شده'] as const;
  const funnelStages = useMemo(() => {
    const raw = stageNames.map((stage) => {
      const items = opportunities.filter((o) => o.stage === stage);
      const value = items.reduce((s, o) => s + o.value, 0);
      return { stage, count: items.length, value };
    });
    const maxCount = Math.max(1, ...raw.map((r) => r.count));
    return raw.map((r) => ({
      ...r,
      widthPct: r.count === 0 ? 8 : Math.max(22, Math.round((r.count / maxCount) * 100)),
    }));
  }, [opportunities]);

  const dynamicForecastData = useMemo(() => {
    if (isCustomSetup) {
      return [
        { month: 'ماه جاری', پیش‌بینی: weightedForecast, قطعی: wonTotal },
        { month: 'ماه آینده', پیش‌بینی: Math.round(totalPipeline * 0.5), قطعی: 0 },
        { month: 'فصل بعد', پیش‌بینی: totalPipeline, قطعی: 0 },
      ];
    }
    const extraPipeline = Math.max(0, weightedForecast - 190000);
    const extraWon = Math.max(0, wonTotal);
    return FORECAST_DATA.map((item, idx) => ({
      ...item,
      پیش‌بینی: item.پیش‌بینی + (idx === 1 || idx === 2 ? Math.round(extraPipeline * 0.45) : 0),
      قطعی: item.قطعی + (idx === 0 ? extraWon : 0),
    }));
  }, [isCustomSetup, weightedForecast, wonTotal, totalPipeline]);

  const pipelineChartData = useMemo(
    () =>
      funnelStages.map((fs) => ({
        name: fs.stage,
        ارزش: fs.value,
      })),
    [funnelStages]
  );

  const handleCreateOpp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!oppTitle.trim() || !oppClient.trim()) return;
    createOpportunity({
      title: oppTitle.trim(),
      client: oppClient.trim(),
      stage: 'شناسایی',
      value: Number(oppValue) || 25000,
      probability: 35,
      owner: currentUserName,
      nextAction: 'ارسال بسته معرفی پروژه و زمان‌بندی جلسه اولیه',
      expectedClose: '۱۴۰۴/۱۱/۱۵',
    });
    setOppTitle('');
    setOppClient('');
    setOppModal(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="معاونت بازرگانی و توسعه سرمایه‌گذاری"
        subtitle="مدیریت قیف فرصت‌های تجاری، فروش پروژه‌ها، مشتریان کلیدی و سرمایه‌گذاری داخلی و خارجی"
        actions={
          <button
            type="button"
            onClick={() => setOppModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
          >
            <Plus className="h-4 w-4" />
            <span>ثبت فرصت تجاری جدید</span>
          </button>
        }
      />

      <SubmenuBar basePath="/deputies/commercial" activeSection={section} items={SUBMENUS} />

      {section === 'dashboard' && (
        <div className="space-y-6">
          <DeputyCommandHero deputyKey="commercial" />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">ارزش کل قیف تجاری</div>
              <div className="mt-2 text-xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {formatCurrency(totalPipeline, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#18B6A4]">{toPersianDigits(opportunities.length)} فرصت فعال</div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">پیش‌بینی وزنی درآمد</div>
              <div className="mt-2 text-xl font-extrabold text-[#6366F1] tabular-nums">
                {formatCurrency(weightedForecast, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">بر مبنای احتمال موفقیت</div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">مشتریان و شرکای فعال</div>
              <div className="mt-2 text-2xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {toPersianDigits(clients.length)} شرکت
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">
                {toPersianDigits(clients.filter((c) => c.tier === 'راهبردی').length)} شریک راهبردی
              </div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">در حال مذاکره نهایی</div>
              <div className="mt-2 text-2xl font-extrabold text-[#1E9E75] dark:text-[#34C99A] tabular-nums">
                {toPersianDigits(opportunities.filter((o) => o.stage === 'مذاکره نهایی').length)} قرارداد
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">آماده جمع‌بندی مدیرعامل</div>
            </Card>
          </div>

          <DeputyCommandBoard deputyKey="commercial" />

          {/* Opportunity Funnel + Revenue Forecast */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <h3 className="mb-4 text-sm font-bold text-[#151A2D] dark:text-white">
                قیف فرصت‌های تجاری (Pipeline Funnel)
              </h3>
              <div className="space-y-3">
                {funnelStages.map((fs) => (
                  <div key={fs.stage} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#151A2D] dark:text-slate-200">{fs.stage}</span>
                      <span className="font-bold text-[#6366F1] tabular-nums">
                        {toPersianDigits(fs.count)} فرصت ({formatCurrency(fs.value, settings.currencyUnit)})
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#F5F7FB] dark:bg-[#080C18]">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-[#6366F1] to-[#8B5CF6] transition-all"
                        style={{ width: `${fs.widthPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                    {chartView === 'forecast'
                      ? 'پیش‌بینی درآمد فصلی و قراردادهای در حال مذاکره'
                      : 'توزیع ارزش قیف فروش به تفکیک مرحله'}
                  </h3>
                  <p className="text-xs text-[#667085] dark:text-slate-400">
                    بر حسب میلیون {settings.currencyUnit} (به‌روزرسانی زنده با تغییر قیف فروش)
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-0.5 text-[11px] dark:border-[#1D2642] dark:bg-[#080C18]">
                  <button
                    type="button"
                    onClick={() => setChartView('forecast')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      chartView === 'forecast'
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
                    }`}
                  >
                    پیش‌بینی فصلی
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartView('pipeline')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      chartView === 'pipeline'
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
                    }`}
                  >
                    ارزش مراحل قیف
                  </button>
                </div>
              </div>
              <div className="h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minHeight={220}>
                  {chartView === 'forecast' ? (
                    <BarChart data={dynamicForecastData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                        tickFormatter={(v) => formatPersianTick(v)}
                      />
                      <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                      <Bar dataKey="پیش‌بینی" name="پیش‌بینی فروش" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="قطعی" name="فروش قطعی" fill="#18B6A4" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  ) : (
                    <BarChart data={pipelineChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                        tickFormatter={(v) => formatPersianTick(v)}
                      />
                      <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                      <Bar dataKey="ارزش" name="ارزش مرحله" fill="#6366F1" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Key Opportunities + Client Meetings + Expert Activity */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                فرصت‌های مهم و پیشنهاد قیمت‌های فعال
              </h3>
              <div className="space-y-2.5">
                {opportunities.slice(0, 4).map((o) => (
                  <div key={o.id} className="flex flex-col gap-2 rounded-xl border border-[#E7EAF2] p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#1D2642]">
                    <div>
                      <div className="text-xs font-semibold text-[#151A2D] dark:text-white">{o.title}</div>
                      <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                        {o.client} · کارشناس: {o.owner} · احتمال: {formatPercent(o.probability)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-bold text-[#18B6A4] tabular-nums">
                        {formatCurrency(o.value, settings.currencyUnit)}
                      </span>
                      <StatusLabel label={o.stage} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                جلسات مشتریان و فعالیت کارشناسان
              </h3>
              <div className="space-y-3">
                {[
                  { title: 'نشست نهایی با گروه توسعه فردا', time: 'فردا ساعت ۱۱:۰۰', rep: 'سهیل معتمدی' },
                  { title: 'ارائه بسته تخفیف به انرژی نوین', time: 'شنبه ساعت ۱۴:۰۰', rep: 'نگار سرافراز' },
                  { title: 'بازدید میدانی سرمایه‌گذار کارا اکسپورت', time: 'دوشنبه ساعت ۱۰:۰۰', rep: 'امیرمسعود راد' },
                ].map((m, i) => (
                  <div key={i} className="rounded-xl bg-[#F5F7FB] p-3 dark:bg-[#080C18]">
                    <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{m.title}</div>
                    <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                      {m.time} · {m.rep}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {section === 'opportunities' && (
        <DataTable
          data={opportunities}
          keyExtractor={(r) => r.id}
          searchFilter={(r, q) => r.title.toLowerCase().includes(q) || r.client.toLowerCase().includes(q)}
          columns={[
            { key: 'code', header: 'کد', render: (r) => <span className="font-mono">{r.code}</span> },
            { key: 'title', header: 'عنوان فرصت تجاری', render: (r) => <span className="font-semibold">{r.title}</span> },
            { key: 'client', header: 'مشتری / سرمایه‌گذار', render: (r) => r.client },
            { key: 'value', header: 'ارزش برآوردی', sortable: true, sortValue: (r) => r.value, render: (r) => <span className="font-bold tabular-nums">{formatCurrency(r.value, settings.currencyUnit)}</span> },
            { key: 'prob', header: 'احتمال', render: (r) => <span className="tabular-nums">{formatPercent(r.probability)}</span> },
            {
              key: 'stage',
              header: 'مرحله قیف',
              render: (r) => (
                <select
                  value={r.stage}
                  onChange={(e) => updateOpportunityStage(r.id, e.target.value as typeof r.stage)}
                  className="rounded-lg border border-[#E7EAF2] bg-[#F5F7FB] px-2 py-1 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
                >
                  <option value="شناسایی">شناسایی</option>
                  <option value="ارزیابی فنی">ارزیابی فنی</option>
                  <option value="پیشنهاد قیمت">پیشنهاد قیمت</option>
                  <option value="مذاکره نهایی">مذاکره نهایی</option>
                  <option value="برنده شده">برنده شده</option>
                </select>
              ),
            },
            {
              key: 'delete',
              header: 'حذف',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => deleteOpportunity(r.id)}
                  aria-label={`حذف فرصت ${r.code}`}
                  className="rounded-lg p-1.5 text-[#D64545] hover:bg-[#F26B6B]/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ),
            },
          ]}
        />
      )}

      {section === 'clients' && (
        <DataTable
          data={clients}
          keyExtractor={(r) => r.id}
          searchFilter={(r, q) => r.name.toLowerCase().includes(q)}
          toolbarExtra={
            <button
              type="button"
              onClick={() => setClientModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ثبت مشتری جدید</span>
            </button>
          }
          columns={[
            { key: 'name', header: 'نام شرکت', render: (r) => <span className="font-semibold">{r.name}</span> },
            { key: 'industry', header: 'حوزه فعالیت', render: (r) => r.industry },
            { key: 'contact', header: 'نماینده ارتباط', render: (r) => r.contactPerson },
            { key: 'phone', header: 'تماس', render: (r) => <span className="tabular-nums">{r.phone}</span> },
            { key: 'vol', header: 'حجم همکاری', render: (r) => <span className="font-bold tabular-nums">{formatCurrency(r.totalVolume, settings.currencyUnit)}</span> },
            { key: 'tier', header: 'سطح', render: (r) => <StatusLabel label={r.tier} /> },
            {
              key: 'delete',
              header: 'حذف',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => deleteClient(r.id)}
                  aria-label={`حذف مشتری ${r.name}`}
                  className="rounded-lg p-1.5 text-[#D64545] hover:bg-[#F26B6B]/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ),
            },
          ]}
        />
      )}

      {(section === 'market' || section === 'sales') && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              title: 'بسته فروش واحدهای نمایشگاهی برج ارگ',
              desc: 'عرضه ۱۸ واحد اداری و نمایشگاهی با شرایط فروش اقساطی ۳۰ ماهه و تحویل تضمین‌شده.',
              target: 'هدف فصل: ۱۲۰ میلیارد تومان',
              progress: 68,
            },
            {
              title: 'واگذاری قطعات صنعتی شهرک مشاغل پاک',
              desc: 'بسته‌های سرمایه‌گذاری کارگاهی با انشعابات کامل و معافیت عوارض سال اول.',
              target: 'هدف فصل: ۸۵ میلیارد تومان',
              progress: 54,
            },
            {
              title: 'توسعه بازار خدمات فنی و پیمانکاری کلیددر دست',
              desc: 'ارائه پکیج مهندسی و اجرای پروژه‌های تجاری برای شرکت‌های هلدینگ بخش خصوصی.',
              target: 'هدف فصل: ۹۵ میلیارد تومان',
              progress: 76,
            },
          ].map((pkg, idx) => (
            <Card key={idx} className="flex flex-col justify-between">
              <div>
                <TrendingUp className="mb-3 h-5 w-5 text-[#6366F1]" />
                <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">{pkg.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#667085] dark:text-slate-400">{pkg.desc}</p>
              </div>
              <div className="mt-4 space-y-2 border-t border-[#E7EAF2] pt-3 dark:border-[#1D2642]">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#667085] dark:text-slate-400">{pkg.target}</span>
                  <span className="font-bold text-[#6366F1] tabular-nums">{formatPercent(pkg.progress)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#F5F7FB] dark:bg-[#080C18]">
                  <div className="h-full rounded-full bg-[var(--accent-primary)]" style={{ width: `${pkg.progress}%` }} />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {(section === 'domestic' || section === 'foreign') && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            {
              scope: 'داخلی',
              title: 'کنسرسیوم توسعه زیرساخت شهرک مشاغل پاک',
              irr: '۲۹٪',
              capital: 220000,
              note: 'مشارکت با صندوق‌های سرمایه‌گذاری ساختمانی داخلی با تضمین بازخرید سال سوم.',
            },
            {
              scope: 'خارجی',
              title: 'جذب سرمایه خارجی خط تولید قطعات پیش‌ساخته',
              irr: '۳۴٪',
              capital: 310000,
              note: 'مذاکره فعال با هلدینگ سرمایه‌گذاری کارا اکسپورت جهت انتقال فناوری و مشارکت ۴۰ درصدی.',
            },
          ].map((inv, idx) => (
            <Card key={idx}>
              <div className="flex items-center justify-between">
                <Globe2 className="h-5 w-5 text-[#18B6A4]" />
                <StatusLabel label={inv.scope === 'خارجی' ? 'اولویت ارزی' : 'مشارکت ریالی'} />
              </div>
              <h3 className="mt-3 text-sm font-bold text-[#151A2D] dark:text-white">{inv.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#667085] dark:text-slate-400">{inv.note}</p>
              <div className="mt-4 flex items-center justify-between border-t border-[#E7EAF2] pt-3 text-xs dark:border-[#1D2642]">
                <span className="tabular-nums">نرخ بازده داخلی: {inv.irr}</span>
                <span className="font-bold text-[#18B6A4] tabular-nums">
                  {formatCurrency(inv.capital, settings.currencyUnit)}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {section === 'realestate' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setEstateModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ثبت ملک جدید</span>
            </button>
          </div>
          {realEstate.length === 0 ? (
            <Card className="py-10 text-center text-xs text-[#667085] dark:text-slate-400">
              هنوز ملکی ثبت نشده است.
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {realEstate.map((re) => (
                <Card key={re.id}>
                  <div className="mb-3 flex items-center justify-between">
                    <Building className="h-5 w-5 text-[#8B5CF6]" />
                    <div className="flex items-center gap-1.5">
                      <StatusLabel label={re.deedStatus} />
                      <button
                        type="button"
                        onClick={() => deleteRealEstate(re.id)}
                        aria-label={`حذف ${re.title}`}
                        className="rounded-lg p-1 text-[#D64545] hover:bg-[#F26B6B]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">{re.title}</h3>
                  <p className="mt-1 text-xs text-[#667085] dark:text-slate-400">{re.location}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-[#E7EAF2] pt-3 text-xs dark:border-[#1D2642]">
                    <span className="tabular-nums">مساحت: {toPersianDigits(re.areaSqm)} مترمربع</span>
                    <span className="font-bold text-[#18B6A4] tabular-nums">
                      {formatCurrency(re.estimatedValue, settings.currencyUnit)}
                    </span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'reports' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                گزارش تحلیلی قیف فرصت‌های تجاری و سرمایه‌گذاری
              </h3>
              <p className="text-xs text-[#667085] dark:text-slate-400">
                تجمع ارزش ریالی فرصت‌ها در هر مرحله از قیف فروش (میلیون {settings.currencyUnit})
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  'samanyar-commercial-pipeline.csv',
                  ['کد', 'عنوان فرصت', 'مشتری', 'مرحله', 'ارزش برآوردی', 'احتمال (٪)'],
                  opportunities.map((o) => [o.code, o.title, o.client, o.stage, o.value, o.probability])
                );
                showToast('success', 'خروجی Excel قیف بازرگانی دانلود شد');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:hover:bg-[#171F38]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#18B6A4]" />
              <span>خروجی Excel قیف فروش</span>
            </button>
          </div>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minHeight={240}>
              <BarChart data={pipelineChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                  tickFormatter={(v) => formatPersianTick(v)}
                />
                <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                <Bar dataKey="ارزش" name="ارزش مرحله" fill="#6366F1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* New Opportunity Modal */}
      <Modal
        open={oppModal}
        onClose={() => setOppModal(false)}
        title="ثبت فرصت تجاری جدید"
        maxWidth="sm"
      >
        <form onSubmit={handleCreateOpp} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">عنوان فرصت</label>
            <input
              type="text"
              required
              value={oppTitle}
              onChange={(e) => setOppTitle(e.target.value)}
              placeholder="مثال: واگذاری ۳ سوله نمایشگاهی فاز شرق"
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">نام مشتری / شرکت سرمایه‌گذار</label>
            <input
              type="text"
              required
              value={oppClient}
              onChange={(e) => setOppClient(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">ارزش برآوردی (میلیون تومان)</label>
            <input
              type="number"
              value={oppValue}
              onChange={(e) => setOppValue(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOppModal(false)}
              className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white"
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span>ثبت فرصت</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* New Client Modal */}
      <Modal open={clientModal} onClose={() => setClientModal(false)} title="ثبت شرکت مشتری جدید" maxWidth="md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!cliName.trim()) return;
            createClient({
              name: cliName.trim(),
              industry: cliIndustry.trim() || 'عمران و ساختمان',
              contactPerson: cliContact.trim() || 'نامشخص',
              phone: cliPhone.trim() || '۰۲۱-۰۰۰۰۰۰۰۰',
              activeContracts: 0,
              totalVolume: Number(cliVolume) || 0,
              tier: cliTier,
            });
            setCliName('');
            setCliIndustry('');
            setCliContact('');
            setCliPhone('');
            setClientModal(false);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">نام شرکت / مشتری</label>
              <input
                type="text"
                required
                value={cliName}
                onChange={(e) => setCliName(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">حوزه فعالیت</label>
              <input
                type="text"
                value={cliIndustry}
                onChange={(e) => setCliIndustry(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">نماینده ارتباط</label>
              <input
                type="text"
                value={cliContact}
                onChange={(e) => setCliContact(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">شماره تماس</label>
              <input
                type="text"
                value={cliPhone}
                onChange={(e) => setCliPhone(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">حجم همکاری (میلیون {settings.currencyUnit})</label>
              <input
                type="number"
                value={cliVolume}
                onChange={(e) => setCliVolume(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">سطح همکاری</label>
              <select
                value={cliTier}
                onChange={(e) => setCliTier(e.target.value as ClientCompany['tier'])}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="راهبردی">راهبردی</option>
                <option value="کلیدی">کلیدی</option>
                <option value="جدید">جدید</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setClientModal(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white">
              ثبت مشتری
            </button>
          </div>
        </form>
      </Modal>

      {/* New Real Estate Modal */}
      <Modal open={estateModal} onClose={() => setEstateModal(false)} title="ثبت ملک جدید" maxWidth="md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!estTitle.trim() || !estLocation.trim()) return;
            createRealEstate({
              title: estTitle.trim(),
              location: estLocation.trim(),
              areaSqm: Number(estArea) || 100,
              deedStatus: estDeed,
              estimatedValue: Number(estValue) || 1000,
            });
            setEstTitle('');
            setEstLocation('');
            setEstateModal(false);
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold">عنوان ملک</label>
            <input
              type="text"
              required
              value={estTitle}
              onChange={(e) => setEstTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">موقعیت مکانی</label>
            <input
              type="text"
              required
              value={estLocation}
              onChange={(e) => setEstLocation(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">مساحت (مترمربع)</label>
              <input
                type="number"
                value={estArea}
                onChange={(e) => setEstArea(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">وضعیت سند</label>
              <select
                value={estDeed}
                onChange={(e) => setEstDeed(e.target.value as RealEstateItem['deedStatus'])}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="سند تک‌برگ">سند تک‌برگ</option>
                <option value="در دست انتقال">در دست انتقال</option>
                <option value="قرارداد مشارکت">قرارداد مشارکت</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">ارزش (میلیون {settings.currencyUnit})</label>
              <input
                type="number"
                value={estValue}
                onChange={(e) => setEstValue(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEstateModal(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white">
              ثبت ملک
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
