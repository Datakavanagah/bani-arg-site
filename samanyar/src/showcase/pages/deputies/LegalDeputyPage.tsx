import {contractColumns} from './ContractColumns';
import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  Bot,
  Building2,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Plus,
  RotateCcw,
  Scale,
  Trash2,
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
import { Contract, GuaranteeItem, LegalCase, RealEstateItem } from '../../types';
import { downloadCsv, downloadTextFile, formatCurrency, toPersianDigits } from '../../utils/format';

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
    currentUserName,
    addContractNote,
    advanceContractStage,
    createContract,
    addContractFile,
    removeContractFile,
    extendContract,
    returnContractForRevision,
    toggleContractClosed,
    deleteContract,
    createLegalCase,
    toggleLegalCaseStatus,
    deleteLegalCase,
    createRealEstate,
    deleteRealEstate,
    createGuarantee,
    updateGuaranteeStatus,
    deleteGuarantee,
    showToast,
  } = useApp();

  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [revisionOpen, setRevisionOpen] = useState(false);
  const [revisionReason, setRevisionReason] = useState('');
  const [confirmDeleteContract, setConfirmDeleteContract] = useState(false);
  const [previewFile, setPreviewFile] = useState<string | null>(null);

  const [caseFilter, setCaseFilter] = useState<'همه' | 'باز' | 'بسته'>('همه');
  const [newContractOpen, setNewContractOpen] = useState(false);
  const [newCtrTitle, setNewCtrTitle] = useState('');
  const [newCtrParty, setNewCtrParty] = useState('');
  const [newCtrAmount, setNewCtrAmount] = useState('12000');

  const [caseModalOpen, setCaseModalOpen] = useState(false);
  const [caseTitle, setCaseTitle] = useState('');
  const [caseType, setCaseType] = useState<LegalCase['type']>('دعاوی پیمانکاری');
  const [caseCourt, setCaseCourt] = useState('');
  const [caseSession, setCaseSession] = useState('۱۴۰۴/۱۰/۲۵');
  const [caseClaim, setCaseClaim] = useState('0');
  const [caseSummary, setCaseSummary] = useState('');

  const [estateModalOpen, setEstateModalOpen] = useState(false);
  const [estateTitle, setEstateTitle] = useState('');
  const [estateLocation, setEstateLocation] = useState('');
  const [estateArea, setEstateArea] = useState('500');
  const [estateDeed, setEstateDeed] = useState<RealEstateItem['deedStatus']>('سند تک‌برگ');
  const [estateValue, setEstateValue] = useState('25000');

  const [guaranteeModalOpen, setGuaranteeModalOpen] = useState(false);
  const [grTitle, setGrTitle] = useState('');
  const [grBank, setGrBank] = useState('بانک ملت');
  const [grType, setGrType] = useState<GuaranteeItem['type']>('حسن انجام کار');
  const [grAmount, setGrAmount] = useState('5000');
  const [grExpiry, setGrExpiry] = useState('۱۴۰۵/۰۶/۳۰');
  const [grStatus, setGrStatus] = useState<GuaranteeItem['status']>('معتبر');

  const activeSelectedContract =
    selectedContract ? contracts.find((c) => c.id === selectedContract.id) || null : null;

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
      owner: currentUserName,
      amount: Number(newCtrAmount) || 5000,
      expiryDaysLeft: 365,
      riskLevel: 'متوسط',
      riskAnalysis: 'تحلیل اولیه سامانه: نیاز به تطبیق بند فورس ماژور و ضمانت‌نامه حسن انجام کار با آیین‌نامه معاملات.',
    });
    setNewCtrTitle('');
    setNewCtrParty('');
    setNewContractOpen(false);
  };

  const handleCreateCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseTitle.trim() || !caseCourt.trim()) return;
    createLegalCase({
      title: caseTitle.trim(),
      type: caseType,
      status: 'باز',
      owner: currentUserName,
      court: caseCourt.trim(),
      nextSession: caseSession.trim() || '۱۴۰۴/۱۱/۰۱',
      claimAmount: Number(caseClaim) || 0,
      summary: caseSummary.trim() || 'پرونده ثبت‌شده جهت پیگیری حقوقی.',
    });
    setCaseTitle('');
    setCaseCourt('');
    setCaseClaim('0');
    setCaseSummary('');
    setCaseModalOpen(false);
  };

  const handleCreateEstate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!estateTitle.trim() || !estateLocation.trim()) return;
    createRealEstate({
      title: estateTitle.trim(),
      location: estateLocation.trim(),
      areaSqm: Number(estateArea) || 100,
      deedStatus: estateDeed,
      estimatedValue: Number(estateValue) || 1000,
    });
    setEstateTitle('');
    setEstateLocation('');
    setEstateModalOpen(false);
  };

  const handleCreateGuarantee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!grTitle.trim() || !grBank.trim()) return;
    createGuarantee({
      title: grTitle.trim(),
      bank: grBank.trim(),
      type: grType,
      amount: Number(grAmount) || 1000,
      expiryDate: grExpiry.trim() || '۱۴۰۵/۰۹/۲۰',
      status: grStatus,
    });
    setGrTitle('');
    setGuaranteeModalOpen(false);
  };

  const handleDownloadContractSummary = (ctr: Contract) => {
    const lines = [
      `سامانه ${settings.organizationName} — خلاصه قرارداد`,
      `========================================`,
      `کد قرارداد: ${ctr.code}`,
      `عنوان: ${ctr.title}`,
      `طرف قرارداد: ${ctr.party}`,
      `مبلغ: ${formatCurrency(ctr.amount, settings.currencyUnit)}`,
      `تاریخ شروع: ${ctr.startDate}`,
      `تاریخ پایان: ${ctr.endDate}`,
      `روزهای باقی‌مانده: ${ctr.expiryDaysLeft}`,
      `مسئول پرونده: ${ctr.owner}`,
      `وضعیت بررسی: ${ctr.reviewStatus}`,
      `وضعیت بایگانی: ${ctr.isClosed ? 'خاتمه‌یافته' : 'فعال'}`,
      `سطح ریسک: ${ctr.riskLevel}`,
      `تحلیل ریسک: ${ctr.riskAnalysis}`,
      ``,
      `پیوست‌ها (${ctr.files.length}):`,
      ...(ctr.files.length ? ctr.files.map((f) => `- ${f}`) : ['- پیوستی ثبت نشده است']),
      ``,
      `یادداشت‌ها (${ctr.notes.length}):`,
      ...(ctr.notes.length ? ctr.notes.map((n) => `[${n.date}] ${n.author}: ${n.text}`) : ['- یادداشتی ثبت نشده است']),
    ];
    downloadTextFile(`${ctr.code}.txt`, lines.join('\n'));
    showToast('success', 'خلاصه قرارداد دانلود شد', `${ctr.code}.txt`);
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
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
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
              <div className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                {toPersianDigits(guarantees.filter((g) => g.status === 'نزدیک به انقضا').length)} ضمانت‌نامه نیازمند تمدید
              </div>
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
                    className="cursor-pointer rounded-xl border border-[#E7EAF2] p-3.5 transition-colors brand-border-hover dark:border-[#1D2642]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{c.title}</div>
                        <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                          طرف قرارداد: {c.party} · انقضا: {c.endDate}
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
                  <div key={lc.id} className="rounded-xl bg-[#F5F7FB] p-3.5 dark:bg-[#080C18]">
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
          columns={contractColumns<Contract>(settings)}
        />
      )}

      {/* Legal Cases */}
      {section === 'cases' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {(['همه', 'باز', 'بسته'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setCaseFilter(tab)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
                    caseFilter === tab
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'border border-[#E7EAF2] bg-white text-[#667085] dark:border-[#1D2642] dark:bg-[#11162A] dark:text-slate-300'
                  }`}
                >
                  پرونده‌های {tab}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setCaseModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ثبت پرونده جدید</span>
            </button>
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
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleLegalCaseStatus(r.id)}
                      className="rounded-lg border border-[#E7EAF2] px-2.5 py-1 text-[11px] font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#1A213A]"
                    >
                      {r.status === 'باز' ? 'بستن' : 'بازگشایی'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteLegalCase(r.id)}
                      aria-label={`حذف پرونده ${r.code}`}
                      className="rounded-lg p-1.5 text-[#D64545] hover:bg-[#F26B6B]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}

      {/* Real Estate */}
      {section === 'realestate' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#667085] dark:text-slate-400">
              {toPersianDigits(realEstate.length)} ملک و دارایی ثبت‌شده
            </span>
            <button
              type="button"
              onClick={() => setEstateModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ثبت ملک جدید</span>
            </button>
          </div>
          {realEstate.length === 0 ? (
            <Card className="py-10 text-center text-xs text-[#667085] dark:text-slate-400">
              هنوز ملکی ثبت نشده است. با دکمه «ثبت ملک جدید» نخستین ملک را اضافه کنید.
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {realEstate.map((re) => (
                <Card key={re.id}>
                  <div className="mb-3 flex items-center justify-between">
                    <Building2 className="h-5 w-5 text-[#6366F1]" />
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

      {/* Guarantees */}
      {section === 'guarantees' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setGuaranteeModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ثبت ضمانت‌نامه جدید</span>
            </button>
          </div>
          <DataTable
            data={guarantees}
            keyExtractor={(r) => r.id}
            columns={[
              { key: 'code', header: 'شماره ضمانت‌نامه', render: (r) => <span className="font-mono">{r.code}</span> },
              { key: 'title', header: 'عنوان', render: (r) => <span className="font-semibold">{r.title}</span> },
              { key: 'bank', header: 'بانک صادرکننده', render: (r) => r.bank },
              { key: 'type', header: 'نوع تضمین', render: (r) => r.type },
              { key: 'amount', header: 'مبلغ', render: (r) => <span className="font-semibold tabular-nums">{formatCurrency(r.amount, settings.currencyUnit)}</span> },
              { key: 'expiry', header: 'تاریخ سررسید', render: (r) => <span className="tabular-nums">{r.expiryDate}</span> },
              {
                key: 'status',
                header: 'وضعیت',
                render: (r) => (
                  <select
                    value={r.status}
                    onChange={(e) => updateGuaranteeStatus(r.id, e.target.value as GuaranteeItem['status'])}
                    className="rounded-lg border border-[#E7EAF2] bg-[#F5F7FB] px-2 py-1 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
                  >
                    <option value="معتبر">معتبر</option>
                    <option value="نزدیک به انقضا">نزدیک به انقضا</option>
                    <option value="آزادشده">آزادشده</option>
                  </select>
                ),
              },
              {
                key: 'delete',
                header: 'حذف',
                render: (r) => (
                  <button
                    type="button"
                    onClick={() => deleteGuarantee(r.id)}
                    aria-label={`حذف ضمانت‌نامه ${r.code}`}
                    className="rounded-lg p-1.5 text-[#D64545] hover:bg-[#F26B6B]/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ),
              },
            ]}
          />
        </div>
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
              className="rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              مدیریت کامل جلسات
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {legalCases.map((lc) => (
              <div key={lc.id} className="rounded-xl border border-[#E7EAF2] p-4 dark:border-[#1D2642]">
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
              <div key={m.id} className="rounded-xl bg-[#F5F7FB] p-4 dark:bg-[#080C18]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#151A2D] dark:text-white">{m.title}</span>
                  <StatusLabel label={m.status} />
                </div>
                <div className="mt-1.5 text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
                  {m.date} · ساعت {m.time} · {m.location}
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
              <div key={i} className="flex flex-col justify-between rounded-xl border border-[#E7EAF2] p-4 dark:border-[#1D2642]">
                <div>
                  <div className="text-xs font-bold text-[#151A2D] dark:text-white">{adv.name}</div>
                  <div className="mt-1 text-[11px] font-medium text-[#6366F1]">{adv.role}</div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#667085] dark:text-slate-400">{adv.specialty}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#E7EAF2] pt-3 dark:border-[#1D2642]">
                  <span className="text-[11px] text-[#667085] tabular-nums">
                    {toPersianDigits(adv.activeFiles)} پرونده فعال
                  </span>
                  <button
                    type="button"
                    onClick={() => showToast('success', 'درخواست نظر کارشناسی ارسال شد', adv.name)}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-semibold brand-soft brand-soft-hover transition-colors"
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
        onClose={() => {
          setSelectedContract(null);
          setRevisionOpen(false);
          setConfirmDeleteContract(false);
        }}
        title={activeSelectedContract?.title || ''}
        subtitle={
          activeSelectedContract
            ? `${activeSelectedContract.code} · طرف قرارداد: ${activeSelectedContract.party}`
            : ''
        }
      >
        {activeSelectedContract && (
          <div className="space-y-5">
            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/70 p-3 dark:border-[#1D2642] dark:bg-[#080C18]">
                <div className="text-[10px] text-[#667085] dark:text-slate-400">مبلغ قرارداد</div>
                <div className="mt-1 text-xs font-extrabold text-[#18B6A4] tabular-nums">
                  {formatCurrency(activeSelectedContract.amount, settings.currencyUnit)}
                </div>
              </div>
              <div className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/70 p-3 dark:border-[#1D2642] dark:bg-[#080C18]">
                <div className="text-[10px] text-[#667085] dark:text-slate-400">بازه اعتبار</div>
                <div className="mt-1 text-[11px] font-semibold text-[#151A2D] dark:text-slate-200 tabular-nums">
                  {activeSelectedContract.startDate} تا {activeSelectedContract.endDate}
                </div>
              </div>
              <div className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/70 p-3 dark:border-[#1D2642] dark:bg-[#080C18]">
                <div className="text-[10px] text-[#667085] dark:text-slate-400">مانده تا انقضا</div>
                <div
                  className={`mt-1 text-xs font-extrabold tabular-nums ${
                    activeSelectedContract.expiryDaysLeft <= 30
                      ? 'text-[#D64545] dark:text-[#F26B6B]'
                      : 'text-[#151A2D] dark:text-white'
                  }`}
                >
                  {toPersianDigits(activeSelectedContract.expiryDaysLeft)} روز
                </div>
              </div>
              <div className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/70 p-3 dark:border-[#1D2642] dark:bg-[#080C18]">
                <div className="text-[10px] text-[#667085] dark:text-slate-400">مسئول / وضعیت</div>
                <div className="mt-1 truncate text-[11px] font-semibold text-[#151A2D] dark:text-slate-200">
                  {activeSelectedContract.owner}
                </div>
              </div>
            </div>

            {/* Approval Workflow Stepper */}
            <div className="rounded-2xl border border-[#E7EAF2] p-4 dark:border-[#1D2642]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#151A2D] dark:text-white">
                  گردش تأیید قرارداد
                </span>
                <div className="flex items-center gap-2">
                  {activeSelectedContract.isClosed && <StatusLabel label="خاتمه‌یافته" />}
                  <StatusLabel label={activeSelectedContract.reviewStatus} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {APPROVAL_STEPS.map((label, idx) => {
                  const done = idx + 1 <= activeSelectedContract.approvalStep;
                  return (
                    <div
                      key={label}
                      className={`rounded-xl p-2.5 text-[11px] ${
                        done
                          ? 'bg-[#6366F1]/10 font-semibold brand-text'
                          : 'bg-[#F5F7FB] text-[#667085] dark:bg-[#080C18] dark:text-slate-400'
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
              {activeSelectedContract.approvalStep < 4 && !activeSelectedContract.isClosed && (
                <button
                  type="button"
                  onClick={() => advanceContractStage(activeSelectedContract.id)}
                  className="mt-3 w-full rounded-xl bg-[var(--accent-primary)] py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  ارتقا به مرحله بعدی گردش تأیید
                </button>
              )}

              {/* Lifecycle Actions */}
              <div className="mt-3 flex flex-wrap gap-2 border-t border-[#E7EAF2] pt-3 dark:border-[#1D2642]">
                <button
                  type="button"
                  onClick={() => setRevisionOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] px-3 py-1.5 text-[11px] font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#1A213A]"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-amber-500" />
                  <span>ارجاع برای اصلاح</span>
                </button>
                <button
                  type="button"
                  onClick={() => extendContract(activeSelectedContract.id, 90)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] px-3 py-1.5 text-[11px] font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#1A213A]"
                >
                  <CalendarPlus className="h-3.5 w-3.5 text-[#18B6A4]" />
                  <span>تمدید ۹۰ روزه</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleContractClosed(activeSelectedContract.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] px-3 py-1.5 text-[11px] font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#1A213A]"
                >
                  <Archive className="h-3.5 w-3.5 text-[#6366F1]" />
                  <span>{activeSelectedContract.isClosed ? 'بازگشایی قرارداد' : 'خاتمه و بایگانی'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadContractSummary(activeSelectedContract)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] px-3 py-1.5 text-[11px] font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#1A213A]"
                >
                  <Download className="h-3.5 w-3.5 text-[#6366F1]" />
                  <span>دانلود خلاصه (.txt)</span>
                </button>
                {confirmDeleteContract ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        deleteContract(activeSelectedContract.id);
                        setSelectedContract(null);
                        setConfirmDeleteContract(false);
                      }}
                      className="rounded-xl bg-[#D64545] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#C03A3A]"
                    >
                      تأیید حذف نهایی
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteContract(false)}
                      className="rounded-xl border border-[#E7EAF2] px-2.5 py-1.5 text-[11px] dark:border-[#1D2642]"
                    >
                      لغو
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteContract(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#F26B6B]/40 px-3 py-1.5 text-[11px] font-medium text-[#D64545] hover:bg-[#F26B6B]/10 dark:text-[#F26B6B]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>حذف قرارداد</span>
                  </button>
                )}
              </div>

              {revisionOpen && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    returnContractForRevision(activeSelectedContract.id, revisionReason);
                    setRevisionReason('');
                    setRevisionOpen(false);
                  }}
                  className="mt-3 flex gap-2"
                >
                  <input
                    type="text"
                    value={revisionReason}
                    onChange={(e) => setRevisionReason(e.target.value)}
                    placeholder="علت ارجاع برای اصلاح (مثلاً بازنگری بند خسارت)..."
                    className="flex-1 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-amber-700"
                  >
                    ثبت ارجاع
                  </button>
                </form>
              )}
            </div>

            {/* AI Risk Analysis */}
            <div className="rounded-2xl border border-[#6366F1]/30 bg-[#6366F1]/5 p-4">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold brand-text">
                  <Bot className="h-4 w-4" />
                  <span>تحلیل ریسک هوشمند قرارداد</span>
                </div>
                <StatusLabel label={`ریسک ${activeSelectedContract.riskLevel}`} />
              </div>
              <p className="text-xs leading-relaxed text-[#151A2D] dark:text-slate-200">
                {activeSelectedContract.riskAnalysis}
              </p>
            </div>

            {/* Files + Real Local Attachment Management */}
            <div className="rounded-2xl border border-[#E7EAF2] p-4 dark:border-[#1D2642]">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold text-[#151A2D] dark:text-white">
                  پیوست‌های قرارداد ({toPersianDigits(activeSelectedContract.files.length)})
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E7EAF2] px-2.5 py-1 text-[11px] font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#1A213A]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>افزودن پیوست</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        addContractFile(activeSelectedContract.id, file.name);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
              </div>
              <div className="space-y-2">
                {activeSelectedContract.files.length === 0 ? (
                  <p className="text-xs text-[#667085] dark:text-slate-400">
                    هنوز فایلی پیوست نشده است. می‌توانید نسخه قرارداد یا ضمانت‌نامه را اضافه کنید.
                  </p>
                ) : (
                  activeSelectedContract.files.map((f, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F7FB] px-3 py-2 text-xs dark:bg-[#080C18]">
                      <span className="flex min-w-0 items-center gap-2">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-[#6366F1]" />
                        <span className="truncate">{f}</span>
                      </span>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewFile(f)}
                          className="text-[11px] font-medium brand-text hover:underline"
                        >
                          مشاهده
                        </button>
                        <button
                          type="button"
                          onClick={() => removeContractFile(activeSelectedContract.id, f)}
                          aria-label={`حذف پیوست ${f}`}
                          className="rounded p-1 text-[#D64545] hover:bg-[#F26B6B]/10"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Notes */}
            <div className="rounded-2xl border border-[#E7EAF2] p-4 dark:border-[#1D2642]">
              <h4 className="mb-3 text-xs font-bold text-[#151A2D] dark:text-white">
                یادداشت‌های حقوقی و کارشناسی
              </h4>
              <div className="mb-3 space-y-2">
                {activeSelectedContract.notes.length === 0 ? (
                  <p className="text-xs text-[#667085]">هنوز یادداشتی ثبت نشده است.</p>
                ) : (
                  activeSelectedContract.notes.map((n) => (
                    <div key={n.id} className="rounded-xl bg-[#F5F7FB] p-3 text-xs dark:bg-[#080C18]">
                      <div className="flex items-center justify-between text-[11px] text-[#667085]">
                        <span className="font-semibold text-[#151A2D] dark:text-slate-200">{n.author}</span>
                        <span>{n.date}</span>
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
                  className="flex-1 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#0B1020] px-3.5 py-2 text-xs font-medium text-white dark:bg-[var(--accent-primary)]"
                >
                  ثبت
                </button>
              </form>
            </div>
          </div>
        )}
      </Drawer>

      {/* Attachment Preview Modal */}
      <Modal
        open={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        title="پیش‌نمایش مشخصات پیوست"
        maxWidth="sm"
      >
        {previewFile && activeSelectedContract && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-[#F5F7FB] p-3.5 dark:bg-[#080C18]">
              <FileText className="h-8 w-8 shrink-0 text-[#6366F1]" />
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-[#151A2D] dark:text-white">{previewFile}</div>
                <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                  قرارداد: {activeSelectedContract.code} · ذخیره‌سازی محلی مرورگر
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#667085] dark:text-slate-400">
              در حالت محلی، تنها نام و ارتباط این پیوست با پرونده قرارداد ثبت می‌شود. برای دریافت نسخه متنی مشخصات کامل قرارداد و فهرست پیوست‌ها می‌توانید روی دکمه دانلود کلیک کنید.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]"
              >
                بستن
              </button>
              <button
                type="button"
                onClick={() => handleDownloadContractSummary(activeSelectedContract)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>دانلود خلاصه قرارداد</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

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
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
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
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">مبلغ کل (میلیون تومان)</label>
            <input
              type="number"
              value={newCtrAmount}
              onChange={(e) => setNewCtrAmount(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewContractOpen(false)}
              className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs font-medium dark:border-[#1D2642]"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ثبت قرارداد</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* New Legal Case Modal */}
      <Modal
        open={caseModalOpen}
        onClose={() => setCaseModalOpen(false)}
        title="ثبت پرونده حقوقی جدید"
        maxWidth="md"
      >
        <form onSubmit={handleCreateCase} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">موضوع پرونده</label>
            <input
              type="text"
              required
              value={caseTitle}
              onChange={(e) => setCaseTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">دسته‌بندی</label>
              <select
                value={caseType}
                onChange={(e) => setCaseType(e.target.value as LegalCase['type'])}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="دعاوی پیمانکاری">دعاوی پیمانکاری</option>
                <option value="ملکی">ملکی</option>
                <option value="کارگری">کارگری</option>
                <option value="تجاری">تجاری</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">مرجع رسیدگی</label>
              <input
                type="text"
                required
                value={caseCourt}
                onChange={(e) => setCaseCourt(e.target.value)}
                placeholder="مثال: شعبه ۴ دادگاه حقوقی"
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">موعد جلسه بعدی</label>
              <input
                type="text"
                value={caseSession}
                onChange={(e) => setCaseSession(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">خواسته مالی (میلیون {settings.currencyUnit})</label>
              <input
                type="number"
                value={caseClaim}
                onChange={(e) => setCaseClaim(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">خلاصه پرونده</label>
            <textarea
              rows={2}
              value={caseSummary}
              onChange={(e) => setCaseSummary(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCaseModalOpen(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white">
              ثبت پرونده
            </button>
          </div>
        </form>
      </Modal>

      {/* New Real Estate Modal */}
      <Modal
        open={estateModalOpen}
        onClose={() => setEstateModalOpen(false)}
        title="ثبت ملک یا دارایی جدید"
        maxWidth="md"
      >
        <form onSubmit={handleCreateEstate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">عنوان ملک</label>
            <input
              type="text"
              required
              value={estateTitle}
              onChange={(e) => setEstateTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">موقعیت مکانی</label>
            <input
              type="text"
              required
              value={estateLocation}
              onChange={(e) => setEstateLocation(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">مساحت (مترمربع)</label>
              <input
                type="number"
                value={estateArea}
                onChange={(e) => setEstateArea(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">وضعیت سند</label>
              <select
                value={estateDeed}
                onChange={(e) => setEstateDeed(e.target.value as RealEstateItem['deedStatus'])}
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
                value={estateValue}
                onChange={(e) => setEstateValue(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEstateModalOpen(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white">
              ثبت ملک
            </button>
          </div>
        </form>
      </Modal>

      {/* New Guarantee Modal */}
      <Modal
        open={guaranteeModalOpen}
        onClose={() => setGuaranteeModalOpen(false)}
        title="ثبت ضمانت‌نامه بانکی جدید"
        maxWidth="md"
      >
        <form onSubmit={handleCreateGuarantee} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">عنوان ضمانت‌نامه</label>
            <input
              type="text"
              required
              value={grTitle}
              onChange={(e) => setGrTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">بانک صادرکننده</label>
              <input
                type="text"
                required
                value={grBank}
                onChange={(e) => setGrBank(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">نوع تضمین</label>
              <select
                value={grType}
                onChange={(e) => setGrType(e.target.value as GuaranteeItem['type'])}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="حسن انجام کار">حسن انجام کار</option>
                <option value="پیش‌پرداخت">پیش‌پرداخت</option>
                <option value="شرکت در مناقصه">شرکت در مناقصه</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">مبلغ (میلیون {settings.currencyUnit})</label>
              <input
                type="number"
                value={grAmount}
                onChange={(e) => setGrAmount(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">تاریخ سررسید</label>
              <input
                type="text"
                value={grExpiry}
                onChange={(e) => setGrExpiry(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">وضعیت</label>
              <select
                value={grStatus}
                onChange={(e) => setGrStatus(e.target.value as GuaranteeItem['status'])}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="معتبر">معتبر</option>
                <option value="نزدیک به انقضا">نزدیک به انقضا</option>
                <option value="آزادشده">آزادشده</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setGuaranteeModalOpen(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white">
              ثبت ضمانت‌نامه
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
