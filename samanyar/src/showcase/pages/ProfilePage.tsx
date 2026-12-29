import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Monitor,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { UserAvatar } from '../components/ui/UserAvatar';
import { toPersianDigits } from '../utils/format';

function getPasswordStrength(pwd: string): { score: number; label: string; barColor: string; textColor: string } {
  if (!pwd) return { score: 0, label: '', barColor: 'bg-slate-200 dark:bg-slate-700', textColor: 'text-[#667085]' };
  let score = 0;
  if (pwd.length >= 6) score += 1;
  if (pwd.length >= 10) score += 1;
  if (/[A-Za-z]/.test(pwd) && /[0-9]/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd) || (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd))) score += 1;

  if (score <= 1) {
    return {
      score: 1,
      label: 'ضعیف',
      barColor: 'bg-[#F26B6B]',
      textColor: 'text-[#D64545] dark:text-[#F26B6B]',
    };
  }
  if (score === 2) {
    return {
      score: 2,
      label: 'متوسط',
      barColor: 'bg-[#F59E0B]',
      textColor: 'text-[#B45309] dark:text-[#FBBF24]',
    };
  }
  if (score === 3) {
    return {
      score: 3,
      label: 'خوب',
      barColor: 'bg-[#18B6A4]',
      textColor: 'text-[#0E9384] dark:text-[#2DD4BF]',
    };
  }
  return {
    score: 4,
    label: 'بسیار قوی',
    barColor: 'bg-[var(--accent-primary)]',
    textColor: 'brand-text',
  };
}

