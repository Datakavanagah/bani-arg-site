export type UserRole =
  | 'ceo'
  | 'deputy'
  | 'unit_manager'
  | 'expert'
  | 'accountant'
  | 'project_manager'
  | 'viewer';

export type DeputyKey =
  | 'technical'
  | 'legal'
  | 'technology'
  | 'commercial'
  | 'finance';

export interface RoleDefinition {
  id: UserRole;
  title: string;
  description: string;
  canApprove: boolean;
  canEdit: boolean;
  canViewFinance: boolean;
  canManageUsers: boolean;
  allowedSections: string[];
}

export interface UserAccount {
  id: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  deputy: string;
  position: string;
  status: 'فعال' | 'غیرفعال';
  lastLogin: string;
  phone: string;
}

export interface DeputySummary {
  key: DeputyKey;
  title: string;
  headName: string;
  health: number;
  openTasks: number;
  pendingApprovals: number;
  activeProjects: number;
  topAlert: string;
  trend: number[];
  trendDelta: string;
  route: string;
  budgetUtilization: number;
}

export interface DeputyTask {
  id: string;
  deputyKey: DeputyKey;
  title: string;
  assignee: string;
  dueDate: string;
  priority: 'فوری' | 'بالا' | 'متوسط' | 'کم';
  status: TaskStatus;
}

export type RequestType =
  | 'درخواست پرداخت'
  | 'درخواست خرید'
  | 'درخواست مرخصی'
  | 'درخواست قرارداد'
  | 'درخواست نیروی انسانی'
  | 'درخواست تجهیزات'
  | 'درخواست تأیید پروژه';

export type RequestStatus =
  | 'در انتظار تأیید'
  | 'تأییدشده'
  | 'ردشده'
  | 'ارجاع‌شده'
  | 'نیازمند اصلاح'
  | 'بایگانی';

export type RequestBox = 'ورودی' | 'خروجی' | 'درخواست‌های من' | 'بایگانی';

export interface WorkflowHistoryEntry {
  id: string;
  actor: string;
  role: string;
  action: string;
  date: string;
  comment?: string;
}

export interface WorkflowRequest {
  id: string;
  code: string;
  title: string;
  type: RequestType;
  unit: string;
  deputyKey: DeputyKey;
  requester: string;
  date: string;
  priority: 'فوری' | 'بالا' | 'متوسط' | 'عادی';
  status: RequestStatus;
  box: RequestBox;
  stage: string;
  amount?: number;
  description: string;
  attachments: string[];
  history: WorkflowHistoryEntry[];
}

export type ProjectStatus = 'در حال اجرا' | 'عقب‌افتاده' | 'تکمیل‌شده' | 'توقف موقت';
export type TaskStatus = 'انجام‌نشده' | 'در حال انجام' | 'بازبینی' | 'تکمیل‌شده';

export interface ProjectTask {
  id: string;
  title: string;
  assignee: string;
  dueDate: string;
  priority: 'بالا' | 'متوسط' | 'کم';
  status: TaskStatus;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
  progress: number;
}

export interface ProjectRisk {
  id: string;
  title: string;
  severity: 'بحرانی' | 'متوسط' | 'کم';
  mitigation: string;
}

export interface ProjectReport {
  id: string;
  date: string;
  author: string;
  summary: string;
  progressSnapshot: number;
}

export interface Project {
  id: string;
  code: string;
  title: string;
  deputyKey: DeputyKey;
  deputyTitle: string;
  manager: string;
  progress: number;
  budgetTotal: number;
  budgetSpent: number;
  startDate: string;
  endDate: string;
  status: ProjectStatus;
  isStrategic?: boolean;
  location: string;
  description: string;
  team: { name: string; role: string }[];
  milestones: ProjectMilestone[];
  tasks: ProjectTask[];
  risks: ProjectRisk[];
  files: { name: string; size: string; date: string }[];
  reports: ProjectReport[];
}

export interface Contract {
  id: string;
  code: string;
  title: string;
  party: string;
  startDate: string;
  endDate: string;
  reviewStatus: 'تأیید نهایی' | 'در حال بررسی حقوقی' | 'منتظر امضای مدیرعامل' | 'نیازمند اصلاح';
  owner: string;
  amount: number;
  expiryDaysLeft: number;
  approvalStep: number; // 1..4
  riskLevel: 'کم' | 'متوسط' | 'بالا';
  riskAnalysis: string;
  notes: { id: string; author: string; date: string; text: string }[];
  files: string[];
  isClosed: boolean;
}

export interface LegalCase {
  id: string;
  code: string;
  title: string;
  type: 'دعاوی پیمانکاری' | 'ملکی' | 'کارگری' | 'تجاری';
  status: 'باز' | 'بسته';
  owner: string;
  court: string;
  nextSession: string;
  claimAmount: number;
  summary: string;
}

export interface RealEstateItem {
  id: string;
  code: string;
  title: string;
  location: string;
  areaSqm: number;
  deedStatus: 'سند تک‌برگ' | 'در دست انتقال' | 'قرارداد مشارکت';
  estimatedValue: number;
}

