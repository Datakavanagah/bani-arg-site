import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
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
  Network,
  PanelsTopLeft,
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
  Network,
  PanelsTopLeft,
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

const DEPUTY_ACCENTS: Record<string, string> = {
  technical: 'bg-[#6366F1]/18 text-[#818CF8]',
  legal: 'bg-[#8B5CF6]/18 text-[#A78BFA]',
  technology: 'bg-[#18B6A4]/18 text-[#2DD4BF]',
  commercial: 'bg-amber-500/18 text-amber-400',
  finance: 'bg-[#34C99A]/18 text-[#34C99A]',
};

export const Sidebar: React.FC<{central?:{items:NavItem[];pending:number;org:string;unit:string}}> = ({central}) => {
  const {
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    currentRoleDef,
    requests,
    deputies,
    settings,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({
    technical: false,
    legal: false,
    technology: false,
    commercial: false,
    finance: false,
  });

  useEffect(() => {
    SIDEBAR_NAVIGATION.forEach((item) => {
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

  const isAllowed = (id: string) => currentRoleDef.allowedSections.includes(id);

  const desk: NavItem = { id: 'desk', section: 'top', path: '/desk', iconName: 'PanelsTopLeft', label: 'میز کار من' };
  const topItems = central ? central.items.filter(i=>i.section==='top') : SIDEBAR_NAVIGATION.filter((i) => i.section === 'top' && isAllowed(i.id));
  if (currentRoleDef.id === 'ceo') topItems.push(desk);
  else topItems.unshift(desk);
  const deputyItems = central ? central.items.filter(i=>i.section==='deputy') : SIDEBAR_NAVIGATION.filter((i) => i.section === 'deputy' && isAllowed(i.id));
  const toolItems = central?.items.filter(i=>i.section==='tools') ?? SIDEBAR_NAVIGATION.filter((i) => i.section === 'tools' && isAllowed(i.id));

  const renderSidebarContent = (isMobile = false) => {
    const collapsed = isMobile ? false : sidebarCollapsed;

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
            to={item.path}
            onClick={() => isMobile && setMobileSidebarOpen(false)}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              `group flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150 ${
                isActive || isActiveRoot
                  ? 'bg-[var(--accent-primary,#6366F1)] text-white shadow-[0_6px_18px_-6px_rgba(99,102,241,0.65)]'
                  : 'text-slate-300 hover:bg-[#11162A] hover:text-white'
              } ${collapsed ? 'justify-center px-2' : ''}`
            }
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {!collapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
            </div>
            {!collapsed && item.id === 'inbox' && pendingCount > 0 && (
              <span className="tabular-nums text-[11px] font-bold text-[#18B6A4] bg-[#18B6A4]/15 px-1.5 py-0.5 rounded-md">
                {toPersianDigits(pendingCount)}
              </span>
            )}
          </NavLink>
        );
      }

      const isOpen = openMenus[item.id];

      return (
        <div key={item.id} className="space-y-1">
          <button
            type="button"
            onClick={() => toggleMenu(item)}
            title={collapsed ? (deputyInfo?.title || item.label) : undefined}
            className={`group flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-[13px] transition-all duration-150 ${
              isActiveRoot
                ? 'bg-[#151C36] text-white font-semibold ring-1 ring-[#6366F1]/45'
                : 'bg-[#11162A]/75 text-slate-100 font-semibold hover:bg-[#151C36] hover:text-white'
            } ${collapsed ? 'justify-center px-2' : ''}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  isActiveRoot
                    ? 'bg-[var(--accent-primary,#6366F1)] text-white'
                    : DEPUTY_ACCENTS[item.id] || 'bg-slate-800 text-slate-300'
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              {!collapsed && <span className="truncate whitespace-nowrap">{deputyInfo?.title || item.label}</span>}
            </div>
            {!collapsed && (
              <div className="flex items-center gap-1.5 shrink-0">
                {deputyInfo && (
                  <span className="text-[10px] font-medium text-slate-400 tabular-nums">
                    {formatPercent(deputyInfo.health)}
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-white' : ''
                  }`}
                />
              </div>
            )}
          </button>

          {!collapsed && isOpen && item.subItems && (
            <div className="mr-4 space-y-0.5 border-r border-slate-800/90 pr-3 py-1">
              {item.subItems.map((sub) => (
                <NavLink
                  key={sub.id}
                  to={sub.path}
                  onClick={() => isMobile && setMobileSidebarOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-lg px-2.5 py-1.5 text-xs transition-colors truncate whitespace-nowrap ${
                      isActive
                        ? 'bg-[#6366F1]/18 font-semibold text-[#A5B4FC]'
                        : 'text-slate-400 hover:bg-[#11162A] hover:text-slate-100'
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
      <div className="flex h-full flex-col bg-[#0B1020] text-slate-200 select-none">
        {/* Top Logo + Collapse */}
        <div
          className={`flex items-center border-b border-slate-800/80 px-4 py-4 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <Logo compact={collapsed} lightText />
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="بستن منو"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-[#11162A] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            !collapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                aria-label="جمع کردن سایدبار"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-[#11162A] hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {collapsed && !isMobile && (
          <div className="flex justify-center border-b border-slate-800/60 py-2">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="باز کردن سایدبار"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-[#11162A] hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {!central&&<a href="/organization" title="چارت سازمانی در سامانه مرکزی" className="flex items-center gap-3 rounded-xl bg-indigo-500/15 px-3 py-3 text-sm text-indigo-200 hover:bg-indigo-500/25">
            <Network size={18}/>{!collapsed&&<span>چارت سازمانی <small className="block text-slate-400">ورود به سامانه مرکزی</small></span>}
          </a>}
          {topItems.length > 0 && (
            <div className="space-y-1">{topItems.map(renderNavButton)}</div>
          )}


          {toolItems.length > 0 && (
            <div className="space-y-1 pt-3 border-t border-slate-800/80">
              {!collapsed && (
                <div className="px-2 pb-1 text-[11px] font-medium text-slate-500">
                  فضای کار
                </div>
              )}
              {toolItems.map(renderNavButton)}
            </div>
          )}
          {deputyItems.length > 0 && (
            <div className="space-y-2">
              {!collapsed && (
                <div className="flex items-center justify-between px-2 text-[11px] font-semibold text-slate-400">
                  <span>معاونت‌ها</span>
                </div>
              )}
              <div className="space-y-1.5">{deputyItems.map(renderNavButton)}</div>
            </div>
          )}
        </nav>

        {!collapsed && (
          <div className="border-t border-slate-800/80 bg-[#080C18]/60 px-4 py-3">
            <div className="truncate text-xs font-semibold text-slate-200">{central?.org ?? settings.organizationName}</div>
            <div className="mt-0.5 text-[11px] text-slate-400">{central?.unit ?? `سال مالی ${settings.fiscalYear} · ستاد مرکزی`}</div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 border-l border-slate-800/80 transition-all duration-200 ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[276px]'
        }`}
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
