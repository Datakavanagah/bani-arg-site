import { AccentTheme, SidebarStyle } from '../types';

export interface AccentPaletteMeta {
  id: AccentTheme;
  label: string;
  swatch: string;
  secondary: string;
  description: string;
}

export const ACCENT_PALETTES: AccentPaletteMeta[] = [
  {
    id: 'indigo',
    label: 'نیلی مدیریتی',
    swatch: '#6366F1',
    secondary: '#18B6A4',
    description: 'کلاسیک، مدرن و رسمی',
  },
  {
    id: 'teal',
    label: 'فیروزه‌ای مهندسی',
    swatch: '#0D9488',
    secondary: '#6366F1',
    description: 'دقیق، شفاف و آرام',
  },
  {
    id: 'emerald',
    label: 'زمردی مالی',
    swatch: '#10B981',
    secondary: '#0EA5E9',
    description: 'حس رشد و پایداری',
  },
  {
    id: 'amber',
    label: 'کهربایی لوکس',
    swatch: '#D97706',
    secondary: '#6366F1',
    description: 'متمایز، گرم و اجرایی',
  },
  {
    id: 'rose',
    label: 'یاقوتی مدرن',
    swatch: '#E11D48',
    secondary: '#8B5CF6',
    description: 'پرانرژی و چشمگیر',
  },
];

export const SIDEBAR_STYLES: { id: SidebarStyle; label: string; desc: string }[] = [
  { id: 'dark', label: 'سرمه‌ای کلاسیک', desc: 'کنتراست بالا و مدیریتی' },
  { id: 'glass', label: 'شیشه‌ای مدرن', desc: 'گرادیان ظریف و عمق‌دار' },
  { id: 'light', label: 'روشن یکدست', desc: 'سفید و مینیمال' },
];
