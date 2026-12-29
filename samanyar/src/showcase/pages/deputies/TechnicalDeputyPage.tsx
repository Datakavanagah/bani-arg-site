import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileSpreadsheet,
  HardHat,
  Layers,
  Package,
  Plus,
  Ruler,
  Trash2,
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
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SubmenuBar } from '../../components/ui/SubmenuBar';
import { DeputyCommandBoard, DeputyCommandHero } from '../../components/deputy/DeputyCommandWorkspace';
import { CustomChartTooltip, formatPersianTick } from '../../components/charts/ChartTooltip';
import { downloadCsv, formatCurrency, formatPercent, toPersianDigits } from '../../utils/format';

const SUBMENUS = [
  { id: 'dashboard', label: 'داشبورد فنی' },
  { id: 'projects', label: 'مدیریت پروژه' },
  { id: 'office', label: 'دفتر فنی' },
  { id: 'design', label: 'طراحی و محاسبات' },
  { id: 'estimation', label: 'متره و برآورد' },
  { id: 'procurement', label: 'تدارکات و ابزار' },
  { id: 'hse', label: 'HSE' },
  { id: 'reports', label: 'گزارش‌های فنی' },
];

const CONTRACTORS = [
  { id: 'c1', name: 'شرکت سازه‌گستر البرز', field: 'اسکلت فلزی', project: 'مجتمع ارگ فاز ۲', score: '۹۲ از ۱۰۰', status: 'مطابق برنامه' },
  { id: 'c2', name: 'گروه تهویه‌سازان پارس', field: 'تأسیسات برودتی', project: 'مجتمع ارگ فاز ۲', score: '۷۴ از ۱۰۰', status: 'نیازمند پیگیری' },
  { id: 'c3', name: 'مهندسین راه و ساخت مهر', field: 'زیرسازی و معابر', project: 'شهرک مشاغل پاک', score: '۷۹ از ۱۰۰', status: 'دارای تأخیر جزئی' },
  { id: 'c4', name: 'پارس‌آزما کنترل', field: 'تست جوش و بتن', project: 'کل پروژه‌ها', score: '۹۶ از ۱۰۰', status: 'پایدار' },
];

const BOQ_ITEMS = [
  { id: 'b1', code: 'BOQ-201', title: 'میلگرد آجدار A3 سایز ۱۶ تا ۲۵', unit: 'تن', estimated: 640, actual: 615, cost: 22400 },
  { id: 'b2', code: 'BOQ-204', title: 'بتن آماده عیار ۴۰۰ با پمپ دکل', unit: 'مترمکعب', estimated: 4200, actual: 4310, cost: 16800 },
  { id: 'b3', code: 'BOQ-209', title: 'چیلر تراکمی اسکرو ۴۰۰ تن تبرید', unit: 'دستگاه', estimated: 4, actual: 2, cost: 19500 },
  { id: 'b4', code: 'BOQ-214', title: 'کابل قدرت فشار متوسط ۳×۱۸۵', unit: 'متر', estimated: 3800, actual: 2900, cost: 8700 },
];

