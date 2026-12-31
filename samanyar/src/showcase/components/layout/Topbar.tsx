import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  HelpCircle,
  LogOut,
  Menu,
  Moon,
  Palette,
  Search,
  Sun,
  User,
  UserCog,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ROLE_DEFINITIONS } from '../../data/mockData';
import { toPersianDigits } from '../../utils/format';
import { ACCENT_PALETTES, SIDEBAR_STYLES } from '../../utils/theme';
import { UserAvatar } from '../ui/UserAvatar';
import { CommandPalette } from './CommandPalette';

type Shell=ReturnType<typeof useApp>;
type CentralBar=Pick<Shell,'theme'|'toggleTheme'|'currentUserName'|'logout'|'setMobileSidebarOpen'|'setAssistantOpen'|'openHelpModal'|'updateSettings'> & {
  settings:Partial<Shell['settings']>; currentRoleDef:{title:string}; assistant:boolean;
  notices:React.ReactNode; search:()=>void; refresh:()=>void; sample:boolean;
};
export const Topbar = () => <SharedTopbar local={useApp()}/>;
export const CentralTopbar = (props:CentralBar) => <SharedTopbar central={props}/>;
function SharedTopbar({central,local}:{central?:CentralBar;local?:Shell}) {
  const {
    theme,
    toggleTheme,
    currentRole,
    switchRole,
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
    updateSettings,
    isCustomSetup,
  } = local??{...central!,currentRole:undefined,switchRole:()=>{},notifications:[],markAllNotificationsRead:()=>{},markNotificationRead:()=>{},isCustomSetup:true};

  const navigate = useNavigate();
  const location = useLocation();
  const [commandOpen, setCommandOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const actionsContainerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeAccent = settings.accentTheme || 'indigo';
  const activeSidebar = settings.sidebarStyle || 'dark';
  const activeDensity = settings.tableDensity || 'comfortable';

  const closeAllMenus = () => {
    setRoleMenuOpen(false);
    setNotifOpen(false);
    setProfileMenuOpen(false);
    setAppearanceOpen(false);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!central && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if (e.key === 'Escape') {
        closeAllMenus();
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (actionsContainerRef.current && !actionsContainerRef.current.contains(e.target as Node)) {
        closeAllMenus();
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
    if (p.startsWith('/profile')) return 'پروفایل کاربری و تغییر رمز';
    return 'سامان‌یار';
  }, [location.pathname]);

  return (
    <>
      <header className="samanyar-topbar sticky top-0 z-30 border-b border-[#E7EAF2]/85 bg-white/85 backdrop-blur-xl dark:border-[#1D2642]/85 dark:bg-[#0F1526]/85 no-print">
        <div className="flex h-16 items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6">
          {/* Right side (RTL start): Mobile Menu + Breadcrumb + Command Palette Trigger */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="باز کردن منو"
              className="rounded-xl border border-[#E7EAF2] p-2 text-[#151A2D] hover:bg-[#F5F7FB] lg:hidden dark:border-[#1D2642] dark:text-slate-200 dark:hover:bg-[#1A213A]"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="hidden xl:flex items-center gap-2 text-xs text-[#667085] dark:text-slate-400 whitespace-nowrap shrink-0">
              <span className="max-w-36 truncate">{settings.organizationName}</span>
              <span aria-hidden="true">/</span>
              <span className="font-bold text-[#151A2D] dark:text-white">{breadcrumbLabel}</span>{central&&<time className="hidden 2xl:inline-flex rounded-lg bg-slate-100 px-2 py-1 dark:bg-slate-800">{new Date().toLocaleDateString("fa-IR",{weekday:"long",year:"numeric",month:"long",day:"numeric",timeZone:"Asia/Tehran"})}</time>}
            </div>

            <button
              type="button"
              onClick={central?.search??(()=>setCommandOpen(true))}
              aria-label="جست‌وجو در سامانه"
              className="flex min-w-0 w-full max-w-md items-center justify-between gap-2 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB]/90 px-2 sm:px-3 py-2 text-xs text-[#667085] transition-colors brand-border-hover hover:bg-white sm:mr-3 dark:border-[#1D2642] dark:bg-[#080C18]/90 dark:text-slate-400 "
            >
              <span className="flex min-w-0 items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 brand-text shrink-0" />
                <span className="hidden min-[440px]:inline truncate">جست‌وجوی سریع، پرش بین صفحات یا فرمان...</span>
              </span>
              <kbd className="hidden lg:inline-block rounded-md border border-[#E7EAF2] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#667085] dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-400">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* Left side (RTL end): Assistant + Role + Help + Guide + Appearance + Theme + Notifications + Profile */}
          <div ref={actionsContainerRef} className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {(!central||central.assistant)&&<button
              type="button"
              aria-label="دستیار هوشمند"
              onClick={() => setAssistantOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl brand-btn px-2.5 sm:px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Bot className="h-4 w-4" />
              <span className="hidden md:inline">دستیار هوشمند</span>
            </button>}

            {/* Role Switcher */}
            {!central && <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !roleMenuOpen;
                  closeAllMenus();
                  setRoleMenuOpen(next);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-2 sm:px-2.5 py-2 text-xs font-medium text-[#151A2D] transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-200 dark:hover:bg-[#1A213A]"
              >
                <UserCog className="h-3.5 w-3.5 brand-text" />
                <span className="hidden sm:inline">{currentRoleDef.title}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#667085]" />
              </button>
              {roleMenuOpen && (
                <div className="absolute left-0 top-11 z-40 w-64 rounded-2xl border border-[#E7EAF2] bg-white p-2 shadow-xl dark:border-[#1D2642] dark:bg-[#0F1526]">
                  <div className="px-3 py-1.5 text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                    تغییر نقش کاربری در سامانه
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {ROLE_DEFINITIONS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          switchRole(r.id);
                          setRoleMenuOpen(false);
                        }}
                        className={`flex w-full flex-col rounded-xl px-3 py-2 text-right transition-colors ${
                          currentRole === r.id
                            ? 'brand-soft'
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
            </div>}

{!central && <>
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !appearanceOpen;
                  closeAllMenus();
                  setAppearanceOpen(next);
                }}
                title="شخصی‌سازی ظاهر و رنگ برند"
                aria-label="شخصی‌سازی ظاهر و رنگ برند"
                className={`rounded-xl border p-2 transition-colors ${
                  appearanceOpen
                    ? 'border-[#6366F1]/50 brand-soft'
                    : 'border-[#E7EAF2] text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:border-[#1D2642] dark:text-slate-300 dark:hover:bg-[#1A213A] dark:hover:text-white'
                }`}
              >
                <Palette className="h-4 w-4" />
              </button>

              {appearanceOpen && (
                <div className="absolute left-0 top-11 z-40 w-72 rounded-2xl border border-[#E7EAF2] bg-white p-3.5 shadow-2xl dark:border-[#1D2642] dark:bg-[#0F1526]">
                  <div className="mb-3 flex items-center justify-between border-b border-[#E7EAF2] pb-2 dark:border-[#1D2642]">
                    <span className="text-xs font-extrabold text-[#151A2D] dark:text-white">
                      شخصی‌سازی ظاهر
                    </span>
                    <button
                      type="button"
                      onClick={toggleTheme}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E7EAF2] px-2 py-1 text-[11px] font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#1A213A]"
                    >
                      {theme === 'light' ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3 text-amber-400" />}
                      <span>{theme === 'light' ? 'تاریک' : 'روشن'}</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="mb-1.5 text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                        رنگ اصلی برند
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {ACCENT_PALETTES.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => updateSettings({ accentTheme: p.id })}
                            title={p.label}
                            className={`flex h-9 items-center justify-center rounded-xl transition-transform hover:scale-105 ${
                              activeAccent === p.id ? 'ring-2 ring-offset-2 ring-[#151A2D] dark:ring-white dark:ring-offset-[#0F1526]' : ''
                            }`}
                            style={{ background: `linear-gradient(135deg, ${p.swatch}, ${p.secondary})` }}
                          >
                            {activeAccent === p.id && <Check className="h-4 w-4 text-white drop-shadow" />}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                        سبک سایدبار
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {SIDEBAR_STYLES.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => updateSettings({ sidebarStyle: s.id })}
                            className={`rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                              activeSidebar === s.id
                                ? 'border-transparent brand-soft'
                                : 'border-[#E7EAF2] text-[#667085] hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:text-slate-300 dark:hover:bg-[#1A213A]'
                            }`}
                          >
                            {s.label.split(' ')[0]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                        تراکم جداول
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { id: 'comfortable' as const, label: 'استاندارد' },
                          { id: 'compact' as const, label: 'فشرده' },
                        ].map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => updateSettings({ tableDensity: d.id })}
                            className={`rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                              activeDensity === d.id
                                ? 'border-transparent brand-soft'
                                : 'border-[#E7EAF2] text-[#667085] hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:text-slate-300 dark:hover:bg-[#1A213A]'
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
</>}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="تغییر حالت روشن و تاریک"
              className="rounded-xl border border-[#E7EAF2] p-2 text-[#667085] transition-colors hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:border-[#1D2642] dark:text-slate-300 dark:hover:bg-[#1A213A] dark:hover:text-white"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            {central?central.notices:<div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !notifOpen;
                  closeAllMenus();
                  setNotifOpen(next);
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
                      className="text-[11px] font-medium brand-text hover:underline"
                    >
                      خوانده شدن همه
                    </button>
                  </div>
                  <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[#667085] dark:text-slate-400">
                        اعلان جدیدی وجود ندارد.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        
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
                              : 'brand-soft hover:opacity-95'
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
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>}

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !profileMenuOpen;
                  closeAllMenus();
                  setProfileMenuOpen(next);
                }}
                className="flex items-center gap-2 rounded-xl border border-[#E7EAF2] p-1 pr-2 text-right transition-colors hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#1A213A]"
              >
                <div className="hidden md:block">
                  <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100 whitespace-nowrap">
                    {currentUserName}
                  </div>
                  <div className="text-[10px] text-[#667085] dark:text-slate-400 whitespace-nowrap">
                    {currentRoleDef.title}
                  </div>
                </div>
                <UserAvatar
                  name={currentUserName}
                  src={settings.userAvatarDataUrl}
                  useDemoPortrait={!isCustomSetup && currentRole === 'ceo'}
                  size="sm"
                />
              </button>
              {profileMenuOpen && (
                <div className="absolute left-0 top-11 z-40 w-56 rounded-2xl border border-[#E7EAF2] bg-white p-2 shadow-xl dark:border-[#1D2642] dark:bg-[#0F1526]">
                  <div className="flex items-center gap-2.5 border-b border-[#E7EAF2] px-2.5 py-2 dark:border-[#1D2642]">
                    <UserAvatar
                      name={currentUserName}
                      src={settings.userAvatarDataUrl}
                      useDemoPortrait={!isCustomSetup && currentRole === 'ceo'}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#151A2D] dark:text-slate-100">
                        {currentUserName}
                      </p>
                      <p className="truncate text-[11px] text-[#667085] dark:text-slate-400">
                        {settings.organizationName}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/profile');
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#151A2D] hover:bg-[#F5F7FB] dark:text-slate-200 dark:hover:bg-[#1A213A]"
                  >
                    <User className="h-3.5 w-3.5 brand-text" />
                    <span>پروفایل و تغییر رمز عبور</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/guide');
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#151A2D] hover:bg-[#F5F7FB] dark:text-slate-200 dark:hover:bg-[#1A213A]"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#18B6A4]" />
                    <span>راهنمای جامع و PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/settings');
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#151A2D] hover:bg-[#F5F7FB] dark:text-slate-200 dark:hover:bg-[#1A213A]"
                  >
                    <span>تنظیمات حساب و سامانه</span>
                  </button>
                  {central&&<>
                      <button className="w-full rounded-xl px-3 py-2 text-start text-xs brand-soft-hover" onClick={()=>{closeAllMenus();central.refresh()}} title="دریافت دوباره اطلاعات حساب و کارتابل از سرور">تازه‌سازی اطلاعات حساب</button>
                      <button className="w-full rounded-xl px-3 py-2 text-start text-xs brand-soft-hover" onClick={()=>{closeAllMenus();navigate('/password')}}>تغییر رمز</button>
                      {central.sample&&<a href="/" className="block rounded-xl px-3 py-2 text-xs brand-soft-hover">ورود به نسخه اصلی</a>}
                    </>}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      logout();
                      if(!central)navigate('/login');
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#D64545] hover:bg-[#F26B6B]/10 dark:text-[#F26B6B]"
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

      {!central&&<CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />}
    </>
  );
};
