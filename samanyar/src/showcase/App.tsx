import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { MainLayout } from './components/layout/MainLayout';
import { ToastContainer } from './components/ui/ToastContainer';
import { Card } from './components/ui/Card';
import { SIDEBAR_NAVIGATION } from './data/navigation';
import { LoginPage } from './pages/LoginPage';
import { CEODashboardPage } from './pages/CEODashboardPage';
import { TechnicalDeputyPage } from './pages/deputies/TechnicalDeputyPage';
import { LegalDeputyPage } from './pages/deputies/LegalDeputyPage';
import { TechnologyDeputyPage } from './pages/deputies/TechnologyDeputyPage';
import { CommercialDeputyPage } from './pages/deputies/CommercialDeputyPage';
import { FinanceDeputyPage } from './pages/deputies/FinanceDeputyPage';
import { InboxPage } from './pages/InboxPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { MeetingsPage } from './pages/MeetingsPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';
import { SettingsPage } from './pages/SettingsPage';
import { GuidePage } from './pages/GuidePage';
import { ProfilePage } from './pages/ProfilePage';

const getHomePathForRole = (allowedSections: string[]): string => {
  if (allowedSections.includes('ceo')) return '/ceo';
  const firstMatch = SIDEBAR_NAVIGATION.find((item) => allowedSections.includes(item.id));
  if (firstMatch) return firstMatch.subItems?.[0]?.path || firstMatch.path;
  return '/guide';
};

const ProtectedRoute: React.FC<{ sectionId?: string; children: React.ReactNode }> = ({
  sectionId,
  children,
}) => {
  const { isAuthenticated, currentRoleDef, switchRole } = useApp();
  const navigate = useNavigate();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (sectionId && !currentRoleDef.allowedSections.includes(sectionId)) {
    const fallbackPath = getHomePathForRole(currentRoleDef.allowedSections);
    return (
      <MainLayout>
        <Card className="mx-auto my-10 max-w-lg text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F26B6B]/12 text-[#D64545] dark:text-[#F26B6B]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-base font-extrabold text-[#151A2D] dark:text-white">
            دسترسی به این بخش برای نقش «{currentRoleDef.title}» فعال نیست
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#667085] dark:text-slate-400">
            بر اساس ماتریس دسترسی سامانه سامان‌یار، نقش فعلی شما مجوز مشاهده این صفحه را ندارد. می‌توانید به بخش‌های مجاز نقش خود بروید یا برای تست کامل به نقش مدیرعامل برگردید.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(fallbackPath)}
              className="rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              رفتن به صفحه مجاز من
            </button>
            <button
              type="button"
              onClick={() => switchRole('ceo')}
              className="rounded-xl border border-[#E7EAF2] px-4 py-2.5 text-xs font-semibold text-[#151A2D] hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:text-slate-200 dark:hover:bg-[#171F38]"
            >
              بازگشت به نقش مدیرعامل
            </button>
          </div>
        </Card>
      </MainLayout>
    );
  }

  return <MainLayout>{children}</MainLayout>;
};

const AppRoutes: React.FC = () => {
  const { isAuthenticated, currentRoleDef } = useApp();
  const homePath = getHomePathForRole(currentRoleDef.allowedSections);

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to={homePath} replace /> : <LoginPage />}
      />
      <Route
        path="/ceo"
        element={
          <ProtectedRoute sectionId="ceo">
            <CEODashboardPage />
          </ProtectedRoute>
        }
      />

      {/* Five Deputies */}
      <Route
        path="/deputies/technical"
        element={<Navigate to="/deputies/technical/dashboard" replace />}
      />
      <Route
        path="/deputies/technical/:section"
        element={
          <ProtectedRoute sectionId="technical">
            <TechnicalDeputyPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/deputies/legal"
        element={<Navigate to="/deputies/legal/dashboard" replace />}
      />
      <Route
        path="/deputies/legal/:section"
        element={
          <ProtectedRoute sectionId="legal">
            <LegalDeputyPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/deputies/technology"
        element={<Navigate to="/deputies/technology/dashboard" replace />}
      />
      <Route
        path="/deputies/technology/:section"
        element={
          <ProtectedRoute sectionId="technology">
            <TechnologyDeputyPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/deputies/commercial"
        element={<Navigate to="/deputies/commercial/dashboard" replace />}
      />
      <Route
        path="/deputies/commercial/:section"
        element={
          <ProtectedRoute sectionId="commercial">
            <CommercialDeputyPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/deputies/finance"
        element={<Navigate to="/deputies/finance/dashboard" replace />}
      />
      <Route
        path="/deputies/finance/:section"
        element={
          <ProtectedRoute sectionId="finance">
            <FinanceDeputyPage />
          </ProtectedRoute>
        }
      />

      {/* General Organizational Tools */}
      <Route
        path="/inbox"
        element={
          <ProtectedRoute sectionId="inbox">
            <InboxPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/projects"
        element={
          <ProtectedRoute sectionId="projects">
            <ProjectsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/projects/:id"
        element={
          <ProtectedRoute sectionId="projects">
            <ProjectDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/meetings"
        element={
          <ProtectedRoute sectionId="meetings">
            <MeetingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents"
        element={
          <ProtectedRoute sectionId="documents">
            <DocumentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedRoute sectionId="reports">
            <ReportsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/users"
        element={
          <ProtectedRoute sectionId="users">
            <UsersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute sectionId="settings">
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/guide"
        element={
          <ProtectedRoute>
            <GuidePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="*"
        element={<Navigate to={isAuthenticated ? homePath : '/login'} replace />}
      />
    </Routes>
  );
};

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter basename="/demo">
        <AppRoutes />
        <ToastContainer />
      </BrowserRouter>
    </AppProvider>
  );
}