export const TechnicalDeputyPage: React.FC = () => {
  const { section = 'dashboard' } = useParams();
  const { projects, isCustomSetup, currentUserName, settings, theme, showToast, updateProjectStatus, createRequest } = useApp();
  const navigate = useNavigate();
  const [hseChecked, setHseChecked] = useState<Record<string, boolean>>({
    h1: true,
    h2: false,
    h3: true,
  });
  const [officeStatements, setOfficeStatements] = useState(() =>
    isCustomSetup
      ? []
      : [
          { code: 'TO-404-12', title: 'رسیدگی صورت‌وضعیت شماره ۶ اسکلت فلزی مجتمع ارگ', owner: 'مهندس امیرحسین رضایی', status: 'تأییدشده' },
          { code: 'TO-404-14', title: 'اصلاح برنامه زمان‌بندی MSP جبرانی شهرک مشاغل پاک', owner: 'مهندس رضا محمدپور', status: 'در حال بررسی' },
          { code: 'TO-404-15', title: 'تأیید لایحه تأخیرات مجاز آب‌وهوای پاییز', owner: 'مهندس فرهاد شریعتی', status: 'در انتظار تأیید' },
        ]
  );
  const [newStatementTitle, setNewStatementTitle] = useState('');

  const [boqItems, setBoqItems] = useState(() => (isCustomSetup ? [] : BOQ_ITEMS));
  const [boqModalOpen, setBoqModalOpen] = useState(false);
  const [boqTitle, setBoqTitle] = useState('');
  const [boqUnit, setBoqUnit] = useState('تن');
  const [boqEst, setBoqEst] = useState('100');
  const [boqAct, setBoqAct] = useState('0');
  const [boqCost, setBoqCost] = useState('1500');

  const [equipments, setEquipments] = useState(() =>
    isCustomSetup
      ? []
      : [
          { name: 'تاورکرین ۸ تن پتن (کد TC-02)', site: 'کارگاه مجتمع ارگ', status: 'عملیاتی' },
          { name: 'پمپ بتن ثابت ۵۵ متری', site: 'کارگاه مجتمع ارگ', status: 'عملیاتی' },
          { name: 'دیزل ژنراتور ۲۵۰ کاوا اضطراری', site: 'شهرک مشاغل پاک', status: 'در حال سرویس' },
          { name: 'دوربین نقشه‌برداری توتال استیشن لایکا', site: 'دفتر فنی', status: 'عملیاتی' },
        ]
  );
  const [eqModalOpen, setEqModalOpen] = useState(false);
  const [eqName, setEqName] = useState('');
  const [eqSite, setEqSite] = useState('دفتر فنی و مرکزی');
  const [eqCost, setEqCost] = useState('450');

  const techProjects = projects.filter((p) => p.deputyKey === 'technical');
  const delayedProjects = projects.filter((p) => p.status === 'عقب‌افتاده');
  const totalBudget = techProjects.reduce((s, p) => s + p.budgetTotal, 0);
  const spentBudget = techProjects.reduce((s, p) => s + p.budgetSpent, 0);
  const avgProgress = techProjects.length
    ? Math.round(techProjects.reduce((s, p) => s + p.progress, 0) / techProjects.length)
    : 0;

  const progressChartData = projects.map((p) => ({
    id: p.id,
    name: p.code,
    پیشرفت: p.progress,
    بودجه_مصرفی: Math.round((p.budgetSpent / Math.max(1, p.budgetTotal)) * 100),
  }));

  const handleAddEquipment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eqName.trim()) return;
    setEquipments((prev) => [
      { name: eqName.trim(), site: eqSite, status: 'در انتظار تأمین' },
      ...prev,
    ]);
    createRequest({
      title: `تأمین تجهیز کارگاهی: ${eqName.trim()} (${eqSite})`,
      type: 'درخواست تجهیزات',
      unit: 'تدارکات و ابزار فنی',
      deputyKey: 'technical',
      requester: 'مهندس فرهاد شریعتی',
      priority: 'بالا',
      amount: Number(eqCost) || 350,
      description: `درخواست تأمین و استقرار ${eqName.trim()} برای ${eqSite}`,
      attachments: [],
    });
    setEqName('');
    setEqModalOpen(false);
  };

  const hseAlerts = isCustomSetup
    ? []
    : [
        { id: 'h1', site: 'کارگاه مجتمع ارگ (طبقه ۱۰)', title: 'بازرسی دوره‌ای قلاب و کابل جرثقیل برجی انجام شد', level: 'کم' },
        { id: 'h2', site: 'کارگاه شهرک مشاغل پاک', title: 'نیاز به تکمیل نرده‌کشی حفاظتی ترانشه برق فشار متوسط', level: 'فوری' },
        { id: 'h3', site: 'کارگاه مجتمع ارگ (نما)', title: 'تمدید گواهی سلامت شغلی اکیپ جوشکاری ارتفاع', level: 'متوسط' },
      ];

  const todayActivities = [
    'بتن‌ریزی دال سقف طبقه یازدهم برج ارگ مشاغل (۱۲۰ مترمکعب)',
    'کنترل صورت‌وضعیت شماره ۶ پیمانکار اسکلت توسط دفتر فنی',
    'تحویل نقشه‌های اصلاحی شاپ‌دراوینگ موتورخانه مرکزی',
    'بازدید مهندس ناظر از پیشرفت جدول‌گذاری معبر شرقی شهرک پاک',
  ];

  const projectColumns: Column<(typeof projects)[number]>[] = [
    {
      key: 'code',
      header: 'کد پروژه',
      sortable: true,
      sortValue: (r) => r.code,
      render: (r) => <span className="font-mono text-xs">{r.code}</span>,
    },
    {
      key: 'title',
      header: 'عنوان پروژه',
      sortable: true,
      sortValue: (r) => r.title,
      render: (r) => <span className="font-semibold">{r.title}</span>,
    },
    {
      key: 'manager',
      header: 'مدیر پروژه',
      render: (r) => r.manager,
    },
    {
      key: 'progress',
      header: 'پیشرفت',
      sortable: true,
      sortValue: (r) => r.progress,
      render: (r) => <span className="font-bold tabular-nums">{formatPercent(r.progress)}</span>,
    },
    {
      key: 'status',
      header: 'وضعیت',
      render: (r) => <StatusLabel label={r.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="معاونت فنی و مهندسی"
        subtitle="راهبری پروژه‌های عمرانی، دفتر فنی، طراحی، متره و برآورد و ایمنی کارگاه‌ها"
        actions={
          <button
            type="button"
            onClick={() => navigate('/projects')}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
          >
            <Compass className="h-4 w-4" />
            <span>نمای جامع پروژه‌ها</span>
          </button>
        }
      />

      <SubmenuBar basePath="/deputies/technical" activeSection={section} items={SUBMENUS} />

      {/* Dashboard View */}
      {section === 'dashboard' && (
        <div className="space-y-6">
          <DeputyCommandHero deputyKey="technical" />

          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">پروژه‌های فعال فنی</div>
              <div className="mt-2 text-2xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {toPersianDigits(techProjects.length)} پروژه
              </div>
              <div className="mt-1 text-[11px] text-[#18B6A4]">میانگین پیشرفت {formatPercent(avgProgress)}</div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">پروژه‌های عقب‌افتاده</div>
              <div className="mt-2 text-2xl font-extrabold text-[#D64545] dark:text-[#F26B6B] tabular-nums">
                {toPersianDigits(delayedProjects.length)} پروژه
              </div>
              <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                {delayedProjects.length > 0 ? delayedProjects[0].title : 'بدون پروژه عقب‌افتاده'}
              </div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">بودجه مصرف‌شده فنی</div>
              <div className="mt-2 text-xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {formatCurrency(spentBudget, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
                از کل {formatCurrency(totalBudget, settings.currencyUnit)}
              </div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">هشدارهای فعال HSE</div>
              <div className="mt-2 text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                {toPersianDigits(hseAlerts.filter((h) => h.level !== 'کم').length)} مورد
              </div>
              <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">پایش روزانه ایمنی کارگاه‌ها</div>
            </Card>
          </div>

          <DeputyCommandBoard deputyKey="technical" />

          {/* Chart + Milestones */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                    نمودار پیشرفت پروژه‌ها در برابر مصرف بودجه
                  </h3>
                  <p className="text-xs text-[#667085] dark:text-slate-400">
                    برای مشاهده جزئیات پروژه روی ستون آن کلیک کنید
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[11px] text-[#667085] dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#6366F1]" />
                    پیشرفت فیزیکی
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#18B6A4]" />
                    مصرف بودجه
                  </span>
                </div>
              </div>
              <div className="h-64 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minHeight={240}>
                  <BarChart
                    data={progressChartData}
                    onClick={(state) => {
                      const target = progressChartData.find((item) => item.name === state?.activeLabel);
                      if (target) navigate(`/projects/${target.id}`);
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                      tickFormatter={(v) => formatPersianTick(v, '٪')}
                    />
                    <Tooltip content={<CustomChartTooltip valueType="percent" />} />
                    <Bar dataKey="پیشرفت" name="پیشرفت فیزیکی" fill="#6366F1" radius={[6, 6, 0, 0]} className="cursor-pointer" />
                    <Bar dataKey="بودجه_مصرفی" name="مصرف بودجه" fill="#18B6A4" radius={[6, 6, 0, 0]} className="cursor-pointer" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5">
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                نقاط عطف پیش رو
              </h3>
              <div className="space-y-3">
                {techProjects.flatMap((p) => p.milestones).slice(0, 5).map((ms) => (
                  <div
                    key={ms.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E7EAF2] p-3 dark:border-[#1D2642]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100 truncate">
                        {ms.title}
                      </div>
                      <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
                        موعد: {ms.dueDate}
                      </div>
                    </div>
                    <StatusLabel label={ms.completed ? 'تکمیل‌شده' : `${formatPercent(ms.progress)} در حال انجام`} />
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Contractors + Today Activities + HSE Alerts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                وضعیت پیمانکاران اجرایی
              </h3>
              <div className="space-y-2.5">
                {CONTRACTORS.map((c) => (
                  <div key={c.id} className="rounded-xl bg-[#F5F7FB] p-3 dark:bg-[#080C18]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{c.name}</span>
                      <StatusLabel label={c.status} />
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                      <span>{c.field}</span>
                      <span>·</span>
                      <span>ارزیابی: {c.score}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                فعالیت‌های امروز کارگاه‌ها
              </h3>
              <ul className="space-y-2.5">
                {todayActivities.map((act, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 rounded-xl border border-[#E7EAF2] p-3 text-xs text-[#151A2D] dark:border-[#1D2642] dark:text-slate-200"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#18B6A4]" />
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                هشدارهای ایمنی و HSE
              </h3>
              <div className="space-y-2.5">
                {hseAlerts.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-[#E7EAF2] p-3 dark:border-[#1D2642]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#667085] dark:text-slate-400">
                        {h.site}
                      </span>
                      <StatusLabel label={h.level} />
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                      {h.title}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Submenu: Projects */}
      {section === 'projects' && (
        <DataTable
          data={projects}
          columns={[
            ...projectColumns,
            {
              key: 'action',
              header: 'تغییر وضعیت',
              render: (r) => (
                <select
                  value={r.status}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => updateProjectStatus(r.id, e.target.value as typeof r.status)}
                  className="rounded-lg border border-[#E7EAF2] bg-[#F5F7FB] px-2 py-1 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
                >
                  <option value="در حال اجرا">در حال اجرا</option>
                  <option value="عقب‌افتاده">عقب‌افتاده</option>
                  <option value="توقف موقت">توقف موقت</option>
                  <option value="تکمیل‌شده">تکمیل‌شده</option>
                </select>
              ),
            },
          ]}
          keyExtractor={(r) => r.id}
          searchFilter={(r, q) => r.title.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)}
          onRowClick={(r) => navigate(`/projects/${r.id}`)}
        />
      )}

      {/* Submenu: Technical Office / Design / Estimation / Procurement / HSE / Reports */}
      {section === 'office' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#6366F1]" />
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                دفتر فنی — کنترل صورت‌وضعیت‌ها و نقشه‌های اجرایی
              </h3>
            </div>
            <span className="text-xs text-[#667085] dark:text-slate-400 tabular-nums">
              {toPersianDigits(officeStatements.filter((s) => s.status === 'تأییدشده').length)} از {toPersianDigits(officeStatements.length)} تأییدشده
            </span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newStatementTitle.trim()) return;
              const code = `TO-404-${Math.floor(16 + Math.random() * 80)}`;
              setOfficeStatements((prev) => [
                { code, title: newStatementTitle.trim(), owner: currentUserName, status: 'در انتظار تأیید' },
                ...prev,
              ]);
              setNewStatementTitle('');
              showToast('success', 'صورت‌وضعیت جدید در دفتر فنی ثبت شد', code);
            }}
            className="mb-4 flex gap-2"
          >
            <input
              type="text"
              value={newStatementTitle}
              onChange={(e) => setNewStatementTitle(e.target.value)}
              placeholder="عنوان صورت‌وضعیت یا نقشه جدید برای بررسی دفتر فنی..."
              className="flex-1 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ثبت</span>
            </button>
          </form>
          {officeStatements.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#667085] dark:text-slate-400">
              موردی در دفتر فنی ثبت نشده است.
            </p>
          ) : (
            <div className="divide-y divide-[#E7EAF2] dark:divide-[#1D2642]">
              {officeStatements.map((item) => (
                <div key={item.code} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div>
                    <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{item.title}</div>
                    <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                      <span className="font-mono">{item.code}</span> · مسئول: {item.owner}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusLabel label={item.status} />
                    {item.status !== 'تأییدشده' && (
                      <button
                        type="button"
                        onClick={() => {
                          setOfficeStatements((prev) =>
                            prev.map((s) => (s.code === item.code ? { ...s, status: 'تأییدشده' } : s))
                          );
                          showToast('success', 'صورت‌وضعیت دفتر فنی تأیید شد', item.code);
                        }}
                        className="rounded-lg bg-[#34C99A]/15 px-2.5 py-1 text-[11px] font-semibold text-[#1E9E75] hover:bg-[#34C99A]/25 dark:text-[#34C99A]"
                      >
                        تأیید
                      </button>
                    )}
                    {item.status === 'در انتظار تأیید' && (
                      <button
                        type="button"
                        onClick={() => {
                          setOfficeStatements((prev) =>
                            prev.map((s) => (s.code === item.code ? { ...s, status: 'نیازمند اصلاح' } : s))
                          );
                          showToast('info', 'برای اصلاح به کارشناس ارجاع شد', item.code);
                        }}
                        className="rounded-lg border border-[#E7EAF2] px-2.5 py-1 text-[11px] font-medium text-[#667085] hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:text-slate-300"
                      >
                        ارجاع اصلاح
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOfficeStatements((prev) => prev.filter((s) => s.code !== item.code))}
                      aria-label={`حذف ${item.code}`}
                      className="rounded-lg p-1.5 text-[#D64545] hover:bg-[#F26B6B]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {section === 'design' && (
        <Card>
          <div className="mb-4 flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#8B5CF6]" />
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
              طراحی و محاسبات مهندسی (BIM & Structural)
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              { title: 'مدل هماهنگ‌سازی سازه و تأسیسات (Revit BIM)', rev: 'نسخه ۴.۲', progress: 92, lead: 'مهندس سارا تهرانی' },
              { title: 'محاسبات لرزه‌ای و مهاربندهای جانبی فاز ۲', rev: 'نسخه نهایی مصوب', progress: 100, lead: 'دکتر کیانوش صمدی' },
              { title: 'طراحی سیستم روشنایی هوشمند و BMS نمایشگاهی', rev: 'در دست بازبینی', progress: 68, lead: 'مهندس سارا تهرانی' },
            ].map((d, i) => (
              <div key={i} className="rounded-xl border border-[#E7EAF2] p-4 dark:border-[#1D2642]">
                <div className="text-xs font-bold text-[#151A2D] dark:text-white">{d.title}</div>
                <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">{d.rev} · {d.lead}</div>
                <div className="mt-3 flex items-center gap-2">
                  <div className="h-1.5 flex-1 rounded-full bg-[#F5F7FB] dark:bg-[#080C18]">
                    <div className="h-full rounded-full bg-[#8B5CF6]" style={{ width: `${d.progress}%` }} />
                  </div>
                  <span className="text-xs font-bold tabular-nums">{formatPercent(d.progress)}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {section === 'estimation' && (
        <DataTable
          data={boqItems}
          keyExtractor={(r) => r.id}
          searchFilter={(r, q) => r.title.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)}
          columns={[
            { key: 'code', header: 'کد ردیف', render: (r) => <span className="font-mono">{r.code}</span> },
            { key: 'title', header: 'شرح متره و برآورد', render: (r) => <span className="font-semibold">{r.title}</span> },
            { key: 'unit', header: 'واحد', render: (r) => r.unit },
            { key: 'est', header: 'برآورد اولیه', render: (r) => <span className="tabular-nums">{toPersianDigits(r.estimated)}</span> },
            { key: 'act', header: 'مصرف واقعی', render: (r) => <span className="tabular-nums">{toPersianDigits(r.actual)}</span> },
            { key: 'cost', header: 'ارزش ریالی', render: (r) => <span className="font-semibold tabular-nums">{formatCurrency(r.cost, settings.currencyUnit)}</span> },
            {
              key: 'delete',
              header: 'حذف',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => setBoqItems((prev) => prev.filter((item) => item.id !== r.id))}
                  aria-label={`حذف ردیف ${r.code}`}
                  className="rounded-lg p-1.5 text-[#D64545] hover:bg-[#F26B6B]/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ),
            },
          ]}
          toolbarExtra={
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#667085]">
                <Ruler className="h-4 w-4 text-[#18B6A4]" />
                <span>فهرست بهای پایه {settings.fiscalYear}</span>
              </span>
              <button
                type="button"
                onClick={() => setBoqModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>افزودن ردیف متره</span>
              </button>
            </div>
          }
        />
      )}

      {section === 'procurement' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-[#18B6A4]" />
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                تدارکات کارگاهی و مدیریت ماشین‌آلات و ابزار
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setEqModalOpen(true)}
              className="rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              ثبت نیاز ابزار کارگاهی
            </button>
          </div>
          {equipments.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#667085] dark:text-slate-400">
              تجهیز یا ابزار کارگاهی ثبت نشده است.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {equipments.map((eq, i) => (
                <div key={i} className="flex items-center justify-between gap-2 rounded-xl border border-[#E7EAF2] p-3.5 dark:border-[#1D2642]">
                  <div>
                    <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{eq.name}</div>
                    <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">محل استقرار: {eq.site}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusLabel label={eq.status} />
                    <button
                      type="button"
                      onClick={() => setEquipments((prev) => prev.filter((_, idx) => idx !== i))}
                      aria-label={`حذف ${eq.name}`}
                      className="rounded-lg p-1 text-[#D64545] hover:bg-[#F26B6B]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {section === 'hse' && (
        <Card>
          <div className="mb-4 flex items-center gap-2">
            <HardHat className="h-5 w-5 text-amber-500" />
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
              سامانه پایش ایمنی، بهداشت و محیط‌زیست (HSE)
            </h3>
          </div>
          <div className="space-y-3">
            {hseAlerts.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E7EAF2] p-3.5 dark:border-[#1D2642]"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{item.title}</div>
                    <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">{item.site}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setHseChecked((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                    showToast('success', 'وضعیت چک‌لیست ایمنی به‌روزرسانی شد');
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    hseChecked[item.id]
                      ? 'bg-[#34C99A]/15 text-[#1E9E75] dark:text-[#34C99A]'
                      : 'border border-[#E7EAF2] text-[#667085] dark:border-[#1D2642] dark:text-slate-300'
                  }`}
                >
                  {hseChecked[item.id] ? 'تأیید ایمنی ثبت شد' : 'ثبت بازرسی ایمنی'}
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {section === 'reports' && (
        <div className="space-y-5">
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                  گزارش تحلیلی پیشرفت و بودجه پروژه‌های فنی
                </h3>
                <p className="text-xs text-[#667085] dark:text-slate-400">
                  مقایسه تجمیعی درصد پیشرفت فیزیکی و جذب ریالی پروژه‌ها
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    downloadCsv(
                      'samanyar-technical-report.csv',
                      ['کد پروژه', 'عنوان پروژه', 'مدیر پروژه', 'پیشرفت (٪)', 'وضعیت'],
                      projects.map((p) => [p.code, p.title, p.manager, p.progress, p.status])
                    );
                    showToast('success', 'فایل Excel گزارش فنی دانلود شد');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:hover:bg-[#171F38]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#18B6A4]" />
                  <span>خروجی Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/reports')}
                  className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  مرکز گزارش‌های جامع
                </button>
              </div>
            </div>
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minHeight={240}>
                <BarChart data={progressChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                    tickFormatter={(v) => formatPersianTick(v, '٪')}
                  />
                  <Tooltip content={<CustomChartTooltip valueType="percent" />} />
                  <Bar dataKey="پیشرفت" name="پیشرفت فیزیکی" fill="#6366F1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="بودجه_مصرفی" name="مصرف بودجه" fill="#18B6A4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      <Modal
        open={eqModalOpen}
        onClose={() => setEqModalOpen(false)}
        title="ثبت نیاز ابزار و تجهیزات کارگاهی"
        maxWidth="sm"
      >
        <form onSubmit={handleAddEquipment} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">نام دستگاه یا ابزار</label>
            <input
              type="text"
              required
              value={eqName}
              onChange={(e) => setEqName(e.target.value)}
              placeholder="مثال: بالابر کارگاهی ۲ تن"
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">محل استقرار</label>
              <select
                value={eqSite}
                onChange={(e) => setEqSite(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="دفتر فنی و مرکزی">دفتر فنی و مرکزی</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.title}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">برآورد هزینه (میلیون {settings.currencyUnit})</label>
              <input
                type="number"
                value={eqCost}
                onChange={(e) => setEqCost(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEqModalOpen(false)}
              className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              ثبت و ارسال به کارتابل
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={boqModalOpen}
        onClose={() => setBoqModalOpen(false)}
        title="افزودن ردیف متره و برآورد"
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!boqTitle.trim()) return;
            setBoqItems((prev) => [
              {
                id: `b-${Date.now()}`,
                code: `BOQ-${Math.floor(220 + Math.random() * 700)}`,
                title: boqTitle.trim(),
                unit: boqUnit.trim() || 'عدد',
                estimated: Number(boqEst) || 0,
                actual: Number(boqAct) || 0,
                cost: Number(boqCost) || 0,
              },
              ...prev,
            ]);
            setBoqTitle('');
            setBoqModalOpen(false);
            showToast('success', 'ردیف متره و برآورد اضافه شد');
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold">شرح ردیف</label>
            <input
              type="text"
              required
              value={boqTitle}
              onChange={(e) => setBoqTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">واحد</label>
              <input
                type="text"
                value={boqUnit}
                onChange={(e) => setBoqUnit(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">برآورد</label>
              <input
                type="number"
                value={boqEst}
                onChange={(e) => setBoqEst(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">مصرف واقعی</label>
              <input
                type="number"
                value={boqAct}
                onChange={(e) => setBoqAct(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">ارزش ریالی (میلیون {settings.currencyUnit})</label>
            <input
              type="number"
              value={boqCost}
              onChange={(e) => setBoqCost(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBoqModalOpen(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white">
              افزودن ردیف
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
