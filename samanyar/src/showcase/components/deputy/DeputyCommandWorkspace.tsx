import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  FolderKanban,
  Inbox,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../ui/Card';
import { StatusLabel } from '../ui/StatusLabel';
import { DeputyKey, TaskStatus } from '../../types';
import { formatPercent, toPersianDigits } from '../../utils/format';

export type WorkspaceSource=Pick<ReturnType<typeof useApp>,'deputies'|'deputyTasks'|'projects'|'requests'|'meetings'|'currentUserName'|'addDeputyTask'|'updateDeputyTaskStatus'|'deleteDeputyTask'|'moveProjectTask'|'handleRequestAction'|'updateResolutionProgress'|'openAssistantWithPrompt'> & {settings:{fiscalYear:string};central?:()=>void;openWork?:(id:string)=>void;canCreate?:boolean;canMove?:boolean};
interface DeputyCommandProps {
  deputyKey: DeputyKey;
}

const RadialHealthGauge: React.FC<{ value: number }> = ({ value }) => {
  const size = 84;
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference;

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-white/15"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="url(#deputyGaugeGradient)"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
        <defs>
          <linearGradient id="deputyGaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" style={{ stopColor: 'var(--accent-secondary)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--accent-primary)' }} />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-base font-extrabold text-white tabular-nums leading-none">
          {formatPercent(value)}
        </span>
        <span className="mt-1 text-[10px] text-slate-300">سلامت</span>
      </div>
    </div>
  );
};

const PRIORITY_TEXT: Record<'فوری' | 'بالا' | 'متوسط' | 'کم', string> = {
  فوری: 'text-[#D64545] dark:text-[#F26B6B]',
  بالا: 'text-amber-700 dark:text-amber-300',
  متوسط: 'brand-text',
  کم: 'text-slate-500 dark:text-slate-400',
};

const TASK_STATUSES: TaskStatus[] = ['انجام‌نشده', 'در حال انجام', 'بازبینی', 'تکمیل‌شده'];

