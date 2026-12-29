import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Bot,
  ChevronDown,
  HelpCircle,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  UserCog,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ROLE_DEFINITIONS } from '../../data/mockData';
import { toPersianDigits } from '../../utils/format';
import { CommandPalette } from './CommandPalette';

export const Topbar: React.FC = () => {
  const {
    theme,
    toggleTheme,
    currentRole,
    switchRole,
    isCustomSetup,
    currentUserName,
    currentRoleDef,
    logout,
    setMobileSidebarOpen,
    setAssistantOpen,
    openHelpModal,
    notifications,
    markAllNotificationsRead,
    markNotificationRead,
    settings,
  } = useApp();

  const navigate = useNavigate();
  const location = useLocation();
  const [commandOpen, setCommandOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const actionsContainerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setRoleMenuOpen(false);
        setNotifOpen(false);
        setProfileMenuOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (actionsContainerRef.current && !actionsContainerRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
        setNotifOpen(false);
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  const breadcrumbLabel = useMemo(() => {
    const p = location.pathname;
    if (p === '/desk') return 'میز کار من';
    if (p.startsWith('/ceo')) return 'مرکز فرماندهی مدیرعامل';
    if (p.startsWith('/deputies/technical')) return 'معاونت فنی';
    if (p.startsWith('/deputies/legal')) return 'معاونت حقوقی';
    if (p.startsWith('/deputies/technology')) return 'معاونت فناوری';
    if (p.startsWith('/deputies/commercial')) return 'معاونت بازرگانی';
    if (p.startsWith('/deputies/finance')) return 'معاونت اداری و مالی';
    if (p.startsWith('/inbox')) return 'کارتابل و درخواست‌ها';
    if (p.startsWith('/projects')) return 'مدیریت پروژه‌ها';
    if (p.startsWith('/meetings')) return 'جلسات و مصوبات';
    if (p.startsWith('/documents')) return 'اسناد سازمانی';
    if (p.startsWith('/reports')) return 'گزارش‌های مدیریتی';
    if (p.startsWith('/users')) return 'کاربران و دسترسی‌ها';
    if (p.startsWith('/settings')) return 'تنظیمات سامانه';
    if (p.startsWith('/guide')) return 'راهنمای جامع و PDF سامانه';
    return 'سامان‌یار';
  }, [location.pathname]);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#E7EAF2] bg-white/90 backdrop-blur-md dark:border-[#1D2642] dark:bg-[#0F1526]/90 no-print">
        <div className="flex h-16 items-center justify-between gap-1 px-2 sm:gap-3 sm:px-6">
          {/* Right side (RTL start): Mobile Menu + Breadcrumb + Command Palette Trigger */}
          <div className="flex items-center gap-1 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="باز کردن منو"
              className="rounded-xl border border-[#E7EAF2] p-2 text-[#151A2D] hover:bg-[#F5F7FB] lg:hidden dark:border-[#1D2642] dark:text-slate-200 dark:hover:bg-[#1A213A]"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="hidden min-[1600px]:flex items-center gap-2 text-xs text-[#667085] dark:text-slate-400 whitespace-nowrap shrink-0">
              <span>{settings.organizationName}</span>
              <span aria-hidden="true">/</span>
              <span className="font-bold text-[#151A2D] dark:text-white">{breadcrumbLabel}</span>
            </div>

            <button
              type="button"
              aria-label="جست‌وجو در سامانه"
              onClick={() => setCommandOpen(true)}
              className="flex min-w-0 w-full max-w-md items-center justify-between gap-2 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-2 sm:px-3 py-2 text-xs text-[#667085] transition-colors hover:border-[#6366F1]/50 hover:bg-white sm:mr-3 dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-400 dark:hover:border-[#6366F1]/50"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 text-[#6366F1] shrink-0" />
                <span className="hidden sm:inline truncate">جست‌وجو در سامانه</span>
              </span>
              <kbd className="hidden lg:inline-block rounded-md border border-[#E7EAF2] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#667085] dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-400">
                Ctrl K
              </kbd>
            </button>
          </div>

          {/* Left side (RTL end): Assistant + Role Switcher + Theme + Notifications + Profile */}
          <div ref={actionsContainerRef} className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              aria-label="دستیار هوشمند"
              onClick={() => setAssistantOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6366F1] px-2 sm:px-3 py-2 text-xs font-semibold text-white shadow-[0_4px_12px_-4px_rgba(99,102,241,0.65)] transition-all hover:bg-[#5558E6] whitespace-nowrap shrink-0"
            >
              <Bot className="h-4 w-4" />
              <span className="hidden xl:inline">دستیار هوشمند</span>
            </button>

            {!isCustomSetup && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setRoleMenuOpen((v) => !v);
                  setNotifOpen(false);
                  setProfileMenuOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-1 sm:px-2.5 py-2 text-xs font-medium text-[#151A2D] transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-200 dark:hover:bg-[#1A213A]"
              >
                <UserCog className="h-3.5 w-3.5 text-[#6366F1]" />
                <span className="hidden lg:inline">{currentRoleDef.title}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#667085]" />
              </button>
              {roleMenuOpen && (
                <div className="absolute left-0 top-11 z-40 w-64 rounded-2xl border border-[#E7EAF2] bg-white p-2 shadow-xl dark:border-[#1D2642] dark:bg-[#0F1526]">
                  <div className="px-3 py-1.5 text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                    تغییر نقش آزمایشی در سامانه
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {ROLE_DEFINITIONS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          switchRole(r.id);
                          navigate(r.id === 'ceo' ? '/ceo' : '/desk');
                          setRoleMenuOpen(false);
                        }}
                        className={`flex w-full flex-col rounded-xl px-2 sm:px-3 py-2 text-right transition-colors ${
                          currentRole === r.id
                            ? 'bg-[#6366F1]/10 text-[#6366F1] dark:text-[#818CF8]'
                            : 'text-[#151A2D] hover:bg-[#F5F7FB] dark:text-slate-200 dark:hover:bg-[#1A213A]'
                        }`}
                      >
                        <span className="text-xs font-semibold">{r.title}</span>
                        <span className="mt-0.5 text-[10px] text-[#667085] dark:text-slate-400 line-clamp-1">
                          {r.description}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>)}

            <button
              type="button"
              onClick={() => openHelpModal('page')}
              title="راهنمای سریع این صفحه و تور آشنایی"
              aria-label="راهنمای سریع این صفحه"
              className="rounded-xl border border-[#E7EAF2] p-2 text-[#667085] transition-colors hover:border-[#6366F1]/50 hover:bg-[#6366F1]/8 hover:text-[#6366F1] dark:border-[#1D2642] dark:text-slate-300 dark:hover:bg-[#1A213A] dark:hover:text-[#A5B4FC]"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/guide')}
              title="راهنمای جامع و دریافت PDF کل سایت"
              aria-label="راهنمای جامع و دریافت PDF کل سایت"
              className={`rounded-xl border p-2 transition-colors ${
                location.pathname.startsWith('/guide')
                  ? 'border-[#6366F1]/50 bg-[#6366F1]/10 text-[#6366F1]'
                  : 'border-[#E7EAF2] text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:border-[#1D2642] dark:text-slate-300 dark:hover:bg-[#1A213A] dark:hover:text-white'
              }`}
            >
              <BookOpen className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="تغییر حالت روشن و تاریک"
              className="rounded-xl border border-[#E7EAF2] p-2 text-[#667085] transition-colors hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:border-[#1D2642] dark:text-slate-300 dark:hover:bg-[#1A213A] dark:hover:text-white"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setRoleMenuOpen(false);
                  setProfileMenuOpen(false);
                }}
                aria-label="اعلان‌ها"
                className="relative rounded-xl border border-[#E7EAF2] p-2 text-[#667085] transition-colors hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:border-[#1D2642] dark:text-slate-300 dark:hover:bg-[#1A213A] dark:hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -left-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F26B6B] px-1 text-[10px] font-bold text-white tabular-nums">
                    {toPersianDigits(unreadCount)}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute left-0 top-11 z-40 w-80 sm:w-96 rounded-2xl border border-[#E7EAF2] bg-white p-3 shadow-xl dark:border-[#1D2642] dark:bg-[#0F1526]">
                  <div className="flex items-center justify-between border-b border-[#E7EAF2] pb-2.5 dark:border-[#1D2642]">
                    <span className="text-xs font-bold text-[#151A2D] dark:text-slate-100">
                      اعلان‌های سازمانی
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-medium text-[#6366F1] hover:underline"
                    >
                      خوانده شدن همه
                    </button>
                  </div>
                  <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotifOpen(false);
                          navigate(n.route);
                        }}
                        className={`flex w-full flex-col rounded-xl p-2.5 text-right transition-colors ${
                          n.read
                            ? 'hover:bg-[#F5F7FB] dark:hover:bg-[#1A213A]'
                            : 'bg-[#6366F1]/6 hover:bg-[#6366F1]/12'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                            {n.title}
                          </span>
                          <span className="text-[10px] text-[#667085] shrink-0">{n.time}</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#667085] dark:text-slate-400">
                          {n.detail}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotifOpen(false);
                  setRoleMenuOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl border border-[#E7EAF2] p-1 pr-2.5 text-right transition-colors hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#1A213A]"
              >
                <div className="hidden xl:block">
                  <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100 whitespace-nowrap">
                    {currentUserName}
                  </div>
                  <div className="text-[10px] text-[#667085] dark:text-slate-400 whitespace-nowrap">
                    {currentRoleDef.title}
                  </div>
                </div>
                <img
                  src="/app/src/assets/images/ceo_avatar_1796927579488.jpg"
                  alt={currentUserName}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-lg object-cover bg-slate-200"
                />
              </button>
              {profileMenuOpen && (
                <div className="absolute left-0 top-11 z-40 w-52 rounded-2xl border border-[#E7EAF2] bg-white p-2 shadow-xl dark:border-[#1D2642] dark:bg-[#0F1526]">
                  <div className="border-b border-[#E7EAF2] px-2 sm:px-3 py-2 dark:border-[#1D2642]">
                    <p className="text-xs font-bold text-[#151A2D] dark:text-slate-100">
                      {currentUserName}
                    </p>
                    <p className="text-[11px] text-[#667085] dark:text-slate-400">
                      {settings.organizationName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/guide');
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-2 sm:px-3 py-2 text-xs text-[#151A2D] hover:bg-[#F5F7FB] dark:text-slate-200 dark:hover:bg-[#1A213A]"
                  >
                    راهنمای جامع و PDF کل سایت
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/settings');
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2 sm:px-3 py-2 text-xs text-[#151A2D] hover:bg-[#F5F7FB] dark:text-slate-200 dark:hover:bg-[#1A213A]"
                  >
                    تنظیمات حساب و سامانه
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      logout();
                      navigate('/login');
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2 sm:px-3 py-2 text-xs font-medium text-[#D64545] hover:bg-[#F26B6B]/10 dark:text-[#F26B6B]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>خروج از سامانه</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
    </>
  );
};
