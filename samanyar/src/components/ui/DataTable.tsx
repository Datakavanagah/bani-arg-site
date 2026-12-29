import React, { useMemo, useState } from 'react';
import { Download, ArrowDownUp, ArrowUp, ArrowDown, X, ChevronLeft, ChevronRight, Inbox, Rows3, Rows4, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { toPersianDigits } from '../../utils/format';

export interface Column<T> {
  key: string;
  header: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  align?: 'right' | 'left' | 'center';
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (row: T) => string;
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  loading?: boolean;
  error?: string | null;
  onRowClick?: (row: T) => void;
  toolbarExtra?: React.ReactNode;
  onExport?:(rows:T[])=>void;
}

export function DataTable<T>({
  data,
  columns,
  keyExtractor,
  searchPlaceholder = 'جست‌وجو در جدول...',
  searchFilter,
  pageSize = 7,
  emptyTitle = 'موردی یافت نشد',
  emptyDescription = 'با تغییر فیلترها یا ثبت مورد جدید می‌توانید اطلاعات را مشاهده کنید.',
  emptyAction,
  loading = false,
  error = null,
  onRowClick,
  toolbarExtra,onExport,
}: DataTableProps<T>) {
  const { settings, updateSettings } = useApp();
  const density=React.useContext(TableDisplay);
  const isCompact = (density?.value??settings.tableDensity) === 'compact';

  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    let items = data;
    if (query.trim() && searchFilter) {
      const q = query.trim().toLowerCase();
      items = items.filter((row) => searchFilter(row, q));
    }
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col && col.sortValue) {
        const getter = col.sortValue;
        items = [...items].sort((a, b) => {
          const av = getter(a);
          const bv = getter(b);
          if (typeof av === 'number' && typeof bv === 'number') {
            return sortDir === 'asc' ? av - bv : bv - av;
          }
          return sortDir === 'asc'
            ? String(av).localeCompare(String(bv), 'fa')
            : String(bv).localeCompare(String(av), 'fa');
        });
      }
    }
    return items;
  }, [data, query, searchFilter, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    setPage(1);
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  if (error) {
    return (
      <div className="rounded-2xl border border-[#F26B6B]/30 bg-[#F26B6B]/5 p-8 text-center">
        <p className="text-sm font-semibold text-[#D64545] dark:text-[#F26B6B]">خطا در بارگذاری اطلاعات</p>
        <p className="mt-1 text-xs text-[#667085] dark:text-slate-400">{error}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E7EAF2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)] dark:border-[#1D2642] dark:bg-[#0F1526]">
      <div className="flex flex-col gap-2.5 border-b border-[#E7EAF2] px-4 sm:px-5 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-[#1D2642]">
        {searchFilter ? (
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              aria-label={searchPlaceholder} placeholder={searchPlaceholder}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] py-2 pr-9 pl-10 text-xs text-[#151A2D] placeholder:text-[#667085] transition-colors focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-100"
            />
            {query && <button type="button" aria-label="پاک کردن جست‌وجو" className="absolute inset-y-0 left-0 px-3 text-slate-500" onClick={()=>{setQuery(''); setPage(1)}}><X size={15}/></button>}
          </div>
        ) : (
          <span className="text-[11px] font-medium text-[#667085] dark:text-slate-400 tabular-nums">
            {toPersianDigits(filtered.length)} رکورد ثبت‌شده
          </span>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {toolbarExtra}
          {onExport&&<button type="button" className="brand-soft rounded-xl p-2 disabled:opacity-40" title="دانلود نتایج جدول CSV" disabled={!filtered.length} onClick={()=>onExport(filtered)}><Download size={15}/></button>}
          <button
            type="button"
            onClick={() =>
              density ? density.change(isCompact?'comfortable':'compact') : updateSettings({ tableDensity: isCompact ? 'comfortable' : 'compact' })
            }
            title={isCompact ? 'تغییر به نمای استاندارد' : 'تغییر به نمای فشرده'}
            aria-label="تغییر تراکم جدول"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] text-[#667085] transition-colors hover:text-[#151A2D] dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-400 dark:hover:text-white"
          >
            {isCompact ? <Rows3 className="h-3.5 w-3.5" /> : <Rows4 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-[#1A213A]" />
          ))}
        </div>
      ) : paged.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5F7FB] text-[#667085] dark:bg-[#171E38] dark:text-slate-400">
            <Inbox className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-[#151A2D] dark:text-slate-100">{query.trim() ? 'نتیجه‌ای برای این جست‌وجو پیدا نشد' : emptyTitle}</p>
          <p className="mt-1 max-w-sm text-xs text-[#667085] dark:text-slate-400">{query.trim() ? 'عبارت را تغییر دهید یا جست‌وجو را پاک کنید.' : emptyDescription}</p>
          {emptyAction && <div className="mt-4">{emptyAction}</div>}
        </div>
      ) : (
        <div className="overflow-x-auto">
          {columns.some(c=>c.sortable)&&<div className="flex items-center gap-2 px-4 py-2 text-xs sm:hidden">
            <select aria-label="مرتب‌سازی" className="min-w-0 flex-1 rounded-lg bg-transparent p-2 dark:bg-slate-900" value={sortKey??''}
              onChange={e=>{setPage(1);setSortKey(e.target.value||null);setSortDir('asc')}}>
              <option value="">ترتیب پیش‌فرض</option>
              {columns.filter(c=>c.sortable).map(c=><option key={c.key} value={c.key}>مرتب‌سازی بر اساس {c.header}</option>)}
            </select>
            {sortKey&&<button type="button" className="brand-soft rounded-lg p-2" onClick={()=>toggleSort(sortKey)}>{sortDir==='asc'?'صعودی ↑':'نزولی ↓'}</button>}
          </div>}
          <table className="responsive-records w-full border-collapse text-right">
            <thead>
              <tr className="border-b border-[#E7EAF2] bg-[#F5F7FB]/85 text-[11px] font-semibold text-[#667085] dark:border-[#1D2642] dark:bg-[#080C18]/75 dark:text-slate-400">
                {columns.map((col) => (
                  <th aria-sort={sortKey===col.key?(sortDir==="asc"?"ascending":"descending"):undefined}
                    key={col.key}
                    className={`px-3.5 sm:px-4 whitespace-nowrap ${
                      isCompact ? 'py-2' : 'py-3'
                    } ${
                      col.align === 'left'
                        ? 'text-left'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-right'
                    }`}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className="inline-flex items-center gap-1.5 font-semibold transition-colors hover:text-[#151A2D] dark:hover:text-white"
                      >
                        <span>{col.header}</span>
                        {sortKey===col.key ? (sortDir==='asc'?<ArrowUp size={13}/>:<ArrowDown size={13}/>) : <ArrowDownUp className="h-3 w-3 opacity-60" />}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF2] text-xs dark:divide-[#1D2642]">
              {paged.map((row) => (
                <tr
                  key={keyExtractor(row)}
                  tabIndex={onRowClick?0:undefined}
                  onKeyDown={e=>{if(e.target===e.currentTarget&&e.key==='Enter')onRowClick?.(row)}}
                  onClick={e => { if (!(e.target as Element).closest("a,button,input,label,textarea,select,[role=button]")) onRowClick?.(row) }}
                  className={`transition-colors ${
                    onRowClick
                      ? 'cursor-pointer brand-row-hover'
                      : 'hover:bg-[#F5F7FB]/65 dark:hover:bg-[#171E38]/60'
                  }`}
                >
                  {columns.map((col) => (
                    <td data-label={col.header}
                      key={col.key}
                      className={`px-3.5 sm:px-4 text-[#151A2D] dark:text-slate-200 ${
                        isCompact ? 'py-2' : 'py-3.5'
                      } ${
                        col.align === 'left'
                          ? 'text-left'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-right'
                      }`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {filtered.length > pageSize && (
        <div className="flex items-center justify-between border-t border-[#E7EAF2] bg-[#F5F7FB]/40 px-5 py-3 text-xs text-[#667085] dark:border-[#1D2642] dark:bg-[#080C18]/40 dark:text-slate-400">
          <span className="tabular-nums">
            صفحه {toPersianDigits(safePage)} از {toPersianDigits(totalPages)} · مجموع{' '}
            {toPersianDigits(filtered.length)} مورد
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E7EAF2] bg-white px-2.5 py-1 text-xs font-medium text-[#151A2D] disabled:opacity-40 hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-200 dark:hover:bg-[#171E38]"
            >
              <ChevronRight className="h-3.5 w-3.5" />
              <span>قبلی</span>
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E7EAF2] bg-white px-2.5 py-1 text-xs font-medium text-[#151A2D] disabled:opacity-40 hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:bg-[#0F1526] dark:text-slate-200 dark:hover:bg-[#171E38]"
            >
              <span>بعدی</span>
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export const TableDisplay=React.createContext<{value:string;change:(density:string)=>void}|null>(null);
