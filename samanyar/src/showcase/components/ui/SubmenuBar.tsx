import React from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'motion/react';

interface SubmenuBarProps {
  basePath: string;
  activeSection: string;
  items: { id: string; label: string }[];
}

export const SubmenuBar: React.FC<SubmenuBarProps> = ({
  basePath,
  activeSection,
  items,
}) => {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[#E7EAF2] bg-white/95 p-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] backdrop-blur-sm dark:border-[#1D2642] dark:bg-[#0F1526]/95">
      <div className="flex items-center gap-1 min-w-max">
        {items.map((sub) => {
          const isCurrent = activeSection === sub.id;
          return (
            <NavLink
              key={sub.id}
              to={`${basePath}/${sub.id}`}
              className={`relative rounded-xl px-3.5 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap ${
                isCurrent
                  ? 'text-white font-semibold'
                  : 'text-[#667085] hover:bg-[#F5F7FB] hover:text-[#151A2D] dark:text-slate-400 dark:hover:bg-[#171E38] dark:hover:text-white'
              }`}
            >
              {isCurrent && (
                <motion.span
                  layoutId={`submenu-pill-${basePath}`}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-[#0B1020] shadow-sm dark:bg-[var(--accent-primary)]"
                />
              )}
              <span className="relative z-10">{sub.label}</span>
            </NavLink>
          );
        })}
      </div>
    </div>
  );
};
