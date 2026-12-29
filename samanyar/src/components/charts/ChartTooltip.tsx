import React from 'react';
import { useApp } from '../../context/AppContext';
import { formatNumber, toPersianDigits } from '../../utils/format';

interface TooltipPayloadEntry {
  name?: string;
  dataKey?: string;
  value?: number | string;
  color?: string;
}

interface CustomChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
  unit?: string;
  valueType?: 'number' | 'percent' | 'currency' | 'ms' | 'count';
}

export const CustomChartTooltip: React.FC<CustomChartTooltipProps> = ({
  active,
  payload,
  label,
  unit,
  valueType = 'number',
}) => {
  const { theme, settings } = useApp();

  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const formatVal = (raw: number | string | undefined): string => {
    if (raw === undefined || raw === null) return '—';
    const num = Number(raw);
    if (Number.isNaN(num)) return toPersianDigits(String(raw));

    if (valueType === 'percent') {
      return `${toPersianDigits(Math.round(num))}٪`;
    }
    if (valueType === 'currency') {
      const multiplier = settings.currencyUnit === 'ریال' ? 10 : 1;
      const converted = num * multiplier;
      if (Math.abs(converted) >= 1000) {
        const billions = (converted / 1000).toFixed(1).replace(/\.0$/, '');
        return `${toPersianDigits(billions)} میلیارد ${settings.currencyUnit}`;
      }
      return `${formatNumber(converted)} میلیون ${settings.currencyUnit}`;
    }
    if (valueType === 'ms') {
      return `${formatNumber(num)} میلی‌ثانیه`;
    }
    if (valueType === 'count') {
      return `${formatNumber(num)}${unit ? ` ${unit}` : ''}`;
    }
    return `${formatNumber(num)}${unit ? ` ${unit}` : ''}`;
  };

  return (
    <div
      dir="rtl"
      className={`min-w-[160px] rounded-xl border px-3.5 py-2.5 text-right shadow-lg ${
        theme === 'dark'
          ? 'border-[#253052] bg-[#0F1526]/95 text-slate-100'
          : 'border-[#E7EAF2] bg-white/95 text-[#151A2D]'
      }`}
    >
      {label !== undefined && (
        <div
          className={`mb-1.5 border-b pb-1 text-xs font-bold ${
            theme === 'dark'
              ? 'border-[#1D2642] text-white'
              : 'border-[#E7EAF2] text-[#151A2D]'
          }`}
        >
          {toPersianDigits(String(label))}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-[#667085] dark:text-slate-300">
              <span
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: entry.color || '#6366F1' }}
              />
              <span>{entry.name || entry.dataKey}</span>
            </span>
            <span className="font-bold tabular-nums text-[#151A2D] dark:text-white">
              {formatVal(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export function formatPersianTick(value: number | string, suffix = ''): string {
  const num = Number(value);
  if (Number.isNaN(num)) return toPersianDigits(String(value));
  if (Math.abs(num) >= 100000) {
    return `${toPersianDigits(Math.round(num / 1000))}هزار${suffix}`;
  }
  return `${formatNumber(num)}${suffix}`;
}
