import {EmptyPanel} from './Interior';
import {persianDate} from './PersianField';
import {Module,PortfolioCard} from './Module';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Columns3,
  FolderKanban,
  GripVertical,
  LayoutGrid,
  List,
  MapPin,
  Plus,
} from 'lucide-react';
import { useProjects } from './Central';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusLabel } from '../components/ui/StatusLabel';
import { DataTable } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { DeputyKey, TaskStatus } from '../types';
import { formatCurrency, formatPercent, toPersianDigits } from '../utils/format';

type ViewMode = 'cards' | 'table' | 'kanban' | 'timeline';

const KANBAN_COLUMNS: TaskStatus[] = ['انجام‌نشده', 'در حال انجام', 'بازبینی', 'تکمیل‌شده'];

export const ProjectsPage: React.FC<{initialToggle?:React.ReactNode}> = ({initialToggle}) => {
  const { remoteMode, base, projects, settings, updateProjectStatus, moveProjectTask, createProject, currentRoleDef } = useProjects();
  const navigate = useNavigate();

  const mayCreate=!!('canCreate' in currentRoleDef?currentRoleDef.canCreate:currentRoleDef.canEdit)
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [drag, setDrag] = useState<{projectId:string; taskId:string; from:TaskStatus} | null>(null);
  const [target, setTarget] = useState<TaskStatus | null>(null);
  const { canEdit } = currentRoleDef;

  function endDrag() {
    setDrag(null);
    setTarget(null);
  }

  const [deputyFilter, setDeputyFilter] = useState<string>(new URLSearchParams(window.location.search).get('unit')||'همه');
  const [newModal, setNewModal] = useState(false);

  const [title, setTitle] = useState('');
  const [deputyKey, setDeputyKey] = useState<DeputyKey>('technical');
  const [manager, setManager] = useState(remoteMode?'':'مهندس فرهاد شریعتی');
  const [budget, setBudget] = useState(remoteMode?'':'40000');
  const [location, setLocation] = useState(remoteMode?'':'تهران');

  const [term,find]=useState(''),[delayed,onlyLate]=useState(new URLSearchParams(window.location.search).get('late')==='1');
  const filtered = projects.filter(
    (p) => (!delayed||p.status==='عقب‌افتاده')&&[p.title,p.id,p.location].join(' ').includes(term.trim())&&(deputyFilter === 'همه' || p.deputyKey === deputyFilter)
  );

  const totalBudget = filtered.reduce((sum, p) => sum + p.budgetTotal, 0);
  const avgProgress =
    filtered.length > 0
      ? Math.round(filtered.reduce((sum, p) => sum + p.progress, 0) / filtered.length)
      : 0;
  const delayedCount = filtered.filter((p) => p.status === 'عقب‌افتاده').length;

  const handleCreate = async (e: React.FormEvent) => {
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
    const ok = await createProject({
      title: title.trim(),
      deputyKey,
      deputyTitle,
      manager:manager.trim(),
      progress: 5,
      budgetTotal: Number(budget),
      budgetSpent: 1000,
      startDate: '۱۴۰۴/۰۹/۲۰',
      endDate: '۱۴۰۵/۰۹/۲۰',
      status: 'در حال اجرا',
      location:location.trim(),
      description: 'پروژه جدید ثبت‌شده در سامانه سامان‌یار',
      isStrategic: false,
    });
    if (ok === false) return;
    setTitle('');
    if(remoteMode){setManager('');setBudget('');setLocation('')}
    find('');onlyLate(false);setDeputyFilter('همه');setViewMode('cards');
    setNewModal(false);
  };

  return (
    <div className="space-y-6">
      <Module area="projects"
        kicker={settings.organizationName}
        title="پروژه‌ها"
        hint={delayedCount?toPersianDigits(delayedCount)+" پروژه از برنامه عقب افتاده است. برای بررسی، فیلتر عقب‌افتاده‌ها را بزنید.":"برای جابه‌جایی کارها بین مراحل، نمای برد را انتخاب کنید."}
        actions={
          <button
            type="button"
            disabled={!('canCreate' in currentRoleDef?currentRoleDef.canCreate:currentRoleDef.canEdit)} onClick={() => setNewModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#5558E6] transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>تعریف پروژه جدید</span>
          </button>
        }
      />

      {/* Compact Portfolio Metrics Strip */}
      <div className="portfolio-stats grid grid-cols-1 gap-3.5 sm:grid-cols-3">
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
              {formatPercent(avgProgress)}<div className="portfolio-progress"><span style={{width:avgProgress+'%'}}/></div>
            </div>
          </div>
          <div className="text-left text-xs text-[#667085] dark:text-slate-400">
            <button type="button" className="rounded-xl bg-rose-500/10 p-2 text-rose-600" onClick={()=>onlyLate(!delayed)}>{delayed?'لغو فیلتر':toPersianDigits(delayedCount)+' عقب‌افتاده'}</button>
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

      {<div className="flex flex-wrap gap-2 text-sm">
        <input className="rounded-xl border border-slate-200 bg-white p-3 flex-1 min-w-0 dark:bg-slate-900 dark:border-slate-700" placeholder="نام، شناسه یا محل پروژه" value={term} onChange={e=>find(e.target.value)}/>
        <button className="rounded-xl px-4 bg-orange-50 text-orange-800 aria-pressed:bg-orange-700 aria-pressed:text-white" aria-pressed={delayed} onClick={()=>onlyLate(!delayed)}>فقط عقب‌افتاده‌ها</button>
        {initialToggle}
        {(term||delayed)&&<button onClick={()=>{find('');onlyLate(false)}}>پاک کردن</button>}
      </div>}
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
                  ? 'bg-[#0B1020] text-white shadow-xs dark:bg-[#6366F1]'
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
          className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[#6366F1] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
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
      {!filtered.length&&<EmptyPanel icon="Layers3" title={projects.length?'پروژه‌ای با این فیلترها پیدا نشد':'هنوز پروژه‌ای در فهرست شما نیست'} detail={projects.length?'برای دیدن همه پروژه‌ها فیلترها را بردارید.':mayCreate?'برای شروع، عنوان، مدیر و بودجه پروژه را مشخص کنید.':'پروژه‌های در دسترس شما اینجا نمایش داده می‌شوند.'} action={projects.length?'نمایش همه معاونت‌ها':mayCreate?'ساخت اولین پروژه':undefined} run={()=>{if(!projects.length){setNewModal(true);return}setDeputyFilter('همه');find('');onlyLate(false)}}/>}
      {!!filtered.length&&viewMode === 'cards' && (<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map(p=><PortfolioCard key={p.id} p={p} base={base} unit={settings.currencyUnit}/>)}
        </div>)}

      {/* Table View */}
      {!!filtered.length&&viewMode === 'table' && (
        <DataTable
          data={filtered}
          keyExtractor={(r) => r.id}
          onRowClick={(r) => navigate(`${base}/${r.id}`)}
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
                  disabled={!currentRoleDef.canEdit} onChange={(e) => updateProjectStatus(r.id, e.target.value as typeof r.status)}
                  className="rounded-lg border border-[#E7EAF2] bg-[#F5F7FB] px-2.5 py-1 text-xs focus:border-[#6366F1] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
                >
                  <option value="در حال اجرا">در حال اجرا</option>
                  <option value="عقب‌افتاده">عقب‌افتاده</option>
                  <option value="توقف موقت">توقف موقت</option>
                  <option value="تکمیل‌شده">تکمیل‌شده</option>
                </select>
              ),
            },
          ]}
        />
      )}

      {/* Kanban View */}
      {!!filtered.length&&viewMode === 'kanban' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {KANBAN_COLUMNS.map((col, colIdx) => {
            const colTasks = filtered.flatMap((p) =>
              p.tasks
                .filter((t) => t.status === col)
                .map((t) => ({ ...t, projectId: p.id, projectCode: p.code }))
            );
            return (
              <section
                key={col}
                aria-label={col}
                onDragOver={(event) => {
                  if (!drag || !canEdit) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = drag.from === col ? 'none' : 'move';
                  setTarget(drag.from === col ? null : col);
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setTarget(previous => previous === col ? null : previous);
                  }
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (drag && canEdit && drag.from !== col) {
                    moveProjectTask(drag.projectId, drag.taskId, col);
                  }
                  endDrag();
                }}
                style={{borderTopWidth:4,borderTopColor:["#94a3b8","#6366f1","#f59e0b","#14b8a6"][colIdx]}} className={`min-h-48 min-w-0 rounded-2xl border p-4 transition-colors ${target === col
                  ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-400/40 dark:bg-indigo-950'
                  : 'border-[#E7EAF2] bg-white dark:border-[#1D2642] dark:bg-[#080C18]'}`}
              >
                <div className="mb-3 flex items-center justify-between border-b border-[#E7EAF2] pb-2.5 dark:border-[#1D2642]">
                  <span className="text-xs font-bold text-[#151A2D] dark:text-white">{col}</span>
                  <span className="rounded-lg bg-[#6366F1]/10 px-2 py-0.5 text-xs font-bold text-[#6366F1] tabular-nums">
                    {toPersianDigits(colTasks.length)}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-[#667085] dark:text-slate-500">
                      {drag ? 'کارت را اینجا رها کنید' : 'وظیفه‌ای در این ستون نیست'}
                    </div>
                  ) : (
                    colTasks.map((task) => (
                      <div
                        key={task.projectId + '/' + task.id}
                        draggable={canEdit}
                        onDragStart={(event) => {
                          if (!canEdit) return event.preventDefault();
                          event.dataTransfer.effectAllowed = 'move';
                          event.dataTransfer.setData('application/x-samanyar-task', task.id);
                          setDrag({projectId: task.projectId, taskId: task.id, from: col});
                        }}
                        onDragEnd={endDrag}
                        className={`${canEdit ? 'cursor-grab select-none active:cursor-grabbing' : ''}
                          ${drag?.projectId === task.projectId && drag.taskId === task.id ? 'opacity-40 ring-2 ring-indigo-400' : ''}
                          rounded-xl border border-[#E7EAF2] bg-white p-3.5 shadow-[0_1px_2px_rgba(11,16,32,0.03)] transition-all hover:border-[#6366F1]/40 dark:border-[#1D2642] dark:bg-[#0F1526]`} 
                      >
                        <div className="flex items-center justify-between text-[10px] text-[#667085]">
                          <span className="flex items-center gap-1 font-mono">
                            {canEdit && <span title="برای تغییر وضعیت، کارت را به ستون دیگری بکشید"><GripVertical size={16}/></span>}
                            {task.projectCode}
                          </span>
                          <StatusLabel label={task.priority} showIcon={false} />
                        </div>
                        <div className="mt-2 text-xs font-semibold leading-snug text-[#151A2D] dark:text-slate-100">
                          {task.title}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#667085] dark:text-slate-400">
                          <span>{task.assignee}</span>
                          <span className="tabular-nums">{persianDate(task.dueDate)}</span>
                        </div>
                        <div className="mt-3 flex items-center gap-1.5 border-t border-[#E7EAF2] pt-2.5 dark:border-[#1D2642]">
                          <button
                            type="button"
                            disabled={!canEdit || colIdx === 0}
                            onClick={() =>
                              moveProjectTask(task.projectId, task.id, KANBAN_COLUMNS[colIdx - 1])
                            }
                            title="مرحله قبل"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E7EAF2] text-[#667085] hover:bg-[#F5F7FB] disabled:opacity-30 dark:border-[#1D2642] dark:hover:bg-[#171F38]"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                          <select
                            disabled={!canEdit}
                            aria-label={`وضعیت ${task.title}`}
                            value={task.status}
                            onChange={(e) =>
                              moveProjectTask(task.projectId, task.id, e.target.value as TaskStatus)
                            }
                            className="min-w-0 flex-1 cursor-pointer rounded-lg border border-[#E7EAF2] bg-[#F5F7FB] px-2 py-1 text-[11px] focus:border-[#6366F1] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
                          >
                            {KANBAN_COLUMNS.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!canEdit || colIdx === KANBAN_COLUMNS.length - 1}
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
              </section>
            );
          })}
        </div>
      )}

      {/* Timeline View */}
      {!!filtered.length&&viewMode === 'timeline' && (
        <Card>
          <h3 className="mb-4 text-sm font-bold text-[#151A2D] dark:text-white">
            تایم‌لاین و برنامه زمانی پروژه‌ها
          </h3>
          <div className="space-y-4">
            {filtered.map((p) => (
              <div
                key={p.id}
                onClick={() => navigate(`${base}/${p.id}`)}
                className="cursor-pointer rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/50 p-4 transition-all hover:border-[#6366F1]/50 hover:bg-white dark:border-[#1D2642] dark:bg-[#080C18]/60 dark:hover:bg-[#0F1526]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-[#151A2D] dark:text-white">{p.title}</span>
                    <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
                      شروع: {persianDate(p.startDate)} · پایان: {persianDate(p.endDate)} · {p.deputyTitle} · {toPersianDigits(p.milestones.length)} نقطه عطف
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
              name="title" aria-label="عنوان پروژه" pattern=".*\S.*" maxLength={200} value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: احداث مرکز نمایشگاهی غرب تهران"
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[#6366F1] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">معاونت متولی</label>
              <select
                aria-label="معاونت متولی" value={deputyKey}
                onChange={(e) => setDeputyKey(e.target.value as DeputyKey)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[#6366F1] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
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
                name="manager" aria-label="مدیر پروژه" pattern=".*\S.*" maxLength={200} required value={manager}
                onChange={(e) => setManager(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[#6366F1] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">بودجه مصوب (میلیون تومان)</label>
              <input
                type="number"
                name="budget" aria-label="بودجه مصوب" required min={1} max={Number.MAX_SAFE_INTEGER} step={1} value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[#6366F1] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">محل اجرا</label>
              <input
                type="text"
                name="location" aria-label="محل اجرا" pattern=".*\S.*" maxLength={200} required value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[#6366F1] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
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
              type="submit" disabled={!('canCreate' in currentRoleDef?currentRoleDef.canCreate:currentRoleDef.canEdit)}
              className="rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5558E6]"
            >
              ایجاد پروژه
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

