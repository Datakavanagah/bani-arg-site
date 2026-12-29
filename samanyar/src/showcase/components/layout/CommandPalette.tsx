import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  Compass,
  FileText,
  FolderKanban,
  Inbox,
  Moon,
  Palette,
  Scale,
  Search,
  Sun,
  UserCircle,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SIDEBAR_NAVIGATION } from '../../data/navigation';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export interface CommandItem {
  keywords?:string;
  id: string;
  title: string;
  category: string;
  icon: React.FC<{ className?: string }>;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose }) => {
  const {
    projects,
    requests,
    contracts,
    documents,
    theme,
    toggleTheme,
    openAssistantWithPrompt,
    openHelpModal,
    currentRoleDef,
  } = useApp();
  const navigate = useNavigate();
  const allItems = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [];

    // Quick Actions
    items.push({
      id: 'act-assistant',
      title: 'تحلیل هوشمند وضعیت امروز در دستیار سامان‌یار',
      category: 'اقدام سریع',
      icon: Bot,
      action: () => {
        onClose();
        openAssistantWithPrompt('خلاصه وضعیت امروز سازمان');
      },
    });

    items.push({
      id: 'act-tour',
      title: 'تور آشنایی ۵ مرحله‌ای و راهنمای صفحه فعلی',
      category: 'مستندات و راهنما',
      icon: Compass,
      action: () => {
        onClose();
        openHelpModal('tour');
      },
    });

    items.push({
      id: 'act-guide',
      title: 'راهنمای جامع سامانه و دانلود PDF کامل سایت',
      category: 'مستندات و راهنما',
      icon: FileText,
      action: () => {
        navigate('/guide');
        onClose();
      },
    });

    items.push({
      id: 'act-theme',
      title: theme === 'light' ? 'تغییر ظاهر سامانه به حالت تاریک' : 'تغییر ظاهر سامانه به حالت روشن',
      category: 'تنظیمات ظاهر',
      icon: theme === 'light' ? Moon : Sun,
      action: () => {
        toggleTheme();
        onClose();
      },
    });

    items.push({
      id: 'act-appearance',
      title: 'استودیو ظاهر، رنگ برند و سبک سایدبار',
      category: 'تنظیمات ظاهر',
      icon: Palette,
      action: () => {
        navigate('/settings');
        onClose();
      },
    });

    items.push({
      id: 'act-profile',
      title: 'پروفایل کاربری، تصویر آواتار و تغییر رمز عبور',
      category: 'حساب کاربری',
      icon: UserCircle,
      action: () => {
        navigate('/profile');
        onClose();
      },
    });

    // Navigation & Submenus
    SIDEBAR_NAVIGATION.filter((n) => currentRoleDef.allowedSections.includes(n.id)).forEach((nav) => {
      items.push({
        id: `nav-${nav.id}`,
        title: nav.label,
        category: nav.section === 'deputy' ? 'معاونت تخصصی' : 'بخش اصلی',
        icon: Compass,
        action: () => {
          navigate(nav.subItems?.[0]?.path || nav.path);
          onClose();
        },
      });
      nav.subItems?.forEach((sub) => {
        items.push({
          id: `sub-${sub.id}`,
          title: `${nav.label} — ${sub.label}`,
          category: 'زیرمنو',
          icon: Compass,
          action: () => {
            navigate(sub.path);
            onClose();
          },
        });
      });
    });

    // Projects
    projects.forEach((p) => {
      items.push({
        id: `prj-${p.id}`,
        title: p.title,
        category: `پروژه · ${p.code}`,
        icon: FolderKanban,
        action: () => {
          navigate(`/projects/${p.id}`);
          onClose();
        },
      });
    });

    // Requests
    requests.slice(0, 6).forEach((r) => {
      items.push({
        id: `req-${r.id}`,
        title: r.title,
        category: `کارتابل · ${r.code}`,
        icon: Inbox,
        action: () => {
          navigate('/inbox');
          onClose();
        },
      });
    });

    // Contracts
    contracts.forEach((c) => {
      items.push({
        id: `ctr-${c.id}`,
        title: c.title,
        category: `قرارداد · ${c.party}`,
        icon: Scale,
        action: () => {
          navigate('/deputies/legal/contracts');
          onClose();
        },
      });
    });

    // Documents
    documents.forEach((d) => {
      items.push({
        id: `doc-${d.id}`,
        title: d.title,
        category: `سند · ${d.folder}`,
        icon: FileText,
        action: () => {
          navigate('/documents');
          onClose();
        },
      });
    });

    return items;
  }, [
    projects,
    requests,
    contracts,
    documents,
    theme,
    toggleTheme,
    openAssistantWithPrompt,
    currentRoleDef,
    navigate,
    onClose,
  ]);

  return <CommandDialog open={open} onClose={onClose} allItems={allItems}/>;
};
export function CommandDialog({open,onClose,allItems}:CommandPaletteProps & {allItems:CommandItem[]}) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);


  const normalize=(text:string)=>text.toLowerCase().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15)).replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]/g,'');
  const filtered = useMemo(() => {
    const q = normalize(query);
    if (!q) return allItems.slice(0, 9);
    return allItems
      .filter(
        (item) =>
          normalize(item.title).includes(q) || normalize(item.category).includes(q)||query.trim().split(/\s+/).every(word=>normalize(item.title+' '+(item.keywords??'')).includes(normalize(word)))
      )
      .slice(0, 12);
  }, [allItems, query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(0,Math.min(filtered.length - 1, i + 1)));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(0, i - 1));
      }
      if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, selectedIndex, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-[#080C18]/65 px-4 pt-[12vh] backdrop-blur-[3px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#E7EAF2] bg-white shadow-2xl dark:border-[#1D2642] dark:bg-[#0F1526]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#E7EAF2] px-4 py-3.5 dark:border-[#1D2642]">
          <Search className="h-4 w-4 shrink-0 brand-text" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="جست‌وجوی سریع در صفحات، معاونت‌ها، پروژه‌ها، قراردادها یا دستورات..."
            className="flex-1 bg-transparent text-sm text-[#151A2D] placeholder:text-[#667085] focus:outline-none dark:text-white"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-lg p-1 text-[#667085] hover:bg-[#F5F7FB] dark:hover:bg-[#1A213A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#667085]">
              موردی مطابق «{query}» یافت نشد
            </div>
          ) : (
            <div className="space-y-0.5">
              {filtered.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === selectedIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={item.action}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-right transition-colors ${
                      active
                        ? 'brand-soft'
                        : 'text-[#151A2D] hover:bg-[#F5F7FB] dark:text-slate-200 dark:hover:bg-[#171E38]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          active
                            ? 'brand-btn'
                            : 'bg-[#F5F7FB] text-[#667085] dark:bg-[#171E38] dark:text-slate-300'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold">{item.title}</div>
                        <div className="text-[11px] text-[#667085] dark:text-slate-400">
                          {item.category}
                        </div>
                      </div>
                    </div>
                    <ArrowLeft className={`h-3.5 w-3.5 shrink-0 ${active ? 'opacity-100' : 'opacity-0'}`} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E7EAF2] bg-[#F5F7FB]/70 px-4 py-2 text-[11px] text-[#667085] dark:border-[#1D2642] dark:bg-[#080C18]/60 dark:text-slate-400">
          <span>حرکت با کلیدهای جهت‌نما و انتخاب با Enter</span>
          <span className="font-mono">ESC برای بستن</span>
        </div>
      </div>
    </div>,
    document.body
  );
};
