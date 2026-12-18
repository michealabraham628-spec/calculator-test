import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Atom,
  BadgeDollarSign,
  Briefcase,
  Calculator,
  Check,
  FileDown,
  History,
  LineChart,
  Ruler,
  Scale,
  Search,
  Thermometer,
} from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';
import type { ToolKey } from '../utils/i18n';
import type { AuthUser, RuntimePublicConfig } from '../utils/paystackClient';
import {
  FREE_HISTORY_LIMIT,
  getConfiguredPlanPriceLabel,
  type DisplaySubscriptionInfo,
  type HistoryItem,
  type PaidPlanId,
  type PlanId,
  type SupportedCurrency,
} from '../utils/plans';
import type {
  BusinessToolId,
  FinancialToolId,
} from '../utils/financialTools';
import type { ConversionCategory } from '../utils/unitConverter';
import { AdBanner } from './AdBanner';
import { CurrencySwitcher } from './CurrencySwitcher';
import { ExpiredSubscriptionBanner } from './ExpiredSubscriptionBanner';
import heroVisual from '../assets/images/numera_hero_visual_1797630986941.jpg';

export interface CalculatorLaunchTarget {
  workspaceSection?: 'calculator' | 'financial' | 'business';
  panelMode?: 'calculator' | 'convert';
  convCategory?: ConversionCategory;
  scientific?: boolean;
  graphOpen?: boolean;
  expression?: string;
  graphExpression?: string;
  financialToolId?: FinancialToolId;
  businessToolId?: BusinessToolId;
  businessSubView?: 'calculators' | 'workspace';
}

interface HomeViewProps {
  currency: SupportedCurrency;
  currentPlan: PlanId;
  subscriptionInfo?: DisplaySubscriptionInfo;
  isRenewing?: boolean;
  authUser: AuthUser | null;
  runtimeConfig?: RuntimePublicConfig | null;
  showAdBanner?: boolean;
  savedCalculations?: HistoryItem[];
  totalSavedCount?: number;
  onCurrencyChange: (currency: SupportedCurrency) => void;
  onLaunchCalculator: (target?: CalculatorLaunchTarget) => void;
  onOpenPlans: () => void;
  onOpenDashboard: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onSelectPaidPlan: (planId: PaidPlanId) => void;
}

interface SearchableToolConfig {
  id: ToolKey;
  keywords: string[];
  target: CalculatorLaunchTarget;
}

