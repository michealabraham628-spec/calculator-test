import { useI18n } from '../contexts/LanguageContext';
import type { InfoPageId } from '../utils/i18n';
import { PLANS, type SupportedCurrency } from '../utils/plans';
import type { ActiveTab } from './Header';
import { ThemeToggle } from './ThemeToggle';

interface FooterProps {
  currency: SupportedCurrency;
  proPriceLabel?: string;
  bizPriceLabel?: string;
  isDark?: boolean;
  onToggleTheme?: () => void;
  onSelectTab?: (tab: ActiveTab) => void;
  onOpenPlans: () => void;
  onOpenInfoPage?: (pageId: InfoPageId) => void;
}

export function Footer({
  currency,
  proPriceLabel,
  bizPriceLabel,
  isDark,
  onToggleTheme,
  onSelectTab,
  onOpenPlans,
  onOpenInfoPage,
}: FooterProps) {
  const { t, fmt } = useI18n();
  const proPrice = proPriceLabel ?? PLANS.pro.prices[currency].label;
  const bizPrice = bizPriceLabel ?? PLANS.business.prices[currency].label;
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-8 space-y-5 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 font-display font-bold text-sm text-slate-900 dark:text-white">
              <span
                aria-hidden="true"
                className="w-6 h-6 rounded-full bg-blue-600 text-white inline-flex items-center justify-center text-[11px] font-extrabold shrink-0"
              >
                N
              </span>
              <span>Numera</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>{t.footer.tagline}</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {onSelectTab && (
              <nav aria-label={t.footer.navigationAria} className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <button
                  type="button"
                  onClick={() => onSelectTab('home')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  {t.footer.home}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab('calculator')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  {t.footer.calculators}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab('plans')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  {t.footer.pricing}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab('dashboard')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  {t.footer.dashboard}
                </button>
              </nav>
            )}

            {onOpenInfoPage && (
              <nav aria-label={t.footer.infoAria} className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <button
                  type="button"
                  onClick={() => onOpenInfoPage('about')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  {t.footer.about}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInfoPage('contact')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  {t.footer.contact}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInfoPage('privacy')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  {t.footer.privacy}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInfoPage('terms')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  {t.footer.terms}
                </button>
              </nav>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p>{fmt(t.footer.rights, { year: currentYear })}</p>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onOpenPlans}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              {t.plans.pro.name} ({proPrice}{t.plans.perMonth}) · {t.plans.business.name} ({bizPrice}{t.plans.perMonth})
            </button>

            {typeof isDark === 'boolean' && onToggleTheme && (
              <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
