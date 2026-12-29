import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Forward,
  Inbox as InboxIcon,
  MessageSquareWarning,
  Plus,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusLabel } from '../components/ui/StatusLabel';
import { DataTable } from '../components/ui/DataTable';
import { Drawer } from '../components/ui/Drawer';
import { Modal } from '../components/ui/Modal';
import { DeputyKey, RequestType, WorkflowRequest } from '../types';
import { downloadTextFile, formatCurrency, toPersianDigits } from '../utils/format';

const BOX_TABS = [
  'همه',
  'ورودی',
  'خروجی',
  'درخواست‌های من',
  'در انتظار تأیید',
  'تأییدشده',
  'ردشده',
  'ارجاع‌شده',
  'بایگانی',
] as const;

const REQUEST_TYPES: RequestType[] = [
  'درخواست پرداخت',
  'درخواست خرید',
  'درخواست مرخصی',
  'درخواست قرارداد',
  'درخواست نیروی انسانی',
  'درخواست تجهیزات',
  'درخواست تأیید پروژه',
];

const WORKFLOW_STAGES = [
  'ثبت اولیه',
  'بررسی کارشناسی',
  'تأیید معاونت',
  'تصمیم نهایی',
];

function getStageIndex(req: WorkflowRequest): number {
  if (req.status === 'تأییدشده' || req.status === 'ردشده' || req.status === 'بایگانی') return 3;
  if (req.status === 'در انتظار تأیید') return 2;
  if (req.status === 'ارجاع‌شده' || req.status === 'نیازمند اصلاح') return 1;
  return 0;
}

