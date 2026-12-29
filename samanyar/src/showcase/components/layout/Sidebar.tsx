import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Package, Users, Network, BookOpen, UserRound,
  BarChart3,
  Briefcase,
  CalendarCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  FileText,
  FolderKanban,
  Inbox,
  Landmark,
  LayoutDashboard,
  Scale,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SIDEBAR_NAVIGATION, NavItem } from '../../data/navigation';
import { useApp } from '../../context/AppContext';
import { Logo } from './Logo';
import { formatPercent, toPersianDigits } from '../../utils/format';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  Package, Users, Network, BookOpen, UserRound,
  LayoutDashboard,
  Compass,
  Scale,
  Cpu,
  Briefcase,
  Landmark,
  Inbox,
  FolderKanban,
  CalendarCheck,
  FileText,
  BarChart3,
  ShieldCheck,
  Settings,
};

const DEPUTY_ACCENTS_DARK: Record<string, string> = {
  technical: 'bg-[#6366F1]/18 text-[#818CF8]',
  legal: 'bg-[#8B5CF6]/18 text-[#A78BFA]',
  technology: 'bg-[#18B6A4]/18 text-[#2DD4BF]',
  commercial: 'bg-amber-500/18 text-amber-400',
  finance: 'bg-[#34C99A]/18 text-[#34C99A]',
};

const DEPUTY_ACCENTS_LIGHT: Record<string, string> = {
  technical: 'bg-[#6366F1]/12 text-[#4F46E5]',
  legal: 'bg-[#8B5CF6]/12 text-[#7C3AED]',
  technology: 'bg-[#18B6A4]/12 text-[#0D9488]',
  commercial: 'bg-amber-500/12 text-amber-600',
  finance: 'bg-[#34C99A]/12 text-[#059669]',
};

