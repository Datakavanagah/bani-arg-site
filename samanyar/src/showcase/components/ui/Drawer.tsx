import React from 'react';
import { useOverlay } from './useOverlay';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  widthClass?: string;
}

export const Drawer: React.FC<DrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  widthClass = 'max-w-xl',
}) => {
  const panel = useOverlay(open, onClose);

  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          aria-label={title} className="fixed inset-0 z-[60] print:hidden flex justify-end bg-[#080C18]/55 backdrop-blur-[2px]"
          onClick={onClose}
          ref={panel} tabIndex={-1} role="dialog"
          aria-modal="true"
        >
          <motion.div
            dir="rtl" initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`flex min-w-0 h-full w-full ${widthClass} flex-col border-r border-[#E7EAF2] bg-white shadow-2xl dark:border-[#1D2642] dark:bg-[#0F1526]`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E7EAF2] px-4 sm:px-6 py-4 dark:border-[#1D2642]">
              <div className="min-w-0 flex-1">
                <h3 className="text-base [overflow-wrap:anywhere] font-bold text-[#151A2D] dark:text-slate-100">{title}</h3>
                {subtitle && (
                  <p className="mt-0.5 text-xs text-[#667085] dark:text-slate-400">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن پنل"
                className="shrink-0 rounded-xl p-2.5 sm:p-2 text-[#667085] transition-colors hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:text-slate-400 dark:hover:bg-[#1A213A] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-wrap:anywhere] px-4 sm:px-6 py-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(content, document.body);
};
