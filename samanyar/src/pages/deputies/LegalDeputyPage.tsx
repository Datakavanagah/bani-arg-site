import {persianDate} from '../PersianField';
import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Building2,
  Calendar,
  CheckCircle2,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Plus,
  Scale,
  Upload,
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
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { SubmenuBar } from '../../components/ui/SubmenuBar';
import { DeputyCommandBoard, DeputyCommandHero } from '../../components/deputy/DeputyCommandWorkspace';
import { CustomChartTooltip, formatPersianTick } from '../../components/charts/ChartTooltip';
import { Contract } from '../../types';
import { downloadCsv, formatCurrency, toPersianDigits } from '../../utils/format';

const SUBMENUS = [
  { id: 'dashboard', label: 'داشبورد حقوقی' },
  { id: 'contracts', label: 'قراردادها و پیمان‌ها' },
  { id: 'cases', label: 'پرونده‌های حقوقی' },
  { id: 'realestate', label: 'امور املاک' },
  { id: 'guarantees', label: 'تضامین' },
  { id: 'meetings', label: 'جلسات حقوقی' },
  { id: 'advisors', label: 'مشاوران' },
  { id: 'reports', label: 'گزارش‌های حقوقی' },
];

const APPROVAL_STEPS = ['پیش‌نویس اولیه', 'بررسی کارشناسی حقوقی', 'تأیید معاون حقوقی و مدیرعامل', 'ابلاغ و بایگانی'];

