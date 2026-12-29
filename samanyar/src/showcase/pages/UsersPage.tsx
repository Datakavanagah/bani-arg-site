import React, { useState } from 'react';
import { FileSpreadsheet, Plus, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ROLE_DEFINITIONS } from '../data/mockData';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusLabel } from '../components/ui/StatusLabel';
import { DataTable } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { UserAvatar } from '../components/ui/UserAvatar';
import { UserRole } from '../types';
import { downloadCsv } from '../utils/format';

type TabId = 'users' | 'roles' | 'permissions' | 'logins' | 'activity' | 'audit';

export const UsersPage: React.FC = () => {
  const {
    users,
    currentRole,
    currentUserName,
    switchRole,
    createUser,
    toggleUserStatus,
    deleteUser,
    loginHistory,
    activities,
    auditLogs,
    showToast,
  } = useApp();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [tab, setTab] = useState<TabId>('users');
  const [newUserModal, setNewUserModal] = useState(false);

  const [uName, setUName] = useState('');
  const [uUsername, setUUsername] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uRole, setURole] = useState<UserRole>('expert');
  const [uDeputy, setUDeputy] = useState('معاونت فنی');
  const [uPos, setUPos] = useState('کارشناس');

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uName.trim() || !uUsername.trim()) return;
    createUser({
      name: uName.trim(),
      username: uUsername.trim(),
      email: uEmail.trim() || `${uUsername.trim()}@company.local`,
      role: uRole,
      deputy: uDeputy,
      position: uPos,
      status: 'فعال',
      phone: '۰۹۱۲۰۰۰۰۰۰۰',
    });
    setUName('');
    setUUsername('');
    setUEmail('');
    setNewUserModal(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="مدیریت دسترسی و امنیت کاربران"
        title="کاربران و دسترسی‌ها"
        subtitle="مدیریت حساب‌های کاربری، نقش‌های سازمانی، ماتریس دسترسی، تاریخچه ورود و لاگ حسابرسی"
        actions={
          <button
            type="button"
            onClick={() => setNewUserModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[var(--accent-primary-hover)] transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>افزودن کاربر جدید</span>
          </button>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E7EAF2] bg-white p-1.5 shadow-[0_1px_2px_rgba(11,16,32,0.03)] dark:border-[#1D2642] dark:bg-[#0F1526]">
        {[
          { id: 'users' as const, label: 'کاربران' },
          { id: 'roles' as const, label: 'نقش‌ها و پیش‌نمایش نقش' },
          { id: 'permissions' as const, label: 'سطوح دسترسی' },
          { id: 'logins' as const, label: 'تاریخچه ورود' },
          { id: 'activity' as const, label: 'فعالیت کاربران' },
          { id: 'audit' as const, label: 'لاگ حسابرسی' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-all whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#0B1020] text-white shadow-xs dark:bg-[var(--accent-primary)]'
                : 'text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:text-slate-400 dark:hover:bg-[#171F38] dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <DataTable
          data={users}
          keyExtractor={(r) => r.id}
          searchFilter={(r, q) =>
            r.name.toLowerCase().includes(q) ||
            r.username.toLowerCase().includes(q) ||
            r.deputy.toLowerCase().includes(q)
          }
          columns={[
            {
              key: 'name',
              header: 'نام و نام خانوادگی',
              render: (r) => (
                <div className="flex items-center gap-2.5">
                  <UserAvatar name={r.name} size="xs" />
                  <span className="font-semibold">{r.name}</span>
                </div>
              ),
            },
            { key: 'user', header: 'نام کاربری', render: (r) => <span className="font-mono text-[#667085] dark:text-slate-400">{r.username}</span> },
            { key: 'deputy', header: 'واحد / معاونت', render: (r) => r.deputy },
            { key: 'role', header: 'نقش', render: (r) => ROLE_DEFINITIONS.find((rd) => rd.id === r.role)?.title || r.role },
            { key: 'last', header: 'آخرین ورود', render: (r) => <span className="tabular-nums">{r.lastLogin}</span> },
            { key: 'status', header: 'وضعیت', render: (r) => <StatusLabel label={r.status} /> },
            {
              key: 'action',
              header: 'عملیات',
              render: (r) => (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleUserStatus(r.id)}
                    className="rounded-lg border border-[#E7EAF2] px-2.5 py-1 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#171F38]"
                  >
                    {r.status === 'فعال' ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                  </button>
                  {r.name !== currentUserName && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirmDeleteId === r.id) {
                          deleteUser(r.id);
                          setConfirmDeleteId(null);
                        } else {
                          setConfirmDeleteId(r.id);
                          setTimeout(() => setConfirmDeleteId((cur) => (cur === r.id ? null : cur)), 3500);
                        }
                      }}
                      title={confirmDeleteId === r.id ? 'تأیید حذف کاربر' : 'حذف کاربر'}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${
                        confirmDeleteId === r.id
                          ? 'border-[#F26B6B] bg-[#F26B6B] text-white'
                          : 'border-[#E7EAF2] text-[#667085] hover:bg-[#F26B6B]/10 hover:text-[#D64545] dark:border-[#1D2642] dark:text-slate-400 dark:hover:text-[#F26B6B]'
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {confirmDeleteId === r.id && <span>تأیید</span>}
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === 'roles' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ROLE_DEFINITIONS.map((role) => {
            const isCurrent = currentRole === role.id;
            return (
              <Card
                key={role.id}
                className={`flex flex-col justify-between gap-4 ${
                  isCurrent ? 'ring-1 ring-[#6366F1]/50 border-[#6366F1]/40' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-[#151A2D] dark:text-white">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6366F1]/10 text-[#6366F1]">
                        <ShieldCheck className="h-4 w-4" />
                      </span>
                      {role.title}
                    </span>
                    {isCurrent && <StatusLabel label="نقش فعال فعلی" tone="success" />}
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#667085] dark:text-slate-400">
                    {role.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => switchRole(role.id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-[#34C99A]/15 text-[#1E9E75] dark:text-[#34C99A]'
                      : 'bg-[#0B1020] text-white hover:bg-[#171E38] dark:bg-[var(--accent-primary)] dark:hover:bg-[var(--accent-primary-hover)]'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>{isCurrent ? 'در حال استفاده از این نقش' : 'تغییر نمای سامانه به این نقش'}</span>
                </button>
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'permissions' && (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right text-xs">
              <thead>
                <tr className="border-b border-[#E7EAF2] bg-[#F5F7FB]/80 text-[#667085] dark:border-[#1D2642] dark:bg-[#080C18]/70 dark:text-slate-400">
                  <th className="px-4 py-3">نقش سازمانی</th>
                  <th className="px-4 py-3">تأیید و رد درخواست</th>
                  <th className="px-4 py-3">ایجاد و ویرایش داده</th>
                  <th className="px-4 py-3">مشاهده گزارش مالی</th>
                  <th className="px-4 py-3">مدیریت کاربران</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF2] dark:divide-[#1D2642]">
                {ROLE_DEFINITIONS.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F5F7FB]/60 dark:hover:bg-[#171F38]/50">
                    <td className="px-4 py-3 font-bold">{r.title}</td>
                    <td className="px-4 py-3"><StatusLabel label={r.canApprove ? 'دارد' : 'ندارد'} tone={r.canApprove ? 'success' : 'neutral'} /></td>
                    <td className="px-4 py-3"><StatusLabel label={r.canEdit ? 'دارد' : 'فقط خواندنی'} tone={r.canEdit ? 'success' : 'warning'} /></td>
                    <td className="px-4 py-3"><StatusLabel label={r.canViewFinance ? 'دارد' : 'محدود'} tone={r.canViewFinance ? 'success' : 'neutral'} /></td>
                    <td className="px-4 py-3"><StatusLabel label={r.canManageUsers ? 'دارد' : 'ندارد'} tone={r.canManageUsers ? 'success' : 'neutral'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'logins' && (
        <DataTable
          data={loginHistory}
          keyExtractor={(r) => r.id}
          columns={[
            { key: 'user', header: 'کاربر', render: (r) => <span className="font-semibold">{r.user}</span> },
            { key: 'role', header: 'نقش', render: (r) => r.role },
            { key: 'device', header: 'دستگاه و مرورگر', render: (r) => <span dir="ltr">{r.device}</span> },
            { key: 'ip', header: 'نشانی IP', render: (r) => <span className="font-mono">{r.ip}</span> },
            { key: 'time', header: 'زمان', render: (r) => <span className="tabular-nums">{r.time}</span> },
            { key: 'status', header: 'نتیجه', render: (r) => <StatusLabel label={r.status} /> },
          ]}
        />
      )}

      {tab === 'activity' && (
        <DataTable
          data={activities}
          keyExtractor={(r) => r.id}
          columns={[
            { key: 'actor', header: 'کاربر', render: (r) => <span className="font-semibold">{r.actor}</span> },
            { key: 'action', header: 'عملیات', render: (r) => r.action },
            { key: 'target', header: 'موضوع', render: (r) => r.target },
            { key: 'deputy', header: 'بخش', render: (r) => r.deputy },
            { key: 'time', header: 'زمان', render: (r) => r.time },
          ]}
        />
      )}

      {tab === 'audit' && (
        <DataTable
          data={auditLogs}
          keyExtractor={(r) => r.id}
          toolbarExtra={
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  'samanyar-audit-logs.csv',
                  ['کاربر', 'نقش', 'رویداد', 'ماژول', 'IP', 'زمان'],
                  auditLogs.map((a) => [a.user, a.role, a.action, a.module, a.ip, a.timestamp])
                );
                showToast('success', 'خروجی CSV لاگ حسابرسی دانلود شد');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-1.5 text-xs font-semibold hover:bg-white dark:border-[#1D2642] dark:bg-[#080C18]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#18B6A4]" />
              <span>خروجی Excel</span>
            </button>
          }
          columns={[
            { key: 'user', header: 'کاربر', render: (r) => <span className="font-semibold">{r.user}</span> },
            { key: 'role', header: 'نقش', render: (r) => r.role },
            { key: 'action', header: 'رویداد ثبت‌شده', render: (r) => r.action },
            { key: 'module', header: 'ماژول', render: (r) => r.module },
            { key: 'ip', header: 'IP', render: (r) => <span className="font-mono">{r.ip}</span> },
            { key: 'ts', header: 'زمان دقیق', render: (r) => <span className="tabular-nums">{r.timestamp}</span> },
          ]}
        />
      )}

      {/* New User Modal */}
      <Modal open={newUserModal} onClose={() => setNewUserModal(false)} title="تعریف کاربر جدید" maxWidth="md">
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">نام و نام خانوادگی</label>
              <input
                type="text"
                required
                value={uName}
                onChange={(e) => setUName(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">نام کاربری</label>
              <input
                type="text"
                required
                dir="ltr"
                value={uUsername}
                onChange={(e) => setUUsername(e.target.value)}
                placeholder="a.mohammadi"
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-right text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">نقش در سامانه</label>
              <select
                value={uRole}
                onChange={(e) => setURole(e.target.value as UserRole)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                {ROLE_DEFINITIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">معاونت</label>
              <input
                type="text"
                value={uDeputy}
                onChange={(e) => setUDeputy(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">سمت سازمانی</label>
              <input
                type="text"
                value={uPos}
                onChange={(e) => setUPos(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">ایمیل</label>
              <input
                type="email"
                dir="ltr"
                value={uEmail}
                onChange={(e) => setUEmail(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-right text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNewUserModal(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white">
              ذخیره کاربر
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
