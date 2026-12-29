import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  XCircle,
} from 'lucide-react';

export type StatusTone = 'success' | 'danger' | 'warning' | 'indigo' | 'teal' | 'neutral';

const TONE_MAP: Record<StatusTone, { text: string; Icon: React.FC<{ className?: string }> }> = {
  success: { text: 'text-[#1E9E75] dark:text-[#34C99A]', Icon: CheckCircle2 },
  danger: { text: 'text-[#D64545] dark:text-[#F26B6B]', Icon: XCircle },
  warning: { text: 'text-amber-600 dark:text-amber-400', Icon: AlertTriangle },
  indigo: { text: 'brand-text', Icon: Clock },
  teal: { text: 'text-[#0F9686] dark:text-[#18B6A4]', Icon: Info },
  neutral: { text: 'text-[#667085] dark:text-slate-400', Icon: Info },
};

export function inferStatusTone(label: string): StatusTone {
  const s = label.trim();
  if (
    s.includes('تأییدشده') ||
    s.includes('تأیید نهایی') ||
    s.includes('تکمیل') ||
    s.includes('پایدار') ||
    s.includes('عملیاتی') ||
    s.includes('پرداخت') ||
    s.includes('حل‌شده') ||
    s.includes('معتبر') ||
    s.includes('فعال') ||
    s.includes('موفق') ||
    s.includes('برنده') ||
    s.includes('کم')
  ) {
    return 'success';
  }
  if (
    s.includes('ردشده') ||
    s.includes('عقب‌افتاده') ||
    s.includes('فوری') ||
    s.includes('بحرانی') ||
    s.includes('معوق') ||
    s.includes('ناموفق') ||
    s.includes('غیرفعال') ||
    s.includes('خیلی محرمانه') ||
    s === 'بالا'
  ) {
    return 'danger';
  }
  if (
    s.includes('نزدیک') ||
    s.includes('اصلاح') ||
    s.includes('کندی') ||
    s.includes('نیاز') ||
    s.includes('توقف') ||
    s.includes('موقت') ||
    s.includes('متوسط') ||
    s.includes('محرمانه')
  ) {
    return 'warning';
  }
  if (s.includes('در انتظار') || s.includes('در حال') || s.includes('منتظر') || s.includes('باز') || s.includes('امروز')) {
    return 'indigo';
  }
  if (s.includes('ارجاع') || s.includes('پیشنهاد') || s.includes('مذاکره')) {
    return 'teal';
  }
  return 'neutral';
}

export const StatusLabel: React.FC<{
  label: string;
  tone?: StatusTone;
  showIcon?: boolean;
}> = ({ label, tone, showIcon = true }) => {
  const resolved = tone || inferStatusTone(label);
  const { text, Icon } = TONE_MAP[resolved];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${text}`}>
      {showIcon && <Icon className="h-3.5 w-3.5 shrink-0" />}
      <span>{label}</span>
    </span>
  );
};