const SEARCHABLE_TOOLS: SearchableToolConfig[] = [
  {
    id: 'standard',
    keywords: ['basic', 'arithmetic', 'add', 'subtract', 'multiply', 'divide', 'percent', 'math', 'standard'],
    target: { workspaceSection: 'calculator', panelMode: 'calculator', scientific: false },
  },
  {
    id: 'scientific',
    keywords: ['sin', 'cos', 'tan', 'log', 'ln', 'sqrt', 'pi', 'exponent', 'trig', 'algebra', 'scientific'],
    target: { workspaceSection: 'calculator', panelMode: 'calculator', scientific: true },
  },
  {
    id: 'graph',
    keywords: ['plot', 'graph', 'function', 'curve', 'parabola', 'f(x)', 'chart'],
    target: {
      workspaceSection: 'calculator',
      panelMode: 'calculator',
      scientific: true,
      graphOpen: true,
      graphExpression: 'sin(x)',
    },
  },
  {
    id: 'length',
    keywords: ['meter', 'feet', 'inch', 'mile', 'km', 'cm', 'mm', 'yard', 'distance', 'units', 'length'],
    target: { workspaceSection: 'calculator', panelMode: 'convert', convCategory: 'length' },
  },
  {
    id: 'weight',
    keywords: ['kg', 'kilogram', 'pound', 'lb', 'ounce', 'oz', 'gram', 'stone', 'mass', 'weight'],
    target: { workspaceSection: 'calculator', panelMode: 'convert', convCategory: 'weight' },
  },
  {
    id: 'temperature',
    keywords: ['celsius', 'fahrenheit', 'kelvin', 'temp', 'heat', 'temperature'],
    target: { workspaceSection: 'calculator', panelMode: 'convert', convCategory: 'temperature' },
  },
  {
    id: 'compound_interest',
    keywords: ['compound', 'interest', 'apy', 'savings', 'finance', 'deposit'],
    target: { workspaceSection: 'financial', financialToolId: 'compound_interest' },
  },
  {
    id: 'investment_return',
    keywords: ['investment', 'roi', 'return', 'portfolio', 'inflation', 'finance'],
    target: { workspaceSection: 'financial', financialToolId: 'investment_return' },
  },
  {
    id: 'advanced_loan',
    keywords: ['loan', 'mortgage', 'emi', 'repayment', 'interest', 'debt'],
    target: { workspaceSection: 'financial', financialToolId: 'advanced_loan' },
  },
  {
    id: 'savings_goal',
    keywords: ['savings', 'goal', 'target', 'monthly', 'budget'],
    target: { workspaceSection: 'financial', financialToolId: 'savings_goal' },
  },
  {
    id: 'profit_margin',
    keywords: ['margin', 'gross margin', 'net margin', 'profit', 'cost', 'revenue'],
    target: { workspaceSection: 'financial', financialToolId: 'profit_margin' },
  },
  {
    id: 'markup',
    keywords: ['markup', 'cost', 'price', 'multiplier', 'margin'],
    target: { workspaceSection: 'financial', financialToolId: 'markup' },
  },
  {
    id: 'break_even',
    keywords: ['break-even', 'breakeven', 'fixed cost', 'units', 'contribution'],
    target: { workspaceSection: 'financial', financialToolId: 'break_even' },
  },
  {
    id: 'business_profit',
    keywords: ['business', 'profit', 'ebit', 'net margin', 'cogs'],
    target: { workspaceSection: 'business', businessSubView: 'calculators', businessToolId: 'business_profit' },
  },
  {
    id: 'product_pricing',
    keywords: ['product pricing', 'price', 'landed cost', 'fee', 'margin'],
    target: { workspaceSection: 'business', businessSubView: 'calculators', businessToolId: 'product_pricing' },
  },
  {
    id: 'profit_and_loss',
    keywords: ['profit and loss', 'p&l', 'income statement', 'ebitda', 'net income'],
    target: { workspaceSection: 'business', businessSubView: 'calculators', businessToolId: 'profit_and_loss' },
  },
  {
    id: 'business_expenses',
    keywords: ['expenses', 'payroll', 'rent', 'burn rate', 'overhead', 'spend'],
    target: { workspaceSection: 'business', businessSubView: 'calculators', businessToolId: 'business_expenses' },
  },
  {
    id: 'sales_revenue',
    keywords: ['sales', 'revenue', 'units sold', 'vat', 'returns'],
    target: { workspaceSection: 'business', businessSubView: 'calculators', businessToolId: 'sales_revenue' },
  },
  {
    id: 'business_break_even',
    keywords: ['business break-even', 'orders', 'overhead', 'target profit'],
    target: { workspaceSection: 'business', businessSubView: 'calculators', businessToolId: 'business_break_even' },
  },
  {
    id: 'business_discount',
    keywords: ['discount', 'promo', 'sale price', 'margin check'],
    target: { workspaceSection: 'business', businessSubView: 'calculators', businessToolId: 'business_discount' },
  },
  {
    id: 'smart_workspace',
    keywords: ['smart workspace', 'projects', 'what-if', 'scenario', 'report', 'export', 'pdf', 'csv'],
    target: { workspaceSection: 'business', businessSubView: 'workspace' },
  },
];

