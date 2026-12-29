import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  DatabaseZap,
  Layers,
  Lock,
  Mail,
  Phone,
  Sparkles,
  User,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DeputyKey } from '../../types';
import { toPersianDigits } from '../../utils/format';
import { Modal } from '../ui/Modal';

interface OrgSetupWizardModalProps {
  open: boolean;
  onClose: () => void;
}

interface DeputyDraft {
  key: DeputyKey;
  title: string;
  headName: string;
}

export const OrgSetupWizardModal: React.FC<OrgSetupWizardModalProps> = ({ open, onClose }) => {
  const { settings, deputies, setupLocalOrganization } = useApp();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Organization identity & mode
  const [orgName, setOrgName] = useState('');
  const [fiscalYear, setFiscalYear] = useState(settings.fiscalYear || '۱۴۰۴');
  const [currencyUnit, setCurrencyUnit] = useState<'تومان' | 'ریال'>(settings.currencyUnit || 'تومان');
  const [clearSampleData, setClearSampleData] = useState(true);

  // Step 2: Admin / CEO account
  const [adminName, setAdminName] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');

  // Step 3: Five deputies
  const [deputyDrafts, setDeputyDrafts] = useState<DeputyDraft[]>(() =>
    deputies.map((d) => ({ key: d.key, title: d.title, headName: '' }))
  );

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setError(null);
    setOrgName(settings.organizationName === 'شرکت بانی ارگ مشاغل' ? '' : settings.organizationName);
    setFiscalYear(settings.fiscalYear || '۱۴۰۴');
    setCurrencyUnit(settings.currencyUnit || 'تومان');
    setClearSampleData(true);
    setDeputyDrafts(
      deputies.map((d) => ({
        key: d.key,
        title: d.title,
        headName: settings.organizationName === 'شرکت بانی ارگ مشاغل' ? '' : d.headName,
      }))
    );
  }, [open, settings.organizationName, settings.fiscalYear, settings.currencyUnit, deputies]);

  const validateStep1 = (): boolean => {
    if (orgName.trim().length < 2) {
      setError('لطفاً نام شرکت یا سازمان خود را وارد کنید.');
      return false;
    }
    if (!fiscalYear.trim()) {
      setError('لطفاً سال مالی فعال را وارد کنید.');
      return false;
    }
    setError(null);
    return true;
  };

  const validateStep2 = (): boolean => {
    if (adminName.trim().length < 3) {
      setError('نام و نام خانوادگی مدیرعامل باید حداقل ۳ کاراکتر باشد.');
      return false;
    }
    if (!/^[a-zA-Z0-9._-]{3,24}$/.test(adminUsername.trim())) {
      setError('نام کاربری باید با حروف انگلیسی، عدد، نقطه یا خط زیر (۳ تا ۲۴ کاراکتر) باشد.');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail.trim())) {
      setError('لطفاً یک ایمیل سازمانی معتبر وارد کنید.');
      return false;
    }
    if (adminPassword.length < 6) {
      setError('رمز عبور مدیر ارشد باید حداقل ۶ کاراکتر باشد.');
      return false;
    }
    if (adminPassword !== adminConfirmPassword) {
      setError('رمز عبور و تکرار آن یکسان نیستند.');
      return false;
    }
    setError(null);
    return true;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2 && validateStep2()) setStep(3);
  };

  const handleDeputyChange = (key: DeputyKey, field: 'title' | 'headName', value: string) => {
    setDeputyDrafts((prev) => prev.map((d) => (d.key === key ? { ...d, [field]: value } : d)));
  };

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const ok = setupLocalOrganization({
      organizationName: orgName,
      fiscalYear,
      currencyUnit,
      adminName,
      adminUsername,
      adminEmail,
      adminPhone,
      adminPassword,
      deputies: deputyDrafts.map((d) => ({
        key: d.key,
        title: d.title.trim() || 'معاونت تخصصی',
        headName: d.headName.trim() || 'تعیین‌نشده',
      })),
      clearSampleData,
    });
    if (ok) {
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="راه‌اندازی محلی پنل با اطلاعات سازمان شما"
      subtitle="شخصی‌سازی کامل سامانه سامان‌یار برای شرکت یا مجموعه خودتان روی این دستگاه"
      maxWidth="xl"
    >
      {/* Stepper Header */}
      <div className="mb-5 grid grid-cols-3 gap-2">
        {[
          { num: 1 as const, label: 'مشخصات سازمان', Icon: Building2 },
          { num: 2 as const, label: 'حساب مدیرعامل', Icon: UserCheck },
          { num: 3 as const, label: 'معاونت‌ها و شروع', Icon: Layers },
        ].map(({ num, label, Icon }) => {
          const active = step === num;
          const done = step > num;
          return (
            <div
              key={num}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                active
                  ? 'border-[#6366F1] bg-[#6366F1]/10 font-bold brand-text'
                  : done
                    ? 'border-[#34C99A]/40 bg-[#34C99A]/10 font-semibold text-[#1E9E75] dark:text-[#34C99A]'
                    : 'border-[#E7EAF2] bg-[#F5F7FB] text-[#667085] dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-400'
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold tabular-nums ${
                  active
                    ? 'bg-[var(--accent-primary)] text-white'
                    : done
                      ? 'bg-[#34C99A] text-white'
                      : 'bg-white text-[#667085] dark:bg-[#11162A] dark:text-slate-300'
                }`}
              >
                {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : toPersianDigits(num)}
              </span>
              <div className="flex items-center gap-1.5 min-w-0 truncate">
                <Icon className="h-3.5 w-3.5 shrink-0 hidden sm:block" />
                <span className="truncate">{label}</span>
              </div>
            </div>
          );
        })}
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-[#F26B6B]/40 bg-[#F26B6B]/10 px-3.5 py-2.5 text-xs font-medium text-[#D64545] dark:text-[#FCA5A5]">
          {error}
        </div>
      )}

      <form onSubmit={handleFinish} className="space-y-5">
        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                نام کامل شرکت یا سازمان شما *
              </label>
              <div className="relative">
                <Building2 className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="مثال: گروه مهندسی و توسعه فراز"
                  className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-9 pl-3 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                  سال مالی فعال *
                </label>
                <input
                  type="text"
                  value={fiscalYear}
                  onChange={(e) => setFiscalYear(e.target.value)}
                  placeholder="۱۴۰۴"
                  className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3.5 py-2.5 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                  واحد نمایش مبالغ
                </label>
                <select
                  value={currencyUnit}
                  onChange={(e) => setCurrencyUnit(e.target.value as 'تومان' | 'ریال')}
                  className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3.5 py-2.5 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                >
                  <option value="تومان">تومان</option>
                  <option value="ریال">ریال</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                نحوه شروع اطلاعات در پنل:
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setClearSampleData(true)}
                  className={`flex flex-col items-start rounded-2xl border p-4 text-right transition-all ${
                    clearSampleData
                      ? 'border-[#6366F1] bg-[#6366F1]/8 ring-1 ring-[#6366F1]/30'
                      : 'border-[#E7EAF2] bg-[#F5F7FB]/50 brand-border-hover dark:border-[#1D2642] dark:bg-[#080C18]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-[#151A2D] dark:text-white">
                    <DatabaseZap className="h-4 w-4 text-[#18B6A4]" />
                    <span>شروع از صفر با فضای تمیز (پیشنهادی)</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#667085] dark:text-slate-400">
                    تمام پروژه‌ها، قراردادها، درخواست‌ها و پرسنل آزمایشی پاک می‌شوند تا فقط اطلاعات واقعی شرکت خودتان را ثبت کنید.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setClearSampleData(false)}
                  className={`flex flex-col items-start rounded-2xl border p-4 text-right transition-all ${
                    !clearSampleData
                      ? 'border-[#6366F1] bg-[#6366F1]/8 ring-1 ring-[#6366F1]/30'
                      : 'border-[#E7EAF2] bg-[#F5F7FB]/50 brand-border-hover dark:border-[#1D2642] dark:bg-[#080C18]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-[#151A2D] dark:text-white">
                    <Sparkles className="h-4 w-4 text-[#6366F1]" />
                    <span>حفظ داده‌های نمونه + تغییر برند</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#667085] dark:text-slate-400">
                    داده‌های فعلی سامانه نگه داشته می‌شوند و فقط نام سازمان، مدیرعامل و سرپرستان به نام مجموعه شما تغییر می‌کنند.
                  </p>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#6366F1]/25 bg-[#6366F1]/6 px-3.5 py-2.5 text-[11px] leading-relaxed brand-text">
              این حساب با سطح دسترسی کامل **مدیرعامل / راهبر کل** ساخته می‌شود و پس از این می‌توانید با همین نام کاربری و رمز عبور وارد سامانه شوید.
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                  نام و نام خانوادگی مدیرعامل *
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="مثال: مهندس علی رضایی"
                    className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-9 pl-3 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                  نام کاربری ورود (انگلیسی) *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="a.rezaei"
                  className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3.5 py-2.5 text-left text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                  ایمیل سازمانی *
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    type="email"
                    dir="ltr"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="ceo@company.ir"
                    className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-9 pl-3 text-left text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                  شماره موبایل
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    type="tel"
                    dir="ltr"
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    placeholder="09123456789"
                    className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-9 pl-3 text-left text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                  رمز عبور (حداقل ۶ کاراکتر) *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    type="password"
                    dir="ltr"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2.5 pr-9 pl-3 text-left text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#151A2D] dark:text-slate-200">
                  تکرار رمز عبور *
                </label>
                <input
                  type="password"
                  dir="ltr"
                  value={adminConfirmPassword}
                  onChange={(e) => setAdminConfirmPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3.5 py-2.5 text-left text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-white"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-3.5">
            <p className="text-xs leading-relaxed text-[#667085] dark:text-slate-400">
              عنوان پنج شاخه اصلی سازمان و نام سرپرست هر واحد را مطابق ساختار شرکت خودتان تنظیم کنید (بعداً نیز قابل ویرایش است):
            </p>
            <div className="space-y-2.5">
              {deputyDrafts.map((dep, idx) => (
                <div
                  key={dep.key}
                  className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/50 p-3 sm:grid-cols-2 dark:border-[#1D2642] dark:bg-[#080C18]"
                >
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                      عنوان معاونت {toPersianDigits(idx + 1)}
                    </label>
                    <input
                      type="text"
                      value={dep.title}
                      onChange={(e) => handleDeputyChange(dep.key, 'title', e.target.value)}
                      className="w-full rounded-lg border border-[#E7EAF2] bg-white px-3 py-2 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                      نام سرپرست / معاون مسئول
                    </label>
                    <input
                      type="text"
                      value={dep.headName}
                      onChange={(e) => handleDeputyChange(dep.key, 'headName', e.target.value)}
                      placeholder="نام سرپرست واحد (اختیاری)"
                      className="w-full rounded-lg border border-[#E7EAF2] bg-white px-3 py-2 text-xs text-[#151A2D] focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer Buttons */}
        <div className="flex items-center justify-between border-t border-[#E7EAF2] pt-4 dark:border-[#1D2642]">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep((s) => (s === 3 ? 2 : 1));
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs font-semibold text-[#151A2D] hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:text-slate-200 dark:hover:bg-[#171F38]"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                <span>مرحله قبل</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs font-medium text-[#667085] hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:text-slate-300"
            >
              انصراف
            </button>

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
              >
                <span>مرحله بعد</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#18B6A4] px-5 py-2 text-xs font-semibold text-white hover:bg-[#139c8d]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>تأیید و راه‌اندازی پنل</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
};
