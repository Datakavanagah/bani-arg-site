import React from 'react';
import ceoAvatarImg from '../../assets/images/ceo_avatar_1796927579488.jpg';

const GRADIENT_POOL = [
  'from-[#6366F1] to-[#8B5CF6]',
  'from-[#0D9488] to-[#18B6A4]',
  'from-[#10B981] to-[#0EA5E9]',
  'from-[#D97706] to-[#F59E0B]',
  'from-[#E11D48] to-[#8B5CF6]',
  'from-[#2563EB] to-[#06B6D4]',
];

function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(مهندس|دکتر|خانم|آقای|سرکار|جناب)\s+/g, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ک';
  if (parts.length === 1) return parts[0].slice(0, 1);
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`;
}

function getGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return GRADIENT_POOL[Math.abs(hash) % GRADIENT_POOL.length];
}

interface UserAvatarProps {
  name: string;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  useDemoPortrait?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-[10px] rounded-lg',
  sm: 'h-8 w-8 text-[11px] rounded-lg',
  md: 'h-10 w-10 text-xs rounded-xl',
  lg: 'h-14 w-14 text-base rounded-2xl',
  xl: 'h-[72px] w-[72px] text-xl rounded-2xl',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  src,
  size = 'sm',
  className = '',
  useDemoPortrait = false,
}) => {
  const sizeClass = SIZE_CLASSES[size];
  const resolvedSrc = src || (useDemoPortrait ? ceoAvatarImg : null);

  if (resolvedSrc) {
    return (
      <img
        src={resolvedSrc}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${sizeClass} shrink-0 object-cover bg-slate-200 dark:bg-slate-800 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClass} flex shrink-0 items-center justify-center bg-gradient-to-br ${getGradient(
        name
      )} font-bold text-white shadow-xs select-none ${className}`}
    >
      {getInitials(name)}
    </div>
  );
};