export const LegalDeputyPage: React.FC = () => {
  const { section = 'dashboard' } = useParams();
  const navigate = useNavigate();
  const {
    contracts,
    legalCases,
    realEstate,
    guarantees,
    meetings,
    settings,
    theme,
    addContractNote,
    advanceContractStage,
    createContract,
    toggleLegalCaseStatus,
    showToast,
  } = useApp();

  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [caseFilter, setCaseFilter] = useState<'همه' | 'باز' | 'بسته'>('همه');
  const [newContractOpen, setNewContractOpen] = useState(false);
  const [newCtrTitle, setNewCtrTitle] = useState('');
  const [newCtrParty, setNewCtrParty] = useState('');
  const [newCtrAmount, setNewCtrAmount] = useState('12000');

  const activeSelectedContract =
    selectedContract ? contracts.find((c) => c.id === selectedContract.id) || selectedContract : null;

  const expiringSoon = contracts.filter((c) => c.expiryDaysLeft <= 30);
  const openCases = legalCases.filter((c) => c.status === 'باز');
  const filteredCases =
    caseFilter === 'همه' ? legalCases : legalCases.filter((c) => c.status === caseFilter);

  const contractChartData = useMemo(
    () =>
      contracts.map((c) => ({
        id: c.id,
        name: c.code.replace('CTR-1404-', 'ق-'),
        مبلغ: c.amount,
      })),
    [contracts]
  );

  const casesChartData = useMemo(
    () =>
      legalCases.map((lc) => ({
        name: lc.code.replace('LEG-1404-', 'د-'),
        خواسته: lc.claimAmount,
      })),
    [legalCases]
  );

  const handleCreateContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCtrTitle.trim() || !newCtrParty.trim()) return;
    createContract({
      title: newCtrTitle.trim(),
      party: newCtrParty.trim(),
      startDate: '۱۴۰۴/۰۹/۲۰',
      endDate: '۱۴۰۵/۰۹/۲۰',
      reviewStatus: 'در حال بررسی حقوقی',
      owner: 'دکتر مریم کاظمی',
      amount: Number(newCtrAmount) || 5000,
      expiryDaysLeft: 365,
      riskLevel: 'متوسط',
      riskAnalysis: 'تحلیل اولیه سامانه: نیاز به تطبیق بند فورس ماژور و ضمانت‌نامه حسن انجام کار با آیین‌نامه معاملات ۱۴۰۴.',
    });
    setNewCtrTitle('');
    setNewCtrParty('');
    setNewContractOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="معاونت حقوقی و قراردادها"
        subtitle="مدیریت چرخه عمر قراردادها، پرونده‌های قضایی، تثبیت اسناد املاک و تضامین بانکی"
        actions={
          <button
            type="button"
            onClick={() => setNewContractOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-medium text-white hover:bg-[#5558E6]"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>ثبت قرارداد جدید</span>
          </button>
        }
      />

      <SubmenuBar basePath="/deputies/legal" activeSection={section} items={SUBMENUS} />

      {/* Dashboard */}
      {section === 'dashboard' && (
        <div className="space-y-6">
          <DeputyCommandHero deputyKey="legal" />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">قراردادهای فعال</div>
              <div className="mt-2 text-2xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {toPersianDigits(contracts.length)} قرارداد
              </div>
              <div className="mt-1 text-[11px] text-[#18B6A4]">ارزش کل: {formatCurrency(contracts.reduce((s, c) => s + c.amount, 0), settings.currencyUnit)}</div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">هشدار انقضای نزدیک</div>
              <div className="mt-2 text-2xl font-extrabold text-[#D64545] dark:text-[#F26B6B] tabular-nums">
                {toPersianDigits(expiringSoon.length)} مورد
              </div>
              <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">زیر ۳۰ روز تا پایان اعتبار</div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">پرونده‌های حقوقی باز</div>
              <div className="mt-2 text-2xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {toPersianDigits(openCases.length)} پرونده
              </div>
              <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                {toPersianDigits(legalCases.filter((c) => c.status === 'بسته').length)} پرونده مختومه
              </div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">ارزش تضامین معتبر</div>
              <div className="mt-2 text-xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {formatCurrency(guarantees.filter((g) => g.status !== 'آزادشده').reduce((s, g) => s + g.amount, 0), settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">۱ ضمانت‌نامه نیازمند تمدید</div>
            </Card>
          </div>

          <DeputyCommandBoard deputyKey="legal" />

          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                  توزیع ارزش ریالی قراردادهای فعال سازمان
                </h3>
                <p className="text-xs text-[#667085] dark:text-slate-400">
                  برای مشاهده جزئیات و تحلیل ریسک قرارداد روی ستون آن کلیک کنید (میلیون {settings.currencyUnit})
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#667085] dark:text-slate-400">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#8B5CF6]" />
                مبلغ کل قرارداد
              </span>
            </div>
            <div className="h-56 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minHeight={210}>
                <BarChart
                  data={contractChartData}
                  onClick={(state) => {
                    const hit = contractChartData.find((item) => item.name === state?.activeLabel);
                    const found = hit ? contracts.find((c) => c.id === hit.id) : undefined;
                    if (found) setSelectedContract(found);
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                    tickFormatter={(v) => formatPersianTick(v)}
                  />
                  <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                  <Bar dataKey="مبلغ" name="مبلغ قرارداد" fill="#8B5CF6" radius={[6, 6, 0, 0]} className="cursor-pointer" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                قراردادهای نیازمند اقدام یا نزدیک به انقضا
              </h3>
              <div className="space-y-3">
                {contracts.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => setSelectedContract(c)}
                    className="cursor-pointer rounded-xl border border-[#E7EAF2] p-3.5 transition-colors hover:border-[#6366F1]/50 dark:border-[#1E2642]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{c.title}</div>
                        <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                          طرف قرارداد: {c.party} · انقضا: {persianDate(c.endDate)}
                        </div>
                      </div>
                      <StatusLabel label={c.reviewStatus} />
                    </div>
                    {c.expiryDaysLeft <= 30 && (
                      <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-[#D64545] dark:text-[#F26B6B]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>هشدار انقضا: {toPersianDigits(c.expiryDaysLeft)} روز باقی‌مانده</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                خلاصه پرونده‌های حقوقی و دعاوی
              </h3>
              <div className="space-y-3">
                {legalCases.map((lc) => (
                  <div key={lc.id} className="rounded-xl bg-[#F5F7FB] p-3.5 dark:bg-[#0B1020]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{lc.title}</span>
                      <StatusLabel label={lc.status} />
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#667085] dark:text-slate-400">
                      {lc.summary}
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                      <span>{lc.court}</span>
                      <span>·</span>
                      <span>جلسه بعدی: {lc.nextSession}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Contracts List & Detail Drawer */}
      {section === 'contracts' && (
        <DataTable
          data={contracts}
          keyExtractor={(r) => r.id}
          onRowClick={(r) => setSelectedContract(r)}
          searchFilter={(r, q) =>
            r.title.toLowerCase().includes(q) ||
            r.party.toLowerCase().includes(q) ||
            r.code.toLowerCase().includes(q)
          }
          columns={[
            { key: 'code', header: 'کد قرارداد', render: (r) => <span className="font-mono">{r.code}</span> },
            { key: 'title', header: 'عنوان قرارداد', render: (r) => <span className="font-semibold">{r.title}</span> },
            { key: 'party', header: 'طرف قرارداد', render: (r) => r.party },
            { key: 'dates', header: 'شروع و پایان', render: (r) => <span className="tabular-nums">{persianDate(r.startDate)} تا {persianDate(r.endDate)}</span> },
            { key: 'amount', header: 'مبلغ قرارداد', sortable: true, sortValue: (r) => r.amount, render: (r) => <span className="font-semibold tabular-nums">{formatCurrency(r.amount, settings.currencyUnit)}</span> },
            { key: 'owner', header: 'مسئول پرونده', render: (r) => r.owner },
            { key: 'status', header: 'وضعیت بررسی', render: (r) => <StatusLabel label={r.reviewStatus} /> },
            {
              key: 'expiry',
              header: 'هشدار انقضا',
              render: (r) =>
                r.expiryDaysLeft <= 30 ? (
                  <span className="text-xs font-semibold text-[#D64545] dark:text-[#F26B6B] tabular-nums">
                    {toPersianDigits(r.expiryDaysLeft)} روز مانده
                  </span>
                ) : (
                  <span className="text-xs text-[#667085] tabular-nums">{toPersianDigits(r.expiryDaysLeft)} روز</span>
                ),
            },
          ]}
        />
      )}

      {/* Legal Cases */}
      {section === 'cases' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {(['همه', 'باز', 'بسته'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setCaseFilter(tab)}
                className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
                  caseFilter === tab
                    ? 'bg-[#6366F1] text-white'
                    : 'border border-[#E7EAF2] bg-white text-[#667085] dark:border-[#1E2642] dark:bg-[#11162A] dark:text-slate-300'
                }`}
              >
                پرونده‌های {tab}
              </button>
            ))}
          </div>
          <DataTable
            data={filteredCases}
            keyExtractor={(r) => r.id}
            searchFilter={(r, q) => r.title.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)}
            columns={[
              { key: 'code', header: 'کد پرونده', render: (r) => <span className="font-mono">{r.code}</span> },
              { key: 'title', header: 'موضوع پرونده', render: (r) => <span className="font-semibold">{r.title}</span> },
              { key: 'type', header: 'دسته‌بندی', render: (r) => r.type },
              { key: 'court', header: 'مرجع رسیدگی', render: (r) => r.court },
              { key: 'next', header: 'جلسه بعدی', render: (r) => <span className="tabular-nums">{r.nextSession}</span> },
              { key: 'claim', header: 'خواسته مالی', render: (r) => <span className="tabular-nums">{formatCurrency(r.claimAmount, settings.currencyUnit)}</span> },
              { key: 'status', header: 'وضعیت', render: (r) => <StatusLabel label={r.status} /> },
              {
                key: 'action',
                header: 'اقدام',
                render: (r) => (
                  <button
                    type="button"
                    onClick={() => toggleLegalCaseStatus(r.id)}
                    className="rounded-lg border border-[#E7EAF2] px-2.5 py-1 text-[11px] font-medium hover:bg-[#F5F7FB] dark:border-[#1E2642] dark:hover:bg-[#1A213A]"
                  >
                    {r.status === 'باز' ? 'بستن پرونده' : 'بازگشایی'}
                  </button>
                ),
              },
            ]}
          />
        </div>
      )}

      {/* Real Estate */}
      {section === 'realestate' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {realEstate.map((re) => (
            <Card key={re.id}>
              <div className="mb-3 flex items-center justify-between">
                <Building2 className="h-5 w-5 text-[#6366F1]" />
                <StatusLabel label={re.deedStatus} />
              </div>
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">{re.title}</h3>
              <p className="mt-1 text-xs text-[#667085] dark:text-slate-400">{re.location}</p>
              <div className="mt-4 flex items-center justify-between border-t border-[#E7EAF2] pt-3 text-xs dark:border-[#1E2642]">
                <span className="tabular-nums">مساحت: {toPersianDigits(re.areaSqm)} مترمربع</span>
                <span className="font-bold text-[#18B6A4] tabular-nums">
                  {formatCurrency(re.estimatedValue, settings.currencyUnit)}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Guarantees */}
      {section === 'guarantees' && (
        <DataTable
          data={guarantees}
          keyExtractor={(r) => r.id}
          columns={[
            { key: 'code', header: 'شماره ضمانت‌نامه', render: (r) => <span className="font-mono">{r.code}</span> },
            { key: 'title', header: 'عنوان', render: (r) => <span className="font-semibold">{r.title}</span> },
            { key: 'bank', header: 'بانک صادرکننده', render: (r) => r.bank },
            { key: 'type', header: 'نوع تضمین', render: (r) => r.type },
            { key: 'amount', header: 'مبلغ', render: (r) => <span className="font-semibold tabular-nums">{formatCurrency(r.amount, settings.currencyUnit)}</span> },
            { key: 'expiry', header: 'تاریخ سررسید', render: (r) => <span className="tabular-nums">{persianDate(r.expiryDate)}</span> },
            { key: 'status', header: 'وضعیت', render: (r) => <StatusLabel label={r.status} /> },
          ]}
        />
      )}

      {/* Legal Meetings */}
      {section === 'meetings' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[#6366F1]" />
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                تقویم جلسات حقوقی، کمیسیون قراردادها و دادگاه‌ها
              </h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/meetings')}
              className="rounded-xl bg-[#6366F1] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#5558E6]"
            >
              مدیریت کامل جلسات
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {legalCases.map((lc) => (
              <div key={lc.id} className="rounded-xl border border-[#E7EAF2] p-4 dark:border-[#1E2642]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#151A2D] dark:text-white">{lc.title}</span>
                  <StatusLabel label={lc.status} />
                </div>
                <div className="mt-1.5 text-[11px] text-[#667085] dark:text-slate-400">
                  مرجع: {lc.court} · وکیل / پیگیری‌کننده: {lc.owner}
                </div>
                <div className="mt-2 text-xs font-semibold text-[#6366F1] tabular-nums">
                  موعد جلسه: {lc.nextSession}
                </div>
              </div>
            ))}
            {meetings.slice(0, 2).map((m) => (
              <div key={m.id} className="rounded-xl bg-[#F5F7FB] p-4 dark:bg-[#0B1020]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#151A2D] dark:text-white">{m.title}</span>
                  <StatusLabel label={m.status} />
                </div>
                <div className="mt-1.5 text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
                  {persianDate(m.date)} · ساعت {m.time} · {m.location}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Legal Advisors */}
      {section === 'advisors' && (
        <Card>
          <div className="mb-4 flex items-center gap-2">
            <Scale className="h-5 w-5 text-[#6366F1]" />
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
              فهرست مشاوران و وکلای رسمی سازمان
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {[
              { name: 'دکتر حمیدرضا ستوده', role: 'وکیل پایه یک دادگستری', specialty: 'دعاوی پیمانکاری و داوری تجاری', activeFiles: 2 },
              { name: 'مؤسسه حقوقی تدبیر و عدالت پارس', role: 'مشاور حقوقی شرکتی', specialty: 'قراردادهای سرمایه‌گذاری داخلی و خارجی', activeFiles: 3 },
              { name: 'کارگروه تخصصی امور ثبتی و اراضی', role: 'مشاور ثبت و کاداستر', specialty: 'تثبیت اسناد تک‌برگ و رفع تعارضات ملکی', activeFiles: 1 },
            ].map((adv, i) => (
              <div key={i} className="flex flex-col justify-between rounded-xl border border-[#E7EAF2] p-4 dark:border-[#1E2642]">
                <div>
                  <div className="text-xs font-bold text-[#151A2D] dark:text-white">{adv.name}</div>
                  <div className="mt-1 text-[11px] font-medium text-[#6366F1]">{adv.role}</div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#667085] dark:text-slate-400">{adv.specialty}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#E7EAF2] pt-3 dark:border-[#1E2642]">
                  <span className="text-[11px] text-[#667085] tabular-nums">
                    {toPersianDigits(adv.activeFiles)} پرونده فعال
                  </span>
                  <button
                    type="button"
                    onClick={() => showToast('success', 'درخواست نظر کارشناسی ارسال شد', adv.name)}
                    className="rounded-lg bg-[#6366F1]/10 px-2.5 py-1 text-[11px] font-semibold text-[#6366F1] hover:bg-[#6366F1]/20"
                  >
                    استعلام حقوقی
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Legal Reports */}
      {section === 'reports' && (
        <div className="space-y-5">
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                  نمودار خواسته‌های مالی دعاوی و قراردادهای حقوقی
                </h3>
                <p className="text-xs text-[#667085] dark:text-slate-400">
                  مقایسه ارزش ریالی پرونده‌های قضایی و قراردادی (میلیون {settings.currencyUnit})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  downloadCsv(
                    'samanyar-legal-contracts.csv',
                    ['کد قرارداد', 'عنوان', 'طرف قرارداد', 'مبلغ', 'وضعیت', 'روز تا انقضا'],
                    contracts.map((c) => [c.code, c.title, c.party, c.amount, c.reviewStatus, c.expiryDaysLeft])
                  );
                  showToast('success', 'خروجی Excel گزارش حقوقی دانلود شد');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:hover:bg-[#171F38]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#18B6A4]" />
                <span>خروجی Excel قراردادها</span>
              </button>
            </div>
            <div className="h-60 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minHeight={220}>
                <BarChart data={casesChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                    tickFormatter={(v) => formatPersianTick(v)}
                  />
                  <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                  <Bar dataKey="خواسته" name="ارزش خواسته پرونده" fill="#6366F1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Contract Detail & Risk Analysis Drawer */}
      <Drawer
        open={Boolean(activeSelectedContract)}
        onClose={() => setSelectedContract(null)}
        title={activeSelectedContract?.title || ''}
        subtitle={
          activeSelectedContract
            ? `${activeSelectedContract.code} · طرف قرارداد: ${activeSelectedContract.party}`
            : ''
        }
      >
        {activeSelectedContract && (
          <div className="space-y-5">
            {/* Approval Workflow Stepper */}
            <div className="rounded-2xl border border-[#E7EAF2] p-4 dark:border-[#1E2642]">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold text-[#151A2D] dark:text-white">
                  گردش تأیید قرارداد
                </span>
                <StatusLabel label={activeSelectedContract.reviewStatus} />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {APPROVAL_STEPS.map((label, idx) => {
                  const done = idx + 1 <= activeSelectedContract.approvalStep;
                  return (
                    <div
                      key={label}
                      className={`rounded-xl p-2.5 text-[11px] ${
                        done
                          ? 'bg-[#6366F1]/10 font-semibold text-[#4F46E5] dark:text-[#818CF8]'
                          : 'bg-[#F5F7FB] text-[#667085] dark:bg-[#0B1020] dark:text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-1">
                        <CheckCircle2 className={`h-3.5 w-3.5 ${done ? 'opacity-100' : 'opacity-30'}`} />
                        <span>مرحله {toPersianDigits(idx + 1)}</span>
                      </div>
                      <div className="mt-1">{label}</div>
                    </div>
                  );
                })}
              </div>
              {activeSelectedContract.approvalStep < 4 && (
                <button
                  type="button"
                  onClick={() => advanceContractStage(activeSelectedContract.id)}
                  className="mt-3 w-full rounded-xl bg-[#6366F1] py-2 text-xs font-medium text-white hover:bg-[#5558E6]"
                >
                  ارتقا به مرحله بعدی گردش تأیید
                </button>
              )}
            </div>

            {/* AI Risk Analysis */}
            <div className="rounded-2xl border border-[#6366F1]/30 bg-[#6366F1]/5 p-4">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#4F46E5] dark:text-[#818CF8]">
                  <Bot className="h-4 w-4" />
                  <span>تحلیل ریسک هوشمند قرارداد (نسخه آزمایشی)</span>
                </div>
                <StatusLabel label={`ریسک ${activeSelectedContract.riskLevel}`} />
              </div>
              <p className="text-xs leading-relaxed text-[#151A2D] dark:text-slate-200">
                {activeSelectedContract.riskAnalysis}
              </p>
            </div>

            {/* Files + Demo Upload */}
            <div className="rounded-2xl border border-[#E7EAF2] p-4 dark:border-[#1E2642]">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold text-[#151A2D] dark:text-white">پیوست‌های قرارداد</span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E7EAF2] px-2.5 py-1 text-[11px] font-medium hover:bg-[#F5F7FB] dark:border-[#1E2642] dark:hover:bg-[#1A213A]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>بارگذاری فایل نمایشی</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) showToast('success', 'فایل پیوست شد', file.name);
                    }}
                  />
                </label>
              </div>
              <div className="space-y-2">
                {activeSelectedContract.files.map((f, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded-xl bg-[#F5F7FB] px-3 py-2 text-xs dark:bg-[#0B1020]">
                    <span className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-[#6366F1]" />
                      {f}
                    </span>
                    <button
                      type="button"
                      onClick={() => showToast('info', 'پیش‌نمایش فایل نمایشی', f)}
                      className="text-[11px] font-medium text-[#6366F1] hover:underline"
                    >
                      مشاهده
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Notes */}
            <div className="rounded-2xl border border-[#E7EAF2] p-4 dark:border-[#1E2642]">
              <h4 className="mb-3 text-xs font-bold text-[#151A2D] dark:text-white">
                یادداشت‌های حقوقی و کارشناسی
              </h4>
              <div className="mb-3 space-y-2">
                {activeSelectedContract.notes.length === 0 ? (
                  <p className="text-xs text-[#667085]">هنوز یادداشتی ثبت نشده است.</p>
                ) : (
                  activeSelectedContract.notes.map((n) => (
                    <div key={n.id} className="rounded-xl bg-[#F5F7FB] p-3 text-xs dark:bg-[#0B1020]">
                      <div className="flex items-center justify-between text-[11px] text-[#667085]">
                        <span className="font-semibold text-[#151A2D] dark:text-slate-200">{n.author}</span>
                        <span>{persianDate(n.date)}</span>
                      </div>
                      <p className="mt-1 text-[#151A2D] dark:text-slate-200">{n.text}</p>
                    </div>
                  ))
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addContractNote(activeSelectedContract.id, noteInput);
                  setNoteInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="ثبت یادداشت حقوقی جدید..."
                  className="flex-1 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[#6366F1] focus:outline-none dark:border-[#1E2642] dark:bg-[#0B1020]"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#0B1020] px-3.5 py-2 text-xs font-medium text-white dark:bg-[#6366F1]"
                >
                  ثبت
                </button>
              </form>
            </div>
          </div>
        )}
      </Drawer>

      {/* New Contract Modal */}
      <Modal
        open={newContractOpen}
        onClose={() => setNewContractOpen(false)}
        title="ثبت پیش‌نویس قرارداد جدید"
        maxWidth="md"
      >
        <form onSubmit={handleCreateContract} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">عنوان قرارداد</label>
            <input
              type="text"
              required
              value={newCtrTitle}
              onChange={(e) => setNewCtrTitle(e.target.value)}
              placeholder="مثال: پیمان تجهیز سیستم روشنایی برج ارگ"
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">طرف قرارداد</label>
            <input
              type="text"
              required
              value={newCtrParty}
              onChange={(e) => setNewCtrParty(e.target.value)}
              placeholder="نام شرکت یا شخص حقیقی"
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">مبلغ کل (میلیون تومان)</label>
            <input
              type="number"
              value={newCtrAmount}
              onChange={(e) => setNewCtrAmount(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewContractOpen(false)}
              className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs font-medium dark:border-[#1E2642]"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ثبت قرارداد</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
