import React from 'react';

interface LogoProps {
  compact?: boolean;
  lightText?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ compact = false, lightText = true }) => {
  return (
    <div className="flex items-center gap-3 select-none">
      <img src={import.meta.env.PROD?'/app/samanyar-brand-160.png':'/app/samanyar-brand.png'} alt={compact?'سامان‌یار':''} className={compact?'h-11 w-11 shrink-0 object-contain':'h-16 w-16 shrink-0 object-contain'} />
      {!compact && (
        <div className="min-w-0">
          <div
            className={`text-base font-extrabold tracking-tight leading-tight ${
              lightText ? 'text-white' : 'text-[#151A2D] dark:text-white'
            }`}
          >
            سامان‌یار
          </div>
          <div
            className={`text-[11px] font-normal truncate ${
              lightText ? 'text-slate-400' : 'text-[#667085] dark:text-slate-400'
            }`}
          >
            سامانه هوشمند مدیریت سازمان
          </div>
        </div>
      )}
    </div>
  );
};