export const Sidebar = () => <WorkspaceSidebar state={useApp()} />;
type State=Pick<ReturnType<typeof useApp>,'sidebarCollapsed'|'setSidebarCollapsed'|'mobileSidebarOpen'|'setMobileSidebarOpen'|'theme'|'isCustomSetup'|'requests'|'deputies'|'currentRoleDef'|'settings'>;
export function WorkspaceSidebar({state,central}:{state:State;central?:{items:NavItem[];pending:number;org:string;unit:string;style:string}}) {
  const {
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    currentRoleDef,
    requests,
    deputies,
    settings,
    theme,
    isCustomSetup,
  } = state;
  const navigation=central?.items??SIDEBAR_NAVIGATION;
  const location = useLocation();
  const navigate = useNavigate();

  const effectiveStyle = central?.style || settings.sidebarStyle || 'dark';
  const isLightSidebar = effectiveStyle === 'light' && theme === 'light';
  const isGlassSidebar = effectiveStyle === 'glass';

  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({
    technical: true,
    legal: false,
    technology: false,
    commercial: false,
    finance: false,
  });

  useEffect(() => {
    navigation.forEach((item) => {
      if (item.subItems && location.pathname.startsWith(item.path)) {
        setOpenMenus((prev) => ({ ...prev, [item.id]: true }));
      }
    });
  }, [location.pathname]);

  const pendingCount = central?.pending ?? requests.filter((r) => r.status === 'در انتظار تأیید').length;

  const toggleMenu = (item: NavItem) => {
    if (sidebarCollapsed) {
      setSidebarCollapsed(false);
      setOpenMenus((prev) => ({ ...prev, [item.id]: true }));
      if (item.subItems?.[0]) {
        navigate(item.subItems[0].path);
      }
      return;
    }
    setOpenMenus((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
  };

  const isAllowed = (id: string) => !!central || currentRoleDef.allowedSections.includes(id);

  const topItems = navigation.filter((i) => i.section === 'top' && isAllowed(i.id));
  const deputyItems = navigation.filter((i) => i.section === 'deputy' && isAllowed(i.id));
  const toolItems = navigation.filter((i) => i.section === 'tools' && isAllowed(i.id));

  const renderSidebarContent = (isMobile = false) => {
    const collapsed = isMobile ? false : sidebarCollapsed;

    const surfaceClass = isLightSidebar
      ? 'bg-white text-[#151A2D]'
      : isGlassSidebar
        ? 'bg-gradient-to-b from-[#0E1428] via-[#0B1124] to-[#080C18] text-slate-200 backdrop-blur-xl'
        : 'bg-[#0B1020] text-slate-200';

    const dividerClass = isLightSidebar ? 'border-[#E7EAF2]' : 'border-slate-800/80';

    const renderNavButton = (item: NavItem) => {
      const Icon = ICON_MAP[item.iconName] || LayoutDashboard;
      const hasSubs = Boolean(item.subItems && item.subItems.length > 0);
      const isActiveRoot =
        location.pathname === item.path ||
        (hasSubs && location.pathname.startsWith(item.path)) ||
        (item.id === 'projects' && location.pathname.startsWith('/projects'));

      const isDeputy = item.section === 'deputy';
      const deputyInfo = isDeputy && !central ? deputies.find((d) => d.key === item.id) : undefined;

      if (!hasSubs) {
        return (
          <NavLink
            key={item.id}
            data-work-link={central?item.id:undefined}
            to={item.path}
            onClick={() => isMobile && setMobileSidebarOpen(false)}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              `group flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150 ${
                isActive || isActiveRoot
                  ? 'brand-btn'
                  : isLightSidebar
                    ? 'text-[#475467] hover:bg-[#F5F7FB] hover:text-[#151A2D]'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              } ${collapsed ? 'justify-center px-2' : ''}`
            }
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {!collapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
            </div>
            {!collapsed && item.id === 'inbox' && pendingCount > 0 && (
              <span
                className={`tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                  isActiveRoot
                    ? 'bg-white/20 text-white'
                    : 'text-[#18B6A4] bg-[#18B6A4]/15'
                }`}
              >
                {toPersianDigits(pendingCount)}
              </span>
            )}
          </NavLink>
        );
      }

      const isOpen = openMenus[item.id];
      const accentMap = isLightSidebar ? DEPUTY_ACCENTS_LIGHT : DEPUTY_ACCENTS_DARK;

      return (
        <div key={item.id} className="space-y-1">
          <button
            type="button"
            onClick={() => toggleMenu(item)}
            title={collapsed ? (deputyInfo?.title || item.label) : undefined}
            className={`group flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-[13px] transition-all duration-150 ${
              isActiveRoot
                ? isLightSidebar
                  ? 'bg-[#F5F7FB] text-[#151A2D] font-bold brand-ring'
                  : 'bg-[#151C36] text-white font-semibold brand-ring'
                : isLightSidebar
                  ? 'bg-[#F8FAFC] text-[#151A2D] font-semibold hover:bg-[#F1F5F9]'
                  : 'bg-white/[0.04] text-slate-100 font-semibold hover:bg-white/[0.08] hover:text-white'
            } ${collapsed ? 'justify-center px-2' : ''}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  isActiveRoot
                    ? 'brand-btn shadow-none'
                    : accentMap[item.id] || 'bg-slate-800 text-slate-300'
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              {!collapsed && <span className="truncate whitespace-nowrap">{deputyInfo?.title || item.label}</span>}
            </div>
            {!collapsed && (
              <div className="flex items-center gap-1.5 shrink-0">
                {deputyInfo && (
                  <span
                    className={`text-[10px] font-medium tabular-nums ${
                      isLightSidebar ? 'text-[#667085]' : 'text-slate-400'
                    }`}
                  >
                    {formatPercent(deputyInfo.health)}
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isLightSidebar ? 'text-[#667085]' : 'text-slate-400'
                  } ${isOpen ? 'rotate-180' : ''}`}
                />
              </div>
            )}
          </button>

          {!collapsed && isOpen && item.subItems && (
            <div
              className={`mr-4 space-y-0.5 border-r pr-3 py-1 ${
                isLightSidebar ? 'border-[#E7EAF2]' : 'border-slate-800/90'
              }`}
            >
              {item.subItems.map((sub) => (
                <NavLink
                  key={sub.id}
                  to={sub.path}
                  onClick={() => isMobile && setMobileSidebarOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-lg px-2.5 py-1.5 text-xs transition-colors truncate whitespace-nowrap ${
                      isActive
                        ? 'brand-soft font-semibold'
                        : isLightSidebar
                          ? 'text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D]'
                          : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                    }`
                  }
                >
                  {sub.label}
                </NavLink>
              ))}
            </div>
          )}
        </div>
      );
    };

    return (
      <div className={`relative flex h-full flex-col select-none overflow-hidden ${surfaceClass}`}>
        {isGlassSidebar && !isLightSidebar && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full opacity-25 blur-3xl brand-gradient"
          />
        )}

        {/* Top Logo + Collapse */}
        <div
          className={`relative z-10 flex items-center border-b px-4 py-4 ${dividerClass} ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <Logo compact={collapsed} lightText={!isLightSidebar} />
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="بستن منو"
              className={`rounded-lg p-1.5 ${
                isLightSidebar
                  ? 'text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D]'
                  : 'text-slate-400 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            !collapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                aria-label="جمع کردن سایدبار"
                className={`rounded-lg p-1.5 transition-colors ${
                  isLightSidebar
                    ? 'text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D]'
                    : 'text-slate-400 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {collapsed && !isMobile && (
          <div className={`relative z-10 flex justify-center border-b py-2 ${dividerClass}`}>
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="باز کردن سایدبار"
              className={`rounded-lg p-1.5 ${
                isLightSidebar
                  ? 'text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D]'
                  : 'text-slate-400 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="relative z-10 flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {topItems.length > 0 && (
            <div className="space-y-1">{topItems.map(renderNavButton)}</div>
          )}

          {deputyItems.length > 0 && (
            <div className="space-y-2">
              {!collapsed && (
                <div
                  className={`flex items-center justify-between px-2 text-[11px] font-semibold ${
                    isLightSidebar ? 'text-[#667085]' : 'text-slate-400'
                  }`}
                >
                  <span>پنج معاونت تخصصی</span>
                  <span className="text-[10px] text-[#18B6A4]">ساختار اصلی</span>
                </div>
              )}
              <div className="space-y-1.5">{deputyItems.map(renderNavButton)}</div>
            </div>
          )}

          {toolItems.length > 0 && (
            <div className={`space-y-1 pt-3 border-t ${dividerClass}`}>
              {!central && !collapsed && (
                <div
                  className={`px-2 pb-1 text-[11px] font-medium ${
                    isLightSidebar ? 'text-[#667085]' : 'text-slate-500'
                  }`}
                >
                  ابزارهای عمومی سازمان
                </div>
              )}
              {central&&!collapsed?[
                ['کارهای روزانه',['inbox','projects','meetings','supply','hr']],
                ['مدیریت سازمان',['organization','users','documents','reports','connect']],
                ['حساب و پشتیبانی',['profile','password','settings','guide']]
              ].map(([title,ids],index)=>{
                const group=toolItems.filter(i=>ids.includes(i.id)||(index===1&&!['inbox','projects','meetings','supply','hr','profile','password','settings','guide'].includes(i.id)))
                if(!group.length)return null
                return <div key={String(title)} className="space-y-1">
                  <div className={'flex items-center gap-3 px-3 py-2 text-[11px] font-semibold '+(isLightSidebar?'text-slate-500':'text-slate-400')}><span>{title}</span><span className="h-px flex-1 bg-slate-400/15"/><span>{group.length.toLocaleString('fa-IR')}</span></div>
                  {group.map(renderNavButton)}
                </div>
              }):toolItems.map(renderNavButton)}
            </div>
          )}
        </nav>
        {!central && !collapsed && <div className="relative z-10 flex justify-around py-3 text-xs font-bold">
          <a className="hover:underline" href="/">سامانه اصلی</a>
          <a className="hover:underline" href="/preview/organization">چارت سازمانی نمونه</a>
        </div>}

        {!collapsed && (
          <div
            className={`relative z-10 border-t px-4 py-3 ${dividerClass} ${
              isLightSidebar ? 'bg-[#F8FAFC]' : 'bg-[#080C18]/65'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className={`truncate text-xs font-semibold ${
                  isLightSidebar ? 'text-[#151A2D]' : 'text-slate-200'
                }`}
              >
                {central?.org??settings.organizationName}
              </div>
              <span className="shrink-0 rounded-md bg-[#18B6A4]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#18B6A4]">
                {central?'مرکزی':isCustomSetup ? 'اختصاصی' : 'محلی'}
              </span>
            </div>
            <div className={`mt-0.5 text-[11px] ${isLightSidebar ? 'text-[#667085]' : 'text-slate-400'}`}>
              {central ? central.unit : <>سال مالی {settings.fiscalYear} · ذخیره محلی</>}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 border-l transition-all duration-200 ${
          isLightSidebar ? 'border-[#E7EAF2]' : 'border-slate-800/80'
        } ${sidebarCollapsed ? 'w-[76px]' : 'w-[276px]'}`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-[#080C18]/65 backdrop-blur-[2px]"
          onClick={() => setMobileSidebarOpen(false)}
        >
          <aside className="h-full w-[284px] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
