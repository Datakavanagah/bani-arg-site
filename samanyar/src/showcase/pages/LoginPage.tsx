import React, { useMemo, useRef, useState } from 'react';
import loginArchitectureImg from '../assets/images/login_architecture_1796927579231.jpg';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CheckCircle2,
  DatabaseZap,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Upload,
  User,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Logo } from '../components/layout/Logo';
import { Modal } from '../components/ui/Modal';
import { OrgSetupWizardModal } from '../components/setup/OrgSetupWizardModal';
import { ROLE_DEFINITIONS } from '../data/mockData';
import { UserRole } from '../types';

export const LoginPage: React.FC = () => {
  const {
    login,
    registerAccount,
    loginAsDemoCEO,
    importBackupJson,
    settings,
    deputies,
    isCustomSetup,
    showToast,
  } = useApp();

  const deputyOptions = useMemo(
    () => [...deputies.map((d) => d.title), 'دفتر مدیرعامل'],
    [deputies]
  );

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [setupOpen, setSetupOpen] = useState(false);
  const backupInputRef = useRef<HTMLInputElement>(null);

  // Login form state
  const [username, setUsername] = useState(isCustomSetup ? '' : 'b.pouria');
  const [password, setPassword] = useState(isCustomSetup ? '' : '••••••••');
  const [remember, setRemember] = useState(true);
  const [showPass, setShowPass] = useState(false);

  // Registration form state
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regDeputy, setRegDeputy] = useState(deputyOptions[0] || 'معاونت فنی');
  const [regPosition, setRegPosition] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('expert');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regShowPass, setRegShowPass] = useState(false);
  const [regAcceptTerms, setRegAcceptTerms] = useState(true);
  const [regError, setRegError] = useState<string | null>(null);

  // Recovery modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');

  const selectedRoleDef = useMemo(
    () => ROLE_DEFINITIONS.find((r) => r.id === regRole) || ROLE_DEFINITIONS[3],
    [regRole]
  );

  const passwordStrength = useMemo(() => {
    if (!regPassword) return { score: 0, label: '', color: 'bg-slate-200 dark:bg-slate-800' };
    let score = 0;
    if (regPassword.length >= 6) score += 1;
    if (regPassword.length >= 8) score += 1;
    if (/[A-Za-z]/.test(regPassword) && /\d/.test(regPassword)) score += 1;
    if (/[^A-Za-z0-9]/.test(regPassword)) score += 1;
    if (score <= 1) return { score: 1, label: 'ضعیف', color: 'bg-[#F26B6B]' };
    if (score === 2) return { score: 2, label: 'متوسط', color: 'bg-amber-500' };
    if (score === 3) return { score: 3, label: 'خوب', color: 'bg-[#18B6A4]' };
    return { score: 4, label: 'بسیار قوی', color: 'bg-[#34C99A]' };
  }, [regPassword]);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    login(username, password, remember);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);

    if (regFullName.trim().length < 3) {
      setRegError('نام و نام خانوادگی باید حداقل ۳ کاراکتر باشد.');
      return;
    }
    if (!/^[a-zA-Z0-9._-]{3,24}$/.test(regUsername.trim())) {
      setRegError('نام کاربری باید شامل ۳ تا ۲۴ کاراکتر انگلیسی، عدد، نقطه یا خط زیر باشد.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      setRegError('لطفاً یک نشانی ایمیل سازمانی معتبر وارد کنید.');
      return;
    }
    if (regPassword.length < 6) {
      setRegError('رمز عبور باید حداقل ۶ کاراکتر باشد.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setRegError('رمز عبور و تکرار آن یکسان نیستند.');
      return;
    }
    if (!regAcceptTerms) {
      setRegError('برای ایجاد حساب، تأیید آیین‌نامه امنیت و دسترسی سامان‌یار الزامی است.');
      return;
    }

    registerAccount({
      fullName: regFullName,
      username: regUsername,
      email: regEmail,
      phone: regPhone,
      deputy: regDeputy,
      position: regPosition,
      role: regRole,
      password: regPassword,
    });
  };

  const handleRecovery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryEmail.trim()) {
      showToast('error', 'خطا', 'لطفاً نشانی ایمیل سازمانی خود را وارد کنید.');
      return;
    }
    setForgotOpen(false);
    setRecoveryEmail('');
    showToast(
      'success',
      'درخواست بازیابی ارسال شد',
      'لینک بازنشانی رمز عبور به ایمیل سازمانی شما ارسال گردید.'
    );
  };

  const quickFillAccount = (user: string) => {
    setUsername(user);
    setPassword('12345678');
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importBackupJson(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="relative flex min-h-screen bg-[#F5F7FB] dark:bg-[#080C18]">
      {/* Right column: Auth Workspace */}
      <div className="flex flex-1 flex-col justify-between px-6 py-8 sm:px-12 lg:px-14">
        <div className="flex items-center justify-between">
          <Logo lightText={false} />
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#667085] dark:text-slate-400">
            <Building2 className="h-3.5 w-3.5 text-[#6366F1]" />
            <span>{settings.organizationName}</span>
          </div>
        </div>

        <div className={`mx-auto my-auto w-full py-6 ${mode === 'register' ? 'max-w-lg' : 'max-w-md'}`}>
          <div className="rounded-2xl border border-[#E7EAF2] bg-white p-6 shadow-[0_12px_36px_-18px_rgba(15,23,42,0.14)] sm:p-7 dark:border-[#1D2642] dark:bg-[#0F1526]">
            {/* Mode Switcher */}
            <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#F5F7FB] p-1 dark:bg-[#080C18]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setRegError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                  mode === 'login'
                    ? 'bg-white text-[#151A2D] shadow-sm dark:bg-[#151E38] dark:text-white'
                    : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#6366F1]" />
                <span>ورود به سامانه</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setRegError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                  mode === 'register'
                    ? 'bg-white text-[#151A2D] shadow-sm dark:bg-[#151E38] dark:text-white'
                    : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5 text-[#18B6A4]" />
                <span>ثبت‌نام همکار جدید</span>
              </button>
            </div>

            {mode === 'login' ? (
              <>
                <div className="mb-6">
                  <div className="mb-1 text-[11px] font-semibold text-[#6366F1]">
                    درگاه امن مدیریت یکپارچه
                  </div>
                  <h1 className="text-xl font-extrabold text-[#151A2D] dark:text-white sm:text-2xl">
                    ورود به سامانه سامان‌یار
                  </h1>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#667085] dark:text-slate-400">
                    مدیریت پنج معاونت تخصصی، کارتابل اجرایی، پروژه‌ها و جریان نقدی سازمان
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-username"
                      className="mb-1.5 block text-xs font-semibold text-[#151A2D] dark:text-slate-200"
                    >
                      نام کاربری یا ایمیل سازمانی
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                      <input
                        id="login-username"
                        type="text"
                        dir="ltr"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="b.pouria"
                        className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-10 pl-3.5 text-right text-sm text-[#151A2D] transition-colors focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="mb-1.5 block text-xs font-semibold text-[#151A2D] dark:text-slate-200"
                    >
                      رمز عبور
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                      <input
                        id="login-password"
                        type={showPass ? 'text' : 'password'}
                        dir="ltr"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-10 pl-10 text-right text-sm text-[#151A2D] transition-colors focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        aria-label="نمایش رمز عبور"
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#151A2D] dark:hover:text-white"
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#667085] dark:text-slate-400">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        className="h-4 w-4 rounded border-[#E7EAF2] accent-[#6366F1]"
                      />
                      <span>مرا به خاطر بسپار</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotOpen(true)}
                      className="text-xs font-medium brand-text hover:underline"
                    >
                      بازیابی رمز عبور
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B1020] py-3 text-sm font-semibold text-white transition-all hover:bg-[#151C36] dark:bg-[var(--accent-primary)] dark:hover:bg-[var(--accent-primary-hover)]"
                  >
                    <span>ورود به سامانه</span>
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                </form>

                {!isCustomSetup && (
                  <>
                    <div className="my-5 flex items-center gap-3">
                      <div className="h-px flex-1 bg-[#E7EAF2] dark:bg-[#1D2642]" />
                      <span className="text-[11px] text-[#667085] dark:text-slate-400">
                        دسترسی آزمایشی سریع
                      </span>
                      <div className="h-px flex-1 bg-[#E7EAF2] dark:bg-[#1D2642]" />
                    </div>

                    <button
                      type="button"
                      onClick={loginAsDemoCEO}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#6366F1]/40 bg-[#6366F1]/10 py-3 text-sm font-semibold text-[#4F46E5] transition-colors brand-soft-hover dark:text-[#A5B4FC]"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      <span>ورود آزمایشی با نقش مدیرعامل</span>
                    </button>

                    {/* Quick Account Presets */}
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
                      <span className="text-[#667085] dark:text-slate-400">انتخاب حساب نمونه:</span>
                      {[
                        { label: 'مدیرعامل', user: 'b.pouria' },
                        { label: 'معاون فنی', user: 'f.shariati' },
                        { label: 'حسابدار', user: 'n.farhadi' },
                      ].map((acc) => (
                        <button
                          key={acc.user}
                          type="button"
                          onClick={() => quickFillAccount(acc.user)}
                          className={`rounded-lg px-2 py-1 font-medium transition-colors ${
                            username === acc.user
                              ? 'bg-[#6366F1]/15 brand-text'
                              : 'bg-[#F5F7FB] text-[#667085] hover:text-[#151A2D] dark:bg-[#080C18] dark:text-slate-400'
                          }`}
                        >
                          {acc.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : (
              <>
                <div className="mb-5">
                  <div className="mb-1 text-[11px] font-semibold text-[#18B6A4]">
                    ساخت حساب کاربری سازمانی
                  </div>
                  <h1 className="text-xl font-extrabold text-[#151A2D] dark:text-white">
                    ثبت‌نام در سامانه سامان‌یار
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-[#667085] dark:text-slate-400">
                    حساب جدید به‌صورت آنی ساخته شده و در لیست کاربران و کارتابل سازمانی ثبت می‌شود.
                  </p>
                </div>

                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  {regError && (
                    <div className="rounded-xl border border-[#F26B6B]/40 bg-[#F26B6B]/10 px-3.5 py-2.5 text-xs font-medium text-[#D64545] dark:text-[#FCA5A5]">
                      {regError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-fullname"
                        className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200"
                      >
                        نام و نام خانوادگی
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                        <input
                          id="reg-fullname"
                          type="text"
                          required
                          value={regFullName}
                          onChange={(e) => setRegFullName(e.target.value)}
                          placeholder="مثال: سارا محمدی"
                          className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2 pr-9 pl-3 text-xs text-[#151A2D] transition-colors focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-username"
                        className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200"
                      >
                        نام کاربری (انگلیسی)
                      </label>
                      <input
                        id="reg-username"
                        type="text"
                        required
                        dir="ltr"
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value)}
                        placeholder="s.mohammadi"
                        className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-left text-xs text-[#151A2D] transition-colors focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-email"
                        className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200"
                      >
                        ایمیل سازمانی
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                        <input
                          id="reg-email"
                          type="email"
                          required
                          dir="ltr"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="name@baniarg.ir"
                          className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2 pr-9 pl-3 text-left text-xs text-[#151A2D] transition-colors focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-phone"
                        className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200"
                      >
                        شماره موبایل
                      </label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                        <input
                          id="reg-phone"
                          type="tel"
                          dir="ltr"
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="09123456789"
                          className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2 pr-9 pl-3 text-left text-xs text-[#151A2D] transition-colors focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-deputy"
                        className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200"
                      >
                        معاونت / واحد محل خدمت
                      </label>
                      <select
                        id="reg-deputy"
                        value={regDeputy}
                        onChange={(e) => setRegDeputy(e.target.value)}
                        className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                      >
                        {deputyOptions.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-position"
                        className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200"
                      >
                        عنوان شغلی / سمت
                      </label>
                      <div className="relative">
                        <Briefcase className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                        <input
                          id="reg-position"
                          type="text"
                          value={regPosition}
                          onChange={(e) => setRegPosition(e.target.value)}
                          placeholder="مثال: کارشناس دفتر فنی"
                          className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2 pr-9 pl-3 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-role"
                      className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200"
                    >
                      سطح دسترسی در سامانه
                    </label>
                    <select
                      id="reg-role"
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value as UserRole)}
                      className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                    >
                      {ROLE_DEFINITIONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-[#F5F7FB] px-2.5 py-1.5 text-[11px] leading-relaxed text-[#667085] dark:bg-[#080C18] dark:text-slate-400">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6366F1]" />
                      <span>{selectedRoleDef.description}</span>
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-pass"
                        className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200"
                      >
                        رمز عبور (حداقل ۶ کاراکتر)
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                        <input
                          id="reg-pass"
                          type={regShowPass ? 'text' : 'password'}
                          required
                          dir="ltr"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="••••••"
                          className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2 pr-9 pl-9 text-left text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => setRegShowPass((v) => !v)}
                          aria-label="نمایش رمز عبور"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#151A2D] dark:hover:text-white"
                        >
                          {regShowPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-confirm"
                        className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200"
                      >
                        تکرار رمز عبور
                      </label>
                      <input
                        id="reg-confirm"
                        type={regShowPass ? 'text' : 'password'}
                        required
                        dir="ltr"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-left text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                      />
                    </div>
                  </div>

                  {regPassword && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#667085] dark:text-slate-400">
                        <span>قدرت رمز عبور</span>
                        <span className="font-semibold text-[#151A2D] dark:text-slate-200">
                          {passwordStrength.label}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`h-1.5 rounded-full transition-colors ${
                              step <= passwordStrength.score
                                ? passwordStrength.color
                                : 'bg-slate-200 dark:bg-slate-800'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-[#667085] dark:text-slate-400">
                    <input
                      type="checkbox"
                      checked={regAcceptTerms}
                      onChange={(e) => setRegAcceptTerms(e.target.checked)}
                      className="h-4 w-4 rounded border-[#E7EAF2] accent-[#6366F1]"
                    />
                    <span>آیین‌نامه محرمانگی اطلاعات و سطوح دسترسی سامان‌یار را می‌پذیرم.</span>
                  </label>

                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] py-3 text-sm font-semibold text-white transition-all hover:bg-[var(--accent-primary-hover)]"
                  >
                    <span>ایجاد حساب و ورود به سامانه</span>
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                </form>
              </>
            )}
          </div>

          {/* Local Self-Setup Bar */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E7EAF2] bg-white/80 px-4 py-3 text-xs dark:border-[#1D2642] dark:bg-[#0F1526]/80">
            <button
              type="button"
              onClick={() => setSetupOpen(true)}
              className="inline-flex items-center gap-1.5 font-semibold text-[#4F46E5] hover:underline dark:text-[#A5B4FC]"
            >
              <DatabaseZap className="h-4 w-4 text-[#18B6A4]" />
              <span>راه‌اندازی محلی با اطلاعات سازمان شما (شروع از صفر)</span>
            </button>
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex items-center gap-1 font-medium text-[#667085] hover:text-[#151A2D] dark:text-slate-400 dark:hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>بازیابی فایل پشتیبان</span>
            </button>
            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleRestoreFile}
              className="hidden"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#667085] dark:text-slate-500">
          <span>© {settings.fiscalYear} {settings.organizationName}</span>
          <span>پلتفرم یکپارچه سامان‌یار</span>
        </div>
      </div>

      {/* Left column: Architectural Corporate Showcase */}
      <div className="relative hidden lg:flex lg:w-[49%] overflow-hidden bg-[#0B1020]">
        <img
          src={loginArchitectureImg}
          alt={settings.organizationName}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-75 scale-[1.01]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080C18] via-[#0B1020]/55 to-[#0B1020]/25" />

        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex justify-end">
            <div className="rounded-xl border border-white/15 bg-[#0B1020]/60 px-4 py-2 text-xs text-slate-200 backdrop-blur-md">
              پنج معاونت تخصصی · پروژه‌ها · کارتابل و مالی
            </div>
          </div>

          <div className="max-w-lg space-y-4">
            <div className="text-xs font-semibold text-[#18B6A4]">
              معماری یکپارچه تصمیم‌سازی سازمانی
            </div>
            <h2 className="text-2xl font-extrabold leading-snug">
              شفافیت لحظه‌ای در پروژه‌های عمرانی، قراردادها، جریان نقدی و مصوبات هیئت‌مدیره
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              سامانه «سامان‌یار» تمام جریان‌های کاری {settings.organizationName} را از کارتابل مدیرعامل تا حسابداری و دفتر فنی در یک محیط یکپارچه، دقیق و امن هم‌راستا می‌کند.
            </p>

            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                <div className="text-lg font-extrabold text-white tabular-nums">۵ معاونت</div>
                <div className="mt-0.5 text-[11px] text-slate-300">ساختار تخصصی یکپارچه</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                <div className="text-lg font-extrabold text-[#18B6A4] tabular-nums">۶ پروژه</div>
                <div className="mt-0.5 text-[11px] text-slate-300">پایش لحظه‌ای پیشرفت</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                <div className="text-lg font-extrabold text-[#818CF8] tabular-nums">۸۸٪</div>
                <div className="mt-0.5 text-[11px] text-slate-300">شاخص سلامت سازمان</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Password Recovery Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="بازیابی رمز عبور"
        subtitle="نشانی ایمیل سازمانی خود را وارد کنید تا دستورالعمل بازنشانی ارسال شود."
        maxWidth="sm"
      >
        <form onSubmit={handleRecovery} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#151A2D] dark:text-slate-200">
              ایمیل سازمانی
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
              <input
                type="email"
                dir="ltr"
                value={recoveryEmail}
                onChange={(e) => setRecoveryEmail(e.target.value)}
                placeholder="name@baniarg.ir"
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-9 pl-3 text-right text-sm text-[#151A2D] focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs font-medium text-[#667085] hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:text-slate-300"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              ارسال لینک بازیابی
            </button>
          </div>
        </form>
      </Modal>
      <OrgSetupWizardModal open={setupOpen} onClose={() => setSetupOpen(false)} />
    </div>
  );
};
