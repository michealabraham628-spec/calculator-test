import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';
import type { InfoPageId } from '../utils/i18n';

interface InfoModalProps {
  pageId: InfoPageId | null;
  onClose: () => void;
}

export function InfoModal({ pageId, onClose }: InfoModalProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!pageId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pageId, onClose]);

  if (!pageId) return null;

  const page = t.info[pageId];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 dark:bg-black/75 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-xl max-h-[85vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <h2
              id="info-modal-title"
              className="text-lg font-bold tracking-tight text-slate-900 dark:text-white"
            >
              {page.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {page.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.auth.close}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4">
          {page.sections.map((section) => (
            <section key={section.heading} className="space-y-1">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {section.heading}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {section.body}
              </p>
            </section>
          ))}
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {t.auth.close}
          </button>
        </div>
      </div>
    </div>
  );
}
