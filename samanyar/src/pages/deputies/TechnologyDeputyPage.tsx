import {persianDate} from '../PersianField';
import React, { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Bot,
  Cpu,
  FileSpreadsheet,
  HardDrive,
  LifeBuoy,
  Plus,
  ShieldAlert,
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
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusLabel } from '../../components/ui/StatusLabel';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SubmenuBar } from '../../components/ui/SubmenuBar';
import { DeputyCommandBoard, DeputyCommandHero } from '../../components/deputy/DeputyCommandWorkspace';
import { CustomChartTooltip, formatPersianTick } from '../../components/charts/ChartTooltip';
import { TechService } from '../../types';
import { downloadCsv, toPersianDigits } from '../../utils/format';

const SUBMENUS = [
  { id: 'dashboard', label: 'داشبورد فناوری' },
  { id: 'it', label: 'فناوری اطلاعات' },
  { id: 'ai', label: 'هوش مصنوعی' },
  { id: 'analytics', label: 'آمار و ساماندهی' },
  { id: 'infrastructure', label: 'زیرساخت و شبکه' },
  { id: 'support', label: 'درخواست‌های پشتیبانی' },
  { id: 'pr', label: 'روابط عمومی' },
  { id: 'reports', label: 'گزارش‌های فناوری' },
];

const USAGE_DATA = [
  { day: 'شنبه', users: 112, requests: 340 },
  { day: 'یکشنبه', users: 128, requests: 410 },
  { day: 'دوشنبه', users: 134, requests: 455 },
  { day: 'سه‌شنبه', users: 125, requests: 390 },
  { day: 'چهارشنبه', users: 141, requests: 495 },
  { day: 'پنج‌شنبه', users: 98, requests: 260 },
];

