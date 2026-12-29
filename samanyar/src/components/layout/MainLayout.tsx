import React from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { SmartAssistantDrawer } from '../assistant/SmartAssistantDrawer';
import { ContextualHelpModal } from '../guide/ContextualHelpModal';
import { useApp } from '../../context/AppContext';

export const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const { helpModalOpen, helpModalMode, closeHelpModal } = useApp();

  return (
    <div className="flex min-h-screen bg-[#F5F7FB] text-[#151A2D] dark:bg-[#080C18] dark:text-slate-100">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 p-4 sm:p-6 lg:p-7">
          <div key={location.pathname} className="mx-auto max-w-[1440px] animate-page-enter">
            {children}
          </div>
        </main>
      </div>
      <SmartAssistantDrawer />
      <ContextualHelpModal
        open={helpModalOpen}
        onClose={closeHelpModal}
        initialMode={helpModalMode}
      />
    </div>
  );
};