export const InboxPage: React.FC = () => {
  const {
    requests,
    settings,
    handleRequestAction,
    createRequest,
    showToast,
    currentUserName,
    currentRoleDef,
  } = useApp();

  const [activeTab, setActiveTab] = useState<(typeof BOX_TABS)[number]>('همه');
  const [typeFilter, setTypeFilter] = useState<string>('همه');
  const [selectedReq, setSelectedReq] = useState<WorkflowRequest | null>(null);
  const [actionComment, setActionComment] = useState('');
  const [newModalOpen, setNewModalOpen] = useState(false);

  // New request form
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<RequestType>('درخواست خرید');
  const [newUnit, setNewUnit] = useState('دفتر فنی و اجرا');
  const [newDeputy, setNewDeputy] = useState<DeputyKey>('technical');
  const [newPriority, setNewPriority] = useState<WorkflowRequest['priority']>('بالا');
  const [newAmount, setNewAmount] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const liveSelected = selectedReq
    ? requests.find((r) => r.id === selectedReq.id) || selectedReq
    : null;

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      if (typeFilter !== 'همه' && r.type !== typeFilter) return false;
      if (activeTab === 'همه') return true;
      if (activeTab === 'ورودی' || activeTab === 'خروجی' || activeTab === 'درخواست‌های من') {
        return r.box === activeTab;
      }
      if (activeTab === 'بایگانی') return r.box === 'بایگانی' || r.status === 'بایگانی';
      return r.status === activeTab;
    });
  }, [requests, activeTab, typeFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    createRequest({
      title: newTitle.trim(),
      type: newType,
      unit: newUnit,
      deputyKey: newDeputy,
      requester: currentUserName,
      priority: newPriority,
      amount: newAmount ? Number(newAmount) : undefined,
      description: newDesc.trim() || 'ثبت‌شده از کارتابل سامانه سامان‌یار',
      attachments: [],
    });
    setNewTitle('');
    setNewAmount('');
    setNewDesc('');
    setNewModalOpen(false);
  };

  const executeAction = (
    status: WorkflowRequest['status'],
    label: string
  ) => {
    if (!liveSelected) return;
    handleRequestAction(liveSelected.id, status, label, actionComment.trim() || undefined);
    setActionComment('');
  };

  const pendingCount = requests.filter((r) => r.status === 'در انتظار تأیید').length;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="گردش کار و مکاتبات داخلی"
        title="کارتابل و درخواست‌ها"
        subtitle="مدیریت گردش کار، تأییدهای مدیریتی، ارجاعات بین‌واحدی و پیگیری درخواست‌ها"
        actions={
          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-[#E7EAF2] bg-white px-3 py-2 text-xs text-[#667085] dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-300">
              <InboxIcon className="h-3.5 w-3.5 text-[#6366F1]" />
              <span>منتظر تصمیم:</span>
              <span className="font-bold text-[#151A2D] dark:text-white tabular-nums">
                {toPersianDigits(pendingCount)} مورد
              </span>
            </div>
            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>ثبت درخواست جدید</span>
            </button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#E7EAF2] bg-white p-1.5 shadow-[0_1px_2px_rgba(11,16,32,0.03)] dark:border-[#1D2642] dark:bg-[#0F1526]">
        {BOX_TABS.map((tab) => {
          const count = requests.filter((r) => {
            if (tab === 'همه') return true;
            if (tab === 'ورودی' || tab === 'خروجی' || tab === 'درخواست‌های من') return r.box === tab;
            if (tab === 'بایگانی') return r.box === 'بایگانی' || r.status === 'بایگانی';
            return r.status === tab;
          }).length;
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-[#0B1020] text-white shadow-xs dark:bg-[var(--accent-primary)]'
                  : 'text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:text-slate-400 dark:hover:bg-[#171F38] dark:hover:text-white'
              }`}
            >
              <span>{tab}</span>
              <span className={`tabular-nums text-[11px] ${isActive ? 'opacity-90' : 'opacity-65'}`}>
                ({toPersianDigits(count)})
              </span>
            </button>
          );
        })}
      </div>

      {/* Data Table */}
      <DataTable
        data={filteredRequests}
        keyExtractor={(r) => r.id}
        onRowClick={(r) => setSelectedReq(r)}
        searchPlaceholder="جست‌وجو بر اساس کد، عنوان یا ثبت‌کننده..."
        searchFilter={(r, q) =>
          r.title.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q) ||
          r.requester.toLowerCase().includes(q)
        }
        toolbarExtra={
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-200"
          >
            <option value="همه">همه انواع درخواست</option>
            {REQUEST_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        }
        columns={[
          { key: 'code', header: 'کد', sortable: true, sortValue: (r) => r.code, render: (r) => <span className="font-mono text-[#667085] dark:text-slate-400">{r.code}</span> },
          { key: 'title', header: 'عنوان درخواست', sortable: true, sortValue: (r) => r.title, render: (r) => <span className="font-semibold text-[#151A2D] dark:text-white">{r.title}</span> },
          { key: 'type', header: 'نوع', render: (r) => r.type },
          { key: 'unit', header: 'واحد درخواست‌کننده', render: (r) => r.unit },
          { key: 'requester', header: 'ثبت‌کننده', render: (r) => r.requester },
          { key: 'date', header: 'تاریخ', sortable: true, sortValue: (r) => r.date, render: (r) => <span className="tabular-nums text-[#667085] dark:text-slate-400">{r.date}</span> },
          { key: 'priority', header: 'اولویت', render: (r) => <StatusLabel label={r.priority} /> },
          { key: 'status', header: 'وضعیت', render: (r) => <StatusLabel label={r.status} /> },
        ]}
      />

      {/* Detail & Workflow Action Drawer */}
      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelectedReq(null)}
        title={liveSelected?.title || ''}
        subtitle={
          liveSelected
            ? `${liveSelected.code} · ${liveSelected.type} · ${liveSelected.unit}`
            : ''
        }
      >
        {liveSelected && (
          <div className="space-y-5">
            {/* Visual Workflow Progress Stepper */}
            <div className="rounded-2xl border border-[#E7EAF2] bg-[#F5F7FB]/80 p-4 dark:border-[#1D2642] dark:bg-[#080C18]">
              <div className="mb-3 flex items-center justify-between text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                <span>مسیر پیشرفت گردش کار</span>
                <span className="text-[#6366F1]">{liveSelected.stage}</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {WORKFLOW_STAGES.map((stageName, idx) => {
                  const activeIdx = getStageIndex(liveSelected);
                  const isCompleted = idx < activeIdx || (idx === 3 && activeIdx === 3);
                  const isCurrent = idx === activeIdx && activeIdx < 3;
                  const isRejected = liveSelected.status === 'ردشده' && idx === 3;

                  return (
                    <div key={stageName} className="flex flex-col items-center text-center">
                      <div className="relative flex w-full items-center justify-center">
                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold transition-colors ${
                            isRejected
                              ? 'bg-[#F26B6B] text-white'
                              : isCompleted
                                ? 'bg-[#34C99A] text-white'
                                : isCurrent
                                  ? 'bg-[var(--accent-primary)] text-white ring-4 ring-[#6366F1]/20'
                                  : 'border border-[#E7EAF2] bg-white text-[#667085] dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-400'
                          }`}
                        >
                          {isRejected ? (
                            <X className="h-3.5 w-3.5" />
                          ) : isCompleted ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : isCurrent ? (
                            <Clock className="h-3.5 w-3.5" />
                          ) : (
                            <span className="tabular-nums">{toPersianDigits(idx + 1)}</span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`mt-1.5 text-[10px] leading-tight ${
                          isCurrent || isCompleted
                            ? 'font-semibold text-[#151A2D] dark:text-slate-100'
                            : 'text-[#667085] dark:text-slate-500'
                        }`}
                      >
                        {stageName}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <Card padding="sm">
              <div className="grid grid-cols-2 gap-3.5 text-xs">
                <div>
                  <span className="text-[#667085] dark:text-slate-400">وضعیت فعلی:</span>
                  <div className="mt-1">
                    <StatusLabel label={liveSelected.status} />
                  </div>
                </div>
                <div>
                  <span className="text-[#667085] dark:text-slate-400">مرحله گردش‌کار:</span>
                  <div className="mt-1 font-semibold text-[#151A2D] dark:text-white">{liveSelected.stage}</div>
                </div>
                <div>
                  <span className="text-[#667085] dark:text-slate-400">ثبت‌کننده:</span>
                  <div className="mt-1 font-semibold text-[#151A2D] dark:text-white">{liveSelected.requester}</div>
                </div>
                <div>
                  <span className="text-[#667085] dark:text-slate-400">تاریخ و اولویت:</span>
                  <div className="mt-1 font-semibold tabular-nums text-[#151A2D] dark:text-white">
                    {liveSelected.date} · {liveSelected.priority}
                  </div>
                </div>
                {liveSelected.amount && (
                  <div className="col-span-2 border-t border-[#E7EAF2] pt-3 dark:border-[#1D2642]">
                    <span className="text-[#667085] dark:text-slate-400">مبلغ برآوردی / درخواستی:</span>
                    <div className="mt-1 text-base font-extrabold text-[#6366F1] tabular-nums">
                      {formatCurrency(liveSelected.amount, settings.currencyUnit)}
                    </div>
                  </div>
                )}
              </div>
            </Card>

            <div>
              <h4 className="mb-1.5 text-xs font-bold text-[#151A2D] dark:text-white">شرح درخواست</h4>
              <p className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-3.5 text-xs leading-relaxed text-[#151A2D] dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-200">
                {liveSelected.description}
              </p>
            </div>

            {liveSelected.attachments.length > 0 && (
              <div>
                <h4 className="mb-2 text-xs font-bold text-[#151A2D] dark:text-white">فایل‌های پیوست</h4>
                <div className="space-y-1.5">
                  {liveSelected.attachments.map((att, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl border border-[#E7EAF2] bg-white px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#0F1526]"
                    >
                      <span className="flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5 text-[#6366F1]" />
                        {att}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          downloadTextFile(
                            `${liveSelected.code}-${att}.txt`,
                            `درخواست: ${liveSelected.title} (${liveSelected.code})\nپیوست: ${att}\nواحد: ${liveSelected.unit}\nثبت‌کننده: ${liveSelected.requester}\nشرح: ${liveSelected.description}`
                          );
                          showToast('success', 'فایل پیوست دریافت شد', att);
                        }}
                        className="text-[11px] font-semibold brand-text hover:underline"
                      >
                        دریافت
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action History */}
            <div>
              <h4 className="mb-2.5 text-xs font-bold text-[#151A2D] dark:text-white">تاریخچه اقدامات گردش کار</h4>
              <div className="space-y-3 border-r-2 border-[#E7EAF2] pr-3.5 dark:border-[#1D2642]">
                {liveSelected.history.map((h) => (
                  <div key={h.id} className="relative text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#151A2D] dark:text-slate-100">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#6366F1]" />
                        {h.actor} ({h.role})
                      </span>
                      <span className="text-[11px] text-[#667085] tabular-nums">{h.date}</span>
                    </div>
                    <div className="mt-0.5 text-[#6366F1] font-medium">{h.action}</div>
                    {h.comment && (
                      <p className="mt-1.5 rounded-lg bg-[#F5F7FB] p-2.5 text-[11px] leading-relaxed text-[#667085] dark:bg-[#080C18] dark:text-slate-300">
                        {h.comment}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive Workflow Buttons */}
            <div className="rounded-2xl border border-[#E7EAF2] bg-[#F5F7FB] p-4 space-y-3 dark:border-[#1D2642] dark:bg-[#080C18]">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#151A2D] dark:text-white">
                  یادداشت یا دستور اقدام (اختیاری)
                </label>
                {!currentRoleDef.canApprove && (
                  <span className="text-[11px] text-amber-600 dark:text-amber-400">
                    نقش فعلی مجوز تأیید/رد نهایی ندارد
                  </span>
                )}
              </div>
              <textarea
                rows={2}
                value={actionComment}
                onChange={(e) => setActionComment(e.target.value)}
                placeholder="توضیحات، علت رد یا دستور ارجاع..."
                className="w-full rounded-xl border border-[#E7EAF2] bg-white p-2.5 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#0F1526]"
              />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button
                  type="button"
                  disabled={!currentRoleDef.canApprove}
                  onClick={() => executeAction('تأییدشده', 'تأیید درخواست')}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#34C99A] py-2.5 text-xs font-semibold text-white disabled:opacity-40 hover:bg-[#2AB689] transition-colors"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>تأیید</span>
                </button>
                <button
                  type="button"
                  disabled={!currentRoleDef.canApprove}
                  onClick={() => executeAction('ردشده', 'رد درخواست')}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#F26B6B] py-2.5 text-xs font-semibold text-white disabled:opacity-40 hover:bg-[#DF5959] transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>رد</span>
                </button>
                <button
                  type="button"
                  onClick={() => executeAction('ارجاع‌شده', 'ارجاع به کارشناس/معاونت')}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[var(--accent-primary)] py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] transition-colors"
                >
                  <Forward className="h-3.5 w-3.5" />
                  <span>ارجاع</span>
                </button>
                <button
                  type="button"
                  onClick={() => executeAction('نیازمند اصلاح', 'درخواست اصلاح')}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E7EAF2] bg-white py-2.5 text-xs font-semibold text-[#151A2D] hover:bg-slate-50 dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-100 dark:hover:bg-[#171F38] transition-colors"
                >
                  <MessageSquareWarning className="h-3.5 w-3.5" />
                  <span>اصلاح</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7EAF2] pt-3 dark:border-[#1D2642]">
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile(
                      `${liveSelected.code}-summary.txt`,
                      `کد درخواست: ${liveSelected.code}\nعنوان: ${liveSelected.title}\nنوع: ${liveSelected.type}\nواحد: ${liveSelected.unit}\nثبت‌کننده: ${liveSelected.requester}\nتاریخ: ${liveSelected.date}\nوضعیت: ${liveSelected.status}\nمرحله: ${liveSelected.stage}\n${liveSelected.amount ? `مبلغ: ${formatCurrency(liveSelected.amount, settings.currencyUnit)}\n` : ''}\nشرح:\n${liveSelected.description}\n\nتاریخچه اقدامات:\n${liveSelected.history.map((h) => `- ${h.date} | ${h.actor} (${h.role}): ${h.action}${h.comment ? ` — ${h.comment}` : ''}`).join('\n')}`
                    );
                    showToast('success', 'خلاصه درخواست دریافت شد', liveSelected.code);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#151A2D] hover:bg-slate-50 dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-200 dark:hover:bg-[#171F38]"
                >
                  <Download className="h-3.5 w-3.5 brand-text" />
                  <span>دانلود خلاصه (.txt)</span>
                </button>
                <button
                  type="button"
                  onClick={() => executeAction('بایگانی', 'بایگانی درخواست')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#667085] hover:bg-slate-50 hover:text-[#151A2D] dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-300 dark:hover:bg-[#171F38]"
                >
                  <Archive className="h-3.5 w-3.5" />
                  <span>انتقال به بایگانی</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* New Request Modal */}
      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="ثبت درخواست جدید در کارتابل"
        maxWidth="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">عنوان درخواست</label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="مثال: خرید تجهیزات شبکه کارگاه شرق"
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">نوع درخواست</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as RequestType)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                {REQUEST_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">معاونت مرتبط</label>
              <select
                value={newDeputy}
                onChange={(e) => {
                  const k = e.target.value as DeputyKey;
                  setNewDeputy(k);
                  setNewUnit(
                    k === 'technical'
                      ? 'معاونت فنی'
                      : k === 'legal'
                        ? 'معاونت حقوقی'
                        : k === 'technology'
                          ? 'معاونت فناوری'
                          : k === 'commercial'
                            ? 'معاونت بازرگانی'
                            : 'معاونت اداری و مالی'
                  );
                }}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="technical">معاونت فنی</option>
                <option value="legal">معاونت حقوقی</option>
                <option value="technology">معاونت فناوری</option>
                <option value="commercial">معاونت بازرگانی</option>
                <option value="finance">معاونت اداری و مالی</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">اولویت</label>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as WorkflowRequest['priority'])}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="فوری">فوری</option>
                <option value="بالا">بالا</option>
                <option value="متوسط">متوسط</option>
                <option value="عادی">عادی</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">مبلغ (اختیاری - میلیون تومان)</label>
              <input
                type="number"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                placeholder="مثال: 1500"
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">توضیحات تکمیلی</label>
            <textarea
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewModalOpen(false)}
              className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#171F38]"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              ثبت و ارسال به کارتابل
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

