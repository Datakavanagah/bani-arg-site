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
  registeredCredentials: Record<string, string>;
  settings: AppSettings;
}

const STORAGE_KEY = 'samanyar_showcase_v1';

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
    if (!raw) return { ...getDefaultState(), isAuthenticated: location.pathname !== '/demo/login' };
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return { ...getDefaultState(), ...parsed };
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
  login: (username: string, password: string, remember: boolean) => boolean;
  registerAccount: (payload: {
    fullName: string;
    username: string;
    email: string;
    phone: string;
    deputy: string;
    position: string;
    role: UserRole;
    password: string;
  }) => boolean;
  loginAsDemoCEO: () => void;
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
  }) => boolean;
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
  addContractFile: (contractId: string, fileName: string) => void;
  removeContractFile: (contractId: string, fileName: string) => void;
  extendContract: (contractId: string, days: number, newEndDate?: string) => void;
  returnContractForRevision: (contractId: string, reason: string) => void;
  toggleContractClosed: (contractId: string) => void;
  deleteContract: (contractId: string) => void;
  createLegalCase: (payload: Omit<LegalCase, 'id' | 'code'>) => void;
  toggleLegalCaseStatus: (caseId: string) => void;
  deleteLegalCase: (caseId: string) => void;
  createRealEstate: (payload: Omit<RealEstateItem, 'id' | 'code'>) => void;
  deleteRealEstate: (id: string) => void;
  createGuarantee: (payload: Omit<GuaranteeItem, 'id' | 'code'>) => void;
  updateGuaranteeStatus: (id: string, status: GuaranteeItem['status']) => void;
  deleteGuarantee: (id: string) => void;
  createSupportTicket: (ticket: Omit<SupportTicket, 'id' | 'code' | 'createdAt' | 'status'>) => void;
  updateTicketStatus: (ticketId: string, status: SupportTicket['status']) => void;
  deleteSupportTicket: (ticketId: string) => void;
  createTechService: (payload: Omit<TechService, 'id'>) => void;
  updateTechServiceStatus: (serviceId: string, status: TechService['status']) => void;
  deleteTechService: (serviceId: string) => void;
  createTechAsset: (payload: Omit<TechAsset, 'id' | 'code'>) => void;
  deleteTechAsset: (assetId: string) => void;
  createOpportunity: (opp: Omit<CommercialOpportunity, 'id' | 'code'>) => void;
  updateOpportunityStage: (oppId: string, stage: CommercialOpportunity['stage']) => void;
  deleteOpportunity: (oppId: string) => void;
  createClient: (client: Omit<ClientCompany, 'id'>) => void;
  deleteClient: (clientId: string) => void;
  createAccountingEntry: (entry: Omit<AccountingEntry, 'id' | 'docNumber'>) => void;
  deleteAccountingEntry: (entryId: string) => void;
  createInvoice: (invoice: Omit<InvoiceItem, 'id' | 'number'>) => void;
  markInvoicePaid: (invoiceId: string) => void;
  deleteInvoice: (invoiceId: string) => void;
  createBankRec: (rec: Omit<BankReconciliationItem, 'id' | 'matched'>) => void;
  toggleBankReconciliation: (recId: string) => void;
  deleteBankRec: (recId: string) => void;
  createPersonnel: (person: Omit<PersonnelItem, 'id' | 'code'>) => void;
  togglePersonnelStatus: (personId: string) => void;
  deletePersonnel: (personId: string) => void;
  deleteProject: (projectId: string) => void;
  createMeeting: (meeting: Omit<MeetingItem, 'id' | 'code' | 'resolutions'>) => void;
  updateMeetingStatus: (meetingId: string, status: MeetingItem['status']) => void;
  deleteMeeting: (meetingId: string) => void;
  addResolutionToMeeting: (meetingId: string, resolution: Omit<ResolutionItem, 'id' | 'code' | 'overdue'>) => void;
  updateResolutionProgress: (meetingId: string, resolutionId: string, progress: number) => void;
  uploadDemoDocument: (doc: Omit<DocumentItem, 'id' | 'code' | 'updatedAt' | 'versions' | 'version'>) => void;
  shareDocument: (docId: string, target: string) => void;
  deleteDocument: (docId: string) => void;
  createUser: (user: Omit<UserAccount, 'id' | 'lastLogin'>) => void;
  toggleUserStatus: (userId: string) => void;
  deleteUser: (userId: string) => void;
  updateCurrentUserProfile: (payload: {
    name: string;
    email: string;
    phone: string;
    position: string;
    currentPassword?: string;
    newPassword?: string;
  }) => { ok: boolean; error?: string };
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  }, [state.theme]);

  useEffect(() => {
    document.documentElement.dataset.accent = state.settings.accentTheme || 'indigo';
  }, [state.settings.accentTheme]);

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

  const login = (username: string, password: string, remember: boolean): boolean => {
    const cleanUser = username.trim();
    if (!cleanUser || !password.trim()) {
      showToast('error', 'خطای ورود', 'لطفاً نام کاربری و رمز عبور را وارد نمایید.');
      return false;
    }
    const lowerUser = cleanUser.toLowerCase();
    const matchedUser = state.users.find(
      (u) => u.username.toLowerCase() === lowerUser || u.email.toLowerCase() === lowerUser
    );

    if (matchedUser && matchedUser.status === 'غیرفعال') {
      showToast('error', 'حساب غیرفعال است', 'دسترسی این حساب کاربری مسدود شده است. با مدیر سیستم تماس بگیرید.');
      return false;
    }

    const customPassword = matchedUser
      ? state.registeredCredentials[matchedUser.username.toLowerCase()]
      : undefined;
    if (customPassword !== undefined && customPassword !== password) {
      showToast('error', 'رمز عبور نادرست است', 'لطفاً رمز عبور ثبت‌شده برای این حساب را وارد کنید.');
      return false;
    }

    const activeRole = matchedUser ? matchedUser.role : 'ceo';
    const activeName = matchedUser ? matchedUser.name : 'مهندس بهرام پوریا';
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
          device: 'مرورگر وب · ورود استاندارد',
          ip: '192.168.10.12',
          time: '۱۴۰۴/۰۹/۲۰ — هم‌اکنون',
          status: 'موفق',
        },
        ...prev.loginHistory.slice(0, 19),
      ],
    }));
    showToast('success', 'ورود موفق به سامانه سامان‌یار', `${activeName} عزیز، خوش آمدید.`);
    return true;
  };

  const registerAccount: AppContextValue['registerAccount'] = ({
    fullName,
    username,
    email,
    phone,
    deputy,
    position,
    role,
    password,
  }) => {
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
        [cleanUsername]: password,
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

  const loginAsDemoCEO = () => {
    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      currentRole: 'ceo',
      currentUserName: 'مهندس بهرام پوریا',
    }));
    showToast('success', 'ورود آزمایشی با نقش مدیرعامل انجام شد');
  };

  const logout = () => {
    setState((prev) => ({ ...prev, isAuthenticated: false }));
    showToast('info', 'خروج از حساب کاربری انجام شد');
  };

  const switchRole = (role: UserRole) => {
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
      files: [],
      isClosed: false,
    };
    setState((prev) => ({
      ...prev,
      contracts: [newCtr, ...prev.contracts],
      ...appendAuditAndActivity(prev, 'ثبت قرارداد جدید', contract.title, 'معاونت حقوقی'),
    }));
    showToast('success', 'قرارداد جدید ثبت شد');
  };

  const addContractFile = (contractId: string, fileName: string) => {
    if (!checkEditable() || !fileName.trim()) return;
    const clean = fileName.trim();
    setState((prev) => ({
      ...prev,
      contracts: prev.contracts.map((c) =>
        c.id === contractId && !c.files.includes(clean)
          ? { ...c, files: [...c.files, clean] }
          : c
      ),
    }));
    showToast('success', 'فایل به قرارداد پیوست شد', clean);
  };

  const removeContractFile = (contractId: string, fileName: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      contracts: prev.contracts.map((c) =>
        c.id === contractId
          ? { ...c, files: c.files.filter((f) => f !== fileName) }
          : c
      ),
    }));
    showToast('info', 'پیوست حذف شد', fileName);
  };

  const extendContract = (contractId: string, days: number, newEndDate?: string) => {
    if (!checkEditable()) return;
    setState((prev) => {
      const target = prev.contracts.find((c) => c.id === contractId);
      return {
        ...prev,
        contracts: prev.contracts.map((c) =>
          c.id === contractId
            ? {
                ...c,
                expiryDaysLeft: c.expiryDaysLeft + days,
                endDate: newEndDate?.trim() || c.endDate,
                notes: [
                  {
                    id: `note-${Date.now()}`,
                    author: prev.currentUserName,
                    date: '۱۴۰۴/۰۹/۲۰',
                    text: `مهلت قرارداد به مدت ${days} روز تمدید شد.`,
                  },
                  ...c.notes,
                ],
              }
            : c
        ),
        ...appendAuditAndActivity(prev, `تمدید مهلت قرارداد (${days} روز)`, target?.code || '', 'معاونت حقوقی'),
      };
    });
    showToast('success', `مهلت قرارداد به مدت ${days} روز تمدید شد`);
  };

  const returnContractForRevision = (contractId: string, reason: string) => {
    if (!checkEditable()) return;
    const noteText = reason.trim() || 'ارجاع جهت اصلاح بندهای قراردادی';
    setState((prev) => {
      const target = prev.contracts.find((c) => c.id === contractId);
      return {
        ...prev,
        contracts: prev.contracts.map((c) =>
          c.id === contractId
            ? {
                ...c,
                reviewStatus: 'نیازمند اصلاح',
                approvalStep: Math.max(1, c.approvalStep - 1),
                notes: [
                  {
                    id: `note-${Date.now()}`,
                    author: prev.currentUserName,
                    date: '۱۴۰۴/۰۹/۲۰',
                    text: `ارجاع برای اصلاح: ${noteText}`,
                  },
                  ...c.notes,
                ],
              }
            : c
        ),
        ...appendAuditAndActivity(prev, 'ارجاع قرارداد برای اصلاح', target?.code || '', 'معاونت حقوقی'),
      };
    });
    showToast('info', 'قرارداد جهت اصلاح ارجاع شد');
  };

  const toggleContractClosed = (contractId: string) => {
    if (!checkEditable()) return;
    setState((prev) => {
      const target = prev.contracts.find((c) => c.id === contractId);
      const nextClosed = target ? !target.isClosed : true;
      return {
        ...prev,
        contracts: prev.contracts.map((c) =>
          c.id === contractId ? { ...c, isClosed: nextClosed } : c
        ),
        ...appendAuditAndActivity(
          prev,
          nextClosed ? 'خاتمه و بایگانی قرارداد' : 'بازگشایی قرارداد',
          target?.code || '',
          'معاونت حقوقی'
        ),
      };
    });
    showToast('success', 'وضعیت خاتمه قرارداد به‌روزرسانی شد');
  };

  const deleteContract = (contractId: string) => {
    if (!checkEditable()) return;
    setState((prev) => {
      const target = prev.contracts.find((c) => c.id === contractId);
      return {
        ...prev,
        contracts: prev.contracts.filter((c) => c.id !== contractId),
        ...appendAuditAndActivity(prev, 'حذف قرارداد', target?.code || '', 'معاونت حقوقی'),
      };
    });
    showToast('info', 'قرارداد حذف شد');
  };

  const createLegalCase = (payload: Omit<LegalCase, 'id' | 'code'>) => {
    if (!checkEditable()) return;
    const code = `LEG-1404-${Math.floor(40 + Math.random() * 59)}`;
    const newCase: LegalCase = { ...payload, id: `leg-${Date.now()}`, code };
    setState((prev) => ({
      ...prev,
      legalCases: [newCase, ...prev.legalCases],
      ...appendAuditAndActivity(prev, 'ثبت پرونده حقوقی جدید', payload.title, 'معاونت حقوقی'),
    }));
    showToast('success', 'پرونده حقوقی جدید ثبت شد', `کد: ${code}`);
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

  const deleteLegalCase = (caseId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      legalCases: prev.legalCases.filter((c) => c.id !== caseId),
    }));
    showToast('info', 'پرونده حقوقی حذف شد');
  };

  const createRealEstate = (payload: Omit<RealEstateItem, 'id' | 'code'>) => {
    if (!checkEditable()) return;
    const code = `EST-${Math.floor(105 + Math.random() * 890)}`;
    setState((prev) => ({
      ...prev,
      realEstate: [{ ...payload, id: `re-${Date.now()}`, code }, ...prev.realEstate],
      ...appendAuditAndActivity(prev, 'ثبت ملک جدید', payload.title, 'امور املاک'),
    }));
    showToast('success', 'ملک جدید در سامانه ثبت شد');
  };

  const deleteRealEstate = (id: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      realEstate: prev.realEstate.filter((r) => r.id !== id),
    }));
    showToast('info', 'ملک حذف شد');
  };

  const createGuarantee = (payload: Omit<GuaranteeItem, 'id' | 'code'>) => {
    if (!checkEditable()) return;
    const code = `BG-${Math.floor(40410 + Math.random() * 900)}`;
    setState((prev) => ({
      ...prev,
      guarantees: [{ ...payload, id: `gr-${Date.now()}`, code }, ...prev.guarantees],
      ...appendAuditAndActivity(prev, 'ثبت ضمانت‌نامه بانکی', payload.title, 'تضامین'),
    }));
    showToast('success', 'ضمانت‌نامه جدید ثبت شد');
  };

  const updateGuaranteeStatus = (id: string, status: GuaranteeItem['status']) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      guarantees: prev.guarantees.map((g) => (g.id === id ? { ...g, status } : g)),
    }));
    showToast('success', `وضعیت ضمانت‌نامه به «${status}» تغییر یافت`);
  };

  const deleteGuarantee = (id: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      guarantees: prev.guarantees.filter((g) => g.id !== id),
    }));
    showToast('info', 'ضمانت‌نامه حذف شد');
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

  const deleteSupportTicket = (ticketId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      supportTickets: prev.supportTickets.filter((t) => t.id !== ticketId),
    }));
    showToast('info', 'تیکت پشتیبانی حذف شد');
  };

  const createTechService = (payload: Omit<TechService, 'id'>) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      techServices: [{ ...payload, id: `srv-${Date.now()}` }, ...prev.techServices],
      ...appendAuditAndActivity(prev, 'ثبت سرویس فناوری جدید', payload.name, 'معاونت فناوری'),
    }));
    showToast('success', 'سرویس جدید به پایش فناوری افزوده شد');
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

  const deleteTechService = (serviceId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      techServices: prev.techServices.filter((s) => s.id !== serviceId),
    }));
    showToast('info', 'سرویس حذف شد');
  };

  const createTechAsset = (payload: Omit<TechAsset, 'id' | 'code'>) => {
    if (!checkEditable()) return;
    const code = `IT-AST-${Math.floor(200 + Math.random() * 790)}`;
    setState((prev) => ({
      ...prev,
      techAssets: [{ ...payload, id: `ast-${Date.now()}`, code }, ...prev.techAssets],
      ...appendAuditAndActivity(prev, 'ثبت دارایی فناوری', payload.name, 'معاونت فناوری'),
    }));
    showToast('success', 'تجهیز فناوری اطلاعات ثبت شد');
  };

  const deleteTechAsset = (assetId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      techAssets: prev.techAssets.filter((a) => a.id !== assetId),
    }));
    showToast('info', 'تجهیز فناوری حذف شد');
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

  const deleteOpportunity = (oppId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      opportunities: prev.opportunities.filter((o) => o.id !== oppId),
    }));
    showToast('info', 'فرصت تجاری حذف شد');
  };

  const createClient = (client: Omit<ClientCompany, 'id'>) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      clients: [{ ...client, id: `cli-${Date.now()}` }, ...prev.clients],
      ...appendAuditAndActivity(prev, 'ثبت مشتری جدید', client.name, 'معاونت بازرگانی'),
    }));
    showToast('success', 'شرکت مشتری با موفقیت ثبت شد');
  };

  const deleteClient = (clientId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => c.id !== clientId),
    }));
    showToast('info', 'مشتری حذف شد');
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

  const deleteAccountingEntry = (entryId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      accountingEntries: prev.accountingEntries.filter((e) => e.id !== entryId),
    }));
    showToast('info', 'سند حسابداری حذف شد');
  };

  const createInvoice = (invoice: Omit<InvoiceItem, 'id' | 'number'>) => {
    if (!checkEditable()) return;
    const number = `INV-1404-${Math.floor(500 + Math.random() * 490)}`;
    setState((prev) => ({
      ...prev,
      invoices: [{ ...invoice, id: `inv-${Date.now()}`, number }, ...prev.invoices],
      ...appendAuditAndActivity(prev, 'ثبت فاکتور جدید', `${number} (${invoice.party})`, 'معاونت اداری و مالی'),
    }));
    showToast('success', 'فاکتور جدید ثبت شد', `شماره: ${number}`);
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

  const deleteInvoice = (invoiceId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.filter((inv) => inv.id !== invoiceId),
    }));
    showToast('info', 'فاکتور حذف شد');
  };

  const createBankRec = (rec: Omit<BankReconciliationItem, 'id' | 'matched'>) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      bankRec: [{ ...rec, id: `br-${Date.now()}`, matched: false }, ...prev.bankRec],
      ...appendAuditAndActivity(prev, 'ثبت تراکنش بانکی', rec.reference, 'خزانه‌داری'),
    }));
    showToast('success', 'تراکنش بانکی ثبت شد');
  };

  const toggleBankReconciliation = (recId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      bankRec: prev.bankRec.map((b) => (b.id === recId ? { ...b, matched: !b.matched } : b)),
    }));
    showToast('success', 'وضعیت مغایرت بانکی به‌روزرسانی شد');
  };

  const deleteBankRec = (recId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      bankRec: prev.bankRec.filter((b) => b.id !== recId),
    }));
    showToast('info', 'تراکنش بانکی حذف شد');
  };

  const createPersonnel = (person: Omit<PersonnelItem, 'id' | 'code'>) => {
    if (!checkEditable()) return;
    const code = `EMP-${Math.floor(1100 + Math.random() * 890)}`;
    setState((prev) => ({
      ...prev,
      personnel: [{ ...person, id: `per-${Date.now()}`, code }, ...prev.personnel],
      ...appendAuditAndActivity(prev, 'ثبت پرسنل جدید', person.fullName, 'منابع انسانی'),
    }));
    showToast('success', 'پرسنل جدید ثبت شد', `کد پرسنلی: ${code}`);
  };

  const togglePersonnelStatus = (personId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      personnel: prev.personnel.map((p) =>
        p.id === personId ? { ...p, status: p.status === 'شاغل' ? 'مرخصی' : 'شاغل' } : p
      ),
    }));
    showToast('success', 'وضعیت پرسنل به‌روزرسانی شد');
  };

  const deletePersonnel = (personId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      personnel: prev.personnel.filter((p) => p.id !== personId),
    }));
    showToast('info', 'رکورد پرسنلی حذف شد');
  };

  const deleteProject = (projectId: string) => {
    if (!checkEditable()) return;
    setState((prev) => {
      const target = prev.projects.find((p) => p.id === projectId);
      return {
        ...prev,
        projects: prev.projects.filter((p) => p.id !== projectId),
        ...appendAuditAndActivity(prev, 'حذف پروژه', target?.title || '', 'پروژه‌ها'),
      };
    });
    showToast('info', 'پروژه حذف شد');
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

  const updateMeetingStatus = (meetingId: string, status: MeetingItem['status']) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      meetings: prev.meetings.map((m) => (m.id === meetingId ? { ...m, status } : m)),
      ...appendAuditAndActivity(prev, `تغییر وضعیت جلسه به ${status}`, meetingId, 'جلسات و مصوبات'),
    }));
    showToast('success', `وضعیت جلسه به «${status}» تغییر یافت`);
  };

  const deleteMeeting = (meetingId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      meetings: prev.meetings.filter((m) => m.id !== meetingId),
    }));
    showToast('info', 'جلسه حذف شد');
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

  const deleteDocument = (docId: string) => {
    if (!checkEditable()) return;
    setState((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== docId),
    }));
    showToast('info', 'سند از مخزن حذف شد');
  };

  const createUser = (user: Omit<UserAccount, 'id' | 'lastLogin'>) => {
    if (!currentRoleDef.canManageUsers) {
      showToast('error', 'عدم دسترسی', 'فقط مدیرعامل یا مدیر سیستم مجاز به تعریف کاربر جدید است.');
      return;
    }
    setState((prev) => ({
      ...prev,
      users: [{ ...user, id: `u-${Date.now()}`, lastLogin: 'هنوز وارد نشده' }, ...prev.users],
      ...appendAuditAndActivity(prev, 'ایجاد حساب کاربری جدید', user.name, 'کاربران و دسترسی‌ها'),
    }));
    showToast('success', 'کاربر جدید با موفقیت ایجاد شد');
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

  const deleteUser = (userId: string) => {
    if (!currentRoleDef.canManageUsers) {
      showToast('error', 'عدم دسترسی', 'مجوز حذف کاربر را ندارید.');
      return;
    }
    const target = state.users.find((u) => u.id === userId);
    if (target && target.name === state.currentUserName) {
      showToast('error', 'عملیات مجاز نیست', 'نمی‌توانید حساب کاربری فعال خود را حذف کنید.');
      return;
    }
    setState((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== userId),
      ...appendAuditAndActivity(prev, 'حذف کاربر', target?.name || '', 'کاربران و دسترسی‌ها'),
    }));
    showToast('info', 'حساب کاربری حذف شد');
  };

  const updateCurrentUserProfile: AppContextValue['updateCurrentUserProfile'] = ({
    name,
    email,
    phone,
    position,
    currentPassword,
    newPassword,
  }) => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const cleanPosition = position.trim();

    if (!cleanName || !cleanEmail) {
      return { ok: false, error: 'نام کامل و ایمیل سازمانی الزامی است.' };
    }

    const activeUser =
      state.users.find((u) => u.name === state.currentUserName) ||
      state.users.find((u) => u.role === state.currentRole);

    if (!activeUser) {
      return { ok: false, error: 'پروفایل فعال در فهرست کاربران یافت نشد.' };
    }

    const usernameKey = activeUser.username.toLowerCase();
    const storedPassword = state.registeredCredentials[usernameKey];

    if (newPassword && newPassword.trim()) {
      if (newPassword.trim().length < 6) {
        return { ok: false, error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' };
      }
      if (storedPassword !== undefined && storedPassword !== currentPassword) {
        return { ok: false, error: 'رمز عبور فعلی نادرست است.' };
      }
    }

    const emailTakenByOther = state.users.some(
      (u) => u.id !== activeUser.id && u.email.toLowerCase() === cleanEmail
    );
    if (emailTakenByOther) {
      return { ok: false, error: 'این ایمیل قبلاً برای کاربر دیگری ثبت شده است.' };
    }

    setState((prev) => ({
      ...prev,
      currentUserName: cleanName,
      users: prev.users.map((u) =>
        u.id === activeUser.id
          ? {
              ...u,
              name: cleanName,
              email: cleanEmail,
              phone: cleanPhone || u.phone,
              position: cleanPosition || u.position,
            }
          : u
      ),
      registeredCredentials:
        newPassword && newPassword.trim()
          ? { ...prev.registeredCredentials, [usernameKey]: newPassword.trim() }
          : prev.registeredCredentials,
      ...appendAuditAndActivity(prev, 'به‌روزرسانی پروفایل شخصی', cleanName, 'پروفایل کاربری'),
    }));

    showToast(
      'success',
      'پروفایل با موفقیت ذخیره شد',
      newPassword && newPassword.trim() ? 'رمز عبور جدید نیز فعال گردید.' : undefined
    );
    return { ok: true };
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

  const setupLocalOrganization: AppContextValue['setupLocalOrganization'] = ({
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
        ? { [cleanUsername]: adminPassword }
        : { ...prev.registeredCredentials, [cleanUsername]: adminPassword };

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
    return JSON.stringify(
      {
        app: 'samanyar',
        version: 1,
        exportedAt: new Date().toISOString(),
        state,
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
        isAuthenticated: true,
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
        loginAsDemoCEO,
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
        addContractFile,
        removeContractFile,
        extendContract,
        returnContractForRevision,
        toggleContractClosed,
        deleteContract,
        createLegalCase,
        toggleLegalCaseStatus,
        deleteLegalCase,
        createRealEstate,
        deleteRealEstate,
        createGuarantee,
        updateGuaranteeStatus,
        deleteGuarantee,
        createSupportTicket,
        updateTicketStatus,
        deleteSupportTicket,
        createTechService,
        updateTechServiceStatus,
        deleteTechService,
        createTechAsset,
        deleteTechAsset,
        createOpportunity,
        updateOpportunityStage,
        deleteOpportunity,
        createClient,
        deleteClient,
        createAccountingEntry,
        deleteAccountingEntry,
        createInvoice,
        markInvoicePaid,
        deleteInvoice,
        createBankRec,
        toggleBankReconciliation,
        deleteBankRec,
        createPersonnel,
        togglePersonnelStatus,
        deletePersonnel,
        deleteProject,
        createMeeting,
        updateMeetingStatus,
        deleteMeeting,
        addResolutionToMeeting,
        updateResolutionProgress,
        uploadDemoDocument,
        shareDocument,
        deleteDocument,
        createUser,
        toggleUserStatus,
        deleteUser,
        updateCurrentUserProfile,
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
