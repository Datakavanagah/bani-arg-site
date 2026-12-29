import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  FileDown,
  HelpCircle,
  Lightbulb,
  Sparkles,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { getPageGuide, TOUR_STEPS } from '../../data/pageGuides';
import { toPersianDigits } from '../../utils/format';

interface ContextualHelpModalProps {
  open: boolean;
  onClose: () => void;
  allowedPaths?:string[];
  initialMode?: 'page' | 'tour';
}

export const ContextualHelpModal: React.FC<ContextualHelpModalProps> = ({
  open,
  onClose,
  allowedPaths,
  initialMode = 'page',
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'page' | 'tour'>(initialMode);
  const [tourIdx, setTourIdx] = useState(0);

  React.useEffect(() => {
    if (open) {
      setMode(initialMode);
      setTourIdx(0);
    }
  }, [open, initialMode]);

  const guide = getPageGuide(location.pathname);
  const currentTour = TOUR_STEPS[tourIdx];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'page' ? `راهنمای این بخش: ${guide.title}` : 'تور آشنایی ۵ مرحله‌ای با سامان‌یار'}
      subtitle={
        mode === 'page'
          ? 'راهنمای سریع و کاربردی برای انجام کارها در صفحه‌ای که اکنون باز است'
          : 'یادگیری سریع ساختار کل سامانه در کمتر از یک دقیقه'
      }
      maxWidth="lg"
    >
      <div className="space-y-5">
        {/* Mode Switcher */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-1 dark:border-[#1D2642] dark:bg-[#080C18]">
          <button
            type="button"
            onClick={() => setMode('page')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
              mode === 'page'
                ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>راهنمای همین صفحه</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('tour')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
              mode === 'tour'
                ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>تور آشنایی کل نرم‌افزار (۵ گام)</span>
          </button>
        </div>

        {mode === 'page' ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#6366F1]/25 bg-[#6366F1]/6 p-4 dark:bg-[#6366F1]/10">
              <div className="flex items-center gap-1.5 text-xs font-bold brand-text">
                <Sparkles className="h-4 w-4" />
                <span>هدف این صفحه چیست؟</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#151A2D] dark:text-slate-200">
                {guide.purpose}
              </p>
            </div>

            <div>
              <div className="mb-2.5 text-xs font-bold text-[#151A2D] dark:text-white">
                کارهایی که همین الان می‌توانید اینجا انجام دهید:
              </div>
              <div className="space-y-2">
                {guide.steps.map((step, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 rounded-xl border border-[#E7EAF2] bg-white p-3 text-xs leading-relaxed text-[#151A2D] dark:border-[#1D2642] dark:bg-[#080C18] dark:text-slate-200"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--accent-primary)] text-[11px] font-bold text-white tabular-nums">
                      {toPersianDigits(i + 1)}
                    </span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-[#18B6A4]/30 bg-[#18B6A4]/8 p-3.5 text-xs leading-relaxed text-[#0F766E] dark:text-[#2DD4BF]">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{guide.tip}</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7EAF2] pt-3 dark:border-[#1D2642]">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/guide');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] px-3 py-2 text-xs font-semibold hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#171F38]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#6366F1]" />
                  <span>راهنمای جامع کل سایت</span>
                </button>
                <a
                  href="/app/showcase-guide.pdf"
                  download="راهنمای-جامع-سامان‌یار.pdf"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] px-3 py-2 text-xs font-semibold hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#171F38]"
                >
                  <FileDown className="h-3.5 w-3.5 text-[#18B6A4]" />
                  <span>دانلود PDF</span>
                </a>
              </div>

              {guide.nextPath && guide.nextLabel && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(!allowedPaths||allowedPaths.includes(guide.nextPath!)?guide.nextPath!:'/guide');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  <span>{guide.nextLabel}</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Step Indicators */}
            <div className="flex items-center gap-1.5">
              {TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setTourIdx(idx)}
                  className={`h-2 flex-1 rounded-full transition-all ${
                    idx === tourIdx
                      ? 'bg-[var(--accent-primary)]'
                      : idx < tourIdx
                        ? 'bg-[#18B6A4]'
                        : 'bg-[#E7EAF2] dark:bg-[#1D2642]'
                  }`}
                  aria-label={`گام ${toPersianDigits(s.step)}`}
                />
              ))}
            </div>

            <div className="rounded-2xl border border-[#E7EAF2] bg-[#F5F7FB]/75 p-5 dark:border-[#1D2642] dark:bg-[#080C18]">
              <div className="mb-2 flex items-center justify-between">
                <span className="rounded-lg bg-[#6366F1]/12 px-2.5 py-1 text-[11px] font-bold brand-text tabular-nums">
                  گام {toPersianDigits(currentTour.step)} از {toPersianDigits(TOUR_STEPS.length)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(!allowedPaths||allowedPaths.includes(currentTour.path)?currentTour.path:'/guide');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#18B6A4] hover:underline"
                >
                  <span>{currentTour.actionLabel}</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
              </div>

              <h3 className="text-base font-extrabold text-[#151A2D] dark:text-white">
                {currentTour.title}
              </h3>
              <p className="mt-2 text-xs leading-loose text-[#667085] dark:text-slate-300">
                {currentTour.description}
              </p>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={tourIdx === 0}
                onClick={() => setTourIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs font-medium disabled:opacity-40 hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#171F38]"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                <span>مرحله قبل</span>
              </button>

              {tourIdx < TOUR_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setTourIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  <span>مرحله بعد</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#18B6A4] px-4 py-2 text-xs font-bold text-[#0B1020] hover:bg-[#14a393]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>پایان تور و شروع کار</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
