import { PLANS, type SupportedCurrency } from '../utils/plans';
import type { ActiveTab } from './Header';
import { ThemeToggle } from './ThemeToggle';

interface FooterProps {
  currency: SupportedCurrency;
  isDark?: boolean;
  onToggleTheme?: () => void;
  onSelectTab?: (tab: ActiveTab) => void;
  onOpenPlans: () => void;
}

export function Footer({
  currency,
  isDark,
  onToggleTheme,
  onSelectTab,
  onOpenPlans,
}: FooterProps) {
  const proPrice = PLANS.pro.prices[currency].label;
  const bizPrice = PLANS.business.prices[currency].label;

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-display font-bold text-sm text-slate-900 dark:text-white">
            Numera
          </span>
          <span aria-hidden="true">·</span>
          <span>All-in-one calculation &amp; conversion platform</span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {onSelectTab && (
            <nav aria-label="Footer navigation" className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onSelectTab('home')}
                className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('calculator')}
                className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
              >
                Calculator
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('plans')}
                className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
              >
                Plans
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('dashboard')}
                className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
              >
                Dashboard
              </button>
            </nav>
          )}

          <button
            type="button"
            onClick={onOpenPlans}
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            Pro ({proPrice}/mo) · Business ({bizPrice}/mo)
          </button>

          {typeof isDark === 'boolean' && onToggleTheme && (
            <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
          )}
        </div>
      </div>
    </footer>
  );
}
