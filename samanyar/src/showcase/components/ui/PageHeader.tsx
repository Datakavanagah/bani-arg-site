import React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  kicker?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  actions,
  kicker,
}) => {
  return (
    <div className="mb-6 flex flex-col gap-3.5 border-b border-[#E7EAF2]/80 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-[#1D2642]">
      <div className="min-w-0">
        {kicker && (
          <div className="mb-1 text-[11px] font-semibold brand-text">
            {kicker}
          </div>
        )}
        <h1 className="text-balance text-xl font-extrabold tracking-tight text-[#151A2D] dark:text-white sm:text-2xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 text-xs sm:text-[13px] text-[#667085] dark:text-slate-400">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
      )}
    </div>
  );
};
