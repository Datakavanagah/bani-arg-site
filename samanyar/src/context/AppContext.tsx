import { makeCredential, matchesCredential, type Credentials } from '../utils/localCredentials';
import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AccountingEntry,
  ActivityItem,
  AppSettings,
  AuditLogItem,
  BankReconciliationItem,
  ClientCompany,
  CommercialOpportunity,
  Contract,
  DeputyKey,
  DeputySummary,
  DeputyTask,
  DocumentItem,
  GuaranteeItem,
  InvoiceItem,
  LegalCase,
  LoginHistoryItem,
  MeetingItem,
  NotificationItem,
  PersonnelItem,
  Project,
  ProjectTask,
  RealEstateItem,
  RequestStatus,
  ResolutionItem,
  SupportTicket,
  TaskStatus,
  TechAsset,
  TechService,
  UserAccount,
  UserRole,
  WorkflowRequest,
} from '../types';
import {
  INITIAL_ACCOUNTING_ENTRIES,
  INITIAL_ACTIVITIES,
  INITIAL_AUDIT_LOGS,
  INITIAL_BANK_REC,
  INITIAL_CLIENTS,
  INITIAL_CONTRACTS,
  INITIAL_DEPUTIES,
  INITIAL_DEPUTY_TASKS,
  INITIAL_DOCUMENTS,
  INITIAL_GUARANTEES,
  INITIAL_INVOICES,
  INITIAL_LEGAL_CASES,
  INITIAL_LOGIN_HISTORY,
  INITIAL_MEETINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_OPPORTUNITIES,
  INITIAL_PERSONNEL,
  INITIAL_PROJECTS,
  INITIAL_REAL_ESTATE,
  INITIAL_REQUESTS,
  INITIAL_SETTINGS,
  INITIAL_SUPPORT_TICKETS,
  INITIAL_TECH_ASSETS,
  INITIAL_TECH_SERVICES,
  INITIAL_USERS,
  ROLE_DEFINITIONS,
} from '../data/mockData';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}

interface PersistedState {
  isAuthenticated: boolean;
  isCustomSetup: boolean;
  rememberMe: boolean;
  theme: 'light' | 'dark';
  currentRole: UserRole;
  currentUserName: string;
  deputies: DeputySummary[];
  deputyTasks: DeputyTask[];
  requests: WorkflowRequest[];
  projects: Project[];
  contracts: Contract[];
  legalCases: LegalCase[];
  realEstate: RealEstateItem[];
  guarantees: GuaranteeItem[];
  supportTickets: SupportTicket[];
  techServices: TechService[];
  techAssets: TechAsset[];
  opportunities: CommercialOpportunity[];
  clients: ClientCompany[];
  accountingEntries: AccountingEntry[];
  invoices: InvoiceItem[];
  bankRec: BankReconciliationItem[];
  personnel: PersonnelItem[];
  meetings: MeetingItem[];
  documents: DocumentItem[];
  users: UserAccount[];
  notifications: NotificationItem[];
  activities: ActivityItem[];
  auditLogs: AuditLogItem[];
  loginHistory: LoginHistoryItem[];
  registeredCredentials: Credentials;
  settings: AppSettings;
}

const STORAGE_KEY = 'samanyar_enterprise_state_v1';

const getDefaultState = (): PersistedState => ({
  isAuthenticated: false,
  isCustomSetup: false,
  rememberMe: true,
  theme: 'light',
  currentRole: 'ceo',
  currentUserName: 'مهندس بهرام پوریا',
  deputies: INITIAL_DEPUTIES,
  deputyTasks: INITIAL_DEPUTY_TASKS,
  requests: INITIAL_REQUESTS,
  projects: INITIAL_PROJECTS,
  contracts: INITIAL_CONTRACTS,
  legalCases: INITIAL_LEGAL_CASES,
  realEstate: INITIAL_REAL_ESTATE,
  guarantees: INITIAL_GUARANTEES,
  supportTickets: INITIAL_SUPPORT_TICKETS,
  techServices: INITIAL_TECH_SERVICES,
  techAssets: INITIAL_TECH_ASSETS,
  opportunities: INITIAL_OPPORTUNITIES,
  clients: INITIAL_CLIENTS,
  accountingEntries: INITIAL_ACCOUNTING_ENTRIES,
  invoices: INITIAL_INVOICES,
  bankRec: INITIAL_BANK_REC,
  personnel: INITIAL_PERSONNEL,
  meetings: INITIAL_MEETINGS,
  documents: INITIAL_DOCUMENTS,
  users: INITIAL_USERS,
  notifications: INITIAL_NOTIFICATIONS,
  activities: INITIAL_ACTIVITIES,
  auditLogs: INITIAL_AUDIT_LOGS,
  loginHistory: INITIAL_LOGIN_HISTORY,
  registeredCredentials: {},
  settings: INITIAL_SETTINGS,
});

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return { ...getDefaultState(), ...parsed,
      isAuthenticated: !!parsed.isAuthenticated && (!!parsed.rememberMe || sessionStorage.getItem(STORAGE_KEY) === 'active'),
    };
  } catch {
    return getDefaultState();
  }
}

