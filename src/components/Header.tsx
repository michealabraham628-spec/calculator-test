import type { AuthUser } from '../utils/paystackClient';
import type { PlanId } from '../utils/plans';

export type ActiveTab = 'home' | 'calculator' | 'plans' | 'dashboard';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  plan: PlanId;
  authUser: AuthUser | null;
  onOpenAuth: () => void;
  onOpenUpgrade: () => void;
}

export function Header({
  activeTab,
  onSelectTab,
  plan,
  authUser,
  onOpenAuth,
  onOpenUpgrade,
}: HeaderProps) {
  const mobileCtaLabel = !authUser
    ? 'Sign In'
    : plan === 'free'
      ? 'Upgrade'
      : plan === 'pro'
        ? 'Pro'
        : 'Business';
  const desktopCtaLabel = !authUser
    ? 'Sign In'
    : plan === 'free'
      ? 'Upgrade Plan'
      : plan === 'pro'
        ? 'Pro Active'
        : 'Business Active';

  const handlePrimaryAction = () => {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    onOpenUpgrade();
  };

  return (
    <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 w-full">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-8 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="order-1 h-12 sm:h-14 inline-flex items-center gap-2 font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-full bg-blue-600 text-white inline-flex items-center justify-center text-xs font-extrabold tracking-tighter shrink-0"
          >
            N
          </span>
          <span>Numera</span>
        </button>

        <button
          type="button"
          onClick={handlePrimaryAction}
          className="order-2 sm:order-3 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white dark:text-slate-900 bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
        >
          <span className="sm:hidden">{mobileCtaLabel}</span>
          <span className="hidden sm:inline">{desktopCtaLabel}</span>
        </button>

        <nav
          aria-label="Primary navigation"
          className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-around sm:justify-start gap-2 sm:gap-6 border-t border-slate-100 dark:border-slate-800/80 sm:border-t-0"
        >
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            aria-current={activeTab === 'home' ? 'page' : undefined}
            className={`relative h-10 sm:h-14 px-2 sm:px-0 inline-flex items-center text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded ${
              activeTab === 'home'
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Home
            {activeTab === 'home' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('calculator')}
            aria-current={activeTab === 'calculator' ? 'page' : undefined}
            className={`relative h-10 sm:h-14 px-2 sm:px-0 inline-flex items-center text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded ${
              activeTab === 'calculator'
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Calculator
            {activeTab === 'calculator' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('plans')}
            aria-current={activeTab === 'plans' ? 'page' : undefined}
            className={`relative h-10 sm:h-14 px-2 sm:px-0 inline-flex items-center text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded ${
              activeTab === 'plans'
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Plans
            {activeTab === 'plans' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            aria-current={activeTab === 'dashboard' ? 'page' : undefined}
            className={`relative h-10 sm:h-14 px-2 sm:px-0 inline-flex items-center text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded ${
              activeTab === 'dashboard'
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Dashboard
            {activeTab === 'dashboard' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600"
              />
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
