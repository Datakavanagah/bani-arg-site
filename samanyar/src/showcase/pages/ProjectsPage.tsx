import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Columns3,
  FileSpreadsheet,
  FolderKanban,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusLabel } from '../components/ui/StatusLabel';
import { DataTable } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { DeputyKey, TaskStatus } from '../types';
import { downloadCsv, formatCurrency, formatPercent, toPersianDigits } from '../utils/format';

type ViewMode = 'cards' | 'table' | 'kanban' | 'timeline';

const KANBAN_COLUMNS: TaskStatus[] = ['انجام‌نشده', 'در حال انجام', 'بازبینی', 'تکمیل‌شده'];

export const ProjectsPage: React.FC = () => {
  const { projects, settings, currentUserName, updateProjectStatus, moveProjectTask, createProject, deleteProject, showToast } = useApp();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [deputyFilter, setDeputyFilter] = useState<string>('همه');
  const [newModal, setNewModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [deputyKey, setDeputyKey] = useState<DeputyKey>('technical');
  const [manager, setManager] = useState(currentUserName);
  const [budget, setBudget] = useState('40000');
  const [location, setLocation] = useState('تهران');

  const filtered = projects.filter(
    (p) => deputyFilter === 'همه' || p.deputyKey === deputyFilter
  );

  const totalBudget = filtered.reduce((sum, p) => sum + p.budgetTotal, 0);
  const avgProgress =
    filtered.length > 0
      ? Math.round(filtered.reduce((sum, p) => sum + p.progress, 0) / filtered.length)
      : 0;
  const delayedCount = filtered.filter((p) => p.status === 'عقب‌افتاده').length;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const deputyTitle =
      deputyKey === 'technical'
        ? 'معاونت فنی'
        : deputyKey === 'legal'
          ? 'معاونت حقوقی'
          : deputyKey === 'technology'
            ? 'معاونت فناوری'
            : deputyKey === 'commercial'
              ? 'معاونت بازرگانی'
              : 'معاونت اداری و مالی';
    createProject({
      title: title.trim(),
      deputyKey,
      deputyTitle,
      manager,
      progress: 5,
      budgetTotal: Number(budget) || 20000,
      budgetSpent: 1000,
      startDate: '۱۴۰۴/۰۹/۲۰',
      endDate: '۱۴۰۵/۰۹/۲۰',
      status: 'در حال اجرا',
      location,
      description: 'پروژه جدید ثبت‌شده در سامانه سامان‌یار',
      isStrategic: false,
    });
    setTitle('');
    setNewModal(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={`پرتفوی پروژه‌های ${settings.organizationName}`}
        title="مدیریت پروژه‌های سازمان"
        subtitle="فهرست یکپارچه پروژه‌ها، برد کانبان وظایف، تایم‌لاین پیشرفت و کنترل بودجه"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  'samanyar-projects.csv',
                  ['کد', 'عنوان پروژه', 'معاونت', 'مدیر پروژه', 'پیشرفت', 'بودجه کل', 'بودجه مصرفی', 'وضعیت'],
                  filtered.map((p) => [p.code, p.title, p.deputyTitle, p.manager, `${p.progress}%`, String(p.budgetTotal), String(p.budgetSpent), p.status])
                );
                showToast('success', 'خروجی CSV پروژه‌ها دانلود شد');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:hover:bg-[#171F38]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#18B6A4]" />
              <span>خروجی Excel</span>
            </button>
            <button
              type="button"
              onClick={() => setNewModal(true)}
              className="inline-flex items-center gap-2 rounded-xl brand-btn px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              <span>تعریف پروژه جدید</span>
            </button>
          </div>
        }
      />

      {/* Compact Portfolio Metrics Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <span className="text-xs text-[#667085] dark:text-slate-400">تعداد پروژه‌های فیلترشده</span>
            <div className="mt-1 text-xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
              {toPersianDigits(filtered.length)} پروژه
            </div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
            <FolderKanban className="h-5 w-5" />
          </div>
        </Card>
        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <span className="text-xs text-[#667085] dark:text-slate-400">میانگین پیشرفت کل</span>
            <div className="mt-1 text-xl font-extrabold text-[#18B6A4] tabular-nums">
              {formatPercent(avgProgress)}
            </div>
          </div>
          <div className="text-left text-xs text-[#667085] dark:text-slate-400">
            عقب‌افتاده: <span className="font-bold text-[#F26B6B] tabular-nums">{toPersianDigits(delayedCount)}</span>
          </div>
        </Card>
        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <span className="text-xs text-[#667085] dark:text-slate-400">کل بودجه مصوب سبد</span>
            <div className="mt-1 text-lg font-extrabold text-[#151A2D] dark:text-white tabular-nums">
              {formatCurrency(totalBudget, settings.currencyUnit)}
            </div>
          </div>
        </Card>
      </div>

      {/* Toolbar: View Switcher + Deputy Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E7EAF2] bg-white p-2 shadow-[0_1px_2px_rgba(11,16,32,0.03)] sm:flex-row sm:items-center sm:justify-between dark:border-[#1D2642] dark:bg-[#0F1526]">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'cards' as const, label: 'نمای کارتی', Icon: LayoutGrid },
            { id: 'table' as const, label: 'نمای جدولی', Icon: List },
            { id: 'kanban' as const, label: 'برد کانبان وظایف', Icon: Columns3 },
            { id: 'timeline' as const, label: 'تایم‌لاین و نقاط عطف', Icon: Calendar },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewMode(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-all whitespace-nowrap ${
                viewMode === id
                  ? 'bg-[#0B1020] text-white shadow-xs dark:bg-[var(--accent-primary)]'
                  : 'text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:text-slate-400 dark:hover:bg-[#171F38] dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <select
          value={deputyFilter}
          onChange={(e) => setDeputyFilter(e.target.value)}
          className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
        >
          <option value="همه">همه معاونت‌ها</option>
          <option value="technical">معاونت فنی</option>
          <option value="technology">معاونت فناوری</option>
          <option value="commercial">معاونت بازرگانی</option>
          <option value="legal">معاونت حقوقی</option>
          <option value="finance">معاونت اداری و مالی</option>
        </select>
      </div>

      {/* Cards View */}
      {viewMode === 'cards' && (
        filtered.length === 0 ? (
          <Card className="py-12 text-center">
            <p className="text-sm font-bold text-[#151A2D] dark:text-white">
              پروژه‌ای برای این معاونت ثبت نشده است
            </p>
            <button
              type="button"
              onClick={() => setDeputyFilter('همه')}
              className="mt-3 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              نمایش همه معاونت‌ها
            </button>
          </Card>
        ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((prj) => {
            const budgetPct = Math.round((prj.budgetSpent / Math.max(1, prj.budgetTotal)) * 100);
            return (
              <Card
                key={prj.id}
                onClick={() => navigate(`/projects/${prj.id}`)}
                className="group flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                    <span className="font-mono">{prj.code} · {prj.deputyTitle}</span>
                    <StatusLabel label={prj.status} />
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-[#151A2D] group-hover:text-[#6366F1] transition-colors dark:text-white dark:group-hover:text-indigo-300">
                    {prj.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#667085] dark:text-slate-400 line-clamp-2">
                    {prj.description}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="rounded-xl bg-[#F5F7FB] p-3 space-y-2 dark:bg-[#080C18]">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <span className="text-[#667085] dark:text-slate-400">پیشرفت فیزیکی</span>
                        <span className="font-bold text-[#151A2D] dark:text-white tabular-nums">{formatPercent(prj.progress)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white dark:bg-[#131B31]">
                        <div
                          className={`h-full rounded-full transition-all ${
                            prj.status === 'عقب‌افتاده'
                              ? 'bg-[#F26B6B]'
                              : 'bg-gradient-to-l from-[#6366F1] to-[#18B6A4]'
                          }`}
                          style={{ width: `${prj.progress}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#667085] dark:text-slate-400">
                      <span>جذب بودجه: {formatPercent(budgetPct)}</span>
                      <span className="font-semibold text-[#151A2D] dark:text-slate-200 tabular-nums">
                        {formatCurrency(prj.budgetTotal, settings.currencyUnit)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#667085] dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-[#6366F1]" />
                      {prj.location} · {prj.manager}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#6366F1] opacity-80 group-hover:opacity-100">
                      <span>جزئیات</span>
                      <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
        )
      )}

      {/* Table View */}
      {viewMode === 'table' && (
        <DataTable
          data={filtered}
          keyExtractor={(r) => r.id}
          onRowClick={(r) => navigate(`/projects/${r.id}`)}
          searchFilter={(r, q) => r.title.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)}
          columns={[
            { key: 'code', header: 'کد', render: (r) => <span className="font-mono text-[#667085] dark:text-slate-400">{r.code}</span> },
            { key: 'title', header: 'عنوان پروژه', sortable: true, sortValue: (r) => r.title, render: (r) => <span className="font-semibold">{r.title}</span> },
            { key: 'dep', header: 'معاونت', render: (r) => r.deputyTitle },
            { key: 'mgr', header: 'مدیر پروژه', render: (r) => r.manager },
            { key: 'prog', header: 'پیشرفت', sortable: true, sortValue: (r) => r.progress, render: (r) => <span className="font-bold tabular-nums">{formatPercent(r.progress)}</span> },
            { key: 'budget', header: 'بودجه مصرفی / کل', render: (r) => <span className="tabular-nums">{formatCurrency(r.budgetSpent, settings.currencyUnit)} / {formatCurrency(r.budgetTotal, settings.currencyUnit)}</span> },
            {
              key: 'status',
              header: 'وضعیت',
              render: (r) => (
                <select
                  value={r.status}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => updateProjectStatus(r.id, e.target.value as typeof r.status)}
                  className="rounded-lg border border-[#E7EAF2] bg-[#F5F7FB] px-2.5 py-1 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
                >
                  <option value="در حال اجرا">در حال اجرا</option>
                  <option value="عقب‌افتاده">عقب‌افتاده</option>
                  <option value="توقف موقت">توقف موقت</option>
                  <option value="تکمیل‌شده">تکمیل‌شده</option>
                </select>
              ),
            },
            {
              key: 'actions',
              header: 'عملیات',
              align: 'center',
              render: (r) => (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirmDeleteId === r.id) {
                      deleteProject(r.id);
                      setConfirmDeleteId(null);
                    } else {
                      setConfirmDeleteId(r.id);
                      setTimeout(() => setConfirmDeleteId((cur) => (cur === r.id ? null : cur)), 3500);
                    }
                  }}
                  title={confirmDeleteId === r.id ? 'تأیید حذف نهایی' : 'حذف پروژه'}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                    confirmDeleteId === r.id
                      ? 'bg-[#F26B6B] text-white'
                      : 'text-[#667085] hover:bg-[#F26B6B]/10 hover:text-[#D64545] dark:text-slate-400 dark:hover:text-[#F26B6B]'
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {confirmDeleteId === r.id && <span>تأیید</span>}
                </button>
              ),
            },
          ]}
        />
      )}

      {/* Kanban View */}
      {viewMode === 'kanban' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {KANBAN_COLUMNS.map((col, colIdx) => {
            const colTasks = filtered.flatMap((p) =>
              p.tasks
                .filter((t) => t.status === col)
                .map((t) => ({ ...t, projectId: p.id, projectCode: p.code }))
            );
            return (
              <Card key={col} padding="sm" className="bg-[#F5F7FB]/80 dark:bg-[#080C18]/90">
                <div className="mb-3 flex items-center justify-between border-b border-[#E7EAF2] pb-2.5 dark:border-[#1D2642]">
                  <span className="text-xs font-bold text-[#151A2D] dark:text-white">{col}</span>
                  <span className="rounded-lg bg-[#6366F1]/10 px-2 py-0.5 text-xs font-bold text-[#6366F1] tabular-nums">
                    {toPersianDigits(colTasks.length)}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-[#667085] dark:text-slate-500">
                      وظیفه‌ای در این ستون نیست
                    </div>
                  ) : (
                    colTasks.map((task) => (
                      <div
                        key={task.id}
                        className="rounded-xl border border-[#E7EAF2] bg-white p-3.5 shadow-[0_1px_2px_rgba(11,16,32,0.03)] transition-all brand-border-hover dark:border-[#1D2642] dark:bg-[#0F1526]"
                      >
                        <div className="flex items-center justify-between text-[10px] text-[#667085]">
                          <span className="font-mono">{task.projectCode}</span>
                          <StatusLabel label={task.priority} showIcon={false} />
                        </div>
                        <div className="mt-2 text-xs font-semibold leading-snug text-[#151A2D] dark:text-slate-100">
                          {task.title}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#667085] dark:text-slate-400">
                          <span>{task.assignee}</span>
                          <span className="tabular-nums">{task.dueDate}</span>
                        </div>
                        <div className="mt-3 flex items-center gap-1.5 border-t border-[#E7EAF2] pt-2.5 dark:border-[#1D2642]">
                          <button
                            type="button"
                            disabled={colIdx === 0}
                            onClick={() =>
                              moveProjectTask(task.projectId, task.id, KANBAN_COLUMNS[colIdx - 1])
                            }
                            title="مرحله قبل"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E7EAF2] text-[#667085] hover:bg-[#F5F7FB] disabled:opacity-30 dark:border-[#1D2642] dark:hover:bg-[#171F38]"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                          <select
                            value={task.status}
                            onChange={(e) =>
                              moveProjectTask(task.projectId, task.id, e.target.value as TaskStatus)
                            }
                            className="flex-1 rounded-lg border border-[#E7EAF2] bg-[#F5F7FB] px-2 py-1 text-[11px] focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
                          >
                            {KANBAN_COLUMNS.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={colIdx === KANBAN_COLUMNS.length - 1}
                            onClick={() =>
                              moveProjectTask(task.projectId, task.id, KANBAN_COLUMNS[colIdx + 1])
                            }
                            title="مرحله بعد"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E7EAF2] text-[#667085] hover:bg-[#F5F7FB] disabled:opacity-30 dark:border-[#1D2642] dark:hover:bg-[#171F38]"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Timeline View */}
      {viewMode === 'timeline' && (
        <Card>
          <h3 className="mb-4 text-sm font-bold text-[#151A2D] dark:text-white">
            تایم‌لاین و برنامه زمانی پروژه‌ها
          </h3>
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#667085] dark:text-slate-400">
              پروژه‌ای برای نمایش در تایم‌لاین ثبت نشده است.
            </div>
          ) : (
          <div className="space-y-4">
            {filtered.map((p) => (
              <div
                key={p.id}
                onClick={() => navigate(`/projects/${p.id}`)}
                className="cursor-pointer rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/50 p-4 transition-all brand-border-hover hover:bg-white dark:border-[#1D2642] dark:bg-[#080C18]/60 dark:hover:bg-[#0F1526]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-[#151A2D] dark:text-white">{p.title}</span>
                    <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
                      شروع: {p.startDate} · پایان: {p.endDate} · {p.deputyTitle} · {toPersianDigits(p.milestones.length)} نقطه عطف
                    </div>
                  </div>
                  <StatusLabel label={p.status} />
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E7EAF2] dark:bg-[#171F38]">
                    <div
                      className={`h-full rounded-full ${
                        p.status === 'عقب‌افتاده'
                          ? 'bg-[#F26B6B]'
                          : 'bg-gradient-to-l from-[#6366F1] to-[#18B6A4]'
                      }`}
                      style={{ width: `${p.progress}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold tabular-nums">{formatPercent(p.progress)}</span>
                </div>
              </div>
            ))}
          </div>
          )}
        </Card>
      )}

      {/* New Project Modal */}
      <Modal
        open={newModal}
        onClose={() => setNewModal(false)}
        title="تعریف پروژه جدید سازمانی"
        maxWidth="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">عنوان پروژه</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: احداث مرکز نمایشگاهی غرب تهران"
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">معاونت متولی</label>
              <select
                value={deputyKey}
                onChange={(e) => setDeputyKey(e.target.value as DeputyKey)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="technical">معاونت فنی</option>
                <option value="technology">معاونت فناوری</option>
                <option value="commercial">معاونت بازرگانی</option>
                <option value="legal">معاونت حقوقی</option>
                <option value="finance">معاونت اداری و مالی</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">مدیر پروژه</label>
              <input
                type="text"
                value={manager}
                onChange={(e) => setManager(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">بودجه مصوب (میلیون تومان)</label>
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">محل اجرا</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewModal(false)}
              className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#171F38]"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              ایجاد پروژه
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