interface AppContextValue extends PersistedState {
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (v: boolean) => void;
  assistantOpen: boolean;
  setAssistantOpen: (v: boolean) => void;
  assistantInitialPrompt: string | null;
  openAssistantWithPrompt: (prompt: string) => void;
  helpModalOpen: boolean;
  helpModalMode: 'page' | 'tour';
  openHelpModal: (mode?: 'page' | 'tour') => void;
  closeHelpModal: () => void;
  toasts: ToastMessage[];
  showToast: (type: ToastMessage['type'], title: string, message?: string) => void;
  dismissToast: (id: string) => void;
  toggleTheme: () => void;
  login: (username: string, password: string, remember: boolean) => Promise<boolean>;
  registerAccount: (payload: {
    fullName: string;
    username: string;
    email: string;
    phone: string;
    deputy: string;
    position: string;
    role: UserRole;
    password: string;
  }) => Promise<boolean>;
  loginDemo: (username: string) => void;
  setUserPassword: (id: string, password: string) => Promise<boolean>;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  currentRoleDef: (typeof ROLE_DEFINITIONS)[number];
  setupLocalOrganization: (payload: {
    organizationName: string;
    fiscalYear: string;
    currencyUnit: 'تومان' | 'ریال';
    adminName: string;
    adminUsername: string;
    adminEmail: string;
    adminPhone: string;
    adminPassword: string;
    deputies: { key: DeputyKey; title: string; headName: string }[];
    clearSampleData: boolean;
  }) => Promise<boolean>;
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => boolean;
  // Actions
  handleRequestAction: (
    requestId: string,
    newStatus: RequestStatus,
    actionLabel: string,
    comment?: string
  ) => void;
  createRequest: (payload: Omit<WorkflowRequest, 'id' | 'code' | 'date' | 'history' | 'box' | 'status' | 'stage'>) => void;
  updateProjectStatus: (projectId: string, status: Project['status']) => void;
  moveProjectTask: (projectId: string, taskId: string, status: TaskStatus) => void;
  addProjectTask: (projectId: string, task: Omit<ProjectTask, 'id'>) => void;
  addDeputyTask: (task: Omit<DeputyTask, 'id'>) => void;
  updateDeputyTaskStatus: (taskId: string, status: TaskStatus) => void;
  deleteDeputyTask: (taskId: string) => void;
  toggleProjectMilestone: (projectId: string, milestoneId: string) => void;
  createProject: (project: Omit<Project, 'id' | 'code' | 'team' | 'milestones' | 'tasks' | 'risks' | 'files' | 'reports'>) => void;
  addContractNote: (contractId: string, text: string) => void;
  advanceContractStage: (contractId: string) => void;
  createContract: (contract: Omit<Contract, 'id' | 'code' | 'notes' | 'files' | 'isClosed' | 'approvalStep'>) => void;
  toggleLegalCaseStatus: (caseId: string) => void;
  createSupportTicket: (ticket: Omit<SupportTicket, 'id' | 'code' | 'createdAt' | 'status'>) => void;
  updateTicketStatus: (ticketId: string, status: SupportTicket['status']) => void;
  updateTechServiceStatus: (serviceId: string, status: TechService['status']) => void;
  createOpportunity: (opp: Omit<CommercialOpportunity, 'id' | 'code'>) => void;
  updateOpportunityStage: (oppId: string, stage: CommercialOpportunity['stage']) => void;
  createAccountingEntry: (entry: Omit<AccountingEntry, 'id' | 'docNumber'>) => void;
  markInvoicePaid: (invoiceId: string) => void;
  toggleBankReconciliation: (recId: string) => void;
  createMeeting: (meeting: Omit<MeetingItem, 'id' | 'code' | 'resolutions'>) => void;
  addResolutionToMeeting: (meetingId: string, resolution: Omit<ResolutionItem, 'id' | 'code' | 'overdue'>) => void;
  updateResolutionProgress: (meetingId: string, resolutionId: string, progress: number) => void;
  uploadDemoDocument: (doc: Omit<DocumentItem, 'id' | 'code' | 'updatedAt' | 'versions' | 'version'>) => void;
  shareDocument: (docId: string, target: string) => void;
  createUser: (user: Omit<UserAccount, 'id' | 'lastLogin'>, password: string) => Promise<boolean>;
  toggleUserStatus: (userId: string) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantInitialPrompt, setAssistantInitialPrompt] = useState<string | null>(null);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [helpModalMode, setHelpModalMode] = useState<'page' | 'tour'>('page');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      if (!state.isAuthenticated || state.rememberMe) sessionStorage.removeItem(STORAGE_KEY);
      else sessionStorage.setItem(STORAGE_KEY, 'active');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  }, [state.theme]);

  const showToast = (type: ToastMessage['type'], title: string, message?: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const currentRoleDef =
    ROLE_DEFINITIONS.find((r) => r.id === state.currentRole) || ROLE_DEFINITIONS[0];

  const appendAuditAndActivity = (
    prev: PersistedState,
    action: string,
    target: string,
    moduleName: string
  ): Pick<PersistedState, 'activities' | 'auditLogs'> => {
    const newActivity: ActivityItem = {
      id: `act-${Date.now()}`,
      actor: prev.currentUserName,
      action,
      target,
      time: 'هم‌اکنون',
      deputy: moduleName,
    };
    const newAudit: AuditLogItem = {
      id: `aud-${Date.now()}`,
      user: prev.currentUserName,
      role: ROLE_DEFINITIONS.find((r) => r.id === prev.currentRole)?.title || 'کاربر',
      action: `${action} — ${target}`,
      module: moduleName,
      ip: '192.168.10.12',
      timestamp: '۱۴۰۴/۰۹/۲۰ — هم‌اکنون',
    };
    return {
      activities: [newActivity, ...prev.activities.slice(0, 14)],
      auditLogs: [newAudit, ...prev.auditLogs.slice(0, 29)],
    };
  };

  const toggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  };

  useEffect(() => {
    let cancelled = false;
    async function upgrade() {
      for (const [key, old] of Object.entries(state.registeredCredentials)) {
        if (typeof old !== 'string' || cancelled) continue;
        const credential = await makeCredential(old);
        if (!cancelled) setState(prev => prev.registeredCredentials[key] !== old ? prev : ({
          ...prev, registeredCredentials: { ...prev.registeredCredentials, [key]: credential },
        }));
        return;
      }
    }
    upgrade().catch(() => showToast('error', 'تبدیل رمزهای قدیمی انجام نشد', 'از مرورگر به‌روز در آدرس محلی استفاده کنید.'));
    return () => { cancelled = true; };
  }, [state.registeredCredentials]);

  const login = async (username: string, password: string, remember: boolean): Promise<boolean> => {
    const key = username.trim().toLowerCase();
    const matchedUser = state.users.find(u => u.username.toLowerCase() === key || u.email.toLowerCase() === key);
    if (!matchedUser || matchedUser.status !== 'فعال' ||
        !await matchesCredential(state.registeredCredentials[matchedUser.username.toLowerCase()], password)) {
      showToast('error', 'ورود انجام نشد', 'نام کاربری یا رمز صحیح نیست یا حساب فعال نیست.');
      return false;
    }
    const activeRole = matchedUser.role;
    const activeName = matchedUser.name;
    const roleTitle = ROLE_DEFINITIONS.find((r) => r.id === activeRole)?.title || 'کاربر';

    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      rememberMe: remember,
      currentRole: activeRole,
      currentUserName: activeName,
      users: matchedUser
        ? prev.users.map((u) => (u.id === matchedUser.id ? { ...u, lastLogin: 'هم‌اکنون' } : u))
        : prev.users,
      loginHistory: [
        {
          id: `lh-${Date.now()}`,
          user: activeName,
          role: roleTitle,
          device: 'مرورگر وب · ورود محلی',
          ip: 'محلی',
          time: new Date().toLocaleString('fa-IR'),
          status: 'موفق',
        },
        ...prev.loginHistory.slice(0, 19),
      ],
    }));
    showToast('success', 'ورود موفق به سامانه سامان‌یار', `${activeName} عزیز، خوش آمدید.`);
    return true;
  };

  const registerAccount: AppContextValue['registerAccount'] = async ({
    fullName,
    username,
    email,
    phone,
    deputy,
    position,
    role,
    password,
  }) => {
    if (state.isCustomSetup) return false;
    const cleanName = fullName.trim();
    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const cleanPosition = position.trim() || 'کارشناس واحد';

    if (!cleanName || !cleanUsername || !cleanEmail || !password) {
      showToast('error', 'اطلاعات ناقص', 'لطفاً تمام فیلدهای الزامی فرم ثبت‌نام را تکمیل کنید.');
      return false;
    }

    const usernameExists = state.users.some((u) => u.username.toLowerCase() === cleanUsername);
    if (usernameExists) {
      showToast('error', 'نام کاربری تکراری', 'این نام کاربری قبلاً در سامانه ثبت شده است.');
      return false;
    }

    const emailExists = state.users.some((u) => u.email.toLowerCase() === cleanEmail);
    if (emailExists) {
      showToast('error', 'ایمیل تکراری', 'این نشانی ایمیل سازمانی قبلاً ثبت شده است.');
      return false;
    }

    const credential = await makeCredential(password);
    const newUser: UserAccount = {
      id: `u-${Date.now()}`,
      name: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      role,
      deputy,
      position: cleanPosition,
      status: 'فعال',
      lastLogin: 'هم‌اکنون',
      phone: cleanPhone || '۰۹۱۲۰۰۰۰۰۰۰',
    };

    const roleTitle = ROLE_DEFINITIONS.find((r) => r.id === role)?.title || 'کاربر';

    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      rememberMe: true,
      currentRole: role,
      currentUserName: cleanName,
      users: [newUser, ...prev.users],
      registeredCredentials: {
        ...prev.registeredCredentials,
        [cleanUsername]: credential,
      },
      notifications: [
        {
          id: `n-${Date.now()}`,
          title: 'خوش‌آمدگویی به سامانه سامان‌یار',
          detail: `حساب کاربری شما با نقش «${roleTitle}» در ${deputy} فعال شد.`,
          time: 'هم‌اکنون',
          read: false,
          severity: 'success',
          route: '/guide',
        },
        ...prev.notifications,
      ],
      loginHistory: [
        {
          id: `lh-${Date.now()}`,
          user: cleanName,
          role: roleTitle,
          device: 'مرورگر وب · ثبت‌نام جدید',
          ip: '192.168.10.12',
          time: '۱۴۰۴/۰۹/۲۰ — هم‌اکنون',
          status: 'موفق',
        },
        ...prev.loginHistory.slice(0, 19),
      ],
      activities: [
        {
          id: `act-${Date.now()}`,
          actor: cleanName,
          action: 'ثبت‌نام و فعال‌سازی حساب جدید',
          target: `${deputy} (${roleTitle})`,
          time: 'هم‌اکنون',
          deputy: 'کاربران و دسترسی‌ها',
        },
        ...prev.activities.slice(0, 14),
      ],
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          user: cleanName,
          role: roleTitle,
          action: `ثبت‌نام حساب کاربری جدید — ${cleanUsername}`,
          module: 'کاربران و دسترسی‌ها',
          ip: '192.168.10.12',
          timestamp: '۱۴۰۴/۰۹/۲۰ — هم‌اکنون',
        },
        ...prev.auditLogs.slice(0, 29),
      ],
    }));

    showToast('success', 'ثبت‌نام با موفقیت انجام شد', `حساب «${cleanName}» ایجاد و فعال گردید.`);
    return true;
  };

  const loginDemo = (username: string) => {
    if (state.isCustomSetup) return;
    const sample = INITIAL_USERS.find(u => u.username === username);
    const user = state.users.find(u => u.id === sample?.id && u.username === username);
    if (!user || user.status !== 'فعال' || state.registeredCredentials[username]) {
      showToast('error', 'ورود نمونه در دسترس نیست', 'از فرم ورود حساب محلی استفاده کنید.');
      return;
    }
    setState(prev => ({ ...prev, isAuthenticated: true, rememberMe: false,
      currentRole: user.role, currentUserName: user.name }));
    showToast('success', 'ورود به محیط آزمایشی', user.name);
  };

  const setUserPassword = async (id: string, password: string) => {
    const user = state.users.find(u => u.id === id);
    if (!currentRoleDef.canManageUsers || !user || password.trim().length < 8) {
      showToast('error', 'امکان ثبت رمز وجود ندارد', 'رمز باید حداقل هشت نویسه باشد.');
      return false;
    }
    const credential = await makeCredential(password);
    setState(prev => ({
      ...prev,
      registeredCredentials: {...prev.registeredCredentials, [user.username.toLowerCase()]: credential},
      ...appendAuditAndActivity(prev, 'تعیین رمز محلی', user.name, 'کاربران و دسترسی‌ها'),
    }));
    showToast('success', 'رمز محلی ذخیره شد', user.name);
    return true;
  };

  const logout = () => {
    setState((prev) => ({ ...prev, isAuthenticated: false }));
    showToast('info', 'خروج از حساب کاربری انجام شد');
  };

  const switchRole = (role: UserRole) => {
    if (state.isCustomSetup) return;
    const roleDef = ROLE_DEFINITIONS.find((r) => r.id === role);
    const matchingUser = state.users.find((u) => u.role === role);
    setState((prev) => ({
      ...prev,
      currentRole: role,
      currentUserName: matchingUser ? matchingUser.name : prev.currentUserName,
    }));
    showToast('info', `نقش آزمایشی تغییر یافت: ${roleDef?.title || role}`);
  };

  const handleSetAssistantOpen = (open: boolean) => {
    setAssistantOpen(open);
    if (!open) {
      setAssistantInitialPrompt(null);
    }
  };

  const openAssistantWithPrompt = (prompt: string) => {
    setAssistantInitialPrompt(prompt);
    setAssistantOpen(true);
  };

  const openHelpModal = (mode: 'page' | 'tour' = 'page') => {
    setHelpModalMode(mode);
    setHelpModalOpen(true);
  };

  const closeHelpModal = () => {
    setHelpModalOpen(false);
  };

  const checkEditable = (): boolean => {
    if (!currentRoleDef.canEdit) {
      showToast('error', 'محدودیت دسترسی', 'نقش فعلی شما «مشاهده‌گر» است و مجاز به ایجاد یا تغییر داده نیست.');
      return false;
    }
    return true;
  };

  const handleRequestAction = (
    requestId: string,
    newStatus: RequestStatus,
    actionLabel: string,
    comment?: string
  ) => {
    if (!currentRoleDef.canApprove && newStatus !== 'ارجاع‌شده') {
      showToast('error', 'عدم دسترسی تأیید', 'نقش فعلی شما مجوز تأیید یا رد نهایی درخواست را ندارد.');
      return;
    }
    setState((prev) => {
      const targetReq = prev.requests.find((r) => r.id === requestId);
      if (!targetReq) return prev;
      const updated = prev.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: newStatus,
              box: (newStatus === 'در انتظار تأیید' ? 'ورودی' : 'خروجی') as WorkflowRequest['box'],
              stage:
                newStatus === 'تأییدشده'
                  ? 'تأیید و ابلاغ‌شده'
                  : newStatus === 'ردشده'
                    ? 'مختومه (ردشده)'
                    : newStatus === 'ارجاع‌شده'
                      ? 'ارجاع به واحد تخصصی'
                      : 'برگشت جهت اصلاح',
              history: [
                ...r.history,
                {
                  id: `h-${Date.now()}`,
                  actor: prev.currentUserName,
                  role: ROLE_DEFINITIONS.find((rd) => rd.id === prev.currentRole)?.title || 'کاربر',
                  action: actionLabel,
                  date: '۱۴۰۴/۰۹/۲۰',
                  comment,
                },
              ],
            }
          : r
      );
      return {
        ...prev,
        requests: updated,
        ...appendAuditAndActivity(prev, actionLabel, targetReq.code, 'کارتابل و درخواست‌ها'),
      };
    });
    showToast('success', `${actionLabel} با موفقیت ثبت شد`);
  };

  const createRequest = (
    payload: Omit<WorkflowRequest, 'id' | 'code' | 'date' | 'history' | 'box' | 'status' | 'stage'>
  ) => {
    if (!checkEditable()) return;
    const code = `REQ-1404-${Math.floor(850 + Math.random() * 140)}`;
    const newReq: WorkflowRequest = {
      ...payload,
      id: `req-${Date.now()}`,
      code,
      date: '۱۴۰۴/۰۹/۲۰',
      status: 'در انتظار تأیید',
      box: 'درخواست‌های من',
      stage: 'بررسی مدیر واحد',
      history: [
        {
          id: `h-${Date.now()}`,
          actor: state.currentUserName,
          role: currentRoleDef.title,
          action: 'ثبت درخواست جدید',
          date: '۱۴۰۴/۰۹/۲۰',
        },
      ],
    };
    setState((prev) => ({
      ...prev,
      requests: [newReq, ...prev.requests],
      ...appendAuditAndActivity(prev, 'ثبت درخواست جدید', code, 'کارتابل و درخواست‌ها'),
    }));
    showToast('success', 'درخواست جدید ثبت شد', `کد پیگیری: ${code}`);
  };

  const updateProjectStatus = (projectId: string, status: Project['status']) => {
    if (!checkEditable()) return;
    setState((prev) => {
      const target = prev.projects.find((p) => p.id === projectId);
      return {
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? { ...p, status, progress: status === 'تکمیل‌شده' ? 100 : p.progress }
            : p
        ),
        ...appendAuditAndActivity(prev, `تغییر وضعیت پروژه به ${status}`, target?.title || '', 'پروژه‌ها'),
      };
    });
    showToast('success', 'وضعیت پروژه به‌روزرسانی شد');
  };

  const moveProjectTask = (projectId: string, taskId: string, status: TaskStatus) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        const tasks = p.tasks.map((t) => (t.id === taskId ? { ...t, status } : t));
        const completedCount = tasks.filter((t) => t.status === 'تکمیل‌شده').length;
        const newProgress =
          tasks.length > 0 ? Math.min(100, Math.max(p.progress, Math.round((completedCount / tasks.length) * 100))) : p.progress;
        return { ...p, tasks, progress: newProgress };
      }),
    }));
    showToast('success', 'وضعیت وظیفه در برد کانبان تغییر یافت');
  };

  const addProjectTask = (projectId: string, task: Omit<ProjectTask, 'id'>) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId ? { ...p, tasks: [{ ...task, id: `task-${Date.now()}` }, ...p.tasks] } : p
      ),
    }));
    showToast('success', 'وظیفه جدید به پروژه اضافه شد');
  };

  const addDeputyTask = (task: Omit<DeputyTask, 'id'>) => {
    if (!checkEditable() || !task.title.trim()) return;
    const newTask: DeputyTask = {
      ...task,
      id: `dt-${Date.now()}`,
      title: task.title.trim(),
    };
    const depTitle = state.deputies.find((d) => d.key === task.deputyKey)?.title || 'معاونت';
    setState((prev) => ({
      ...prev,
      deputyTasks: [newTask, ...prev.deputyTasks],
      deputies: prev.deputies.map((d) =>
        d.key === task.deputyKey && task.status !== 'تکمیل‌شده'
          ? { ...d, openTasks: d.openTasks + 1 }
          : d
      ),
      ...appendAuditAndActivity(prev, 'ثبت وظیفه در داشبورد معاونت', newTask.title, depTitle),
    }));
    showToast('success', 'وظیفه جدید در داشبورد ثبت شد');
  };

  const updateDeputyTaskStatus = (taskId: string, status: TaskStatus) => {
    if (!checkEditable()) return;
    const existing = state.deputyTasks.find((t) => t.id === taskId);
    if (!existing) return;
    const wasCompleted = existing.status === 'تکمیل‌شده';
    const willBeCompleted = status === 'تکمیل‌شده';
    const delta = wasCompleted === willBeCompleted ? 0 : willBeCompleted ? -1 : 1;

    setState((prev) => ({
      ...prev,
      deputyTasks: prev.deputyTasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
      deputies:
        delta !== 0
          ? prev.deputies.map((d) =>
              d.key === existing.deputyKey
                ? { ...d, openTasks: Math.max(0, d.openTasks + delta) }
                : d
            )
          : prev.deputies,
    }));
    showToast('success', `وضعیت وظیفه به «${status}» تغییر یافت`);
  };

  const deleteDeputyTask = (taskId: string) => {
    if (!checkEditable()) return;
    const existing = state.deputyTasks.find((t) => t.id === taskId);
    if (!existing) return;
    const decrement = existing.status !== 'تکمیل‌شده' ? 1 : 0;

    setState((prev) => ({
      ...prev,
      deputyTasks: prev.deputyTasks.filter((t) => t.id !== taskId),
      deputies:
        decrement > 0
          ? prev.deputies.map((d) =>
              d.key === existing.deputyKey
                ? { ...d, openTasks: Math.max(0, d.openTasks - decrement) }
                : d
            )
          : prev.deputies,
    }));
    showToast('info', 'وظیفه از لیست حذف شد');
  };

  const toggleProjectMilestone = (projectId: string, milestoneId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        const milestones = p.milestones.map((m) =>
          m.id === milestoneId
            ? { ...m, completed: !m.completed, progress: !m.completed ? 100 : 50 }
            : m
        );
        const avgMs =
          milestones.length > 0
            ? Math.round(milestones.reduce((s, m) => s + m.progress, 0) / milestones.length)
            : p.progress;
        return {
          ...p,
          milestones,
          progress: avgMs,
          status: avgMs === 100 ? 'تکمیل‌شده' : p.status === 'تکمیل‌شده' ? 'در حال اجرا' : p.status,
        };
      }),
    }));
    showToast('success', 'وضعیت نقطه عطف پروژه به‌روزرسانی شد');
  };

  const createProject = (
    project: Omit<Project, 'id' | 'code' | 'team' | 'milestones' | 'tasks' | 'risks' | 'files' | 'reports'>
  ) => {
    if (!checkEditable()) return;
    const code = `PRJ-404-${Math.floor(10 + Math.random() * 89)}`;
    const newProject: Project = {
      ...project,
      id: `prj-${Date.now()}`,
      code,
      team: [{ name: project.manager, role: 'مدیر پروژه' }],
      milestones: [{ id: `ms-${Date.now()}`, title: 'شروع و تجهیز کارگاه', dueDate: project.startDate, completed: true, progress: 100 }],
      tasks: [],
      risks: [],
      files: [],
      reports: [],
    };
    setState((prev) => ({
      ...prev,
      projects: [newProject, ...prev.projects],
      ...appendAuditAndActivity(prev, 'تعریف پروژه جدید', project.title, 'پروژه‌ها'),
    }));
    showToast('success', 'پروژه جدید ایجاد شد', `کد پروژه: ${code}`);
  };

  const addContractNote = (contractId: string, text: string) => {
    if (!checkEditable() || !text.trim()) return;
    setState((prev) => ({
      ...prev,
      contracts: prev.contracts.map((c) =>
        c.id === contractId
          ? {
              ...c,
              notes: [
                { id: `note-${Date.now()}`, author: prev.currentUserName, date: '۱۴۰۴/۰۹/۲۰', text: text.trim() },
                ...c.notes,
              ],
            }
          : c
      ),
    }));
    showToast('success', 'یادداشت حقوقی ثبت شد');
  };

  const advanceContractStage = (contractId: string) => {
    if (!currentRoleDef.canApprove) {
      showToast('error', 'عدم دسترسی', 'برای پیشبرد مرحله تأیید قرارداد دسترسی تأییدکننده لازم است.');
      return;
    }
    setState((prev) => ({
      ...prev,
      contracts: prev.contracts.map((c) => {
        if (c.id !== contractId) return c;
        const nextStep = Math.min(4, c.approvalStep + 1);
        const nextStatus: Contract['reviewStatus'] =
          nextStep === 4 ? 'تأیید نهایی' : nextStep === 3 ? 'منتظر امضای مدیرعامل' : 'در حال بررسی حقوقی';
        return { ...c, approvalStep: nextStep, reviewStatus: nextStatus };
      }),
    }));
    showToast('success', 'مرحله گردش تأیید قرارداد ارتقا یافت');
  };

  const createContract = (
    contract: Omit<Contract, 'id' | 'code' | 'notes' | 'files' | 'isClosed' | 'approvalStep'>
  ) => {
    if (!checkEditable()) return;
    const code = `CTR-1404-${Math.floor(130 + Math.random() * 80)}`;
    const newCtr: Contract = {
      ...contract,
      id: `ctr-${Date.now()}`,
      code,
      approvalStep: 1,
      notes: [],
      files: ['پیش‌نویس-بارگذاری‌شده.pdf'],
      isClosed: false,
    };
    setState((prev) => ({
      ...prev,
      contracts: [newCtr, ...prev.contracts],
      ...appendAuditAndActivity(prev, 'ثبت قرارداد جدید', contract.title, 'معاونت حقوقی'),
    }));
    showToast('success', 'قرارداد جدید ثبت شد');
  };

  const toggleLegalCaseStatus = (caseId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      legalCases: prev.legalCases.map((c) =>
        c.id === caseId ? { ...c, status: c.status === 'باز' ? 'بسته' : 'باز' } : c
      ),
    }));
    showToast('success', 'وضعیت پرونده حقوقی به‌روزرسانی شد');
  };

  const createSupportTicket = (ticket: Omit<SupportTicket, 'id' | 'code' | 'createdAt' | 'status'>) => {
    if (!checkEditable()) return;
    const code = `IT-${Math.floor(910 + Math.random() * 85)}`;
    setState((prev) => ({
      ...prev,
      supportTickets: [
        { ...ticket, id: `tic-${Date.now()}`, code, createdAt: '۱۴۰۴/۰۹/۲۰', status: 'باز' },
        ...prev.supportTickets,
      ],
    }));
    showToast('success', 'درخواست پشتیبانی ثبت شد', `کد تیکت: ${code}`);
  };

  const updateTicketStatus = (ticketId: string, status: SupportTicket['status']) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      supportTickets: prev.supportTickets.map((t) => (t.id === ticketId ? { ...t, status } : t)),
    }));
    showToast('success', `وضعیت تیکت به «${status}» تغییر یافت`);
  };

  const updateTechServiceStatus = (serviceId: string, status: TechService['status']) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      techServices: prev.techServices.map((s) =>
        s.id === serviceId
          ? {
              ...s,
              status,
              latencyMs: status === 'پایدار' ? Math.max(25, Math.min(s.latencyMs, 55)) : s.latencyMs,
            }
          : s
      ),
    }));
    showToast('success', `وضعیت سرویس به «${status}» تغییر یافت`);
  };

  const createOpportunity = (opp: Omit<CommercialOpportunity, 'id' | 'code'>) => {
    if (!checkEditable()) return;
    const code = `OPP-404-${Math.floor(35 + Math.random() * 60)}`;
    setState((prev) => ({
      ...prev,
      opportunities: [{ ...opp, id: `opp-${Date.now()}`, code }, ...prev.opportunities],
      ...appendAuditAndActivity(prev, 'ثبت فرصت تجاری جدید', opp.title, 'معاونت بازرگانی'),
    }));
    showToast('success', 'فرصت تجاری جدید به قیف فروش اضافه شد');
  };

  const updateOpportunityStage = (oppId: string, stage: CommercialOpportunity['stage']) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      opportunities: prev.opportunities.map((o) =>
        o.id === oppId
          ? { ...o, stage, probability: stage === 'برنده شده' ? 100 : o.probability }
          : o
      ),
    }));
    showToast('success', `مرحله فرصت تجاری به «${stage}» تغییر یافت`);
  };

  const createAccountingEntry = (entry: Omit<AccountingEntry, 'id' | 'docNumber'>) => {
    if (!checkEditable()) return;
    const docNumber = `DOC-1404-${Math.floor(3920 + Math.random() * 90)}`;
    setState((prev) => ({
      ...prev,
      accountingEntries: [{ ...entry, id: `acc-${Date.now()}`, docNumber }, ...prev.accountingEntries],
      ...appendAuditAndActivity(prev, 'ثبت سند حسابداری', docNumber, 'حسابداری'),
    }));
    showToast('success', 'سند حسابداری ثبت شد', `شماره سند: ${docNumber}`);
  };

  const markInvoicePaid = (invoiceId: string) => {
    if (!checkEditable()) return;
    setState((prev) => {
      const target = prev.invoices.find((i) => i.id === invoiceId);
      return {
        ...prev,
        invoices: prev.invoices.map((inv) =>
          inv.id === invoiceId ? { ...inv, status: 'پرداخت‌شده' } : inv
        ),
        ...appendAuditAndActivity(prev, 'تسویه فاکتور', target?.number || '', 'معاونت اداری و مالی'),
      };
    });
    showToast('success', 'وضعیت فاکتور به «پرداخت‌شده» تغییر یافت');
  };

  const toggleBankReconciliation = (recId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      bankRec: prev.bankRec.map((b) => (b.id === recId ? { ...b, matched: !b.matched } : b)),
    }));
    showToast('success', 'وضعیت مغایرت بانکی به‌روزرسانی شد');
  };

  const createMeeting = (meeting: Omit<MeetingItem, 'id' | 'code' | 'resolutions'>) => {
    if (!checkEditable()) return;
    const code = `MTG-1404-${Math.floor(92 + Math.random() * 50)}`;
    setState((prev) => ({
      ...prev,
      meetings: [{ ...meeting, id: `mtg-${Date.now()}`, code, resolutions: [] }, ...prev.meetings],
      ...appendAuditAndActivity(prev, 'ثبت جلسه جدید', meeting.title, 'جلسات و مصوبات'),
    }));
    showToast('success', 'جلسه جدید ثبت و در تقویم درج شد');
  };

  const addResolutionToMeeting = (
    meetingId: string,
    resolution: Omit<ResolutionItem, 'id' | 'code' | 'overdue'>
  ) => {
    if (!checkEditable()) return;
    const code = `RES-404-${Math.floor(215 + Math.random() * 80)}`;
    setState((prev) => ({
      ...prev,
      meetings: prev.meetings.map((m) =>
        m.id === meetingId
          ? {
              ...m,
              resolutions: [
                ...m.resolutions,
                { ...resolution, id: `res-${Date.now()}`, code, overdue: false },
              ],
            }
          : m
      ),
      ...appendAuditAndActivity(prev, 'ثبت مصوبه جدید', resolution.title, 'جلسات و مصوبات'),
    }));
    showToast('success', 'مصوبه جدید با موفقیت ثبت شد');
  };

  const updateResolutionProgress = (meetingId: string, resolutionId: string, progress: number) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      meetings: prev.meetings.map((m) =>
        m.id === meetingId
          ? {
              ...m,
              resolutions: m.resolutions.map((r) =>
                r.id === resolutionId
                  ? {
                      ...r,
                      progress,
                      status: progress >= 100 ? 'تکمیل‌شده' : r.overdue ? 'عقب‌افتاده' : 'در حال اجرا',
                      overdue: progress >= 100 ? false : r.overdue,
                    }
                  : r
              ),
            }
          : m
      ),
    }));
    showToast('success', 'پیشرفت مصوبه ذخیره شد');
  };

  const uploadDemoDocument = (
    doc: Omit<DocumentItem, 'id' | 'code' | 'updatedAt' | 'versions' | 'version'>
  ) => {
    if (!checkEditable()) return;
    const code = `DOC-ORG-${Math.floor(100 + Math.random() * 800)}`;
    const newDoc: DocumentItem = {
      ...doc,
      id: `doc-${Date.now()}`,
      code,
      version: '۱.۰',
      updatedAt: '۱۴۰۴/۰۹/۲۰',
      versions: [{ version: '۱.۰', date: '۱۴۰۴/۰۹/۲۰', editor: state.currentUserName, note: 'بارگذاری اولیه سند' }],
    };
    setState((prev) => ({
      ...prev,
      documents: [newDoc, ...prev.documents],
      ...appendAuditAndActivity(prev, 'بارگذاری سند جدید', doc.title, 'اسناد سازمانی'),
    }));
    showToast('success', 'سند با موفقیت در مخزن سازمان ثبت شد');
  };

  const shareDocument = (docId: string, target: string) => {
    if (!checkEditable() || !target.trim()) return;
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === docId && !d.sharedWith.includes(target)
          ? { ...d, sharedWith: [...d.sharedWith, target] }
          : d
      ),
    }));
    showToast('success', `سند با «${target}» به اشتراک گذاشته شد`);
  };

  const createUser = async (user: Omit<UserAccount, 'id' | 'lastLogin'>, password: string) => {
    if (!currentRoleDef.canManageUsers) {
      showToast('error', 'عدم دسترسی', 'فقط مدیرعامل یا مدیر سیستم مجاز به تعریف کاربر جدید است.');
      return false;
    }
    const names = [user.username.toLowerCase(), user.email.toLowerCase()];
    if (password.trim().length < 8 || state.users.some(u =>
      names.includes(u.username.toLowerCase()) || names.includes(u.email.toLowerCase()))) {
      showToast('error', 'نام کاربری یا ایمیل تکراری است یا رمز کمتر از هشت نویسه دارد');
      return false;
    }
    const credential = await makeCredential(password);
    setState((prev) => ({
      ...prev,
      registeredCredentials: {...prev.registeredCredentials, [names[0]]: credential},
      users: [{ ...user, id: `u-${Date.now()}`, lastLogin: 'هنوز وارد نشده' }, ...prev.users],
      ...appendAuditAndActivity(prev, 'ایجاد حساب کاربری جدید', user.name, 'کاربران و دسترسی‌ها'),
    }));
    showToast('success', 'کاربر جدید با موفقیت ایجاد شد');
    return true;
  };

  const toggleUserStatus = (userId: string) => {
    if (!currentRoleDef.canManageUsers) {
      showToast('error', 'عدم دسترسی', 'مجوز تغییر وضعیت کاربران را ندارید.');
      return;
    }
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId ? { ...u, status: u.status === 'فعال' ? 'غیرفعال' : 'فعال' } : u
      ),
    }));
    showToast('success', 'وضعیت کاربر تغییر یافت');
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const updateSettings = (partial: Partial<AppSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...partial } }));
    showToast('success', 'تنظیمات با موفقیت ذخیره شد');
  };

  const resetDemoData = () => {
    const fresh = getDefaultState();
    fresh.isAuthenticated = true;
    fresh.theme = state.theme;
    setState(fresh);
    showToast('info', 'داده‌های آزمایشی به حالت اولیه بازنشانی شد');
  };

  const setupLocalOrganization: AppContextValue['setupLocalOrganization'] = async ({
    organizationName,
    fiscalYear,
    currencyUnit,
    adminName,
    adminUsername,
    adminEmail,
    adminPhone,
    adminPassword,
    deputies: customDeputies,
    clearSampleData,
  }) => {
    const cleanOrg = organizationName.trim();
    const cleanYear = fiscalYear.trim() || '۱۴۰۴';
    const cleanAdminName = adminName.trim();
    const cleanUsername = adminUsername.trim().toLowerCase();
    const cleanEmail = adminEmail.trim().toLowerCase();

    if (!cleanOrg || !cleanAdminName || !cleanUsername || !cleanEmail || !adminPassword) {
      showToast('error', 'اطلاعات ناقص', 'لطفاً تمام فیلدهای ضروری راه‌اندازی سازمان را تکمیل کنید.');
      return false;
    }

    const adminCredential = await makeCredential(adminPassword);
    const adminUser: UserAccount = {
      id: `u-admin-${Date.now()}`,
      name: cleanAdminName,
      username: cleanUsername,
      email: cleanEmail,
      role: 'ceo',
      deputy: 'دفتر مدیرعامل',
      position: 'مدیرعامل و راهبر ارشد',
      status: 'فعال',
      lastLogin: 'هم‌اکنون',
      phone: adminPhone.trim() || '۰۹۱۲۰۰۰۰۰۰۰',
    };

    const nextDeputies: DeputySummary[] = state.deputies.map((base) => {
      const override = customDeputies.find((d) => d.key === base.key);
      const title = override?.title.trim() || base.title;
      const headName = override?.headName.trim() || base.headName;
      if (!clearSampleData) {
        return { ...base, title, headName };
      }
      return {
        ...base,
        title,
        headName,
        health: 100,
        openTasks: 0,
        pendingApprovals: 0,
        activeProjects: 0,
        topAlert: 'آماده ثبت نخستین فعالیت‌ها و پروژه‌های واحد',
        trend: [100, 100, 100, 100, 100, 100],
        trendDelta: 'شروع دوره کاری جدید',
        budgetUtilization: 0,
      };
    });

    setState((prev) => {
      const baseUsers = clearSampleData
        ? [adminUser]
        : [
            adminUser,
            ...prev.users.filter(
              (u) => u.username.toLowerCase() !== cleanUsername && u.email.toLowerCase() !== cleanEmail
            ),
          ];

      const nextCredentials = clearSampleData
        ? { [cleanUsername]: adminCredential }
        : { ...prev.registeredCredentials, [cleanUsername]: adminCredential };

      return {
        ...prev,
        isAuthenticated: true,
        isCustomSetup: true,
        rememberMe: true,
        currentRole: 'ceo',
        currentUserName: cleanAdminName,
        deputies: nextDeputies,
        users: baseUsers,
        registeredCredentials: nextCredentials,
        settings: {
          ...prev.settings,
          organizationName: cleanOrg,
          fiscalYear: cleanYear,
          currencyUnit,
        },
        ...(clearSampleData
          ? {
              deputyTasks: [],
              requests: [],
              projects: [],
              contracts: [],
              legalCases: [],
              realEstate: [],
              guarantees: [],
              supportTickets: [],
              techServices: [],
              techAssets: [],
              opportunities: [],
              clients: [],
              accountingEntries: [],
              invoices: [],
              bankRec: [],
              personnel: [],
              meetings: [],
              documents: [],
              notifications: [
                {
                  id: `n-setup-${Date.now()}`,
                  title: `سامانه برای «${cleanOrg}» راه‌اندازی شد`,
                  detail: 'فضای کاری محلی تمیز است. اکنون می‌توانید پروژه‌ها، قراردادها، پرسنل و همکاران خود را ثبت کنید.',
                  time: 'هم‌اکنون',
                  read: false,
                  severity: 'success',
                  route: '/users',
                },
              ],
              activities: [
                {
                  id: `act-setup-${Date.now()}`,
                  actor: cleanAdminName,
                  action: 'راه‌اندازی محلی فضای کاری سازمان',
                  target: `${cleanOrg} — سال مالی ${cleanYear}`,
                  time: 'هم‌اکنون',
                  deputy: 'تنظیمات سامانه',
                },
              ],
              auditLogs: [
                {
                  id: `aud-setup-${Date.now()}`,
                  user: cleanAdminName,
                  role: 'مدیرعامل',
                  action: `شروع دوره جدید و پاک‌سازی داده‌های نمونه برای ${cleanOrg}`,
                  module: 'تنظیمات سامانه',
                  ip: '127.0.0.1',
                  timestamp: `${cleanYear} — هم‌اکنون`,
                },
              ],
              loginHistory: [
                {
                  id: `lh-setup-${Date.now()}`,
                  user: cleanAdminName,
                  role: 'مدیرعامل',
                  device: 'راه‌اندازی محلی سازمان',
                  ip: '127.0.0.1',
                  time: `${cleanYear} — هم‌اکنون`,
                  status: 'موفق',
                },
              ],
            }
          : {}),
      };
    });

    showToast(
      'success',
      `راه‌اندازی محلی «${cleanOrg}» انجام شد`,
      clearSampleData
        ? 'تمام داده‌های نمونه پاک شد و پنل آماده ثبت اطلاعات واقعی شماست.'
        : 'مشخصات سازمان و مدیر ارشد با موفقیت ذخیره شد.'
    );
    return true;
  };

  const exportBackupJson = (): string => {
    if (Object.values(state.registeredCredentials).some(value => typeof value === 'string')) {
      showToast('info', 'تبدیل رمزهای قدیمی در حال انجام است', 'پس از چند لحظه دوباره پشتیبان بگیرید.');
      return '';
    }
    return JSON.stringify(
      {
        app: 'samanyar',
        version: 1,
        exportedAt: new Date().toISOString(),
        state: { ...state, isAuthenticated: false, registeredCredentials: Object.fromEntries(
          Object.entries(state.registeredCredentials).filter(([, value]) => typeof value !== 'string')
        ) },
      },
      null,
      2
    );
  };

  const importBackupJson = (raw: string): boolean => {
    try {
      const parsed = JSON.parse(raw) as { state?: Partial<PersistedState> } & Partial<PersistedState>;
      const candidate = parsed.state && typeof parsed.state === 'object' ? parsed.state : parsed;
      if (!candidate || !candidate.settings || !Array.isArray(candidate.users)) {
        showToast('error', 'فایل پشتیبان نامعتبر است', 'ساختار فایل JSON با فرمت سامانه سامان‌یار مطابقت ندارد.');
        return false;
      }
      const nextState: PersistedState = {
        ...getDefaultState(),
        ...candidate,
        isAuthenticated: false,
        theme: state.theme,
      };
      setState(nextState);
      showToast(
        'success',
        'پشتیبان با موفقیت بازیابی شد',
        `اطلاعات «${nextState.settings.organizationName}» بارگذاری گردید.`
      );
      return true;
    } catch {
      showToast('error', 'خطا در خواندن فایل', 'فایل انتخاب‌شده JSON معتبر نیست.');
      return false;
    }
  };

  return (
    <AppContext.Provider
      value={{
        ...state,
        sidebarCollapsed,
        setSidebarCollapsed,
        mobileSidebarOpen,
        setMobileSidebarOpen,
        assistantOpen,
        setAssistantOpen: handleSetAssistantOpen,
        assistantInitialPrompt,
        openAssistantWithPrompt,
        helpModalOpen,
        helpModalMode,
        openHelpModal,
        closeHelpModal,
        toasts,
        showToast,
        dismissToast,
        toggleTheme,
        login,
        registerAccount,
        loginDemo,
        setUserPassword,
        logout,
        switchRole,
        currentRoleDef,
        setupLocalOrganization,
        exportBackupJson,
        importBackupJson,
        handleRequestAction,
        createRequest,
        updateProjectStatus,
        moveProjectTask,
        addProjectTask,
        addDeputyTask,
        updateDeputyTaskStatus,
        deleteDeputyTask,
        toggleProjectMilestone,
        createProject,
        addContractNote,
        advanceContractStage,
        createContract,
        toggleLegalCaseStatus,
        createSupportTicket,
        updateTicketStatus,
        updateTechServiceStatus,
        createOpportunity,
        updateOpportunityStage,
        createAccountingEntry,
        markInvoicePaid,
        toggleBankReconciliation,
        createMeeting,
        addResolutionToMeeting,
        updateResolutionProgress,
        uploadDemoDocument,
        shareDocument,
        createUser,
        toggleUserStatus,
        markAllNotificationsRead,
        markNotificationRead,
        updateSettings,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
