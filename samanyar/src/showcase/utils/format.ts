const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  const str = String(input);
  return str.replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function formatNumber(value: number): string {
  const formatted = new Intl.NumberFormat('fa-IR').format(Math.round(value));
  return formatted;
}

export function formatCurrency(amountInMillionToman: number, unit: 'تومان' | 'ریال' = 'تومان'): string {
  const multiplier = unit === 'ریال' ? 10 : 1;
  const val = amountInMillionToman * multiplier;
  if (Math.abs(val) >= 1000) {
    const billions = (val / 1000).toFixed(1).replace(/\.0$/, '');
    return `${toPersianDigits(billions)} میلیارد ${unit}`;
  }
  return `${formatNumber(val)} میلیون ${unit}`;
}

export function formatExactCurrency(amountToman: number, unit: 'تومان' | 'ریال' = 'تومان'): string {
  const multiplier = unit === 'ریال' ? 10 : 1;
  return `${formatNumber(amountToman * multiplier)} ${unit}`;
}

export function formatPercent(value: number): string {
  return `${toPersianDigits(Math.round(value))}٪`;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (cell: string | number) => {
    const str = String(cell).replace(/"/g, '""');
    return `"${str}"`;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadTextFile(filename: string, content: string) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

