import {persianDate} from './PersianField';
import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  MapPin,
  Plus,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusLabel } from '../components/ui/StatusLabel';
import { Modal } from '../components/ui/Modal';
import { Drawer } from '../components/ui/Drawer';
import { formatPercent, toPersianDigits } from '../utils/format';

export const MeetingsPage: React.FC = () => {
  const {
    meetings,
    createMeeting,
    addResolutionToMeeting,
    updateResolutionProgress,
    currentUserName,
  } = useApp();

  const [tab, setTab] = useState<'meetings' | 'resolutions' | 'overdue'>('meetings');
  const [newMeetingOpen, setNewMeetingOpen] = useState(false);
  const [resDrawerMeetingId, setResDrawerMeetingId] = useState<string | null>(null);

  // New Meeting form
  const [mTitle, setMTitle] = useState('');
  const [mDate, setMDate] = useState('۱۴۰۴/۰۹/۲۲');
  const [mTime, setMTime] = useState('۱۰:۰۰ تا ۱۱:۳۰');
  const [mLocation, setMLocation] = useState('سالن جلسات هیئت‌مدیره');
  const [mAgenda, setMAgenda] = useState('');
  const [mMinutes, setMMinutes] = useState('');

  // New Resolution form
  const [rTitle, setRTitle] = useState('');
  const [rAssignee, setRAssignee] = useState('مهندس فرهاد شریعتی');
  const [rDeputy, setRDeputy] = useState('معاونت فنی');
  const [rDeadline, setRDeadline] = useState('۱۴۰۴/۰۹/۲۹');

  const allResolutions = meetings.flatMap((m) =>
    m.resolutions.map((r) => ({ ...r, meetingId: m.id, meetingTitle: m.title }))
  );
  const overdueResolutions = allResolutions.filter((r) => r.overdue);

  const handleCreateMeeting = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mTitle.trim()) return;
    createMeeting({
      title: mTitle.trim(),
      date: mDate,
      time: mTime,
      location: mLocation,
      organizer: currentUserName,
      attendees: [currentUserName, 'مهندس فرهاد شریعتی', 'دکتر مریم کاظمی'],
      agenda: mAgenda
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      minutes: mMinutes.trim() || 'صورت‌جلسه پس از اتمام نشست تکمیل خواهد شد.',
      status: 'برنامه‌ریزی‌شده',
    });
    setMTitle('');
    setMAgenda('');
    setMMinutes('');
    setNewMeetingOpen(false);
  };

  const handleAddResolution = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resDrawerMeetingId || !rTitle.trim()) return;
    addResolutionToMeeting(resDrawerMeetingId, {
      title: rTitle.trim(),
      assignee: rAssignee,
      deputy: rDeputy,
      deadline: rDeadline,
      progress: 0,
      status: 'در حال اجرا',
    });
    setRTitle('');
    setResDrawerMeetingId(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="حاکمیت شرکتی و پیگیری مصوبات"
        title="جلسات و مصوبات"
        subtitle="تقویم جلسات مدیریتی، دستور جلسه، صورت‌جلسه و پایش اجرای مصوبات"
        actions={
          <button
            type="button"
            onClick={() => setNewMeetingOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#5558E6] transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>ثبت جلسه جدید</span>
          </button>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#E7EAF2] bg-white p-1.5 shadow-[0_1px_2px_rgba(11,16,32,0.03)] dark:border-[#1D2642] dark:bg-[#0F1526]">
        <button
          type="button"
          onClick={() => setTab('meetings')}
          className={`rounded-xl px-4 py-2 text-xs font-medium transition-all ${
            tab === 'meetings'
              ? 'bg-[#0B1020] text-white shadow-xs dark:bg-[#6366F1]'
              : 'text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:text-slate-400 dark:hover:bg-[#171F38] dark:hover:text-white'
          }`}
        >
          تقویم و فهرست جلسات ({toPersianDigits(meetings.length)})
        </button>
        <button
          type="button"
          onClick={() => setTab('resolutions')}
          className={`rounded-xl px-4 py-2 text-xs font-medium transition-all ${
            tab === 'resolutions'
              ? 'bg-[#0B1020] text-white shadow-xs dark:bg-[#6366F1]'
              : 'text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:text-slate-400 dark:hover:bg-[#171F38] dark:hover:text-white'
          }`}
        >
          همه مصوبات ({toPersianDigits(allResolutions.length)})
        </button>
        <button
          type="button"
          onClick={() => setTab('overdue')}
          className={`rounded-xl px-4 py-2 text-xs font-medium transition-all ${
            tab === 'overdue'
              ? 'bg-[#F26B6B] text-white shadow-xs'
              : 'text-[#D64545] hover:bg-[#F26B6B]/10 dark:text-[#F26B6B]'
          }`}
        >
          مصوبات عقب‌افتاده ({toPersianDigits(overdueResolutions.length)})
        </button>
      </div>

      {/* Meetings List */}
      {tab === 'meetings' && (
        <div className="space-y-4">
          {meetings.map((m) => (
            <Card key={m.id} className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                    <span className="font-mono">{m.code}</span>
                    <span>·</span>
                    <StatusLabel label={m.status} />
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-[#151A2D] dark:text-white">
                    {m.title}
                  </h3>
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[#667085] dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="h-3.5 w-3.5 text-[#6366F1]" />
                      {persianDate(m.date)}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-[#18B6A4]" />
                      {m.time}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#8B5CF6]" />
                      {m.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-[#667085]" />
                      {toPersianDigits(m.attendees.length)} شرکت‌کننده
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setResDrawerMeetingId(m.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3.5 py-2 text-xs font-semibold hover:border-[#6366F1] hover:text-[#6366F1] transition-colors dark:border-[#1D2642] dark:bg-[#080C18] shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>ثبت مصوبه جدید</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-[#E7EAF2] pt-4 md:grid-cols-2 dark:border-[#1D2642]">
                <div>
                  <h4 className="mb-1.5 text-xs font-bold text-[#151A2D] dark:text-white">دستور جلسه</h4>
                  <ul className="list-disc pr-4 space-y-1 text-xs text-[#667085] dark:text-slate-300">
                    {m.agenda.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="mb-1.5 text-xs font-bold text-[#151A2D] dark:text-white">خلاصه صورت‌جلسه</h4>
                  <p className="text-xs leading-relaxed text-[#667085] dark:text-slate-300">
                    {m.minutes}
                  </p>
                </div>
              </div>

              {/* Resolutions inside meeting */}
              {m.resolutions.length > 0 && (
                <div className="space-y-2.5 border-t border-[#E7EAF2] pt-4 dark:border-[#1D2642]">
                  <h4 className="text-xs font-bold text-[#151A2D] dark:text-white">مصوبات جلسه</h4>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {m.resolutions.map((res) => (
                      <div
                        key={res.id}
                        className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/80 p-3.5 dark:border-[#1D2642] dark:bg-[#080C18]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{res.title}</span>
                          <StatusLabel label={res.status} />
                        </div>
                        <div className="mt-1.5 text-[11px] text-[#667085] dark:text-slate-400">
                          مسئول: {res.assignee} · مهلت: <span className="tabular-nums">{persianDate(res.deadline)}</span>
                        </div>
                        <div className="mt-3 flex items-center gap-3">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={res.progress}
                            onChange={(e) =>
                              updateResolutionProgress(m.id, res.id, Number(e.target.value))
                            }
                            className="flex-1 accent-[#6366F1]"
                          />
                          <span className="text-xs font-bold text-[#6366F1] tabular-nums w-10 text-left">
                            {formatPercent(res.progress)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Resolutions & Overdue Tabs */}
      {(tab === 'resolutions' || tab === 'overdue') && (
        <div className="space-y-3">
          {(tab === 'overdue' ? overdueResolutions : allResolutions).map((res) => (
            <Card key={res.id} padding="sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                    <span className="font-mono">{res.code}</span>
                    <span>·</span>
                    <span>{res.meetingTitle}</span>
                    {res.overdue && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#D64545] dark:text-[#F26B6B]">
                        <AlertTriangle className="h-3 w-3" />
                        عقب‌افتاده
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs font-bold text-[#151A2D] dark:text-white">
                    {res.title}
                  </div>
                  <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                    مسئول اجرا: {res.assignee} ({res.deputy}) · مهلت: {persianDate(res.deadline)}
                  </div>
                </div>
                <div className="flex items-center gap-3 sm:w-64">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={res.progress}
                    onChange={(e) =>
                      updateResolutionProgress(res.meetingId, res.id, Number(e.target.value))
                    }
                    className="flex-1 accent-[#6366F1]"
                  />
                  <span className="text-xs font-bold text-[#6366F1] tabular-nums">{formatPercent(res.progress)}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* New Meeting Modal */}
      <Modal open={newMeetingOpen} onClose={() => setNewMeetingOpen(false)} title="ثبت جلسه جدید" maxWidth="md">
        <form onSubmit={handleCreateMeeting} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">عنوان جلسه</label>
            <input
              type="text"
              required
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              placeholder="مثال: جلسه بررسی بودجه فصل چهارم"
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">تاریخ شمسی</label>
              <input
                type="text"
                value={mDate}
                onChange={(e) => setMDate(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">ساعت</label>
              <input
                type="text"
                value={mTime}
                onChange={(e) => setMTime(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">محل برگزاری</label>
              <input
                type="text"
                value={mLocation}
                onChange={(e) => setMLocation(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">دستور جلسه (هر بند در یک خط)</label>
            <textarea
              rows={3}
              value={mAgenda}
              onChange={(e) => setMAgenda(e.target.value)}
              placeholder="بررسی پیشرفت پروژه کوهک..."
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">خلاصه صورت‌جلسه (اختیاری)</label>
            <textarea
              rows={2}
              value={mMinutes}
              onChange={(e) => setMMinutes(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNewMeetingOpen(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1E2642]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl brand-btn px-4 py-2 text-xs font-medium text-white">
              ثبت جلسه
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Resolution Drawer */}
      <Drawer
        open={Boolean(resDrawerMeetingId)}
        onClose={() => setResDrawerMeetingId(null)}
        title="ثبت مصوبه جدید"
        subtitle="تعیین مسئول اجرا و مهلت پیگیری مصوبه"
      >
        <form onSubmit={handleAddResolution} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">متن مصوبه</label>
            <textarea
              rows={3}
              required
              value={rTitle}
              onChange={(e) => setRTitle(e.target.value)}
              placeholder="شرح دقیق مصوبه..."
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">مسئول اجرا</label>
            <input
              type="text"
              value={rAssignee}
              onChange={(e) => setRAssignee(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">معاونت مرتبط</label>
            <input
              type="text"
              value={rDeputy}
              onChange={(e) => setRDeputy(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">مهلت اجرا</label>
            <input
              type="text"
              value={rDeadline}
              onChange={(e) => setRDeadline(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-[#6366F1] py-2.5 text-xs font-semibold text-white"
          >
            ثبت مصوبه
          </button>
        </form>
      </Drawer>
    </div>
  );
};