export function HomeView({
  currency,
  currentPlan,
  subscriptionInfo,
  isRenewing = false,
  authUser,
  runtimeConfig,
  showAdBanner = false,
  savedCalculations = [],
  totalSavedCount = 0,
  onCurrencyChange,
  onLaunchCalculator,
  onOpenPlans,
  onOpenDashboard,
  onOpenAuth,
  onSelectPaidPlan,
}: HomeViewProps) {
  const { t, fmt } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const displayName = authUser
    ? authUser.fullName?.trim() || authUser.email.split('@')[0]
    : '';
  const recentSaved = authUser ? savedCalculations.slice(0, 4) : [];
  const isPaidExpired = Boolean(subscriptionInfo?.isPaidExpired && subscriptionInfo.expiredPlan);
  const currentPlanName =
    isPaidExpired && subscriptionInfo?.expiredPlan
      ? fmt(t.dashboard.expiredPlanBadge, {
          plan: t.plans[subscriptionInfo.expiredPlan].name,
        })
      : t.plans[currentPlan].name;
  const savedSummaryLabel =
    currentPlan === 'free'
      ? isPaidExpired
        ? fmt(t.calculator.savedCountMany, { count: totalSavedCount })
        : fmt(t.calculator.savedCountOf, {
            count: totalSavedCount,
            limit: FREE_HISTORY_LIMIT,
          })
      : t.home.unlimitedSavedHint;

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isExpressionQuery =
    trimmedQuery.length > 0 && /^[\d+\-*/().%\s^×÷−π]+$/.test(trimmedQuery);

  const matchedTools = useMemo(() => {
    const localized = SEARCHABLE_TOOLS.map((tool) => ({
      ...tool,
      ...t.tools[tool.id],
    }));
    if (!trimmedQuery) return localized.slice(0, 6);
    return localized.filter(
      (tool) =>
        tool.title.toLowerCase().includes(trimmedQuery) ||
        tool.category.toLowerCase().includes(trimmedQuery) ||
        tool.description.toLowerCase().includes(trimmedQuery) ||
        tool.keywords.some((kw) => kw.includes(trimmedQuery))
    );
  }, [trimmedQuery, t.tools]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!trimmedQuery) {
      onLaunchCalculator({ panelMode: 'calculator' });
      return;
    }
    if (isExpressionQuery) {
      onLaunchCalculator({ panelMode: 'calculator', expression: searchQuery.trim() });
      return;
    }
    if (matchedTools.length > 0) {
      onLaunchCalculator(matchedTools[0].target);
      return;
    }
    onLaunchCalculator({ panelMode: 'calculator' });
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Direct hero quick-launch links tied to real implemented Numera tools
  const heroQuickLinks: {
    id: string;
    label: string;
    target: CalculatorLaunchTarget;
  }[] = [
    {
      id: 'math',
      label: t.home.catLabels.math,
      target: { workspaceSection: 'calculator', panelMode: 'calculator', scientific: false },
    },
    {
      id: 'scientific',
      label: t.home.catLabels.scientific,
      target: { workspaceSection: 'calculator', panelMode: 'calculator', scientific: true },
    },
    {
      id: 'graphing',
      label: t.home.catLabels.graphing,
      target: {
        workspaceSection: 'calculator',
        panelMode: 'calculator',
        scientific: true,
        graphOpen: true,
        graphExpression: 'sin(x)',
      },
    },
    {
      id: 'finance',
      label: t.home.catLabels.finance,
      target: { workspaceSection: 'financial', financialToolId: 'compound_interest' },
    },
    {
      id: 'business',
      label: t.home.catLabels.business,
      target: { workspaceSection: 'business', businessSubView: 'workspace' },
    },
    {
      id: 'length',
      label: t.home.catLabels.length,
      target: { workspaceSection: 'calculator', panelMode: 'convert', convCategory: 'length' },
    },
    {
      id: 'weight',
      label: t.home.catLabels.weight,
      target: { workspaceSection: 'calculator', panelMode: 'convert', convCategory: 'weight' },
    },
    {
      id: 'temperature',
      label: t.home.catLabels.temperature,
      target: { workspaceSection: 'calculator', panelMode: 'convert', convCategory: 'temperature' },
    },
  ];

  const orderedPlans: PlanId[] = ['free', 'pro', 'business'];

  return (
    <div className="w-full min-w-0">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-[#0B1120] border-b border-slate-800/80 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_78%_50%,rgba(37,99,235,0.14),transparent_70%)]"
        />

        <div className="relative z-10 max-w-[1160px] mx-auto px-4 sm:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Editorial Copy, Search & Actions */}
            <div className="lg:col-span-7 flex flex-col justify-center text-start min-w-0">
              {authUser ? (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-300 mb-4">
                  <span>{fmt(t.home.welcomeBack, { name: displayName })}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className={isPaidExpired ? 'text-amber-300' : 'text-blue-300'}>
                    {fmt(t.home.currentPlanBadge, { plan: currentPlanName })}
                  </span>
                </div>
              ) : (
                <p className="text-xs font-semibold tracking-wide text-blue-300 mb-4">
                  {t.hero.eyebrow}
                </p>
              )}

              <h1 className="font-display text-[clamp(2.25rem,4.2vw,3.5rem)] font-bold tracking-tight text-white leading-[1.06] text-balance">
                {t.hero.titleLine1}
                <br />
                <span className="text-slate-300">{t.hero.titleLine2}</span>
              </h1>

              <p className="mt-5 text-sm sm:text-base text-slate-300/90 max-w-xl leading-relaxed">
                {t.hero.description}
              </p>

              {/* Search Bar */}
              <div className="mt-7 max-w-xl relative">
                <form onSubmit={handleSearchSubmit} className="relative">
                  <label htmlFor="home-calculator-search" className="sr-only">
                    {t.hero.searchAriaLabel}
                  </label>
                  <input
                    id="home-calculator-search"
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => {
                      window.setTimeout(() => setSearchFocused(false), 180);
                    }}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder={t.hero.searchPlaceholder}
                    autoComplete="off"
                    className="w-full h-12 sm:h-[52px] rounded-xl bg-white text-slate-900 placeholder:text-slate-400 ps-4 pe-14 text-sm sm:text-[15px] border border-white/15 shadow-lg shadow-black/25 focus:outline-none focus:ring-4 focus:ring-blue-500/35"
                  />
                  <button
                    type="submit"
                    aria-label={t.hero.searchSubmitLabel}
                    className="absolute end-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 inline-flex items-center justify-center text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                  >
                    <Search className="w-4 h-4" aria-hidden="true" />
                  </button>
                </form>

                {searchFocused && (
                  <div
                    role="listbox"
                    aria-label={t.hero.suggestionsAriaLabel}
                    className="absolute inset-x-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden text-start z-30 max-h-80 overflow-y-auto"
                  >
                    {isExpressionQuery && (
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          onLaunchCalculator({
                            panelMode: 'calculator',
                            expression: searchQuery.trim(),
                          });
                        }}
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                            {t.hero.openExpression}
                          </p>
                          <p dir="ltr" className="text-sm font-mono text-slate-900 dark:text-white truncate">
                            {searchQuery.trim()}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 rtl:rotate-180" aria-hidden="true" />
                      </button>
                    )}

                    {matchedTools.length === 0 && !isExpressionQuery ? (
                      <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {t.hero.noSearchMatches}
                      </div>
                    ) : (
                      matchedTools.map((tool) => (
                        <button
                          key={tool.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            onLaunchCalculator(tool.target);
                          }}
                          className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                {tool.title}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {tool.category}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {tool.description}
                            </p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 rtl:rotate-180" aria-hidden="true" />
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Primary & Secondary Actions */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => scrollToSection('popular-calculators')}
                  className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1120]"
                >
                  {t.hero.exploreCalculators}
                </button>
                {authUser ? (
                  <button
                    type="button"
                    onClick={onOpenDashboard}
                    className="px-5 py-2.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-100 border border-slate-700 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1120]"
                  >
                    {t.home.myDashboard}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="px-5 py-2.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-100 border border-slate-700 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1120]"
                    >
                      {t.home.visitorSignInCta}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register')}
                      className="px-2 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded"
                    >
                      {t.hero.createAccount}
                    </button>
                  </>
                )}
              </div>

              {/* Clean Inline Tool Shortcuts */}
              <div className="mt-8 pt-5 border-t border-slate-800/90 flex flex-wrap items-center gap-x-5 gap-y-2 max-w-xl">
                {heroQuickLinks.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onLaunchCalculator(item.target)}
                    className="text-xs font-medium text-slate-400 hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Architectural Precision Hero Visual */}
            <div className="lg:col-span-5 flex min-w-0">
              <div className="relative w-full min-h-[240px] sm:min-h-[300px] lg:min-h-full aspect-[4/3] lg:aspect-auto rounded-2xl overflow-hidden border border-white/10 bg-gradient-to-br from-slate-900 via-[#0F172A] to-blue-950/60 shadow-2xl shadow-black/40">
                <img
                  src={heroVisual}
                  alt="Precision optical glass prisms, dark brushed aluminum drafting scales, and a smoked-glass geometric grid on slate"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1120]/55 via-transparent to-[#0B1120]/10"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SIGNED-IN QUICK ACCESS: Saved Calculations, Current Plan, My Dashboard */}
      {authUser && (
        <section
          aria-label={t.home.quickAccessTitle}
          className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
        >
          <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-6 space-y-4">
            {isPaidExpired && subscriptionInfo?.expiredPlan && (
              <ExpiredSubscriptionBanner
                expiredPlan={subscriptionInfo.expiredPlan}
                expiredAt={subscriptionInfo.expiredAt}
                statusLabelOverride={
                  subscriptionInfo.status === 'cancelled'
                    ? t.dashboard.cancelled
                    : t.dashboard.expired
                }
                isRenewing={isRenewing}
                onRenew={(planId) => onSelectPaidPlan(planId)}
                onChooseAnotherPlan={onOpenPlans}
                compact
              />
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 text-start">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {fmt(t.home.welcomeBack, { name: displayName })}
                  </h2>
                  <span
                    className={`text-xs font-semibold ${
                      isPaidExpired
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-blue-600 dark:text-blue-400'
                    }`}
                  >
                    · {fmt(t.home.currentPlanBadge, { plan: currentPlanName })}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {t.home.quickAccessSubtitle}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onLaunchCalculator({ panelMode: 'calculator' })}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {t.home.openHistory}
                </button>
                <button
                  type="button"
                  onClick={onOpenDashboard}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {t.home.myDashboard}
                </button>
              </div>
            </div>

            <div className="space-y-2 text-start">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>{t.home.savedCalculationsTitle}</span>
                </span>
                <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                  {savedSummaryLabel}
                </span>
              </div>

              {recentSaved.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 bg-[#F6F7F9] dark:bg-slate-950 px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                  {t.home.savedCalculationsEmpty}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {recentSaved.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        onLaunchCalculator({
                          workspaceSection: 'calculator',
                          panelMode: 'calculator',
                          expression: item.expression,
                        })
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F6F7F9] dark:bg-slate-950 hover:border-blue-500 dark:hover:border-blue-500 px-3.5 py-2.5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <div
                        dir="ltr"
                        className="font-mono text-xs text-slate-600 dark:text-slate-300 truncate text-start"
                      >
                        {item.expression}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span
                          dir="ltr"
                          className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white truncate"
                        >
                          = {item.result}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                          {item.timestamp}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {showAdBanner && (
        <div className="max-w-[1160px] mx-auto px-4 sm:px-8 pt-6">
          <AdBanner placement="home" isEligible={showAdBanner} />
        </div>
      )}

      {/* POPULAR CALCULATORS */}
      <section
        id="popular-calculators"
        className="max-w-[1160px] mx-auto px-4 sm:px-8 py-14 sm:py-16"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              {t.home.popularEyebrow}
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.home.popularTitle}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-xl">
              {t.home.popularSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onLaunchCalculator({ panelMode: 'calculator' })}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            <span>{t.home.openWorkspace}</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              key: 'standard' as ToolKey,
              meta: t.home.includedFree,
              icon: Calculator,
              cta: t.home.toolCtas.standard,
              target: { panelMode: 'calculator', scientific: false } as CalculatorLaunchTarget,
            },
            {
              key: 'scientific' as ToolKey,
              meta: t.home.proAndBusiness,
              icon: Atom,
              cta: t.home.toolCtas.scientific,
              target: { panelMode: 'calculator', scientific: true } as CalculatorLaunchTarget,
            },
            {
              key: 'graph' as ToolKey,
              meta: t.home.proAndBusiness,
              icon: LineChart,
              cta: t.home.toolCtas.graph,
              target: {
                panelMode: 'calculator',
                scientific: true,
                graphOpen: true,
                graphExpression: 'sin(x)',
              } as CalculatorLaunchTarget,
            },
            {
              key: 'length' as ToolKey,
              meta: t.home.allPlansFree,
              icon: Ruler,
              cta: t.home.toolCtas.length,
              target: { panelMode: 'convert', convCategory: 'length' } as CalculatorLaunchTarget,
            },
            {
              key: 'weight' as ToolKey,
              meta: t.home.allPlansFree,
              icon: Scale,
              cta: t.home.toolCtas.weight,
              target: { panelMode: 'convert', convCategory: 'weight' } as CalculatorLaunchTarget,
            },
            {
              key: 'temperature' as ToolKey,
              meta: t.home.allPlansFree,
              icon: Thermometer,
              cta: t.home.toolCtas.temperature,
              target: {
                panelMode: 'convert',
                convCategory: 'temperature',
              } as CalculatorLaunchTarget,
            },
          ].map((item) => {
            const Icon = item.icon;
            const copy = t.tools[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onLaunchCalculator(item.target)}
                className="text-start bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500/60 dark:hover:border-blue-500/60 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 inline-flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {item.meta}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {copy.title}
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {copy.description}
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  <span>{item.cta}</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* CALCULATOR CATEGORIES (Only real implemented Numera categories) */}
      <section
        id="calculator-categories"
        className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
      >
        <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-14 sm:py-16">
          <div className="max-w-xl mb-8">
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              {t.home.categoriesEyebrow}
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.home.categoriesTitle}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              {t.home.categoriesSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              {
                key: 'math',
                name: t.home.catLabels.math,
                detail: t.home.catLabels.mathDetail,
                icon: Calculator,
                action: () =>
                  onLaunchCalculator({
                    workspaceSection: 'calculator',
                    panelMode: 'calculator',
                    scientific: false,
                  }),
              },
              {
                key: 'scientific',
                name: t.home.catLabels.scientific,
                detail: t.home.catLabels.scientificDetail,
                icon: Atom,
                action: () =>
                  onLaunchCalculator({
                    workspaceSection: 'calculator',
                    panelMode: 'calculator',
                    scientific: true,
                  }),
              },
              {
                key: 'graphing',
                name: t.home.catLabels.graphing,
                detail: t.home.catLabels.graphingDetail,
                icon: LineChart,
                action: () =>
                  onLaunchCalculator({
                    workspaceSection: 'calculator',
                    panelMode: 'calculator',
                    scientific: true,
                    graphOpen: true,
                    graphExpression: 'sin(x)',
                  }),
              },
              {
                key: 'finance',
                name: t.home.catLabels.finance,
                detail: t.home.catLabels.financeDetail,
                icon: BadgeDollarSign,
                action: () =>
                  onLaunchCalculator({
                    workspaceSection: 'financial',
                    financialToolId: 'compound_interest',
                  }),
              },
              {
                key: 'business',
                name: t.home.catLabels.business,
                detail: t.home.catLabels.businessDetail,
                icon: Briefcase,
                action: () =>
                  onLaunchCalculator({
                    workspaceSection: 'business',
                    businessSubView: 'workspace',
                  }),
              },
              {
                key: 'length',
                name: t.home.catLabels.length,
                detail: t.home.catLabels.lengthDetail,
                icon: Ruler,
                action: () =>
                  onLaunchCalculator({
                    workspaceSection: 'calculator',
                    panelMode: 'convert',
                    convCategory: 'length',
                  }),
              },
              {
                key: 'weight',
                name: t.home.catLabels.weight,
                detail: t.home.catLabels.weightDetail,
                icon: Scale,
                action: () =>
                  onLaunchCalculator({
                    workspaceSection: 'calculator',
                    panelMode: 'convert',
                    convCategory: 'weight',
                  }),
              },
              {
                key: 'temperature',
                name: t.home.catLabels.temperature,
                detail: t.home.catLabels.temperatureDetail,
                icon: Thermometer,
                action: () =>
                  onLaunchCalculator({
                    workspaceSection: 'calculator',
                    panelMode: 'convert',
                    convCategory: 'temperature',
                  }),
              },
            ].map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={cat.action}
                  className="bg-[#F6F7F9] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-600 dark:hover:border-blue-500 rounded-xl p-4 flex flex-col items-start gap-2.5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {cat.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {cat.detail}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* WHY USE NUMERA */}
      <section id="features" className="max-w-[1160px] mx-auto px-4 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              {t.home.whyEyebrow}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              {t.home.whyTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.home.whySubtitle}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onLaunchCalculator({ panelMode: 'calculator' })}
                className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {t.home.tryCalculatorFree}
              </button>
              <button
                type="button"
                onClick={authUser ? onOpenDashboard : () => onOpenAuth('register')}
                className="px-4 py-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {authUser ? t.hero.goToDashboard : t.home.signUpFree}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                key: 'accurate',
                icon: Calculator,
                title: t.home.benefits.accurateTitle,
                body: t.home.benefits.accurateBody,
              },
              {
                key: 'history',
                icon: History,
                title: t.home.benefits.historyTitle,
                body: t.home.benefits.historyBody,
              },
              {
                key: 'suite',
                icon: Briefcase,
                title: t.home.benefits.suiteTitle,
                body: t.home.benefits.suiteBody,
              },
              {
                key: 'reports',
                icon: FileDown,
                title: t.home.benefits.reportsTitle,
                body: t.home.benefits.reportsBody,
              },
            ].map((benefit) => {
              const Icon = benefit.icon;
              return (
                <div
                  key={benefit.key}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2 text-start"
                >
                  <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {benefit.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {benefit.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* PLANS OVERVIEW (Monthly only, server-configured prices) */}
      <section
        id="plans-overview"
        className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
      >
        <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-14 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                {t.home.plansEyebrow}
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                {t.home.plansTitle}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-xl">
                {t.home.plansSubtitle}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <CurrencySwitcher currency={currency} onChange={onCurrencyChange} />
              <button
                type="button"
                onClick={onOpenPlans}
                className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                {t.plans.compareAllPlans}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {orderedPlans.map((planId) => {
              const planCopy = t.plans[planId];
              const priceLabel = getConfiguredPlanPriceLabel(
                planId,
                currency,
                runtimeConfig?.plans
              );
              const isCurrent =
                authUser !== null && !isPaidExpired && currentPlan === planId;
              const isExpiredThis =
                authUser !== null &&
                isPaidExpired &&
                subscriptionInfo?.expiredPlan === planId;
              const isFeatured = planId === 'pro';

              return (
                <div
                  key={planId}
                  className={`rounded-xl p-6 flex flex-col justify-between gap-6 border text-start ${
                    isExpiredThis
                      ? 'bg-[#F6F7F9] dark:bg-slate-950 border-amber-400 dark:border-amber-700'
                      : isFeatured
                        ? 'bg-[#F6F7F9] dark:bg-slate-950 border-blue-600 dark:border-blue-500'
                        : 'bg-[#F6F7F9] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {planCopy.kicker}
                      </p>
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                          {planCopy.name}
                        </h3>
                        {isExpiredThis ? (
                          <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                            {t.dashboard.expired}
                          </span>
                        ) : (
                          isFeatured && (
                            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                              {t.plans.mostPopular}
                            </span>
                          )
                        )}
                      </div>
                    </div>

                    <div className="flex items-baseline gap-1 tabular-nums">
                      <span dir="ltr" className="text-3xl font-extrabold text-slate-900 dark:text-white">
                        {priceLabel}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {t.plans.perMonth}
                      </span>
                    </div>

                    <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      {planCopy.benefits.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check
                            className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {planId === 'free' ? (
                    <button
                      type="button"
                      onClick={() => onLaunchCalculator({ panelMode: 'calculator' })}
                      className="w-full py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      {isCurrent ? t.plans.openFreeCalculator : t.nav.startFree}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        isCurrent ? onOpenDashboard() : onSelectPaidPlan(planId)
                      }
                      className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        isFeatured || isExpiredThis
                          ? 'bg-blue-600 hover:bg-blue-700 text-white'
                          : 'bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900'
                      }`}
                    >
                      {isExpiredThis
                        ? fmt(t.dashboard.renewPlanCta, { plan: planCopy.name })
                        : isCurrent
                          ? t.plans.currentPlanDashboard
                          : fmt(t.nav.choosePlan, { plan: planCopy.name })}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CLOSING CTA BANNER */}
      <section className="max-w-[1160px] mx-auto px-4 sm:px-8 py-12 sm:py-16">
        <div className="rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#2563EB] p-8 sm:p-10 text-white flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl text-start">
            <p className="text-xs font-medium text-blue-100">{t.home.ctaEyebrow}</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {t.home.ctaTitle}
            </h2>
            <p className="text-sm text-blue-100/90">{t.home.ctaSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onLaunchCalculator({ panelMode: 'calculator' })}
              className="px-5 py-2.5 rounded-lg bg-white hover:bg-blue-50 text-blue-700 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {t.home.openCalculator}
            </button>
            <button
              type="button"
              onClick={authUser ? onOpenDashboard : () => onOpenAuth('register')}
              className="px-5 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-white text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {authUser ? t.home.viewDashboard : t.home.signUpFree}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
