import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Flag,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusLabel } from '../components/ui/StatusLabel';
import { Modal } from '../components/ui/Modal';
import { TaskStatus } from '../types';
import { formatCurrency, formatPercent, toPersianDigits } from '../utils/format';

export const ProjectDetailPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    projects,
    settings,
    updateProjectStatus,
    moveProjectTask,
    addProjectTask,
    toggleProjectMilestone,
    deleteProject,
    currentUserName,
    showToast,
  } = useApp();

  const project = projects.find((p) => p.id === id);
  const [taskModal, setTaskModal] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskAssignee, setTaskAssignee] = useState(currentUserName);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!project) {
    return (
      <Card>
        <p className="text-sm font-semibold">پروژه مورد نظر یافت نشد.</p>
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="mt-3 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs text-white"
        >
          بازگشت به فهرست پروژه‌ها
        </button>
      </Card>
    );
  }

  const budgetPct = Math.round((project.budgetSpent / Math.max(1, project.budgetTotal)) * 100);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    addProjectTask(project.id, {
      title: taskTitle.trim(),
      assignee: taskAssignee,
      dueDate: '۱۴۰۴/۰۹/۳۰',
      priority: 'بالا',
      status: 'انجام‌نشده',
    });
    setTaskTitle('');
    setTaskModal(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={`${project.code} · ${project.deputyTitle}`}
        title={project.title}
        subtitle={`محل اجرا: ${project.location} · مدیر پروژه: ${project.manager}`}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-white px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:hover:bg-[#171F38]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>بازگشت</span>
            </button>
            <select
              value={project.status}
              onChange={(e) => updateProjectStatus(project.id, e.target.value as typeof project.status)}
              className="rounded-xl border border-[#E7EAF2] bg-white px-3 py-2 text-xs font-semibold focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#0F1526]"
            >
              <option value="در حال اجرا">در حال اجرا</option>
              <option value="عقب‌افتاده">عقب‌افتاده</option>
              <option value="توقف موقت">توقف موقت</option>
              <option value="تکمیل‌شده">تکمیل‌شده</option>
            </select>
            <button
              type="button"
              onClick={() => setTaskModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl brand-btn px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>افزودن وظیفه</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmDelete) {
                  deleteProject(project.id);
                  navigate('/projects');
                } else {
                  setConfirmDelete(true);
                  setTimeout(() => setConfirmDelete(false), 3500);
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                confirmDelete
                  ? 'border-[#F26B6B] bg-[#F26B6B] text-white'
                  : 'border-[#F26B6B]/35 bg-[#F26B6B]/8 text-[#D64545] hover:bg-[#F26B6B]/15 dark:text-[#F26B6B]'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{confirmDelete ? 'تأیید حذف نهایی' : 'حذف پروژه'}</span>
            </button>
          </>
        }
      />

      {/* Top 4 Specs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="sm">
          <div className="text-xs text-[#667085] dark:text-slate-400">درصد پیشرفت فیزیکی</div>
          <div className="mt-2 text-2xl font-extrabold text-[#6366F1] tabular-nums">
            {formatPercent(project.progress)}
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#F5F7FB] dark:bg-[#080C18]">
            <div className="h-full rounded-full bg-gradient-to-l from-[#6366F1] to-[#18B6A4]" style={{ width: `${project.progress}%` }} />
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs text-[#667085] dark:text-slate-400">بودجه مصرف‌شده / کل</div>
          <div className="mt-2 text-lg font-extrabold text-[#151A2D] dark:text-white tabular-nums">
            {formatCurrency(project.budgetSpent, settings.currencyUnit)}
          </div>
          <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
            از کل {formatCurrency(project.budgetTotal, settings.currencyUnit)} ({formatPercent(budgetPct)})
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs text-[#667085] dark:text-slate-400">زمان‌بندی پروژه</div>
          <div className="mt-2 text-sm font-bold text-[#151A2D] dark:text-white tabular-nums">
            {project.startDate} تا {project.endDate}
          </div>
          <div className="mt-1.5">
            <StatusLabel label={project.status} />
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs text-[#667085] dark:text-slate-400">مدیر پروژه</div>
          <div className="mt-2 text-sm font-bold text-[#151A2D] dark:text-white">{project.manager}</div>
          <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
            تیم اجرایی: {toPersianDigits(project.team.length)} نفر
          </div>
        </Card>
      </div>

      {/* Horizontal Milestone Stepper */}
      {project.milestones.length > 0 && (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-[#6366F1]" />
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">نقشه راه و نقاط عطف پروژه</h3>
            </div>
            <span className="text-xs text-[#667085] dark:text-slate-400 tabular-nums">
              {toPersianDigits(project.milestones.filter((m) => m.completed).length)} از {toPersianDigits(project.milestones.length)} تکمیل‌شده
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {project.milestones.map((ms, idx) => (
              <button
                key={ms.id}
                type="button"
                onClick={() => toggleProjectMilestone(project.id, ms.id)}
                className={`relative rounded-xl border p-3.5 text-right transition-colors ${
                  ms.completed
                    ? 'border-[#34C99A]/35 bg-[#34C99A]/5 hover:border-[#34C99A]'
                    : 'border-[#E7EAF2] bg-[#F5F7FB] brand-border-hover dark:border-[#1D2642] dark:bg-[#080C18]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#667085] dark:text-slate-400 tabular-nums">
                    گام {toPersianDigits(idx + 1)}
                  </span>
                  {ms.completed ? (
                    <CheckCircle2 className="h-4 w-4 text-[#34C99A]" />
                  ) : (
                    <Clock className="h-4 w-4 text-[#6366F1]" />
                  )}
                </div>
                <div className="mt-2 text-xs font-bold text-[#151A2D] dark:text-white">
                  {ms.title}
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-[#667085] dark:text-slate-400">{ms.dueDate}</span>
                  <span className={`font-bold ${ms.completed ? 'text-[#1E9E75] dark:text-[#34C99A]' : 'text-[#6366F1]'}`}>
                    {formatPercent(ms.progress)}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white dark:bg-[#131B31]">
                  <div
                    className={`h-full rounded-full ${ms.completed ? 'bg-[#34C99A]' : 'bg-[var(--accent-primary)]'}`}
                    style={{ width: `${ms.progress}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Tasks & Detailed Risks/Team */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">وضعیت فعالیت‌ها و وظایف پروژه</h3>
          {project.tasks.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#667085]">هنوز وظیفه‌ای ثبت نشده است.</p>
          ) : (
            <div className="space-y-2.5">
              {project.tasks.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/50 p-3.5 dark:border-[#1D2642] dark:bg-[#080C18]/60"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#151A2D] dark:text-white">{t.title}</span>
                      <StatusLabel label={t.priority} showIcon={false} />
                    </div>
                    <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                      مسئول: {t.assignee} · سررسید: <span className="tabular-nums">{t.dueDate}</span>
                    </div>
                  </div>
                  <select
                    value={t.status}
                    onChange={(e) => moveProjectTask(project.id, t.id, e.target.value as TaskStatus)}
                    className="rounded-xl border border-[#E7EAF2] bg-white px-3 py-1.5 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#0F1526]"
                  >
                    <option value="انجام‌نشده">انجام‌نشده</option>
                    <option value="در حال انجام">در حال انجام</option>
                    <option value="بازبینی">بازبینی</option>
                    <option value="تکمیل‌شده">تکمیل‌شده</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">ریسک‌های پروژه</h3>
          </div>
          {project.risks.length === 0 ? (
            <p className="text-xs text-[#667085]">ریسک فعالی ثبت نشده است.</p>
          ) : (
            <div className="space-y-2.5">
              {project.risks.map((r) => (
                <div key={r.id} className="rounded-xl bg-[#F5F7FB] p-3.5 dark:bg-[#080C18]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#151A2D] dark:text-white">{r.title}</span>
                    <StatusLabel label={r.severity} />
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#667085] dark:text-slate-400">{r.mitigation}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Team, Files, Reports */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Users className="h-4 w-4 text-[#6366F1]" />
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">اعضای تیم پروژه</h3>
          </div>
          <div className="space-y-2.5">
            {project.team.map((m, i) => (
              <div key={i} className="flex items-center justify-between text-xs border-b border-[#E7EAF2] pb-2 last:border-0 dark:border-[#1D2642]">
                <span className="font-semibold text-[#151A2D] dark:text-white">{m.name}</span>
                <span className="text-[#667085] dark:text-slate-400">{m.role}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#18B6A4]" />
            <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">فایل‌های پروژه</h3>
          </div>
          <div className="space-y-2">
            {project.files.map((f, i) => (
              <div key={i} className="flex items-center justify-between rounded-xl border border-[#E7EAF2] p-2.5 text-xs dark:border-[#1D2642]">
                <div className="min-w-0">
                  <div className="font-medium truncate">{f.name}</div>
                  <div className="text-[10px] text-[#667085]">{f.size} · {f.date}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const text = `پروژه: ${project.title} (${project.code})\nفایل پیوست: ${f.name}\nحجم: ${f.size}\nتاریخ ثبت: ${f.date}\nوضعیت پروژه: ${project.status} (${project.progress}%)`;
                    const blob = new Blob(['\uFEFF' + text], { type: 'text/plain;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${f.name}.txt`;
                    a.click();
                    URL.revokeObjectURL(url);
                    showToast('success', 'فایل پیوست دریافت شد', f.name);
                  }}
                  className="text-[11px] font-semibold brand-text hover:underline shrink-0"
                >
                  دریافت
                </button>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">گزارش‌های پیشرفت</h3>
          {project.reports.length === 0 ? (
            <p className="text-xs text-[#667085]">گزارش دوره‌ای ثبت نشده است.</p>
          ) : (
            <div className="space-y-2.5">
              {project.reports.map((rep) => (
                <div key={rep.id} className="rounded-xl border border-[#E7EAF2] p-3 text-xs dark:border-[#1D2642]">
                  <div className="flex items-center justify-between text-[11px] text-[#667085]">
                    <span>{rep.author}</span>
                    <span className="tabular-nums">{rep.date}</span>
                  </div>
                  <p className="mt-1 leading-relaxed">{rep.summary}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal open={taskModal} onClose={() => setTaskModal(false)} title="افزودن وظیفه به پروژه" maxWidth="sm">
        <form onSubmit={handleAddTask} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">عنوان وظیفه</label>
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">مسئول انجام</label>
            <input
              type="text"
              value={taskAssignee}
              onChange={(e) => setTaskAssignee(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTaskModal(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#171F38]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]">
              ثبت وظیفه
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