export interface GuaranteeItem {
  id: string;
  code: string;
  title: string;
  bank: string;
  type: 'حسن انجام کار' | 'پیش‌پرداخت' | 'شرکت در مناقصه';
  amount: number;
  expiryDate: string;
  status: 'معتبر' | 'نزدیک به انقضا' | 'آزادشده';
}

export interface TechService {
  id: string;
  name: string;
  category: string;
  uptime: string;
  latencyMs: number;
  status: 'پایدار' | 'کندی جزئی' | 'نیاز به بررسی';
  owner: string;
}

export interface SupportTicket {
  id: string;
  code: string;
  title: string;
  requester: string;
  unit: string;
  priority: 'فوری' | 'بالا' | 'متوسط' | 'کم';
  status: 'باز' | 'در حال بررسی' | 'حل‌شده';
  createdAt: string;
  assignee: string;
}

export interface TechAsset {
  id: string;
  code: string;
  name: string;
  type: 'سرور' | 'تجهیز شبکه' | 'ایستگاه کاری' | 'مجوز نرم‌افزار';
  location: string;
  status: 'عملیاتی' | 'در حال سرویس';
  assignedTo: string;
}

export interface CommercialOpportunity {
  id: string;
  code: string;
  title: string;
  client: string;
  stage: 'شناسایی' | 'ارزیابی فنی' | 'پیشنهاد قیمت' | 'مذاکره نهایی' | 'برنده شده';
  value: number;
  probability: number;
  owner: string;
  nextAction: string;
  expectedClose: string;
}

export interface ClientCompany {
  id: string;
  name: string;
  industry: string;
  contactPerson: string;
  phone: string;
  activeContracts: number;
  totalVolume: number;
  tier: 'راهبردی' | 'کلیدی' | 'جدید';
}

export interface AccountingEntry {
  id: string;
  docNumber: string;
  date: string;
  accountCode: string;
  accountTitle: string;
  description: string;
  debit: number;
  credit: number;
  status: 'تأییدشده' | 'موقت';
}

export interface InvoiceItem {
  id: string;
  number: string;
  party: string;
  type: 'فروش' | 'خرید';
  date: string;
  dueDate: string;
  amount: number;
  status: 'پرداخت‌شده' | 'سررسید نزدیک' | 'معوق';
}

export interface BankReconciliationItem {
  id: string;
  date: string;
  bankName: string;
  reference: string;
  description: string;
  amount: number;
  matched: boolean;
}

export interface PersonnelItem {
  id: string;
  code: string;
  fullName: string;
  unit: string;
  position: string;
  contractType: 'تمام‌وقت' | 'پروژه‌ای' | 'مشاور';
  hireDate: string;
  baseSalary: number;
  status: 'شاغل' | 'مرخصی';
}

export interface ResolutionItem {
  id: string;
  code: string;
  title: string;
  assignee: string;
  deputy: string;
  deadline: string;
  progress: number;
  overdue: boolean;
  status: 'در حال اجرا' | 'عقب‌افتاده' | 'تکمیل‌شده';
}

export interface MeetingItem {
  id: string;
  code: string;
  title: string;
  date: string;
  time: string;
  location: string;
  organizer: string;
  attendees: string[];
  agenda: string[];
  minutes: string;
  status: 'برگزارشده' | 'امروز' | 'برنامه‌ریزی‌شده';
  resolutions: ResolutionItem[];
}

export interface DocumentItem {
  id: string;
  code: string;
  title: string;
  folder: 'آیین‌نامه‌ها' | 'قراردادهای نمونه' | 'مستندات فنی' | 'صورت‌جلسات هیئت‌مدیره' | 'گزارش‌های مالی';
  category: string;
  classification: 'عادی' | 'محرمانه' | 'خیلی محرمانه';
  owner: string;
  version: string;
  updatedAt: string;
  size: string;
  sharedWith: string[];
  description: string;
  versions: { version: string; date: string; editor: string; note: string }[];
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
  severity: 'info' | 'warning' | 'danger' | 'success';
  route: string;
}

export interface ActivityItem {
  id: string;
  actor: string;
  action: string;
  target: string;
  time: string;
  deputy: string;
}

export interface AuditLogItem {
  id: string;
  user: string;
  role: string;
  action: string;
  module: string;
  ip: string;
  timestamp: string;
}

export interface LoginHistoryItem {
  id: string;
  user: string;
  role: string;
  device: string;
  ip: string;
  time: string;
  status: 'موفق' | 'ناموفق';
}

export type AccentTheme = 'indigo' | 'teal' | 'emerald' | 'amber' | 'rose';
export type SidebarStyle = 'dark' | 'light' | 'glass';
export type TableDensity = 'comfortable' | 'compact';

export interface AppSettings {
  organizationName: string;
  fiscalYear: string;
  currencyUnit: 'تومان' | 'ریال';
  emailNotifications: boolean;
  smsAlerts: boolean;
  autoApproveLimit: number;
  twoFactorRequired: boolean;
  accentTheme?: AccentTheme;
  sidebarStyle?: SidebarStyle;
  tableDensity?: TableDensity;
  userAvatarDataUrl?: string;
}