export const DeputyCommandHero:React.FC<DeputyCommandProps>=props=><SharedDeputyCommandHero {...props} source={useApp()}/>;
export const SharedDeputyCommandHero=({deputyKey,source}:DeputyCommandProps&{source:WorkspaceSource})=>{
  const {
    deputies,
    deputyTasks,
    projects,
    requests,
    openAssistantWithPrompt,
    settings,
  } = source;

  const deputy = deputies.find((d) => d.key === deputyKey);
  const depTasks = deputyTasks.filter((t) => t.deputyKey === deputyKey);
  const projectTasks = projects
    .filter((p) => p.deputyKey === deputyKey)
    .flatMap((p) => p.tasks);
  const openTasksCount =
    depTasks.filter((t) => t.status !== 'تکمیل‌شده').length +
    projectTasks.filter((t) => t.status !== 'تکمیل‌شده').length;
  const pendingApprovalsCount = requests.filter(
    (r) => r.deputyKey === deputyKey && r.status === 'در انتظار تأیید'
  ).length;

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-[#1D2642] bg-[#0B1020] p-5 text-white shadow-[0_14px_34px_-18px_rgba(11,16,32,0.7)] sm:p-6"
      style={{
        backgroundImage:
          'radial-gradient(circle at 12% 20%, rgba(var(--accent-primary-rgb), 0.24), transparent 44%), radial-gradient(circle at 86% 85%, rgba(24, 182, 164, 0.14), transparent 42%)',
      }}
    >
      <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <RadialHealthGauge value={deputy?.health ?? 90} />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span className="font-semibold text-[#18B6A4]">میز فرماندهی تخصصی</span>
              <span aria-hidden="true">·</span>
              <span>مسئول واحد: {deputy?.headName || 'تعیین‌نشده'}</span>
              <span aria-hidden="true">·</span>
              <span>سال مالی {settings.fiscalYear}</span>
            </div>
            <h2 className="text-balance text-lg font-extrabold text-white sm:text-xl">
              داشبورد عملیاتی و وظایف {deputy?.title || 'معاونت'}
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              {deputy?.topAlert || 'پایش لحظه‌ای وظایف، درخواست‌های کارتابل و مصوبات مرتبط'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-xs backdrop-blur-xs">
            <div>
              <div className="text-[11px] text-slate-300">تسک‌های باز</div>
              <div className="mt-0.5 text-sm font-extrabold text-white tabular-nums">
                {toPersianDigits(openTasksCount)} مورد
              </div>
            </div>
            <div className="h-7 w-px bg-white/15" />
            <div>
              <div className="text-[11px] text-slate-300">منتظر تصمیم</div>
              <div className="mt-0.5 text-sm font-extrabold text-[#18B6A4] tabular-nums">
                {toPersianDigits(pendingApprovalsCount)} مورد
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              openAssistantWithPrompt(
                `خلاصه وضعیت، تسک‌های فوری و اولویت‌های ${deputy?.title || 'این معاونت'} را تحلیل کن`
              )
            }
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-semibold brand-btn"
          >
            <Bot className="h-4 w-4" />
            <span>تحلیل هوشمند معاونت</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const DeputyCommandBoard:React.FC<DeputyCommandProps>=props=><SharedDeputyCommandBoard {...props} source={useApp()}/>;
export const SharedDeputyCommandBoard=({deputyKey,source}:DeputyCommandProps&{source:WorkspaceSource})=>{
  const {
    deputies,
    deputyTasks,
    projects,
    requests,
    meetings,
    currentUserName,
    addDeputyTask,
    updateDeputyTaskStatus,
    deleteDeputyTask,
    moveProjectTask,
    handleRequestAction,
    updateResolutionProgress,
  } = source;
  const navigate = useNavigate();

  const deputy = deputies.find((d) => d.key === deputyKey);
  const [taskFilter, setTaskFilter] = useState<'همه' | 'باز' | 'تکمیل‌شده'>('همه');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAssignee, setNewAssignee] = useState(deputy?.headName || currentUserName);
  const [newDueDate, setNewDueDate] = useState('۱۴۰۴/۰۹/۳۰');
  const [newPriority, setNewPriority] = useState<'فوری' | 'بالا' | 'متوسط' | 'کم'>('بالا');

  const unitTasks = useMemo(
    () => deputyTasks.filter((t) => t.deputyKey === deputyKey),
    [deputyTasks, deputyKey]
  );

  const relatedProjectTasks = useMemo(
    () =>
      projects
        .filter((p) => p.deputyKey === deputyKey)
        .flatMap((p) =>
          p.tasks.map((t) => ({
            ...t,
            projectId: p.id,
            projectTitle: p.title,
          }))
        ),
    [projects, deputyKey]
  );

  const filteredUnitTasks = useMemo(() => {
    if (taskFilter === 'باز') return unitTasks.filter((t) => t.status !== 'تکمیل‌شده');
    if (taskFilter === 'تکمیل‌شده') return unitTasks.filter((t) => t.status === 'تکمیل‌شده');
    return unitTasks;
  }, [unitTasks, taskFilter]);

  const filteredProjectTasks = useMemo(() => {
    if (taskFilter === 'باز') return relatedProjectTasks.filter((t) => t.status !== 'تکمیل‌شده');
    if (taskFilter === 'تکمیل‌شده') return relatedProjectTasks.filter((t) => t.status === 'تکمیل‌شده');
    return relatedProjectTasks;
  }, [relatedProjectTasks, taskFilter]);

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.deputyKey === deputyKey && r.status === 'در انتظار تأیید'),
    [requests, deputyKey]
  );

  const deputyResolutions = useMemo(() => {
    const depTitle = deputy?.title || '';
    const keywordMap: Record<DeputyKey, string> = {
      technical: 'فنی',
      legal: 'حقوقی',
      technology: 'فناوری',
      commercial: 'بازرگانی',
      finance: 'مالی',
    };
    const kw = keywordMap[deputyKey];
    return meetings.flatMap((m) =>
      m.resolutions
        .filter((r) => r.deputy === depTitle || r.deputy.includes(kw))
        .map((r) => ({ ...r, meetingId: m.id, meetingTitle: m.title }))
    );
  }, [meetings, deputy?.title, deputyKey]);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    addDeputyTask({
      deputyKey,
      title: newTitle.trim(),
      assignee: newAssignee.trim() || currentUserName,
      dueDate: newDueDate.trim() || '۱۴۰۴/۰۹/۳۰',
      priority: newPriority,
      status: 'انجام‌نشده',
    });
    setNewTitle('');
    setShowAddForm(false);
  };

  const totalOpen =
    unitTasks.filter((t) => t.status !== 'تکمیل‌شده').length +
    relatedProjectTasks.filter((t) => t.status !== 'تکمیل‌شده').length;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Tasks Workspace (7 columns) */}
      <Card className="lg:col-span-7 flex flex-col">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl brand-soft">
              <ClipboardList className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                تسک‌ها و وظایف جاری {deputy?.title || 'معاونت'}
              </h3>
              <p className="text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
                {toPersianDigits(totalOpen)} تسک باز در صف پیگیری
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-0.5 text-[11px] dark:border-[#1D2642] dark:bg-[#080C18]">
              {(['همه', 'باز', 'تکمیل‌شده'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setTaskFilter(tab)}
                  className={`rounded-lg px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                    taskFilter === tab
                      ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                      : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={source.canCreate===false} onClick={source.central??(()=>setShowAddForm(v=>!v))}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold brand-btn"
            >
              {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{showAddForm ? 'بستن' : 'تسک جدید'}</span>
            </button>
          </div>
        </div>

        {/* Inline Add Task Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddTask}
            className="mb-4 space-y-3 rounded-2xl border border-[#E7EAF2] bg-[#F5F7FB]/80 p-4 dark:border-[#1D2642] dark:bg-[#080C18]/75"
          >
            <div className="text-xs font-bold brand-text">
              افزودن تسک جدید برای {deputy?.title || 'این بخش'}
            </div>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="عنوان تسک یا اقدام مورد نظر را بنویسید..."
              className="w-full rounded-xl border border-[#E7EAF2] bg-white px-3 py-2 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-white"
            />
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                value={newAssignee}
                onChange={(e) => setNewAssignee(e.target.value)}
                placeholder="مسئول انجام"
                className="rounded-xl border border-[#E7EAF2] bg-white px-3 py-2 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-white"
              />
              <input
                type="text"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                placeholder="سررسید (مثلاً ۱۴۰۴/۰۹/۳۰)"
                className="rounded-xl border border-[#E7EAF2] bg-white px-3 py-2 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-white"
              />
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as 'فوری' | 'بالا' | 'متوسط' | 'کم')}
                className="rounded-xl border border-[#E7EAF2] bg-white px-3 py-2 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-white"
              >
                <option value="فوری">اولویت فوری</option>
                <option value="بالا">اولویت بالا</option>
                <option value="متوسط">اولویت متوسط</option>
                <option value="کم">اولویت کم</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-xl border border-[#E7EAF2] bg-white px-3 py-1.5 text-xs font-medium text-[#667085] dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-300"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="rounded-xl px-4 py-1.5 text-xs font-semibold brand-btn"
              >
                ثبت در لیست تسک‌ها
              </button>
            </div>
          </form>
        )}

        {/* Task List */}
        <div className="flex-1 space-y-2.5">
          {filteredUnitTasks.length === 0 && filteredProjectTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E7EAF2] py-10 text-center text-xs text-[#667085] dark:border-[#1D2642] dark:text-slate-400">
              در این فیلد تسکی ثبت نشده است. با دکمه «تسک جدید» اولین اقدام این بخش را اضافه کنید.
            </div>
          ) : (
            <>
              {filteredUnitTasks.map((task) => {
                const isDone = task.status === 'تکمیل‌شده';
                return (
                  <div
                    key={task.id}
                    className={`group flex flex-col gap-2.5 rounded-xl border p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                      isDone
                        ? 'border-[#E7EAF2]/70 bg-[#F5F7FB]/50 opacity-80 dark:border-[#1D2642]/70 dark:bg-[#080C18]/60'
                        : 'border-[#E7EAF2] bg-white brand-border-hover dark:border-[#1D2642] dark:bg-[#0F1526]'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      {!source.central&&<button
                        type="button"
                        onClick={() =>
                          updateDeputyTaskStatus(task.id, isDone ? 'در حال انجام' : 'تکمیل‌شده')
                        }
                        aria-label="تغییر وضعیت اتمام تسک"
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          isDone
                            ? 'border-[#34C99A] bg-[#34C99A] text-white'
                            : 'border-[#CBD5E1] brand-border-hover dark:border-slate-600'
                        }`}
                      >
                        {isDone && <Check className="h-3.5 w-3.5" />}
                      </button>}
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs font-semibold leading-relaxed ${
                            isDone
                              ? 'line-through text-[#667085] dark:text-slate-400'
                              : 'text-[#151A2D] dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#667085] dark:text-slate-400">
                          <span>مسئول: {task.assignee}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">سررسید: {task.dueDate}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-semibold ${PRIORITY_TEXT[task.priority]}`}>
                            اولویت {task.priority}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {source.central?<button className="brand-soft rounded-lg px-3 py-2 text-xs" onClick={()=>source.openWork?.(task.id)}>جزئیات و پیشرفت</button>:<><select
                        value={task.status}
                        onChange={(e) => updateDeputyTaskStatus(task.id, e.target.value as TaskStatus)}
                        className="rounded-lg border border-[#E7EAF2] bg-[#F5F7FB] px-2 py-1 text-[11px] font-medium text-[#151A2D] focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-200"
                      >
                        {TASK_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => deleteDeputyTask(task.id)}
                        title="حذف تسک"
                        aria-label="حذف تسک"
                        className="rounded-lg p-1.5 text-[#667085] opacity-70 transition-colors hover:bg-[#F26B6B]/10 hover:text-[#D64545] hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button></>}
                    </div>
                  </div>
                );
              })}

              {filteredProjectTasks.map((pt) => {
                const isDone = pt.status === 'تکمیل‌شده';
                return (
                  <div
                    key={`prj-${pt.id}`}
                    className="flex flex-col gap-2 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/50 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-[#1D2642] dark:bg-[#080C18]/70"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <button disabled={source.canMove===false}
                        type="button"
                        onClick={() =>
                          moveProjectTask(pt.projectId, pt.id, isDone ? 'در حال انجام' : 'تکمیل‌شده')
                        }
                        aria-label="تغییر وضعیت اتمام وظیفه پروژه"
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          isDone
                            ? 'border-[#34C99A] bg-[#34C99A] text-white'
                            : 'border-[#CBD5E1] brand-border-hover dark:border-slate-600'
                        }`}
                      >
                        {isDone && <Check className="h-3.5 w-3.5" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className={`text-xs font-semibold ${isDone ? 'line-through text-[#667085]' : 'text-[#151A2D] dark:text-slate-100'}`}>
                          {pt.title}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#667085] dark:text-slate-400">
                          <button
                            type="button"
                            onClick={() => navigate(`/projects/${pt.projectId}`)}
                            className="inline-flex items-center gap-1 font-medium brand-text hover:underline"
                          >
                            <FolderKanban className="h-3 w-3" />
                            <span>{pt.projectTitle}</span>
                          </button>
                          <span aria-hidden="true">·</span>
                          <span>{pt.assignee}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{pt.dueDate}</span>
                        </div>
                      </div>
                    </div>
                    <StatusLabel label={pt.status} />
                  </div>
                );
              })}
            </>
          )}
        </div>
      </Card>

      {/* Right Stack (5 columns): Pending Inbox + Related Resolutions */}
      <div className="space-y-5 lg:col-span-5">
        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Inbox className="h-4 w-4 shrink-0 brand-text" />
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                کارتابل منتظر تصمیم این معاونت
              </h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/inbox')}
              className="shrink-0 whitespace-nowrap text-[11px] font-semibold brand-text hover:underline"
            >
              مشاهده کارتابل
            </button>
          </div>
          {pendingRequests.length === 0 ? (
            <div className="rounded-xl bg-[#F5F7FB] py-6 text-center text-xs text-[#667085] dark:bg-[#080C18] dark:text-slate-400">
              درخواست منتظر تأییدی برای این معاونت وجود ندارد.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingRequests.slice(0, 3).map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-[#E7EAF2] p-3 dark:border-[#1D2642]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                        {req.title}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                        <span>{req.requester}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3 w-3" />
                          {req.date}
                        </span>
                      </div>
                    </div>
                    <StatusLabel label={req.priority} />
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleRequestAction(req.id, 'تأییدشده', `تأیید در داشبورد ${deputy?.title || 'معاونت'}`)
                      }
                      className="flex-1 rounded-lg bg-[#34C99A]/15 py-1.5 text-[11px] font-semibold text-[#1E9E75] transition-colors hover:bg-[#34C99A]/25 dark:text-[#34C99A]"
                    >
                      {source.central?'بررسی در کارتابل':'تأیید سریع'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleRequestAction(req.id, 'نیازمند اصلاح', 'عودت برای تکمیل مدارک')
                      }
                      className="flex-1 rounded-lg bg-[#F5F7FB] py-1.5 text-[11px] font-semibold text-[#667085] transition-colors hover:bg-slate-200/70 dark:bg-[#080C18] dark:text-slate-300 dark:hover:bg-[#171E38]"
                    >
                      {source.central?'پیگیری':'عودت برای اصلاح'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0 text-[#18B6A4]" />
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                مصوبات جلسات مرتبط
              </h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/meetings')}
              className="shrink-0 whitespace-nowrap text-[11px] font-semibold brand-text hover:underline"
            >
              همه مصوبات
            </button>
          </div>
          {deputyResolutions.length === 0 ? (
            <div className="rounded-xl bg-[#F5F7FB] py-6 text-center text-xs text-[#667085] dark:bg-[#080C18] dark:text-slate-400">
              هنوز مصوبه‌ای برای این معاونت ثبت نشده است.
            </div>
          ) : (
            <div className="space-y-2.5">
              {deputyResolutions.slice(0, 3).map((res) => (
                <div
                  key={res.id}
                  className="rounded-xl bg-[#F5F7FB] p-3 dark:bg-[#080C18]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                      {res.title}
                    </span>
                    <StatusLabel label={res.status} />
                  </div>
                  <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                    مسئول: {res.assignee} · مهلت: {res.deadline}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="h-1.5 flex-1 rounded-full bg-white dark:bg-[#11162A]">
                      <div
                        className="h-full rounded-full bg-[#18B6A4] transition-all"
                        style={{ width: `${res.progress}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold tabular-nums text-[#151A2D] dark:text-slate-200">
                      {formatPercent(res.progress)}
                    </span>
                    {res.progress < 100 && (
                      <button
                        type="button"
                        onClick={() => updateResolutionProgress(res.meetingId, res.id, 100)}
                        title="تکمیل مصوبه"
                        className="inline-flex items-center gap-1 rounded-md bg-[#34C99A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#1E9E75] transition-colors hover:bg-[#34C99A]/25 dark:text-[#34C99A]"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        <span>{source.central?'مشاهده':'تکمیل'}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