export const ProfilePage: React.FC = () => {
  const {
    users,
    currentUserName,
    currentRole,
    currentRoleDef,
    settings,
    isCustomSetup,
    registeredCredentials,
    loginHistory,
    updateCurrentUserProfile,
    updateSettings,
    showToast,
  } = useApp();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('error', 'فرمت نامعتبر', 'لطفاً یک فایل تصویری انتخاب کنید.');
      e.target.value = '';
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      showToast('error', 'حجم تصویر زیاد است', 'حداکثر حجم مجاز برای ذخیره محلی ۱.۵ مگابایت است.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateSettings({ userAvatarDataUrl: reader.result });
        showToast('success', 'تصویر پروفایل ذخیره شد');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const activeUser = useMemo(
    () =>
      users.find((u) => u.name === currentUserName) ||
      users.find((u) => u.role === currentRole) ||
      null,
    [users, currentUserName, currentRole]
  );

  const hasSavedPassword = Boolean(
    activeUser &&
      (registeredCredentials[activeUser.username.toLowerCase()] !== undefined ||
        registeredCredentials[activeUser.username] !== undefined)
  );

  const [name, setName] = useState(activeUser?.name || currentUserName);
  const [email, setEmail] = useState(activeUser?.email || '');
  const [phone, setPhone] = useState(activeUser?.phone || '');
  const [position, setPosition] = useState(activeUser?.position || currentRoleDef.title);
  const [infoError, setInfoError] = useState('');
  const [infoSaved, setInfoSaved] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSaved, setPwdSaved] = useState(false);

  useEffect(() => {
    setName(activeUser?.name || currentUserName);
    setEmail(activeUser?.email || '');
    setPhone(activeUser?.phone || '');
    setPosition(activeUser?.position || currentRoleDef.title);
  }, [activeUser?.id, activeUser?.name, activeUser?.email, activeUser?.phone, activeUser?.position, currentUserName, currentRoleDef.title]);

  const strength = getPasswordStrength(newPassword);

  const personalLogins = useMemo(
    () => loginHistory.filter((item) => item.user === currentUserName).slice(0, 6),
    [loginHistory, currentUserName]
  );

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setInfoError('');
    setInfoSaved(false);

    if (!name.trim()) {
      setInfoError('وارد کردن نام و نام خانوادگی الزامی است.');
      return;
    }

    const res = updateCurrentUserProfile({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      position: position.trim() || currentRoleDef.title,
    });

    if (!res.ok) {
      setInfoError(res.error || 'ذخیره اطلاعات پروفایل با خطا مواجه شد.');
      return;
    }

    setInfoSaved(true);
    setTimeout(() => setInfoSaved(false), 3000);
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    setPwdSaved(false);

    if (hasSavedPassword && !currentPassword) {
      setPwdError('لطفاً رمز عبور فعلی خود را وارد کنید.');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('رمز عبور جدید باید حداقل ۶ کاراکتر باشد.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('تکرار رمز عبور جدید با مقدار واردشده مطابقت ندارد.');
      return;
    }

    const res = updateCurrentUserProfile({
      name: activeUser?.name || currentUserName,
      email: activeUser?.email || email.trim(),
      phone: activeUser?.phone || phone.trim(),
      position: activeUser?.position || position.trim() || currentRoleDef.title,
      currentPassword: currentPassword || undefined,
      newPassword,
    });

    if (!res.ok) {
      setPwdError(res.error || 'تغییر رمز عبور انجام نشد.');
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPwdSaved(true);
    setTimeout(() => setPwdSaved(false), 3500);
  };

  const permissions = [
    { key: 'canApprove', label: 'تأیید و امضای درخواست‌ها', granted: currentRoleDef.canApprove },
    { key: 'canEdit', label: 'ثبت و ویرایش اطلاعات عملیاتی', granted: currentRoleDef.canEdit },
    { key: 'canViewFinance', label: 'مشاهده داده‌ها و گزارش‌های مالی', granted: currentRoleDef.canViewFinance },
    { key: 'canManageUsers', label: 'مدیریت کاربران و سطح دسترسی', granted: currentRoleDef.canManageUsers },
  ];

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Header Banner */}
      <Card className="relative overflow-hidden border-[#E7EAF2] dark:border-[#1D2642]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0 group">
              <UserAvatar
                name={activeUser?.name || currentUserName}
                src={settings.userAvatarDataUrl}
                useDemoPortrait={!isCustomSetup && currentRole === 'ceo'}
                size="xl"
                className="border-2 border-[#6366F1]/25 shadow-md"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                title="تغییر تصویر پروفایل"
                aria-label="تغییر تصویر پروفایل"
                className="absolute -bottom-1 -left-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white brand-btn dark:border-[#0F1526]"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold text-[#151A2D] dark:text-white truncate">
                  {activeUser?.name || currentUserName}
                </h1>
                <span className="inline-flex items-center rounded-lg bg-[#6366F1]/10 px-2.5 py-0.5 text-[11px] font-bold brand-text">
                  {currentRoleDef.title}
                </span>
                <span
                  className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                    activeUser?.status === 'غیرفعال'
                      ? 'bg-[#F26B6B]/12 text-[#D64545] dark:text-[#F26B6B]'
                      : 'bg-[#18B6A4]/12 text-[#0E9384] dark:text-[#2DD4BF]'
                  }`}
                >
                  {activeUser?.status || 'فعال'}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#667085] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-[#6366F1]" />
                  {settings.organizationName}
                  {activeUser?.deputy ? ` — ${activeUser.deputy}` : ''}
                </span>
                {activeUser?.username && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px]" dir="ltr">
                    @{activeUser.username}
                  </span>
                )}
                {activeUser?.lastLogin && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#18B6A4]" />
                    آخرین ورود: {activeUser.lastLogin}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
            <div className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-4 py-3 text-xs dark:border-[#1D2642] dark:bg-[#080C18]">
              <div className="text-[11px] text-[#667085] dark:text-slate-400">وضعیت رمز عبور محلی</div>
              <div className="mt-1 flex items-center gap-1.5 font-bold text-[#151A2D] dark:text-slate-100">
                <KeyRound className={`h-3.5 w-3.5 ${hasSavedPassword ? 'text-[#18B6A4]' : 'text-[#F59E0B]'}`} />
                <span>{hasSavedPassword ? 'رمز اختصاصی ثبت شده است' : 'هنوز رمز اختصاصی تنظیم نشده'}</span>
              </div>
            </div>
            {settings.userAvatarDataUrl && (
              <button
                type="button"
                onClick={() => {
                  updateSettings({ userAvatarDataUrl: undefined });
                  showToast('info', 'تصویر پروفایل حذف شد و به حروف اختصاری برگشت');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E7EAF2] px-2.5 py-1 text-[11px] font-medium text-[#667085] hover:bg-[#F26B6B]/10 hover:text-[#D64545] dark:border-[#1D2642] dark:text-slate-400"
              >
                <Trash2 className="h-3 w-3" />
                <span>حذف عکس پروفایل</span>
              </button>
            )}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Personal Info Form */}
        <Card className="xl:col-span-7">
          <div className="mb-5 flex items-center gap-2.5 border-b border-[#E7EAF2] pb-3.5 dark:border-[#1D2642]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
              <User className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#151A2D] dark:text-white">اطلاعات شخصی و سازمانی</h2>
              <p className="text-[11px] text-[#667085] dark:text-slate-400">
                تغییرات بلافاصله در حساب کاربری و فضای محلی سامانه ذخیره می‌شوند.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                  نام و نام خانوادگی <span className="text-[#D64545]">*</span>
                </span>
                <div className="relative">
                  <User className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="نام کامل"
                    className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-9 pl-3 text-xs text-[#151A2D] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-white dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-100"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-200">سمت سازمانی</span>
                <div className="relative">
                  <UserCheck className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    type="text"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="مثال: مدیرعامل، معاون مالی..."
                    className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-9 pl-3 text-xs text-[#151A2D] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-white dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-100"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-200">پست الکترونیک</span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.ir"
                    className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-9 pl-3 text-left text-xs text-[#151A2D] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-white dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-100"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-200">شماره تماس</span>
                <div className="relative">
                  <Phone className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09120000000"
                    className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-9 pl-3 text-left text-xs text-[#151A2D] tabular-nums outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-white dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-100"
                  />
                </div>
              </label>
            </div>

            {infoError && (
              <div className="rounded-xl border border-[#F26B6B]/30 bg-[#F26B6B]/10 px-3 py-2 text-xs font-medium text-[#D64545] dark:text-[#F26B6B]">
                {infoError}
              </div>
            )}

            {infoSaved && (
              <div className="flex items-center gap-2 rounded-xl border border-[#18B6A4]/30 bg-[#18B6A4]/10 px-3 py-2 text-xs font-medium text-[#0E9384] dark:text-[#2DD4BF]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>اطلاعات پروفایل با موفقیت به‌روزرسانی شد.</span>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold brand-btn"
              >
                <Save className="h-3.5 w-3.5" />
                <span>ذخیره تغییرات پروفایل</span>
              </button>
            </div>
          </form>
        </Card>

        {/* Change Password Form */}
        <Card className="xl:col-span-5">
          <div className="mb-5 flex items-center gap-2.5 border-b border-[#E7EAF2] pb-3.5 dark:border-[#1D2642]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#18B6A4]/12 text-[#0E9384] dark:text-[#2DD4BF]">
              <Lock className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#151A2D] dark:text-white">امنیت و تغییر رمز عبور</h2>
              <p className="text-[11px] text-[#667085] dark:text-slate-400">
                {hasSavedPassword
                  ? 'برای تغییر رمز عبور، ابتدا رمز فعلی را تأیید کنید.'
                  : 'می‌توانید برای ورود سریع و امن محلی، یک رمز عبور اختصاصی ثبت کنید.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                رمز عبور فعلی {hasSavedPassword ? <span className="text-[#D64545]">*</span> : '(در صورت وجود)'}
              </span>
              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  dir="ltr"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={hasSavedPassword ? 'رمز عبور فعلی' : 'اختیاری برای اولین تنظیم'}
                  className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-3 pl-9 text-left text-xs text-[#151A2D] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-white dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label="نمایش یا مخفی‌سازی رمز فعلی"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#151A2D] dark:hover:text-white"
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <div className="space-y-1.5">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                  رمز عبور جدید <span className="text-[#D64545]">*</span>
                </span>
                <div className="relative">
                  <input
                    type={showNew ? 'text' : 'password'}
                    dir="ltr"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="حداقل ۶ کاراکتر"
                    className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-3 pl-9 text-left text-xs text-[#151A2D] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-white dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label="نمایش یا مخفی‌سازی رمز جدید"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#151A2D] dark:hover:text-white"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {newPassword && (
                <div className="space-y-1 pt-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#667085] dark:text-slate-400">قدرت رمز عبور:</span>
                    <span className={`font-bold ${strength.textColor}`}>{strength.label}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-1.5 rounded-full transition-colors ${
                          step <= strength.score ? strength.barColor : 'bg-[#E7EAF2] dark:bg-[#1D2642]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                تکرار رمز عبور جدید <span className="text-[#D64545]">*</span>
              </span>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  dir="ltr"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="تکرار دقیق رمز جدید"
                  className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-3 pl-9 text-left text-xs text-[#151A2D] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-white dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label="نمایش یا مخفی‌سازی تکرار رمز"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#151A2D] dark:hover:text-white"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            {pwdError && (
              <div className="rounded-xl border border-[#F26B6B]/30 bg-[#F26B6B]/10 px-3 py-2 text-xs font-medium text-[#D64545] dark:text-[#F26B6B]">
                {pwdError}
              </div>
            )}

            {pwdSaved && (
              <div className="flex items-center gap-2 rounded-xl border border-[#18B6A4]/30 bg-[#18B6A4]/10 px-3 py-2 text-xs font-medium text-[#0E9384] dark:text-[#2DD4BF]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>رمز عبور جدید با موفقیت ثبت شد.</span>
              </div>
            )}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#18B6A4] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#149E8E]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>به‌روزرسانی رمز عبور</span>
            </button>
          </form>
        </Card>
      </div>

      {/* Permissions & Login History */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <div className="mb-4 flex items-center gap-2.5 border-b border-[#E7EAF2] pb-3 dark:border-[#1D2642]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
              <ShieldCheck className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#151A2D] dark:text-white">
                خلاصه مجوزهای نقش «{currentRoleDef.title}»
              </h2>
              <p className="text-[11px] text-[#667085] dark:text-slate-400">
                دسترسی به {toPersianDigits(currentRoleDef.allowedSections.length)} بخش سازمانی فعال است.
              </p>
            </div>
          </div>

          <p className="mb-3 text-xs leading-relaxed text-[#667085] dark:text-slate-400">
            {currentRoleDef.description}
          </p>

          <div className="space-y-2">
            {permissions.map((perm) => (
              <div
                key={perm.key}
                className="flex items-center justify-between rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/70 px-3 py-2.5 dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <span className="text-xs font-medium text-[#151A2D] dark:text-slate-200">{perm.label}</span>
                {perm.granted ? (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#18B6A4]/12 px-2 py-0.5 text-[11px] font-bold text-[#0E9384] dark:text-[#2DD4BF]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    مجاز
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 px-2 py-0.5 text-[11px] font-semibold text-[#667085] dark:bg-slate-800 dark:text-slate-400">
                    <XCircle className="h-3.5 w-3.5" />
                    محدود
                  </span>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card className="xl:col-span-7">
          <div className="mb-4 flex items-center gap-2.5 border-b border-[#E7EAF2] pb-3 dark:border-[#1D2642]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#18B6A4]/12 text-[#0E9384] dark:text-[#2DD4BF]">
              <Monitor className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#151A2D] dark:text-white">تاریخچه ورودهای اخیر من</h2>
              <p className="text-[11px] text-[#667085] dark:text-slate-400">
                آخرین فعالیت‌های ورود ثبت‌شده برای «{currentUserName}» در حافظه محلی سامانه
              </p>
            </div>
          </div>

          {personalLogins.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E7EAF2] py-10 text-center text-xs text-[#667085] dark:border-[#1D2642] dark:text-slate-400">
              هنوز سابقه ورودی برای این حساب کاربری ثبت نشده است.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-[#E7EAF2] text-[11px] text-[#667085] dark:border-[#1D2642] dark:text-slate-400">
                    <th className="pb-2.5 font-semibold">دستگاه / مرورگر</th>
                    <th className="pb-2.5 font-semibold">نشانی IP</th>
                    <th className="pb-2.5 font-semibold">زمان</th>
                    <th className="pb-2.5 font-semibold">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EAF2] dark:divide-[#1D2642]">
                  {personalLogins.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F5F7FB]/70 dark:hover:bg-[#171F38]/50">
                      <td className="py-2.5 font-medium text-[#151A2D] dark:text-slate-200">{item.device}</td>
                      <td className="py-2.5 font-mono text-[11px] text-[#667085] dark:text-slate-400 tabular-nums" dir="ltr">
                        {item.ip}
                      </td>
                      <td className="py-2.5 text-[#667085] dark:text-slate-400">{item.time}</td>
                      <td className="py-2.5">
                        <span
                          className={`inline-flex rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                            item.status === 'موفق'
                              ? 'bg-[#18B6A4]/12 text-[#0E9384] dark:text-[#2DD4BF]'
                              : 'bg-[#F26B6B]/12 text-[#D64545] dark:text-[#F26B6B]'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
