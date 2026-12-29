import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Check,
  FileSpreadsheet,
  Landmark,
  Lock,
  Plus,
  ShoppingCart,
  Trash2,
  Users,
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
import { MONTHLY_CASHFLOW_DATA } from '../../data/mockData';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusLabel } from '../../components/ui/StatusLabel';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SubmenuBar } from '../../components/ui/SubmenuBar';
import { DeputyCommandBoard, DeputyCommandHero } from '../../components/deputy/DeputyCommandWorkspace';
import { CustomChartTooltip, formatPersianTick } from '../../components/charts/ChartTooltip';
import { downloadCsv, formatCurrency, formatPercent, toPersianDigits } from '../../utils/format';

const SUBMENUS = [
  { id: 'dashboard', label: 'داشبورد اداری و مالی' },
  { id: 'accounting', label: 'حسابداری' },
  { id: 'treasury', label: 'خزانه‌داری' },
  { id: 'revenue', label: 'درآمد و هزینه' },
  { id: 'budget', label: 'بودجه' },
  { id: 'hr', label: 'منابع انسانی' },
  { id: 'personnel', label: 'پرسنلی' },
  { id: 'payroll', label: 'حقوق و دستمزد' },
  { id: 'secretariat', label: 'دبیرخانه' },
  { id: 'procurement', label: 'خرید و تأمین' },
  { id: 'reports', label: 'گزارش‌های مالی' },
];

type AccountingTab =
  | 'ledger'
  | 'entries'
  | 'ar'
  | 'ap'
  | 'invoices'
  | 'reconciliation'
  | 'balance_sheet'
  | 'income_statement'
  | 'turnover'
  | 'close_period';

const ACCOUNTING_TABS: { id: AccountingTab; label: string }[] = [
  { id: 'ledger', label: 'دفتر کل' },
  { id: 'entries', label: 'اسناد حسابداری' },
  { id: 'ar', label: 'حساب‌های دریافتنی' },
  { id: 'ap', label: 'حساب‌های پرداختنی' },
  { id: 'invoices', label: 'فاکتورها' },
  { id: 'reconciliation', label: 'مغایرت‌گیری بانکی' },
  { id: 'balance_sheet', label: 'ترازنامه' },
  { id: 'income_statement', label: 'صورت سود و زیان' },
  { id: 'turnover', label: 'گزارش گردش حساب' },
  { id: 'close_period', label: 'بستن دوره مالی' },
];

