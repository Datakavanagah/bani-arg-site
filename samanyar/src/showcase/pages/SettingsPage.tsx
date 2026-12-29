import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Check,
  DatabaseZap,
  Download,
  FileDown,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sun,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { OrgSetupWizardModal } from '../components/setup/OrgSetupWizardModal';
import { ACCENT_PALETTES, SIDEBAR_STYLES } from '../utils/theme';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    theme,
    toggleTheme,
    resetDemoData,
    isCustomSetup,
    exportBackupJson,
    importBackupJson,
    showToast,
  } = useApp();
  const navigate = useNavigate();

  const [orgName, setOrgName] = useState(settings.organizationName);
  const [fiscalYear, setFiscalYear] = useState(settings.fiscalYear);
  const [currencyUnit, setCurrencyUnit] = useState(settings.currencyUnit);
  const [emailNotifications, setEmailNotifications] = useState(settings.emailNotifications);
  const [smsAlerts, setSmsAlerts] = useState(settings.smsAlerts);
  const [twoFactorRequired, setTwoFactorRequired] = useState(settings.twoFactorRequired);
  const [setupWizardOpen, setSetupWizardOpen] = useState(false);
  const backupInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setOrgName(settings.organizationName);
    setFiscalYear(settings.fiscalYear);
    setCurrencyUnit(settings.currencyUnit);
    setEmailNotifications(settings.emailNotifications);
    setSmsAlerts(settings.smsAlerts);
    setTwoFactorRequired(settings.twoFactorRequired);
  }, [settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      organizationName: orgName,
      fiscalYear,
      currencyUnit,
      emailNotifications,
      smsAlerts,
      twoFactorRequired,
    });
  };

  const handleExportBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `samanyar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'فایل پشتیبان دانلود شد', 'می‌توانید از این فایل برای بازیابی یا انتقال اطلاعات محلی استفاده کنید.');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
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
    <div className="space-y-6">
      <PageHeader
        kicker="پیکربندی و امنیت سامانه"
        title="تنظیمات سامانه"
        subtitle={`پیکربندی مشخصات ${settings.organizationName}، واحد پول، ظاهر سامانه، راه‌اندازی محلی و پشتیبان‌گیری`}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <h3 className="mb-4 text-sm font-bold text-[#151A2D] dark:text-white">پیکربندی عمومی سازمان</h3>
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">نام سازمان</label>
              <input
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3.5 py-2.5 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold">سال مالی فعال</label>
                <input
                  type="text"
                  value={fiscalYear}
                  onChange={(e) => setFiscalYear(e.target.value)}
                  className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3.5 py-2.5 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold">واحد نمایش مبالغ</label>
                <select
                  value={currencyUnit}
                  onChange={(e) => setCurrencyUnit(e.target.value as 'تومان' | 'ریال')}
                  className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3.5 py-2.5 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
                >
                  <option value="تومان">تومان</option>
                  <option value="ریال">ریال</option>
                </select>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              {[
                {
                  label: 'ارسال اعلان‌های فوری کارتابل از طریق ایمیل سازمانی',
                  checked: emailNotifications,
                  onChange: setEmailNotifications,
                },
                {
                  label: 'هشدار پیامکی انقضای قراردادها و ضمانت‌نامه‌های بانکی',
                  checked: smsAlerts,
                  onChange: setSmsAlerts,
                },
                {
                  label: 'الزام احراز هویت دوعاملی برای تأییدهای مالی',
                  checked: twoFactorRequired,
                  onChange: setTwoFactorRequired,
                },
              ].map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  role="switch"
                  aria-checked={item.checked}
                  onClick={() => item.onChange(!item.checked)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/50 p-3.5 text-right text-xs transition-colors brand-border-hover dark:border-[#1D2642] dark:bg-[#080C18]/70"
                >
                  <span className="font-medium text-[#151A2D] dark:text-slate-200">{item.label}</span>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      item.checked ? 'bg-[var(--accent-primary)]' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        item.checked ? '-translate-x-4.5' : '-translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <Save className="h-4 w-4" />
              <span>ذخیره تنظیمات</span>
            </button>
          </form>
        </Card>

        <div className="lg:col-span-5 space-y-5">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 brand-text" />
                <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">استودیو ظاهر و برند</h3>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-1.5 text-xs font-semibold brand-border-hover transition-colors dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                {theme === 'light' ? <Moon className="h-3.5 w-3.5 brand-text" /> : <Sun className="h-3.5 w-3.5 text-amber-400" />}
                <span>{theme === 'light' ? 'حالت تاریک' : 'حالت روشن'}</span>
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <div className="mb-2 text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                  پالت رنگی اصلی سامانه
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {ACCENT_PALETTES.map((p) => {
                    const active = (settings.accentTheme || 'indigo') === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => updateSettings({ accentTheme: p.id })}
                        title={`${p.label} — ${p.description}`}
                        className={`flex h-10 items-center justify-center rounded-xl transition-transform hover:scale-105 ${
                          active ? 'ring-2 ring-offset-2 ring-[#151A2D] dark:ring-white dark:ring-offset-[#0F1526]' : ''
                        }`}
                        style={{ background: `linear-gradient(135deg, ${p.swatch}, ${p.secondary})` }}
                      >
                        {active && <Check className="h-4 w-4 text-white drop-shadow" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                  سبک سایدبار
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {SIDEBAR_STYLES.map((s) => {
                    const active = (settings.sidebarStyle || 'dark') === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => updateSettings({ sidebarStyle: s.id })}
                        className={`rounded-xl border px-2 py-2 text-center transition-colors ${
                          active
                            ? 'border-transparent brand-soft'
                            : 'border-[#E7EAF2] bg-[#F5F7FB]/60 text-[#667085] hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-300'
                        }`}
                      >
                        <div className="text-[11px] font-bold">{s.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                  تراکم نمایش جداول
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'comfortable' as const, label: 'استاندارد (راحت)' },
                    { id: 'compact' as const, label: 'فشرده (اطلاعات بیشتر)' },
                  ].map((d) => {
                    const active = (settings.tableDensity || 'comfortable') === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => updateSettings({ tableDensity: d.id })}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-transparent brand-soft'
                            : 'border-[#E7EAF2] bg-[#F5F7FB]/60 text-[#667085] hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-300'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                راه‌اندازی محلی و پشتیبان‌گیری
              </h3>
              <span
                className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${
                  isCustomSetup
                    ? 'bg-[#34C99A]/15 text-[#1E9E75] dark:text-[#34C99A]'
                    : 'bg-[#6366F1]/12 brand-text'
                }`}
              >
                {isCustomSetup ? 'پیکربندی اختصاصی سازمان' : 'حالت داده‌های آزمایشی'}
              </span>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-[#667085] dark:text-slate-400">
              می‌توانید تمام داده‌های آزمایشی را پاک کرده و پنل را با مشخصات واقعی شرکت خودتان از صفر راه‌اندازی کنید، یا از داده‌های فعلی پشتیبان JSON بگیرید.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setSetupWizardOpen(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18B6A4] py-2.5 text-xs font-semibold text-white hover:bg-[#139c8d] transition-colors"
              >
                <DatabaseZap className="h-4 w-4" />
                <span>راه‌اندازی با اطلاعات سازمان شما (شروع از صفر)</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2 text-xs font-semibold text-[#151A2D] brand-border-hover transition-colors dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5 text-[#6366F1]" />
                  <span>خروجی پشتیبان</span>
                </button>
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2 text-xs font-semibold text-[#151A2D] brand-border-hover transition-colors dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-200"
                >
                  <Upload className="h-3.5 w-3.5 text-[#18B6A4]" />
                  <span>بازیابی پشتیبان</span>
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </div>

              <button
                type="button"
                onClick={resetDemoData}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#F26B6B]/40 bg-[#F26B6B]/10 py-2 text-xs font-semibold text-[#D64545] hover:bg-[#F26B6B]/20 transition-colors dark:text-[#F26B6B]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>بازگشت به داده‌های آزمایشی اولیه</span>
              </button>
            </div>
          </Card>

          <Card>
            <h3 className="mb-2 text-sm font-bold text-[#151A2D] dark:text-white">مستند و راهنمای جامع سامانه (PDF)</h3>
            <p className="mb-4 text-xs leading-relaxed text-[#667085] dark:text-slate-400">
              دریافت فایل PDF ۷ صفحه‌ای معرفی تمام بخش‌ها، معاونت‌ها، نقش‌ها و راهنمای گام‌به‌گام سامانه سامان‌یار.
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href="/app/showcase-guide.pdf"
                download="راهنمای-جامع-سامان‌یار.pdf"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap"
              >
                <FileDown className="h-4 w-4" />
                <span>دانلود PDF کامل</span>
              </a>
              <button
                type="button"
                onClick={() => navigate('/guide')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2.5 text-xs font-semibold brand-border-hover transition-colors dark:border-[#1D2642] dark:bg-[#080C18] whitespace-nowrap"
              >
                <BookOpen className="h-4 w-4 text-[#18B6A4]" />
                <span>مشاهده آنلاین</span>
              </button>
            </div>
          </Card>
        </div>
      </div>

      <OrgSetupWizardModal open={setupWizardOpen} onClose={() => setSetupWizardOpen(false)} />
    </div>
  );
};
