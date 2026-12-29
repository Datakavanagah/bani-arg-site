import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  onClick?: () => void;
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  padding = 'md',
  onClick,
  interactive = false,
}) => {
  const padClass =
    padding === 'none'
      ? ''
      : padding === 'sm'
        ? 'p-4'
        : padding === 'lg'
          ? 'p-6'
          : 'p-5';

  const isClickable = Boolean(onClick) || interactive;

  return (
    <div
      onClick={onClick}
      role={onClick?'button':undefined}
      tabIndex={onClick?0:undefined}
      onKeyDown={e=>{if(onClick&&e.target===e.currentTarget&&(e.key==='Enter'||e.key===' ')){e.preventDefault();onClick()}}}
      className={`rounded-2xl border border-[#E7EAF2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-all duration-200 dark:border-[#1D2642] dark:bg-[#0F1526] dark:shadow-none ${
        isClickable
          ? 'cursor-pointer hover:-translate-y-0.5 brand-card-hover  '
          : ''
      } ${padClass} ${className}`}
    >
      {children}
    </div>
  );
};
