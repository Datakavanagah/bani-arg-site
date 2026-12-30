export interface NavSubItem {
  id: string;
  label: string;
  path: string;
}

export interface NavItem {
  id: string;
  label: string;
  path: string;
  iconName: string;
  section: 'top' | 'deputy' | 'tools';
  subItems?: NavSubItem[];
}

export const SIDEBAR_NAVIGATION: NavItem[] = [
  {
    id: 'ceo',
    label: 'نمای مدیرعامل',
    path: '/ceo',
    iconName: 'LayoutDashboard',
    section: 'top',
  },
  // پنج شاخه اصلی ساختار سازمانی
  {
    id: 'technical',
    label: 'معاونت فنی',
    path: '/deputies/technical',
    iconName: 'Compass',
    section: 'deputy',
    subItems: [
      { id: 'tech-dash', label: 'داشبورد فنی', path: '/deputies/technical/dashboard' },
      { id: 'tech-pm', label: 'مدیریت پروژه', path: '/deputies/technical/projects' },
      { id: 'tech-site', label: 'گزارش روزانه کارگاه', path: '/deputies/technical/site' },
      { id: 'tech-office', label: 'دفتر فنی', path: '/deputies/technical/office' },
      { id: 'tech-design', label: 'طراحی و محاسبات', path: '/deputies/technical/design' },
      { id: 'tech-boq', label: 'متره و برآورد', path: '/deputies/technical/estimation' },
      { id: 'tech-tools', label: 'تدارکات و ابزار', path: '/deputies/technical/procurement' },
      { id: 'tech-hse', label: 'HSE', path: '/deputies/technical/hse' },
      { id: 'tech-reports', label: 'گزارش‌های فنی', path: '/deputies/technical/reports' },
    ],
  },
  {
    id: 'legal',
    label: 'معاونت حقوقی',
    path: '/deputies/legal',
    iconName: 'Scale',
    section: 'deputy',
    subItems: [
      { id: 'legal-dash', label: 'داشبورد حقوقی', path: '/deputies/legal/dashboard' },
      { id: 'legal-contracts', label: 'قراردادها و پیمان‌ها', path: '/deputies/legal/contracts' },
      { id: 'legal-cases', label: 'پرونده‌های حقوقی', path: '/deputies/legal/cases' },
      { id: 'legal-realestate', label: 'امور املاک', path: '/deputies/legal/realestate' },
      { id: 'legal-guarantees', label: 'تضامین', path: '/deputies/legal/guarantees' },
      { id: 'legal-meetings', label: 'جلسات حقوقی', path: '/deputies/legal/meetings' },
      { id: 'legal-advisors', label: 'مشاوران', path: '/deputies/legal/advisors' },
      { id: 'legal-reports', label: 'گزارش‌های حقوقی', path: '/deputies/legal/reports' },
    ],
  },
  {
    id: 'technology',
    label: 'معاونت فناوری',
    path: '/deputies/technology',
    iconName: 'Cpu',
    section: 'deputy',
    subItems: [
      { id: 'it-dash', label: 'داشبورد فناوری', path: '/deputies/technology/dashboard' },
      { id: 'it-services', label: 'فناوری اطلاعات', path: '/deputies/technology/it' },
      { id: 'it-ai', label: 'هوش مصنوعی', path: '/deputies/technology/ai' },
      { id: 'it-stats', label: 'آمار و ساماندهی', path: '/deputies/technology/analytics' },
      { id: 'it-infra', label: 'زیرساخت و شبکه', path: '/deputies/technology/infrastructure' },
      { id: 'it-support', label: 'درخواست‌های پشتیبانی', path: '/deputies/technology/support' },
      { id: 'it-pr', label: 'روابط عمومی', path: '/deputies/technology/pr' },
      { id: 'it-reports', label: 'گزارش‌های فناوری', path: '/deputies/technology/reports' },
    ],
  },
  {
    id: 'commercial',
    label: 'معاونت بازرگانی',
    path: '/deputies/commercial',
    iconName: 'Briefcase',
    section: 'deputy',
    subItems: [
      { id: 'com-dash', label: 'داشبورد بازرگانی', path: '/deputies/commercial/dashboard' },
      { id: 'com-market', label: 'توسعه بازار', path: '/deputies/commercial/market' },
      { id: 'com-sales', label: 'فروش پروژه‌ها', path: '/deputies/commercial/sales' },
      { id: 'com-clients', label: 'مشتریان و شرکت‌ها', path: '/deputies/commercial/clients' },
      { id: 'com-opps', label: 'فرصت‌های تجاری', path: '/deputies/commercial/opportunities' },
      { id: 'com-domestic', label: 'سرمایه‌گذاری داخلی', path: '/deputies/commercial/domestic' },
      { id: 'com-foreign', label: 'سرمایه‌گذاری خارجی', path: '/deputies/commercial/foreign' },
      { id: 'com-property', label: 'املاک و مستغلات', path: '/deputies/commercial/realestate' },
      { id: 'com-reports', label: 'گزارش‌های بازرگانی', path: '/deputies/commercial/reports' },
    ],
  },
  {
    id: 'finance',
    label: 'معاونت اداری و مالی',
    path: '/deputies/finance',
    iconName: 'Landmark',
    section: 'deputy',
    subItems: [
      { id: 'fin-dash', label: 'داشبورد اداری و مالی', path: '/deputies/finance/dashboard' },
      { id: 'fin-acc', label: 'حسابداری (دمو)', path: '/deputies/finance/accounting' },
      { id: 'fin-treasury', label: 'خزانه‌داری', path: '/deputies/finance/treasury' },
      { id: 'fin-pnl', label: 'خرید، فروش و درآمد', path: '/deputies/finance/revenue' },
      { id: 'fin-budget', label: 'بودجه', path: '/deputies/finance/budget' },
      { id: 'fin-hr', label: 'پرسنل معاونت مالی', path: '/deputies/finance/hr' },
      { id: 'fin-personnel', label: 'پرسنلی', path: '/deputies/finance/personnel' },
      { id: 'fin-payroll', label: 'حقوق و دستمزد', path: '/deputies/finance/payroll' },
      { id: 'fin-sec', label: 'دبیرخانه', path: '/deputies/finance/secretariat' },
      { id: 'fin-proc', label: 'خرید و تأمین', path: '/deputies/finance/procurement' },
      { id: 'fin-reports', label: 'گزارش‌های مالی', path: '/deputies/finance/reports' },
    ],
  },
  // ابزارهای عمومی
  {
    id: 'inbox',
    label: 'کارتابل و درخواست‌ها',
    path: '/inbox',
    iconName: 'Inbox',
    section: 'tools',
  },
  {
    id: 'projects',
    label: 'پروژه‌ها',
    path: '/projects',
    iconName: 'FolderKanban',
    section: 'tools',
  },
  {
    id: 'meetings',
    label: 'جلسات و مصوبات',
    path: '/meetings',
    iconName: 'CalendarCheck',
    section: 'tools',
  },
  {
    id: 'documents',
    label: 'اسناد سازمانی',
    path: '/documents',
    iconName: 'FileText',
    section: 'tools',
  },
  {
    id: 'reports',
    label: 'گزارش‌های مدیریتی',
    path: '/reports',
    iconName: 'BarChart3',
    section: 'tools',
  },
  {
    id: 'users',
    label: 'کاربران و دسترسی‌ها',
    path: '/users',
    iconName: 'ShieldCheck',
    section: 'tools',
  },
  {
    id: 'settings',
    label: 'تنظیمات',
    path: '/settings',
    iconName: 'Settings',
    section: 'tools',
  },
];