export const TechnologyDeputyPage: React.FC = () => {
  const { section = 'dashboard' } = useParams();
  const {
    techServices,
    supportTickets,
    techAssets,
    projects,
    theme,
    createSupportTicket,
    updateTicketStatus,
    updateTechServiceStatus,
    openAssistantWithPrompt,
    showToast,
  } = useApp();

  const [ticketModal, setTicketModal] = useState(false);
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketUnit, setTicketUnit] = useState('معاونت فنی');
  const [ticketPriority, setTicketPriority] = useState<'فوری' | 'بالا' | 'متوسط' | 'کم'>('بالا');
  const [usageMetric, setUsageMetric] = useState<'users' | 'requests'>('users');
  const [prPublished, setPrPublished] = useState<Record<string, boolean>>({ pr1: true, pr2: false });

  const digitalProjects = projects.filter((p) => p.deputyKey === 'technology');

  const latencyChartData = useMemo(
    () =>
      techServices.map((s) => ({
        name: s.name.split(' ').slice(0, 2).join(' '),
        تاخیر: s.latencyMs,
      })),
    [techServices]
  );

  const ticketStatusChartData = useMemo(() => {
    const counts = supportTickets.reduce<Record<string, number>>((acc, t) => {
      acc[t.status] = (acc[t.status] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts).map(([name, تعداد]) => ({ name, تعداد }));
  }, [supportTickets]);

  const securityAlerts = [
    { id: 'sec-1', title: 'گواهی SSL درگاه تبادل اسناد ۶ روز دیگر منقضی می‌شود', level: 'متوسط', action: 'تمدید خودکار برنامه‌ریزی شد' },
    { id: 'sec-2', title: 'تلاش ناموفق ورود با آی‌پی خارجی مسدود شد', level: 'فوری', action: 'مسدودسازی توسط فایروال FortiGate' },
  ];

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketTitle.trim()) return;
    createSupportTicket({
      title: ticketTitle.trim(),
      requester: 'کاربر سامانه',
      unit: ticketUnit,
      priority: ticketPriority,
      assignee: 'سامان نوری',
    });
    setTicketTitle('');
    setTicketModal(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="معاونت فناوری و تحول دیجیتال"
        subtitle="پایش سرویس‌های سازمانی، زیرساخت شبکه، هوش مصنوعی و میز خدمات فناوری اطلاعات"
        actions={
          <button
            type="button"
            onClick={() => setTicketModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-medium text-white hover:bg-[#5558E6]"
          >
            <Plus className="h-4 w-4" />
            <span>ثبت تیکت پشتیبانی</span>
          </button>
        }
      />

      <SubmenuBar basePath="/deputies/technology" activeSection={section} items={SUBMENUS} />

      {section === 'dashboard' && (
        <div className="space-y-6">
          <DeputyCommandHero deputyKey="technology" />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">سرویس‌های پایدار</div>
              <div className="mt-2 text-2xl font-extrabold text-[#1E9E75] dark:text-[#34C99A] tabular-nums">
                {toPersianDigits(techServices.filter((s) => s.status === 'پایدار').length)} از {toPersianDigits(techServices.length)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">میانگین دسترسی ۹۹.۸٪</div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">تیکت‌های باز پشتیبانی</div>
              <div className="mt-2 text-2xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {toPersianDigits(supportTickets.filter((t) => t.status !== 'حل‌شده').length)} تیکت
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">میانگین پاسخ‌گویی: ۲۲ دقیقه</div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">پروژه‌های تحول دیجیتال</div>
              <div className="mt-2 text-2xl font-extrabold text-[#6366F1] tabular-nums">
                {toPersianDigits(digitalProjects.length + 2)} پروژه
              </div>
              <div className="mt-1 text-[11px] text-[#18B6A4]">استقرار سامان‌یار ۸۲٪ پیشرفت</div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">هشدارهای امنیتی</div>
              <div className="mt-2 text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                {toPersianDigits(securityAlerts.length)} هشدار
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">تحت پایش SOC داخلی</div>
            </Card>
          </div>

          <DeputyCommandBoard deputyKey="technology" />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                    میزان استفاده روزانه کارکنان از سامانه سامان‌یار
                  </h3>
                  <p className="text-xs text-[#667085] dark:text-slate-400">
                    {usageMetric === 'users'
                      ? 'تعداد کاربران فعال روزانه در هفته جاری'
                      : 'تعداد عملیات و تراکنش‌های ثبت‌شده در سامانه'}
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-0.5 text-[11px] dark:border-[#1D2642] dark:bg-[#080C18]">
                  <button
                    type="button"
                    onClick={() => setUsageMetric('users')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      usageMetric === 'users'
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[#6366F1] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
                    }`}
                  >
                    کاربر فعال
                  </button>
                  <button
                    type="button"
                    onClick={() => setUsageMetric('requests')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      usageMetric === 'requests'
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[#6366F1] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
                    }`}
                  >
                    تعداد عملیات
                  </button>
                </div>
              </div>
              <div className="h-64 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minHeight={240}>
                  <AreaChart data={USAGE_DATA}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                      tickFormatter={(v) => formatPersianTick(v)}
                    />
                    <Tooltip
                      content={
                        <CustomChartTooltip
                          valueType="count"
                          unit={usageMetric === 'users' ? 'کاربر' : 'عملیات'}
                        />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey={usageMetric}
                      name={usageMetric === 'users' ? 'کاربر فعال' : 'تعداد عملیات'}
                      stroke={usageMetric === 'users' ? '#6366F1' : '#18B6A4'}
                      strokeWidth={2.2}
                      fill={usageMetric === 'users' ? '#6366F1' : '#18B6A4'}
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5 space-y-4">
              <div>
                <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                  هشدارهای امنیتی و زیرساخت
                </h3>
                <div className="space-y-2.5">
                  {securityAlerts.map((sa) => (
                    <div key={sa.id} className="rounded-xl border border-[#E7EAF2] p-3 dark:border-[#1E2642]">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                          <ShieldAlert className="h-4 w-4 text-[#F26B6B]" />
                          {sa.title}
                        </span>
                        <StatusLabel label={sa.level} />
                      </div>
                      <p className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">{sa.action}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[#6366F1]/8 p-4">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#4F46E5] dark:text-[#818CF8]">
                  <Bot className="h-4 w-4" />
                  <span>پیشنهاد هوش مصنوعی فناوری</span>
                </div>
                <p className="text-xs leading-relaxed text-[#151A2D] dark:text-slate-200">
                  افزایش بار پردازشی کارتابل در ساعت ۱۰ تا ۱۲ صبح مشاهده می‌شود؛ فعال‌سازی کش توزیع‌شده زمان پاسخ را ۳۵٪ کاهش می‌دهد.
                </p>
                <button
                  type="button"
                  onClick={() => openAssistantWithPrompt('خلاصه وضعیت امروز سازمان')}
                  className="mt-2.5 text-xs font-semibold text-[#6366F1] hover:underline"
                >
                  باز کردن دستیار هوشمند
                </button>
              </div>
            </Card>
          </div>

          {/* Services Status */}
          <Card>
            <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
              وضعیت سرویس‌های فناوری اطلاعات
            </h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {techServices.map((srv) => (
                <div key={srv.id} className="rounded-xl border border-[#E7EAF2] p-3.5 dark:border-[#1E2642]">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[#151A2D] dark:text-white">{srv.name}</span>
                    <StatusLabel label={srv.status} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
                    <span>
                      آپتایم: {srv.uptime} · تاخیر: {toPersianDigits(srv.latencyMs)} میلی‌ثانیه
                    </span>
                    <select
                      aria-label={`وضعیت ${srv.name}`}
                      value={srv.status}
                      onChange={(e) => updateTechServiceStatus(srv.id, e.target.value as TechService['status'])}
                      className="rounded-lg border border-[#E7EAF2] bg-[#F5F7FB] px-2 py-0.5 text-[11px] dark:border-[#1E2642] dark:bg-[#0B1020]"
                    >
                      <option value="پایدار">پایدار</option>
                      <option value="کندی جزئی">کندی جزئی</option>
                      <option value="نیاز به بررسی">نیاز به بررسی</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {section === 'support' && (
        <DataTable
          data={supportTickets}
          keyExtractor={(r) => r.id}
          searchFilter={(r, q) => r.title.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)}
          columns={[
            { key: 'code', header: 'کد تیکت', render: (r) => <span className="font-mono">{r.code}</span> },
            { key: 'title', header: 'شرح درخواست پشتیبانی', render: (r) => <span className="font-semibold">{r.title}</span> },
            { key: 'unit', header: 'واحد', render: (r) => r.unit },
            { key: 'priority', header: 'اولویت', render: (r) => <StatusLabel label={r.priority} /> },
            { key: 'status', header: 'وضعیت', render: (r) => <StatusLabel label={r.status} /> },
            {
              key: 'action',
              header: 'تغییر وضعیت',
              render: (r) => (
                <select
                  value={r.status}
                  onChange={(e) => updateTicketStatus(r.id, e.target.value as typeof r.status)}
                  className="rounded-lg border border-[#E7EAF2] bg-[#F5F7FB] px-2 py-1 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
                >
                  <option value="باز">باز</option>
                  <option value="در حال بررسی">در حال بررسی</option>
                  <option value="حل‌شده">حل‌شده</option>
                </select>
              ),
            },
          ]}
        />
      )}

      {(section === 'infrastructure' || section === 'it') && (
        <DataTable
          data={techAssets}
          keyExtractor={(r) => r.id}
          columns={[
            { key: 'code', header: 'کد اموال فناوری', render: (r) => <span className="font-mono">{r.code}</span> },
            { key: 'name', header: 'تجهیز یا مجوز', render: (r) => <span className="font-semibold">{r.name}</span> },
            { key: 'type', header: 'نوع', render: (r) => r.type },
            { key: 'location', header: 'محل استقرار', render: (r) => r.location },
            { key: 'owner', header: 'تحویل‌گیرنده', render: (r) => r.assignedTo },
            { key: 'status', header: 'وضعیت', render: (r) => <StatusLabel label={r.status} /> },
          ]}
        />
      )}

      {section === 'ai' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              title: 'دستیار هوشمند تصمیم‌گیری مدیرعامل',
              desc: 'خلاصه‌سازی وضعیت روزانه سازمان، پیشنهاد اقدام بعدی و پاسخ‌گویی به پرسش‌های مدیریتی.',
              prompt: 'خلاصه وضعیت امروز سازمان',
              btn: 'اجرای تحلیل وضعیت',
            },
            {
              title: 'موتور تحلیل ریسک قراردادها',
              desc: 'پویش بندهای فورس ماژور، جرائم تأخیر و هشدار انقضای ضمانت‌نامه‌های بانکی.',
              prompt: 'خلاصه وضعیت قراردادهای نزدیک به انقضا',
              btn: 'بررسی قراردادهای پرریسک',
            },
            {
              title: 'پیش‌بینی نقدینگی و انحراف بودجه',
              desc: 'شناسایی گلوگاه‌های هزینه عمرانی و پیشنهاد خرید تجمیعی مصالح.',
              prompt: 'تحلیل هزینه و جریان نقدی',
              btn: 'تحلیل مالی هوشمند',
            },
          ].map((item, idx) => (
            <Card key={idx} className="flex flex-col justify-between">
              <div>
                <Cpu className="mb-3 h-5 w-5 text-[#6366F1]" />
                <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#667085] dark:text-slate-400">{item.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => openAssistantWithPrompt(item.prompt)}
                className="mt-4 w-full rounded-xl bg-[#6366F1] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#5558E6]"
              >
                {item.btn}
              </button>
            </Card>
          ))}
        </div>
      )}

      {section === 'analytics' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
              تاخیر پاسخ‌گویی سرویس‌های سازمانی (Latency)
            </h3>
            <p className="mb-4 text-xs text-[#667085] dark:text-slate-400">
              مقایسه زمان پاسخ سرویس‌ها بر حسب میلی‌ثانیه
            </p>
            <div className="h-60 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minHeight={220}>
                <BarChart data={latencyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                    tickFormatter={(v) => formatPersianTick(v)}
                  />
                  <Tooltip content={<CustomChartTooltip valueType="ms" />} />
                  <Bar dataKey="تاخیر" name="زمان پاسخ" fill="#18B6A4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
              حجم عملیات ثبت‌شده روزانه
            </h3>
            <p className="mb-4 text-xs text-[#667085] dark:text-slate-400">
              روند هفتگی تراکنش‌ها و تعامل کاربران در پلتفرم
            </p>
            <div className="h-60 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minHeight={220}>
                <BarChart data={USAGE_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                    tickFormatter={(v) => formatPersianTick(v)}
                  />
                  <Tooltip content={<CustomChartTooltip valueType="count" unit="عملیات" />} />
                  <Bar dataKey="requests" name="تعداد عملیات" fill="#6366F1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {section === 'pr' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            {
              id: 'pr1',
              title: 'انتشار گزارش عملکرد سه‌ماهه شرکت بانی ارگ مشاغل',
              channel: 'پورتال سرمایه‌گذاران و شبکه‌های رسمی',
              date: '۱۴۰۴/۰۹/۱۸',
            },
            {
              id: 'pr2',
              title: 'به‌روزرسانی صفحه معرفی پروژه شهرک مشاغل پاک',
              channel: 'وب‌سایت رسمی و بروشور دیجیتال',
              date: '۱۴۰۴/۰۹/۲۰',
            },
          ].map((item) => (
            <Card key={item.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <HardDrive className="mt-0.5 h-5 w-5 text-[#8B5CF6] shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">{item.title}</h3>
                    <p className="mt-1 text-xs text-[#667085] dark:text-slate-400">
                      کانال: {item.channel} · تاریخ: <span className="tabular-nums">{persianDate(item.date)}</span>
                    </p>
                  </div>
                </div>
                <StatusLabel label={prPublished[item.id] ? 'منتشرشده' : 'در انتظار انتشار'} />
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setPrPublished((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                    showToast('success', 'وضعیت انتشار اطلاعیه روابط عمومی تغییر یافت');
                  }}
                  className="rounded-xl border border-[#E7EAF2] px-3.5 py-1.5 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1E2642] dark:hover:bg-[#1A213A]"
                >
                  {prPublished[item.id] ? 'بازگشت به پیش‌نویس' : 'تأیید و انتشار'}
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {section === 'reports' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                گزارش وضعیت تیکت‌های پشتیبانی و SLA فناوری اطلاعات
              </h3>
              <p className="text-xs text-[#667085] dark:text-slate-400">
                توزیع درخواست‌های پشتیبانی بر اساس وضعیت رسیدگی
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  'samanyar-technology-tickets.csv',
                  ['کد تیکت', 'عنوان', 'واحد', 'اولویت', 'وضعیت', 'کارشناس'],
                  supportTickets.map((t) => [t.code, t.title, t.unit, t.priority, t.status, t.assignee])
                );
                showToast('success', 'فایل Excel گزارش فناوری دانلود شد');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:hover:bg-[#171F38]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#18B6A4]" />
              <span>خروجی Excel تیکت‌ها</span>
            </button>
          </div>
          <div className="h-60 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minHeight={220}>
              <BarChart data={ticketStatusChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                  tickFormatter={(v) => formatPersianTick(v)}
                />
                <Tooltip content={<CustomChartTooltip valueType="count" unit="تیکت" />} />
                <Bar dataKey="تعداد" name="تعداد تیکت" fill="#6366F1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* New Ticket Modal */}
      <Modal
        open={ticketModal}
        onClose={() => setTicketModal(false)}
        title="ثبت درخواست پشتیبانی فناوری اطلاعات"
        maxWidth="sm"
      >
        <form onSubmit={handleCreateTicket} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">عنوان مشکل یا درخواست</label>
            <input
              type="text"
              required
              value={ticketTitle}
              onChange={(e) => setTicketTitle(e.target.value)}
              placeholder="مثال: نیاز به دسترسی VPN برای مهندس ناظر جدید"
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">واحد متقاضی</label>
              <select
                value={ticketUnit}
                onChange={(e) => setTicketUnit(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
              >
                <option value="معاونت فنی">معاونت فنی</option>
                <option value="معاونت حقوقی">معاونت حقوقی</option>
                <option value="معاونت بازرگانی">معاونت بازرگانی</option>
                <option value="معاونت مالی">معاونت مالی</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">اولویت</label>
              <select
                value={ticketPriority}
                onChange={(e) => setTicketPriority(e.target.value as typeof ticketPriority)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
              >
                <option value="فوری">فوری</option>
                <option value="بالا">بالا</option>
                <option value="متوسط">متوسط</option>
                <option value="کم">کم</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTicketModal(false)}
              className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1E2642]"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-medium text-white"
            >
              <LifeBuoy className="h-3.5 w-3.5" />
              <span>ثبت تیکت</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