export const FinanceDeputyPage: React.FC = () => {
  const { section = 'dashboard' } = useParams();
  const navigate = useNavigate();
  const {
    requests,
    accountingEntries,
    invoices,
    bankRec,
    personnel,
    projects,
    isCustomSetup,
    settings,
    theme,
    handleRequestAction,
    createAccountingEntry,
    deleteAccountingEntry,
    createInvoice,
    markInvoicePaid,
    deleteInvoice,
    createBankRec,
    toggleBankReconciliation,
    deleteBankRec,
    createPersonnel,
    togglePersonnelStatus,
    deletePersonnel,
    openAssistantWithPrompt,
    showToast,
  } = useApp();

  const [accTab, setAccTab] = useState<AccountingTab>('ledger');
  const [entryModal, setEntryModal] = useState(false);
  const [entryCode, setEntryCode] = useState('۱۱۱۰۱');
  const [entryTitle, setEntryTitle] = useState('بانک ملت — حساب جاری مرکزی');
  const [entryDesc, setEntryDesc] = useState('');
  const [entryDebit, setEntryDebit] = useState('0');
  const [entryCredit, setEntryCredit] = useState('0');

  const [invoiceModal, setInvoiceModal] = useState(false);
  const [invParty, setInvParty] = useState('');
  const [invType, setInvType] = useState<'فروش' | 'خرید'>('فروش');
  const [invDue, setInvDue] = useState('۱۴۰۴/۱۰/۳۰');
  const [invAmount, setInvAmount] = useState('5000');

  const [bankRecModal, setBankRecModal] = useState(false);
  const [brBank, setBrBank] = useState('بانک ملت');
  const [brRef, setBrRef] = useState('');
  const [brDesc, setBrDesc] = useState('');
  const [brAmount, setBrAmount] = useState('2000');

  const [personModal, setPersonModal] = useState(false);
  const [perName, setPerName] = useState('');
  const [perUnit, setPerUnit] = useState('مالی و اداری');
  const [perPos, setPerPos] = useState('');
  const [perType, setPerType] = useState<'تمام‌وقت' | 'پروژه‌ای' | 'مشاور'>('تمام‌وقت');
  const [perSalary, setPerSalary] = useState('25');

  const [periodClosed, setPeriodClosed] = useState(false);
  const [cashChartMode, setCashChartMode] = useState<'cash_income' | 'income_expense'>('cash_income');
  const [letters, setLetters] = useState(() =>
    isCustomSetup
      ? []
      : [
          { code: 'SEC-404-812', type: 'صادره', title: 'ابلاغ مصوبه تأمین اعتبار فاز ۲ مجتمع ارگ', unit: 'مدیریت مالی', date: '۱۴۰۴/۰۹/۲۰' },
          { code: 'SEC-404-809', type: 'وارده', title: 'استعلام شهرداری منطقه ۲۲ درباره عوارض نوسازی', unit: 'امور حقوقی', date: '۱۴۰۴/۰۹/۱۹' },
          { code: 'SEC-404-804', type: 'صادره', title: 'درخواست تمدید ضمانت‌نامه حسن انجام کار بانک ملت', unit: 'خزانه‌داری', date: '۱۴۰۴/۰۹/۱۸' },
        ]
  );
  const [letterTitle, setLetterTitle] = useState('');
  const [letterType, setLetterType] = useState<'وارده' | 'صادره'>('صادره');

  const pendingPayments = requests.filter(
    (r) => r.type === 'درخواست پرداخت' && r.status === 'در انتظار تأیید'
  );
  const purchaseRequests = requests.filter(
    (r) => r.type === 'درخواست خرید' || r.type === 'درخواست تجهیزات'
  );

  // Live financial aggregates
  const totalSalesPaid = invoices.filter((i) => i.type === 'فروش' && i.status === 'پرداخت‌شده').reduce((s, i) => s + i.amount, 0);
  const totalPurchasesPaid = invoices.filter((i) => i.type === 'خرید' && i.status === 'پرداخت‌شده').reduce((s, i) => s + i.amount, 0);
  const totalSalesUnpaid = invoices.filter((i) => i.type === 'فروش' && i.status !== 'پرداخت‌شده').reduce((s, i) => s + i.amount, 0);
  const totalPurchasesUnpaid = invoices.filter((i) => i.type === 'خرید' && i.status !== 'پرداخت‌شده').reduce((s, i) => s + i.amount, 0);
  const totalDebit = accountingEntries.reduce((s, e) => s + e.debit, 0);
  const totalCredit = accountingEntries.reduce((s, e) => s + e.credit, 0);
  const totalPayroll = personnel.reduce((s, p) => s + p.baseSalary, 0);
  const overdueInvoices = invoices.filter((i) => i.status === 'معوق');
  const unmatchedBankRec = bankRec.filter((b) => !b.matched);

  const kpiCash = isCustomSetup ? Math.max(0, totalSalesPaid - totalPurchasesPaid + (totalCredit - totalDebit)) : 199600;
  const kpiIncome = isCustomSetup ? invoices.filter((i) => i.type === 'فروش').reduce((s, i) => s + i.amount, 0) + totalCredit : 520400;
  const kpiExpense = isCustomSetup ? invoices.filter((i) => i.type === 'خرید').reduce((s, i) => s + i.amount, 0) + totalDebit : 368300;
  const kpiNet = kpiIncome - kpiExpense;
  const kpiAR = isCustomSetup ? totalSalesUnpaid : 41200;
  const kpiAP = isCustomSetup ? totalPurchasesUnpaid : 27200;
  const totalProjectBudget = projects.reduce((s, p) => s + p.budgetTotal, 0);
  const totalProjectSpent = projects.reduce((s, p) => s + p.budgetSpent, 0);

  const liveCashflowData = useMemo(() => {
    if (isCustomSetup) {
      return [
        { month: 'شروع دوره', cash: 0, income: 0, expense: 0 },
        { month: 'دوره جاری', cash: kpiCash, income: kpiIncome, expense: kpiExpense },
      ];
    }
    const extraNet = accountingEntries
      .slice(0, Math.max(0, accountingEntries.length - 6))
      .reduce((sum, e) => sum + (e.credit - e.debit), 0);
    return MONTHLY_CASHFLOW_DATA.map((item, idx) =>
      idx === MONTHLY_CASHFLOW_DATA.length - 1 && extraNet !== 0
        ? { ...item, cash: Math.max(0, item.cash + extraNet) }
        : item
    );
  }, [accountingEntries, isCustomSetup, kpiCash, kpiIncome, kpiExpense]);

  const entriesChartData = useMemo(
    () =>
      accountingEntries.slice(0, 7).map((e) => ({
        name: e.docNumber.replace('DOC-1404-', 'سند '),
        بدهکار: e.debit,
        بستانکار: e.credit,
      })),
    [accountingEntries]
  );

  const handleCreateEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryDesc.trim()) return;
    createAccountingEntry({
      date: '۱۴۰۴/۰۹/۲۰',
      accountCode: entryCode,
      accountTitle: entryTitle,
      description: entryDesc.trim(),
      debit: Number(entryDebit) || 0,
      credit: Number(entryCredit) || 0,
      status: 'موقت',
    });
    setEntryDesc('');
    setEntryDebit('0');
    setEntryCredit('0');
    setEntryModal(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="معاونت اداری و مالی"
        subtitle="مدیریت جریان نقدی، حسابداری جامع، خزانه‌داری، بودجه، منابع انسانی، دبیرخانه و تدارکات"
        actions={
          <button
            type="button"
            onClick={() => setEntryModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
          >
            <Plus className="h-4 w-4" />
            <span>ثبت سند حسابداری</span>
          </button>
        }
      />

      <SubmenuBar basePath="/deputies/finance" activeSection={section} items={SUBMENUS} />

      {/* Finance Dashboard */}
      {section === 'dashboard' && (
        <div className="space-y-6">
          <DeputyCommandHero deputyKey="finance" />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">موجودی نقد</div>
              <div className="mt-2 text-lg font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {formatCurrency(kpiCash, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#18B6A4]">
                {isCustomSetup ? `${toPersianDigits(bankRec.length)} تراکنش بانکی` : 'در ۳ حساب بانکی'}
              </div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">درآمد دوره جاری</div>
              <div className="mt-2 text-lg font-extrabold text-[#1E9E75] dark:text-[#34C99A] tabular-nums">
                {formatCurrency(kpiIncome, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">
                {isCustomSetup ? 'بر اساس فاکتورها و اسناد' : 'تحقق ۹۴٪ برنامه'}
              </div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">هزینه کل</div>
              <div className="mt-2 text-lg font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {formatCurrency(kpiExpense, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">
                {isCustomSetup ? 'محاسبه زنده دفتر کل' : '۷۹٪ بودجه مصوب'}
              </div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">سود و زیان خالص</div>
              <div className={`mt-2 text-lg font-extrabold tabular-nums ${kpiNet >= 0 ? 'text-[#6366F1]' : 'text-[#D64545]'}`}>
                {formatCurrency(kpiNet, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#18B6A4]">
                {kpiIncome > 0 ? `حاشیه سود ${formatPercent(Math.round((kpiNet / kpiIncome) * 100))}` : 'بدون داده فروش'}
              </div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">مطالبات</div>
              <div className="mt-2 text-lg font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                {formatCurrency(kpiAR, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">
                {toPersianDigits(overdueInvoices.filter((i) => i.type === 'فروش').length)} فاکتور معوق
              </div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-[#667085] dark:text-slate-400">بدهی‌های جاری</div>
              <div className="mt-2 text-lg font-extrabold text-[#D64545] dark:text-[#F26B6B] tabular-nums">
                {formatCurrency(kpiAP, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">
                {isCustomSetup ? 'فاکتورهای خرید تسویه‌نشده' : 'عمدتاً صورت‌وضعیت پیمان'}
              </div>
            </Card>
          </div>

          <DeputyCommandBoard deputyKey="finance" />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                    جریان نقدی سازمان (فروردین تا آذر ۱۴۰۴)
                  </h3>
                  <p className="text-xs text-[#667085] dark:text-slate-400">
                    روند مانده نقدی، درآمد و هزینه ماهانه (میلیون {settings.currencyUnit})
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-0.5 text-[11px] dark:border-[#1D2642] dark:bg-[#080C18]">
                  <button
                    type="button"
                    onClick={() => setCashChartMode('cash_income')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      cashChartMode === 'cash_income'
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
                    }`}
                  >
                    نقدی و درآمد
                  </button>
                  <button
                    type="button"
                    onClick={() => setCashChartMode('income_expense')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      cashChartMode === 'income_expense'
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
                    }`}
                  >
                    درآمد و هزینه
                  </button>
                </div>
              </div>
              <div className="h-64 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minHeight={240}>
                  <AreaChart data={liveCashflowData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                      tickFormatter={(v) => formatPersianTick(v)}
                    />
                    <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                    {cashChartMode === 'cash_income' ? (
                      <>
                        <Area type="monotone" dataKey="cash" name="موجودی نقد" stroke="#18B6A4" strokeWidth={2.2} fill="#18B6A4" fillOpacity={0.18} />
                        <Area type="monotone" dataKey="income" name="درآمد" stroke="#6366F1" strokeWidth={2.2} fill="#6366F1" fillOpacity={0.1} />
                      </>
                    ) : (
                      <>
                        <Area type="monotone" dataKey="income" name="درآمد" stroke="#6366F1" strokeWidth={2.2} fill="#6366F1" fillOpacity={0.18} />
                        <Area type="monotone" dataKey="expense" name="هزینه" stroke="#F26B6B" strokeWidth={2.2} fill="#F26B6B" fillOpacity={0.12} />
                      </>
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5 space-y-4">
              <div>
                <h3 className="mb-2 text-sm font-bold text-[#151A2D] dark:text-white">
                  بودجه مصوب و مصرف‌شده ۱۴۰۴
                </h3>
                <div className="space-y-3">
                  {(isCustomSetup
                    ? [
                        { title: 'بودجه پروژه‌های ثبت‌شده', approved: Math.max(1, totalProjectBudget), spent: totalProjectSpent },
                        { title: 'حقوق و دستمزد ماهانه پرسنل', approved: Math.max(1, totalPayroll * 12), spent: totalPayroll },
                      ]
                    : [
                        { title: 'پروژه‌های عمرانی و فنی', approved: 325000, spent: 240500 },
                        { title: 'فناوری و تحول دیجیتال', approved: 32000, spent: 22100 },
                        { title: 'عملیاتی، اداری و پرسنلی', approved: 108000, spent: 85300 },
                      ]
                  ).map((b) => {
                    const pct = Math.min(100, Math.round((b.spent / b.approved) * 100));
                    return (
                      <div key={b.title} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium">{b.title}</span>
                          <span className="tabular-nums font-semibold">
                            {formatPercent(pct)} ({formatCurrency(b.spent, settings.currencyUnit)})
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#F5F7FB] dark:bg-[#080C18]">
                          <div className="h-full rounded-full bg-[var(--accent-primary)]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[#6366F1]/30 bg-[#6366F1]/5 p-3.5">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold brand-text">
                  <Bot className="h-4 w-4" />
                  <span>پیشنهاد هوشمند کاهش هزینه</span>
                </div>
                <p className="text-xs leading-relaxed text-[#151A2D] dark:text-slate-200">
                  خرید تجمیعی مصالح مصرفی پروژه‌های کوهک و شهرک پاک از تأمین‌کننده دست‌اول ۶.۵٪ صرفه‌جویی نقدی معادل ۹.۲ میلیارد تومان به همراه دارد.
                </p>
                <button
                  type="button"
                  onClick={() => openAssistantWithPrompt('تحلیل هزینه و جریان نقدی')}
                  className="mt-2 text-xs font-semibold brand-text hover:underline"
                >
                  تحلیل جزئیات در دستیار هوشمند
                </button>
              </div>
            </Card>
          </div>

          {/* Pending Payments + Alerts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                پرداخت‌های منتظر تأیید
              </h3>
              {pendingPayments.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#667085]">پرداخت در انتظار تأییدی وجود ندارد.</p>
              ) : (
                <div className="divide-y divide-[#E7EAF2] dark:divide-[#1D2642]">
                  {pendingPayments.map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{p.title}</div>
                        <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                          {p.code} · {formatCurrency(p.amount || 0, settings.currencyUnit)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRequestAction(p.id, 'تأییدشده', 'تأیید پرداخت مالی')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#34C99A]/15 px-3 py-1.5 text-xs font-semibold text-[#1E9E75] hover:bg-[#34C99A]/25 dark:text-[#34C99A]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>تأیید پرداخت</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="lg:col-span-5">
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                هشدارهای مالی و حسابرسی
              </h3>
              <div className="space-y-2.5">
                {overdueInvoices.length === 0 && unmatchedBankRec.length === 0 ? (
                  <p className="py-5 text-center text-xs text-[#667085] dark:text-slate-400">
                    هیچ هشدار مالی یا مغایرت بانکی باز وجود ندارد.
                  </p>
                ) : (
                  <>
                    {overdueInvoices.map((inv) => (
                      <div key={inv.id} className="flex items-start gap-2.5 rounded-xl border border-[#E7EAF2] p-3 dark:border-[#1D2642]">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        <div>
                          <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                            فاکتور معوق {inv.party} ({formatCurrency(inv.amount, settings.currencyUnit)})
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#667085] dark:text-slate-400">
                            شماره {inv.number} · سررسید: {inv.dueDate}
                          </div>
                        </div>
                      </div>
                    ))}
                    {unmatchedBankRec.length > 0 && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-[#E7EAF2] p-3 dark:border-[#1D2642]">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        <div>
                          <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                            {toPersianDigits(unmatchedBankRec.length)} قلم مغایرت باز در تراکنش‌های بانکی
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#667085] dark:text-slate-400">
                            در انتظار تطبیق نهایی در بخش مغایرت‌گیری بانکی
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Full Accounting Section */}
      {section === 'accounting' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E7EAF2] bg-white p-1.5 dark:border-[#1D2642] dark:bg-[#11162A]">
            {ACCOUNTING_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setAccTab(t.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  accTab === t.id
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'text-[#667085] hover:bg-[#F5F7FB] dark:text-slate-400 dark:hover:bg-[#1A213A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {(accTab === 'ledger' || accTab === 'entries' || accTab === 'turnover') && (
            <DataTable
              data={accountingEntries}
              keyExtractor={(r) => r.id}
              searchFilter={(r, q) =>
                r.description.toLowerCase().includes(q) ||
                r.accountTitle.toLowerCase().includes(q) ||
                r.docNumber.toLowerCase().includes(q)
              }
              columns={[
                { key: 'doc', header: 'شماره سند', render: (r) => <span className="font-mono">{r.docNumber}</span> },
                { key: 'date', header: 'تاریخ', render: (r) => <span className="tabular-nums">{r.date}</span> },
                { key: 'code', header: 'کد حساب', render: (r) => <span className="font-mono">{r.accountCode}</span> },
                { key: 'title', header: 'عنوان حساب', render: (r) => <span className="font-semibold">{r.accountTitle}</span> },
                { key: 'desc', header: 'شرح آرتیکل', render: (r) => r.description },
                { key: 'debit', header: 'بدهکار', render: (r) => <span className="tabular-nums">{r.debit ? formatCurrency(r.debit, settings.currencyUnit) : '—'}</span> },
                { key: 'credit', header: 'بستانکار', render: (r) => <span className="tabular-nums">{r.credit ? formatCurrency(r.credit, settings.currencyUnit) : '—'}</span> },
                { key: 'status', header: 'وضعیت', render: (r) => <StatusLabel label={r.status} /> },
                {
                  key: 'delete',
                  header: 'حذف',
                  render: (r) => (
                    <button
                      type="button"
                      onClick={() => deleteAccountingEntry(r.id)}
                      aria-label={`حذف سند ${r.docNumber}`}
                      className="rounded-lg p-1.5 text-[#D64545] hover:bg-[#F26B6B]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ),
                },
              ]}
            />
          )}

          {(accTab === 'ar' || accTab === 'ap' || accTab === 'invoices') && (
            <DataTable
              data={
                accTab === 'ar'
                  ? invoices.filter((i) => i.type === 'فروش')
                  : accTab === 'ap'
                    ? invoices.filter((i) => i.type === 'خرید')
                    : invoices
              }
              keyExtractor={(r) => r.id}
              toolbarExtra={
                <button
                  type="button"
                  onClick={() => setInvoiceModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>ثبت فاکتور جدید</span>
                </button>
              }
              columns={[
                { key: 'num', header: 'شماره فاکتور', render: (r) => <span className="font-mono">{r.number}</span> },
                { key: 'party', header: 'طرف حساب', render: (r) => <span className="font-semibold">{r.party}</span> },
                { key: 'type', header: 'نوع', render: (r) => r.type },
                { key: 'due', header: 'سررسید', render: (r) => <span className="tabular-nums">{r.dueDate}</span> },
                { key: 'amount', header: 'مبلغ', render: (r) => <span className="font-bold tabular-nums">{formatCurrency(r.amount, settings.currencyUnit)}</span> },
                { key: 'status', header: 'وضعیت', render: (r) => <StatusLabel label={r.status} /> },
                {
                  key: 'action',
                  header: 'عملیات',
                  render: (r) => (
                    <div className="flex items-center gap-1.5">
                      {r.status !== 'پرداخت‌شده' ? (
                        <button
                          type="button"
                          onClick={() => markInvoicePaid(r.id)}
                          className="rounded-lg bg-[#34C99A]/15 px-2.5 py-1 text-[11px] font-semibold text-[#1E9E75] hover:bg-[#34C99A]/25 dark:text-[#34C99A]"
                        >
                          ثبت پرداخت
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#667085]">تسویه‌شده</span>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteInvoice(r.id)}
                        aria-label={`حذف فاکتور ${r.number}`}
                        className="rounded-lg p-1.5 text-[#D64545] hover:bg-[#F26B6B]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          )}

          {accTab === 'reconciliation' && (
            <DataTable
              data={bankRec}
              keyExtractor={(r) => r.id}
              toolbarExtra={
                <button
                  type="button"
                  onClick={() => setBankRecModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>ثبت تراکنش بانکی</span>
                </button>
              }
              columns={[
                { key: 'ref', header: 'شماره مرجع بانکی', render: (r) => <span className="font-mono">{r.reference}</span> },
                { key: 'bank', header: 'بانک', render: (r) => r.bankName },
                { key: 'date', header: 'تاریخ', render: (r) => <span className="tabular-nums">{r.date}</span> },
                { key: 'desc', header: 'شرح تراکنش', render: (r) => r.description },
                { key: 'amount', header: 'مبلغ', render: (r) => <span className="font-bold tabular-nums">{formatCurrency(r.amount, settings.currencyUnit)}</span> },
                { key: 'matched', header: 'وضعیت تطبیق', render: (r) => <StatusLabel label={r.matched ? 'تطبیق‌شده' : 'نیاز به تطبیق'} /> },
                {
                  key: 'action',
                  header: 'عملیات',
                  render: (r) => (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleBankReconciliation(r.id)}
                        className="rounded-lg border border-[#E7EAF2] px-2.5 py-1 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#1A213A]"
                      >
                        {r.matched ? 'لغو تطبیق' : 'تأیید مغایرت'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBankRec(r.id)}
                        aria-label={`حذف تراکنش ${r.reference}`}
                        className="rounded-lg p-1.5 text-[#D64545] hover:bg-[#F26B6B]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          )}

          {accTab === 'balance_sheet' && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Card>
                <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">دارایی‌ها (ترازنامه {settings.fiscalYear})</h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-[#E7EAF2] dark:border-[#1D2642]">
                    <span>موجودی نقد و بانک‌ها</span>
                    <span className="font-bold tabular-nums">{formatCurrency(kpiCash, settings.currencyUnit)}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#E7EAF2] dark:border-[#1D2642]">
                    <span>حساب‌ها و اسناد دریافتنی</span>
                    <span className="font-bold tabular-nums">{formatCurrency(kpiAR, settings.currencyUnit)}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#E7EAF2] dark:border-[#1D2642]">
                    <span>دارایی‌های ثابت و پروژه‌های در جریان</span>
                    <span className="font-bold tabular-nums">{formatCurrency(isCustomSetup ? totalProjectSpent : 1610000, settings.currencyUnit)}</span>
                  </div>
                  <div className="flex justify-between pt-2 text-sm font-extrabold text-[#6366F1]">
                    <span>جمع کل دارایی‌ها</span>
                    <span className="tabular-nums">
                      {formatCurrency(kpiCash + kpiAR + (isCustomSetup ? totalProjectSpent : 1610000), settings.currencyUnit)}
                    </span>
                  </div>
                </div>
              </Card>
              <Card>
                <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">بدهی‌ها و حقوق صاحبان سهام</h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-[#E7EAF2] dark:border-[#1D2642]">
                    <span>حساب‌های پرداختنی پیمانکاران</span>
                    <span className="font-bold tabular-nums">{formatCurrency(kpiAP, settings.currencyUnit)}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#E7EAF2] dark:border-[#1D2642]">
                    <span>پیش‌دریافت فروش واحدها</span>
                    <span className="font-bold tabular-nums">{formatCurrency(isCustomSetup ? 0 : 310000, settings.currencyUnit)}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#E7EAF2] dark:border-[#1D2642]">
                    <span>سرمایه ثبت‌شده و سود انباشته</span>
                    <span className="font-bold tabular-nums">
                      {formatCurrency(isCustomSetup ? Math.max(0, kpiCash + kpiAR + totalProjectSpent - kpiAP) : 1513600, settings.currencyUnit)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 text-sm font-extrabold text-[#18B6A4]">
                    <span>جمع بدهی‌ها و حقوق صاحبان سهام</span>
                    <span className="tabular-nums">
                      {formatCurrency(kpiCash + kpiAR + (isCustomSetup ? totalProjectSpent : 1610000), settings.currencyUnit)}
                    </span>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {accTab === 'income_statement' && (
            <Card>
              <h3 className="mb-4 text-sm font-bold text-[#151A2D] dark:text-white">
                صورت سود و زیان دوره {settings.fiscalYear}
              </h3>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between border-b border-[#E7EAF2] pb-2 dark:border-[#1D2642]">
                  <span>درآمد عملیاتی فروش پروژه‌ها و خدمات</span>
                  <span className="font-bold text-[#1E9E75] tabular-nums">{formatCurrency(kpiIncome, settings.currencyUnit)}</span>
                </div>
                <div className="flex justify-between border-b border-[#E7EAF2] pb-2 dark:border-[#1D2642]">
                  <span>بهای تمام‌شده پیمان‌ها و عملیات</span>
                  <span className="font-bold text-[#D64545] tabular-nums">
                    ({formatCurrency(isCustomSetup ? Math.max(0, kpiExpense - totalPayroll) : 312000, settings.currencyUnit)})
                  </span>
                </div>
                <div className="flex justify-between border-b border-[#E7EAF2] pb-2 dark:border-[#1D2642]">
                  <span>سود ناخالص</span>
                  <span className="font-bold tabular-nums">
                    {formatCurrency(isCustomSetup ? kpiIncome - Math.max(0, kpiExpense - totalPayroll) : 208400, settings.currencyUnit)}
                  </span>
                </div>
                <div className="flex justify-between border-b border-[#E7EAF2] pb-2 dark:border-[#1D2642]">
                  <span>هزینه‌های عمومی، اداری و پرسنلی</span>
                  <span className="font-bold text-[#D64545] tabular-nums">
                    ({formatCurrency(isCustomSetup ? totalPayroll : 56300, settings.currencyUnit)})
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-sm font-extrabold text-[#6366F1]">
                  <span>سود خالص دوره</span>
                  <span className="tabular-nums">{formatCurrency(kpiNet, settings.currencyUnit)}</span>
                </div>
              </div>
            </Card>
          )}

          {accTab === 'close_period' && (
            <Card>
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                    عملیات بستن دوره مالی موقت (آذرماه ۱۴۰۴)
                  </h3>
                  <p className="mt-1 text-xs text-[#667085] dark:text-slate-400">
                    پس از بستن دوره، ثبت یا ویرایش اسناد در ماه آذر قفل شده و تراز آزمایشی نهایی صادر می‌شود.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPeriodClosed((v) => !v);
                    showToast(
                      periodClosed ? 'info' : 'success',
                      periodClosed ? 'دوره مالی آذر بازگشایی شد' : 'دوره مالی آذر ۱۴۰۴ بسته شد'
                    );
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white ${
                    periodClosed ? 'bg-amber-600' : 'bg-[#0B1020] dark:bg-[var(--accent-primary)]'
                  }`}
                >
                  <Lock className="h-4 w-4" />
                  <span>{periodClosed ? 'بازگشایی دوره مالی' : 'بستن دوره مالی آذر'}</span>
                </button>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Personnel / HR / Payroll */}
      {(section === 'hr' || section === 'personnel' || section === 'payroll') && (
        <DataTable
          data={personnel}
          keyExtractor={(r) => r.id}
          searchFilter={(r, q) => r.fullName.toLowerCase().includes(q) || r.unit.toLowerCase().includes(q)}
          columns={[
            { key: 'code', header: 'کد پرسنلی', render: (r) => <span className="font-mono">{r.code}</span> },
            { key: 'name', header: 'نام و نام خانوادگی', render: (r) => <span className="font-semibold">{r.fullName}</span> },
            { key: 'unit', header: 'واحد سازمانی', render: (r) => r.unit },
            { key: 'pos', header: 'سمت', render: (r) => r.position },
            { key: 'type', header: 'نوع همکاری', render: (r) => r.contractType },
            { key: 'salary', header: 'حقوق مبنا', render: (r) => <span className="font-bold tabular-nums">{formatCurrency(r.baseSalary, settings.currencyUnit)}</span> },
            { key: 'status', header: 'وضعیت', render: (r) => <StatusLabel label={r.status} /> },
            {
              key: 'action',
              header: 'عملیات',
              render: (r) => (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => togglePersonnelStatus(r.id)}
                    className="rounded-lg border border-[#E7EAF2] px-2.5 py-1 text-[11px] font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#1A213A]"
                  >
                    {r.status === 'شاغل' ? 'ثبت مرخصی' : 'بازگشت به کار'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePersonnel(r.id)}
                    aria-label={`حذف ${r.fullName}`}
                    className="rounded-lg p-1.5 text-[#D64545] hover:bg-[#F26B6B]/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ),
            },
          ]}
          toolbarExtra={
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs text-[#667085]">
                <Users className="h-4 w-4 text-[#6366F1]" />
                <span>جمع کل حقوق ماهانه پرسنل: {formatCurrency(totalPayroll, settings.currencyUnit)}</span>
              </span>
              <button
                type="button"
                onClick={() => setPersonModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>ثبت پرسنل جدید</span>
              </button>
            </div>
          }
        />
      )}

      {section === 'treasury' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {(isCustomSetup
              ? Object.entries(
                  bankRec.reduce<Record<string, { balance: number; unmatched: number }>>((acc, row) => {
                    const prev = acc[row.bankName] || { balance: 0, unmatched: 0 };
                    acc[row.bankName] = {
                      balance: prev.balance + row.amount,
                      unmatched: prev.unmatched + (row.matched ? 0 : 1),
                    };
                    return acc;
                  }, {})
                ).map(([bank, info]) => ({
                  bank,
                  account: 'حساب ثبت‌شده محلی',
                  balance: info.balance,
                  status: info.unmatched > 0 ? 'نیازمند تطبیق' : 'فعال',
                }))
              : [
                  { bank: 'بانک ملت — حساب جاری مرکزی', account: '۰۱۰۴۸۹۲۱۲۰۰۴', balance: 124200, status: 'فعال' },
                  { bank: 'بانک تجارت — حساب پروژه‌های عمرانی', account: '۲۰۹۱۸۴۴۰۰۹۱', balance: 54100, status: 'فعال' },
                  { bank: 'بانک سامان — تنخواه و پرداخت فوری', account: '۸۳۱۰۲۲۴۹۱۱۵', balance: 21300, status: 'نیازمند تطبیق' },
                ]
            ).map((acc) => (
              <Card key={acc.bank + acc.account}>
                <div className="flex items-center justify-between">
                  <Landmark className="h-5 w-5 text-[#18B6A4]" />
                  <StatusLabel label={acc.status} />
                </div>
                <h3 className="mt-3 text-sm font-bold text-[#151A2D] dark:text-white">{acc.bank}</h3>
                <div className="mt-1 font-mono text-[11px] text-[#667085] dark:text-slate-400">
                  شماره حساب: {acc.account}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#E7EAF2] pt-3 dark:border-[#1D2642]">
                  <span className="text-base font-extrabold text-[#18B6A4] tabular-nums">
                    {formatCurrency(acc.balance, settings.currencyUnit)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/deputies/finance/accounting');
                      setAccTab('reconciliation');
                    }}
                    className="text-xs font-semibold brand-text hover:underline"
                  >
                    مغایرت‌گیری
                  </button>
                </div>
              </Card>
            ))}
            {isCustomSetup && bankRec.length === 0 && (
              <Card className="md:col-span-3 py-8 text-center">
                <p className="text-xs text-[#667085] dark:text-slate-400">
                  هنوز تراکنش بانکی ثبت نشده است. با ثبت تراکنش در تب «مغایرت‌گیری بانکی»، موجودی بانک‌ها به‌صورت خودکار نمایش داده می‌شود.
                </p>
                <button
                  type="button"
                  onClick={() => setBankRecModal(true)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>ثبت نخستین تراکنش بانکی</span>
                </button>
              </Card>
            )}
          </div>
        </div>
      )}

      {section === 'revenue' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                تحلیل درآمد و هزینه ماهانه سازمان
              </h3>
              <p className="text-xs text-[#667085] dark:text-slate-400">
                مقایسه درآمد تحقق‌یافته و هزینه‌های عملیاتی (میلیون {settings.currencyUnit})
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-[#667085] dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#6366F1]" />
                درآمد
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#18B6A4]" />
                هزینه
              </span>
            </div>
          </div>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minHeight={240}>
              <BarChart data={liveCashflowData}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                  tickFormatter={(v) => formatPersianTick(v)}
                />
                <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                <Bar dataKey="income" name="درآمد" fill="#6366F1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" name="هزینه" fill="#18B6A4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {section === 'budget' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(isCustomSetup
            ? projects.length > 0
              ? projects.map((p) => ({ title: p.title, approved: Math.max(1, p.budgetTotal), spent: p.budgetSpent }))
              : [{ title: 'حقوق و دستمزد پرسنل', approved: Math.max(1, totalPayroll * 12), spent: totalPayroll }]
            : [
                { title: 'پروژه‌های عمرانی و فنی', approved: 325000, spent: 240500 },
                { title: 'فناوری اطلاعات و تحول دیجیتال', approved: 32000, spent: 22100 },
                { title: 'امور حقوقی، قراردادها و ثبت', approved: 18500, spent: 11470 },
                { title: 'بازرگانی و توسعه سرمایه‌گذاری', approved: 29000, spent: 20590 },
                { title: 'عملیاتی، اداری و پرسنلی', approved: 108000, spent: 85300 },
              ]
          ).map((b) => {
            const pct = Math.min(100, Math.round((b.spent / b.approved) * 100));
            return (
              <Card key={b.title}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#151A2D] dark:text-white">{b.title}</span>
                  <span className="font-extrabold text-[#6366F1] tabular-nums">{formatPercent(pct)}</span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#F5F7FB] dark:bg-[#080C18]">
                  <div className="h-full rounded-full bg-gradient-to-l from-[#6366F1] to-[#18B6A4]" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-3 flex justify-between text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
                  <span>مصرف‌شده: {formatCurrency(b.spent, settings.currencyUnit)}</span>
                  <span>مصوب: {formatCurrency(b.approved, settings.currencyUnit)}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {section === 'secretariat' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-[#6366F1]" />
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                دبیرخانه مرکزی و ثبت مکاتبات رسمی
              </h3>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!letterTitle.trim()) return;
                const code = `SEC-404-${Math.floor(815 + Math.random() * 90)}`;
                setLetters((prev) => [
                  { code, type: letterType, title: letterTitle.trim(), unit: 'دبیرخانه مرکزی', date: '۱۴۰۴/۰۹/۲۰' },
                  ...prev,
                ]);
                setLetterTitle('');
                showToast('success', 'نامه در اندیکاتور دبیرخانه ثبت شد', `شماره نامه: ${code}`);
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <select
                value={letterType}
                onChange={(e) => setLetterType(e.target.value as 'وارده' | 'صادره')}
                className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-1.5 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="صادره">صادره</option>
                <option value="وارده">وارده</option>
              </select>
              <input
                type="text"
                value={letterTitle}
                onChange={(e) => setLetterTitle(e.target.value)}
                placeholder="موضوع نامه جدید..."
                className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-1.5 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
              >
                ثبت نامه
              </button>
            </form>
          </div>
          <div className="divide-y divide-[#E7EAF2] dark:divide-[#1D2642]">
            {letters.map((l) => (
              <div key={l.code} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                <div>
                  <span className="font-semibold text-[#151A2D] dark:text-slate-100">{l.title}</span>
                  <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                    <span className="font-mono">{l.code}</span> · {l.unit} · <span className="tabular-nums">{l.date}</span>
                  </div>
                </div>
                <StatusLabel label={l.type} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {section === 'procurement' && (
        <Card>
          <div className="mb-4 flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-[#8B5CF6]" />
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
              سفارش‌های خرید و تأمین متمرکز
            </h3>
          </div>
          {purchaseRequests.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#667085]">سفارش خرید بازی ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-[#E7EAF2] dark:divide-[#1D2642]">
              {purchaseRequests.map((pr) => (
                <div key={pr.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-[#151A2D] dark:text-slate-100">{pr.title}</div>
                    <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                      <span className="font-mono">{pr.code}</span> · {pr.unit}
                      {pr.amount ? ` · ${formatCurrency(pr.amount, settings.currencyUnit)}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusLabel label={pr.status} />
                    {pr.status === 'در انتظار تأیید' && (
                      <button
                        type="button"
                        onClick={() => handleRequestAction(pr.id, 'تأییدشده', 'تأیید تأمین خرید')}
                        className="rounded-lg bg-[#34C99A]/15 px-2.5 py-1 text-[11px] font-semibold text-[#1E9E75] hover:bg-[#34C99A]/25 dark:text-[#34C99A]"
                      >
                        تأیید خرید
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {section === 'reports' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                گزارش گردش اسناد حسابداری (بدهکار و بستانکار)
              </h3>
              <p className="text-xs text-[#667085] dark:text-slate-400">
                آخرین اسناد ثبت‌شده در دفتر کل (میلیون {settings.currencyUnit})
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  'samanyar-finance-entries.csv',
                  ['شماره سند', 'تاریخ', 'کد حساب', 'عنوان حساب', 'بدهکار', 'بستانکار', 'وضعیت'],
                  accountingEntries.map((e) => [e.docNumber, e.date, e.accountCode, e.accountTitle, e.debit, e.credit, e.status])
                );
                showToast('success', 'خروجی Excel اسناد مالی دانلود شد');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:hover:bg-[#171F38]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#18B6A4]" />
              <span>خروجی Excel اسناد مالی</span>
            </button>
          </div>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minHeight={240}>
              <BarChart data={entriesChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                  tickFormatter={(v) => formatPersianTick(v)}
                />
                <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                <Bar dataKey="بدهکار" name="بدهکار" fill="#6366F1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="بستانکار" name="بستانکار" fill="#18B6A4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Create Accounting Entry Modal */}
      <Modal
        open={entryModal}
        onClose={() => setEntryModal(false)}
        title="ثبت سند حسابداری جدید"
        maxWidth="md"
      >
        <form onSubmit={handleCreateEntry} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">کد حساب معین</label>
              <input
                type="text"
                value={entryCode}
                onChange={(e) => setEntryCode(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">عنوان حساب</label>
              <input
                type="text"
                value={entryTitle}
                onChange={(e) => setEntryTitle(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">شرح آرتیکل</label>
            <input
              type="text"
              required
              value={entryDesc}
              onChange={(e) => setEntryDesc(e.target.value)}
              placeholder="شرح دقیق عملیات مالی..."
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">بدهکار (میلیون تومان)</label>
              <input
                type="number"
                value={entryDebit}
                onChange={(e) => setEntryDebit(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">بستانکار (میلیون تومان)</label>
              <input
                type="number"
                value={entryCredit}
                onChange={(e) => setEntryCredit(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEntryModal(false)}
              className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white"
            >
              ثبت سند
            </button>
          </div>
        </form>
      </Modal>

      {/* New Invoice Modal */}
      <Modal open={invoiceModal} onClose={() => setInvoiceModal(false)} title="ثبت فاکتور جدید" maxWidth="md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!invParty.trim()) return;
            createInvoice({
              party: invParty.trim(),
              type: invType,
              date: '۱۴۰۴/۰۹/۲۰',
              dueDate: invDue.trim() || '۱۴۰۴/۱۰/۳۰',
              amount: Number(invAmount) || 1000,
              status: 'سررسید نزدیک',
            });
            setInvParty('');
            setInvoiceModal(false);
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold">طرف حساب (مشتری یا تأمین‌کننده)</label>
            <input
              type="text"
              required
              value={invParty}
              onChange={(e) => setInvParty(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">نوع فاکتور</label>
              <select
                value={invType}
                onChange={(e) => setInvType(e.target.value as 'فروش' | 'خرید')}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="فروش">فروش (دریافتنی)</option>
                <option value="خرید">خرید (پرداختنی)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">مبلغ (میلیون {settings.currencyUnit})</label>
              <input
                type="number"
                value={invAmount}
                onChange={(e) => setInvAmount(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">سررسید</label>
              <input
                type="text"
                value={invDue}
                onChange={(e) => setInvDue(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setInvoiceModal(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white">
              ثبت فاکتور
            </button>
          </div>
        </form>
      </Modal>

      {/* New Bank Transaction Modal */}
      <Modal open={bankRecModal} onClose={() => setBankRecModal(false)} title="ثبت تراکنش بانکی جدید" maxWidth="md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!brDesc.trim()) return;
            createBankRec({
              date: '۱۴۰۴/۰۹/۲۰',
              bankName: brBank.trim() || 'بانک ملت',
              reference: brRef.trim() || `REF-${Math.floor(100000 + Math.random() * 899999)}`,
              description: brDesc.trim(),
              amount: Number(brAmount) || 0,
            });
            setBrRef('');
            setBrDesc('');
            setBankRecModal(false);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">نام بانک</label>
              <input
                type="text"
                required
                value={brBank}
                onChange={(e) => setBrBank(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">شماره مرجع</label>
              <input
                type="text"
                value={brRef}
                onChange={(e) => setBrRef(e.target.value)}
                placeholder="اختیاری"
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">شرح تراکنش</label>
            <input
              type="text"
              required
              value={brDesc}
              onChange={(e) => setBrDesc(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">مبلغ (میلیون {settings.currencyUnit})</label>
            <input
              type="number"
              value={brAmount}
              onChange={(e) => setBrAmount(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBankRecModal(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white">
              ثبت تراکنش
            </button>
          </div>
        </form>
      </Modal>

      {/* New Personnel Modal */}
      <Modal open={personModal} onClose={() => setPersonModal(false)} title="ثبت پرسنل جدید" maxWidth="md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!perName.trim() || !perPos.trim()) return;
            createPersonnel({
              fullName: perName.trim(),
              unit: perUnit,
              position: perPos.trim(),
              contractType: perType,
              hireDate: '۱۴۰۴/۰۹/۲۰',
              baseSalary: Number(perSalary) || 20,
              status: 'شاغل',
            });
            setPerName('');
            setPerPos('');
            setPersonModal(false);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">نام و نام خانوادگی</label>
              <input
                type="text"
                required
                value={perName}
                onChange={(e) => setPerName(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">واحد سازمانی</label>
              <input
                type="text"
                value={perUnit}
                onChange={(e) => setPerUnit(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">سمت</label>
              <input
                type="text"
                required
                value={perPos}
                onChange={(e) => setPerPos(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">نوع همکاری</label>
              <select
                value={perType}
                onChange={(e) => setPerType(e.target.value as 'تمام‌وقت' | 'پروژه‌ای' | 'مشاور')}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="تمام‌وقت">تمام‌وقت</option>
                <option value="پروژه‌ای">پروژه‌ای</option>
                <option value="مشاور">مشاور</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">حقوق مبنا (میلیون {settings.currencyUnit})</label>
              <input
                type="number"
                value={perSalary}
                onChange={(e) => setPerSalary(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPersonModal(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white">
              ثبت پرسنل
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
