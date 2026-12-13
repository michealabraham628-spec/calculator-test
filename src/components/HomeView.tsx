import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Atom,
  BadgeDollarSign,
  Briefcase,
  Calculator,
  Check,
  Clock,
  GraduationCap,
  History,
  LineChart,
  PieChart,
  Ruler,
  Scale,
  Search,
  Thermometer,
  UserCheck,
} from 'lucide-react';
import type { AuthUser } from '../utils/paystackClient';
import {
  PLANS,
  type PaidPlanId,
  type PlanId,
  type SupportedCurrency,
} from '../utils/plans';
import type {
  BusinessToolId,
  FinancialToolId,
} from '../utils/financialTools';
import type { ConversionCategory } from '../utils/unitConverter';
import { CurrencySwitcher } from './CurrencySwitcher';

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
  authUser: AuthUser | null;
  onCurrencyChange: (currency: SupportedCurrency) => void;
  onLaunchCalculator: (target?: CalculatorLaunchTarget) => void;
  onOpenPlans: () => void;
  onOpenDashboard: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onSelectPaidPlan: (planId: PaidPlanId) => void;
}

interface SearchableTool {
  id: string;
  title: string;
  category: string;
  description: string;
  keywords: string[];
  badge?: string;
  target: CalculatorLaunchTarget;
}

const SEARCHABLE_TOOLS: SearchableTool[] = [
  {
    id: 'standard',
    title: 'Standard Calculator',
    category: 'Math',
    description: 'Fast everyday arithmetic, percentages, parentheses, and live preview.',
    keywords: ['basic', 'arithmetic', 'add', 'subtract', 'multiply', 'divide', 'percent', 'math'],
    target: { workspaceSection: 'calculator', panelMode: 'calculator', scientific: false },
  },
  {
    id: 'scientific',
    title: 'Scientific Calculator',
    category: 'Scientific',
    description: 'Trigonometry (sin, cos, tan), logarithms (log, ln), exponents, and DEG/RAD.',
    keywords: ['sin', 'cos', 'tan', 'log', 'ln', 'sqrt', 'pi', 'exponent', 'trig', 'algebra'],
    badge: 'Pro & Business',
    target: { workspaceSection: 'calculator', panelMode: 'calculator', scientific: true },
  },
  {
    id: 'graph',
    title: 'Function Grapher',
    category: 'Graphing',
    description: 'Plot f(x) equations interactively with zoom, pan, and coordinate tracing.',
    keywords: ['plot', 'graph', 'function', 'curve', 'parabola', 'f(x)', 'chart', 'statistics'],
    badge: 'Pro & Business',
    target: { workspaceSection: 'calculator', panelMode: 'calculator', scientific: true, graphOpen: true, graphExpression: 'sin(x)' },
  },
  {
    id: 'length',
    title: 'Length Converter',
    category: 'Units',
    description: 'Convert millimeters, centimeters, meters, kilometers, inches, feet, yards, and miles.',
    keywords: ['meter', 'feet', 'inch', 'mile', 'km', 'cm', 'mm', 'yard', 'distance', 'units', 'length'],
    target: { workspaceSection: 'calculator', panelMode: 'convert', convCategory: 'length' },
  },
  {
    id: 'weight',
    title: 'Weight & Mass Converter',
    category: 'Weight',
    description: 'Convert milligrams, grams, kilograms, metric tons, ounces, pounds, and stones.',
    keywords: ['kg', 'kilogram', 'pound', 'lb', 'ounce', 'oz', 'gram', 'stone', 'mass', 'weight'],
    target: { workspaceSection: 'calculator', panelMode: 'convert', convCategory: 'weight' },
  },
  {
    id: 'temperature',
    title: 'Temperature Converter',
    category: 'Temperature',
    description: 'Convert Celsius (°C), Fahrenheit (°F), and Kelvin (K) with live formulas.',
    keywords: ['celsius', 'fahrenheit', 'kelvin', 'temp', 'weather', 'heat', 'temperature'],
    target: { workspaceSection: 'calculator', panelMode: 'convert', convCategory: 'temperature' },
  },
  {
    id: 'compound_interest',
    title: 'Compound Interest Calculator',
    category: 'Financial · Pro',
    description: 'Project compound balance, effective APY, and recurring deposit growth.',
    keywords: ['compound', 'interest', 'apy', 'savings', 'finance', 'deposit'],
    badge: 'Pro & Business',
    target: { workspaceSection: 'financial', financialToolId: 'compound_interest' },
  },
  {
    id: 'investment_return',
    title: 'Investment Return Calculator',
    category: 'Financial · Pro',
    description: 'Calculate total ROI, portfolio projection, and inflation-adjusted value.',
    keywords: ['investment', 'roi', 'return', 'portfolio', 'inflation', 'finance'],
    badge: 'Pro & Business',
    target: { workspaceSection: 'financial', financialToolId: 'investment_return' },
  },
  {
    id: 'advanced_loan',
    title: 'Advanced Loan Calculator',
    category: 'Financial · Pro',
    description: 'Monthly repayments, total interest, and extra-payment payoff savings.',
    keywords: ['loan', 'mortgage', 'emi', 'repayment', 'interest', 'debt'],
    badge: 'Pro & Business',
    target: { workspaceSection: 'financial', financialToolId: 'advanced_loan' },
  },
  {
    id: 'savings_goal',
    title: 'Savings Goal Calculator',
    category: 'Financial · Pro',
    description: 'Compute monthly deposits needed to reach your savings target.',
    keywords: ['savings', 'goal', 'target', 'monthly', 'budget'],
    badge: 'Pro & Business',
    target: { workspaceSection: 'financial', financialToolId: 'savings_goal' },
  },
  {
    id: 'profit_margin_markup',
    title: 'Profit Margin & Markup Calculator',
    category: 'Financial · Pro',
    description: 'Calculate gross margin %, markup %, and profit per unit.',
    keywords: ['margin', 'markup', 'gross', 'profit', 'cost', 'price'],
    badge: 'Pro & Business',
    target: { workspaceSection: 'financial', financialToolId: 'profit_margin_markup' },
  },
  {
    id: 'break_even',
    title: 'Break-Even Calculator',
    category: 'Financial · Pro',
    description: 'Find exact break-even unit volume and revenue threshold.',
    keywords: ['break-even', 'breakeven', 'fixed cost', 'units', 'contribution'],
    badge: 'Pro & Business',
    target: { workspaceSection: 'financial', financialToolId: 'break_even' },
  },
  {
    id: 'business_profit',
    title: 'Business Profit & P&L Suite',
    category: 'Business Suite',
    description: 'Business profit, product pricing, P&L, expenses, sales revenue & discount calculators.',
    keywords: ['business', 'profit', 'pricing', 'p&l', 'expenses', 'revenue', 'discount'],
    badge: 'Business',
    target: { workspaceSection: 'business', businessSubView: 'calculators', businessToolId: 'business_profit' },
  },
  {
    id: 'smart_workspace',
    title: 'Smart Workspace & What-If Scenarios',
    category: 'Business Suite',
    description: 'Revenue/profit summaries, margin analysis, product comparisons, and PDF/CSV reports.',
    keywords: ['smart workspace', 'what-if', 'scenario', 'report', 'export', 'pdf', 'csv', 'product comparison'],
    badge: 'Business',
    target: { workspaceSection: 'business', businessSubView: 'workspace' },
  },
];

export function HomeView({
  currency,
  currentPlan,
  authUser,
  onCurrencyChange,
  onLaunchCalculator,
  onOpenPlans,
  onOpenDashboard,
  onOpenAuth,
  onSelectPaidPlan,
}: HomeViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isExpressionQuery =
    trimmedQuery.length > 0 && /^[\d+\-*/().%\s^×÷−π]+$/.test(trimmedQuery);

  const matchedTools = useMemo(() => {
    if (!trimmedQuery) return SEARCHABLE_TOOLS.slice(0, 5);
    return SEARCHABLE_TOOLS.filter(
      (tool) =>
        tool.title.toLowerCase().includes(trimmedQuery) ||
        tool.category.toLowerCase().includes(trimmedQuery) ||
        tool.description.toLowerCase().includes(trimmedQuery) ||
        tool.keywords.some((kw) => kw.includes(trimmedQuery))
    );
  }, [trimmedQuery]);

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

  const floatingCategoryNodes: {
    label: string;
    positionClass: string;
    icon: typeof Calculator;
    target: CalculatorLaunchTarget;
  }[] = [
    {
      label: 'Math',
      positionClass: 'left-[5%] top-[16%]',
      icon: Calculator,
      target: { panelMode: 'calculator', scientific: false },
    },
    {
      label: 'Weight',
      positionClass: 'left-[27%] top-[10%]',
      icon: Scale,
      target: { panelMode: 'convert', convCategory: 'weight' },
    },
    {
      label: 'Time',
      positionClass: 'left-[3.5%] top-[49%]',
      icon: Clock,
      target: { panelMode: 'calculator', scientific: false, expression: '24×7' },
    },
    {
      label: 'Finance',
      positionClass: 'left-[14%] bottom-[16%]',
      icon: BadgeDollarSign,
      target: { workspaceSection: 'financial', financialToolId: 'compound_interest' },
    },
    {
      label: 'Statistics',
      positionClass: 'right-[9%] top-[10%]',
      icon: PieChart,
      target: { panelMode: 'calculator', scientific: true, graphOpen: true, graphExpression: 'x^2' },
    },
    {
      label: 'Units',
      positionClass: 'right-[4%] top-[45%]',
      icon: Ruler,
      target: { panelMode: 'convert', convCategory: 'length' },
    },
    {
      label: 'Scientific',
      positionClass: 'right-[14%] bottom-[22%]',
      icon: Atom,
      target: { panelMode: 'calculator', scientific: true },
    },
    {
      label: 'Temperature',
      positionClass: 'right-[27%] bottom-[8%]',
      icon: Thermometer,
      target: { panelMode: 'convert', convCategory: 'temperature' },
    },
  ];

  const orderedPlans: PlanId[] = ['free', 'pro', 'business'];

  return (
    <div className="w-full min-w-0">
      {/* HERO SECTION — Exact composition adapted to Numera's slate + cobalt palette */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#2563EB] text-white">
        {/* Subtle ambient glowing orbs matching reference composition */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-blue-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:block absolute top-1/3 right-[12%] w-10 h-10 rounded-full bg-blue-400/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:block absolute bottom-[18%] left-[18%] w-3.5 h-3.5 rounded-full bg-blue-300/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 right-0 w-96 h-96 rounded-full bg-blue-400/15 blur-3xl"
        />

        {/* Floating Perimeter Category Shortcuts (Desktop lg+) */}
        <div className="hidden lg:block">
          {floatingCategoryNodes.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onLaunchCalculator(item.target)}
                className={`absolute ${item.positionClass} z-10 flex flex-col items-center gap-1.5 text-white/80 hover:text-white transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-lg p-1.5`}
              >
                <Icon className="w-6 h-6 stroke-[1.75]" aria-hidden="true" />
                <span className="text-[11px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Center Hero Content */}
        <div className="relative z-20 max-w-4xl mx-auto px-4 sm:px-8 py-16 sm:py-24 lg:py-28 text-center">
          <div className="inline-flex items-center px-4 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-blue-100 backdrop-blur-xs mb-6">
            Discover the future of calculations
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-white leading-[1.08] text-balance">
            One Platform,
            <br />
            Infinite Calculations
          </h1>

          <p className="mt-5 text-sm sm:text-base text-blue-100/90 max-w-xl mx-auto leading-relaxed">
            Discover the power of Numera — your go-to calculation platform for students,
            professionals, business owners, and everyday users. From simple math to
            scientific graphing and unit conversions, we&apos;ve got you covered.
          </p>

          {/* Search Bar */}
          <div className="mt-8 max-w-xl mx-auto relative">
            <form onSubmit={handleSearchSubmit} className="relative">
              <label htmlFor="home-calculator-search" className="sr-only">
                Search a calculator or enter an expression
              </label>
              <input
                id="home-calculator-search"
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => {
                  window.setTimeout(() => setSearchFocused(false), 160);
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search a calculator or type an expression..."
                autoComplete="off"
                className="w-full h-12 sm:h-13 rounded-full bg-white text-slate-900 placeholder:text-slate-400 pl-6 pr-14 text-sm sm:text-base shadow-xl focus:outline-none focus:ring-4 focus:ring-blue-300/40"
              />
              <button
                type="submit"
                aria-label="Search calculators"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            {searchFocused && (matchedTools.length > 0 || isExpressionQuery) && (
              <div
                role="listbox"
                aria-label="Calculator suggestions"
                className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-left z-30"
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
                        Open expression in Calculator
                      </p>
                      <p className="text-sm font-mono text-slate-900 dark:text-white truncate">
                        {searchQuery.trim()}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  </button>
                )}

                {matchedTools.map((tool) => (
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
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Dual Centered Pill Action Buttons matching reference */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => scrollToSection('popular-calculators')}
              className="px-6 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/20 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Popular Calculators
            </button>
            <button
              type="button"
              onClick={() => onLaunchCalculator({ panelMode: 'calculator' })}
              className="px-6 py-2.5 rounded-full bg-white hover:bg-blue-50 text-blue-700 text-sm font-semibold shadow-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              All Calculators
            </button>
          </div>
        </div>
      </section>

      {/* POPULAR CALCULATORS */}
      <section
        id="popular-calculators"
        className="max-w-[1160px] mx-auto px-4 sm:px-8 py-14 sm:py-16"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              Ready to use right away
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Popular Calculators
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-xl">
              Jump directly into the calculation workspace pre-configured for the task you need.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onLaunchCalculator({ panelMode: 'calculator' })}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            <span>Open Workspace</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              title: 'Standard Calculator',
              meta: 'Included on Free',
              description:
                'Keyboard and keypad arithmetic with operator precedence, percentages, and instant live preview.',
              icon: Calculator,
              cta: 'Launch Standard',
              target: { panelMode: 'calculator', scientific: false } as CalculatorLaunchTarget,
            },
            {
              title: 'Scientific Calculator',
              meta: 'Pro & Business',
              description:
                'Trigonometry (sin, cos, tan), logarithms (log, ln), square roots, powers, π, e, and DEG/RAD switching.',
              icon: Atom,
              cta: 'Open Scientific',
              target: { panelMode: 'calculator', scientific: true } as CalculatorLaunchTarget,
            },
            {
              title: 'Function Grapher',
              meta: 'Pro & Business',
              description:
                'Interactive f(x) curve plotting with asymptote handling, zoom controls, pan, and trace inspection.',
              icon: LineChart,
              cta: 'Launch Grapher',
              target: {
                panelMode: 'calculator',
                scientific: true,
                graphOpen: true,
                graphExpression: 'sin(x)',
              } as CalculatorLaunchTarget,
            },
            {
              title: 'Length Converter',
              meta: 'All Plans · Free',
              description:
                'Convert meters, feet, inches, centimeters, millimeters, yards, kilometers, and miles simultaneously.',
              icon: Ruler,
              cta: 'Convert Length',
              target: { panelMode: 'convert', convCategory: 'length' } as CalculatorLaunchTarget,
            },
            {
              title: 'Weight & Mass Converter',
              meta: 'All Plans · Free',
              description:
                'Switch cleanly between kilograms, pounds, ounces, grams, milligrams, metric tons, and stones.',
              icon: Scale,
              cta: 'Convert Weight',
              target: { panelMode: 'convert', convCategory: 'weight' } as CalculatorLaunchTarget,
            },
            {
              title: 'Temperature Converter',
              meta: 'All Plans · Free',
              description:
                'Convert Celsius (°C), Fahrenheit (°F), and Kelvin (K) with live conversion formulas shown.',
              icon: Thermometer,
              cta: 'Convert Temperature',
              target: {
                panelMode: 'convert',
                convCategory: 'temperature',
              } as CalculatorLaunchTarget,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                type="button"
                onClick={() => onLaunchCalculator(item.target)}
                className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500/60 dark:hover:border-blue-500/60 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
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
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  <span>{item.cta}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* CALCULATOR CATEGORIES */}
      <section
        id="calculator-categories"
        className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
      >
        <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-14 sm:py-16">
          <div className="max-w-xl mb-8">
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              Organized by workflow
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Calculator Categories
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Select a category to open the matching Numera tool or jump straight to your saved records.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              {
                name: 'Basic Math',
                detail: 'Arithmetic & %',
                icon: Calculator,
                action: () => onLaunchCalculator({ workspaceSection: 'calculator', panelMode: 'calculator', scientific: false }),
              },
              {
                name: 'Scientific',
                detail: 'Trig & Logs',
                icon: Atom,
                action: () => onLaunchCalculator({ workspaceSection: 'calculator', panelMode: 'calculator', scientific: true }),
              },
              {
                name: 'Graphing',
                detail: 'Plot f(x)',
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
                name: 'Financial (Pro)',
                detail: '6 Finance Tools',
                icon: BadgeDollarSign,
                action: () =>
                  onLaunchCalculator({
                    workspaceSection: 'financial',
                    financialToolId: 'compound_interest',
                  }),
              },
              {
                name: 'Business Suite',
                detail: 'Smart Workspace',
                icon: Briefcase,
                action: () =>
                  onLaunchCalculator({
                    workspaceSection: 'business',
                    businessSubView: 'workspace',
                  }),
              },
              {
                name: 'Length',
                detail: '8 Units',
                icon: Ruler,
                action: () => onLaunchCalculator({ workspaceSection: 'calculator', panelMode: 'convert', convCategory: 'length' }),
              },
              {
                name: 'Weight',
                detail: '7 Units',
                icon: Scale,
                action: () => onLaunchCalculator({ workspaceSection: 'calculator', panelMode: 'convert', convCategory: 'weight' }),
              },
              {
                name: 'Temperature',
                detail: '°C · °F · K',
                icon: Thermometer,
                action: () =>
                  onLaunchCalculator({ workspaceSection: 'calculator', panelMode: 'convert', convCategory: 'temperature' }),
              },
            ].map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={cat.action}
                  className="bg-[#F6F7F9] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-600 dark:hover:border-blue-500 rounded-xl p-4 flex flex-col items-start gap-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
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

      {/* FEATURES & BENEFITS — BUILT FOR EVERYONE */}
      <section id="features" className="max-w-[1160px] mx-auto px-4 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              Built for accuracy and speed
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              One workspace for students, professionals, and everyday math
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Numera keeps standard arithmetic, unit conversions, scientific expressions,
              function plotting, and saved history in a single clean interface without browser clutter.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onLaunchCalculator({ panelMode: 'calculator' })}
                className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Try Calculator Free
              </button>
              <button
                type="button"
                onClick={authUser ? onOpenDashboard : () => onOpenAuth('register')}
                className="px-4 py-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {authUser ? 'Go to Dashboard' : 'Create Free Account'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                icon: GraduationCap,
                title: 'For Students & Educators',
                body: 'Work through algebra, trigonometry, and f(x) graphs with clean DEG/RAD angle controls and step-by-step recall.',
              },
              {
                icon: Briefcase,
                title: 'For Business Owners',
                body: 'Run quick margin, tax, percentage, and unit calculations without spreadsheets slowing down daily decisions.',
              },
              {
                icon: History,
                title: 'Saved History & Recall',
                body: 'Save up to 10 recent records on Free or unlock unlimited saved calculation history on Pro and Business.',
              },
              {
                icon: UserCheck,
                title: 'Simple NGN & USD Billing',
                body: 'Start on Free or upgrade monthly via Paystack to Pro or Business in Naira (₦) or US Dollars ($).',
              },
            ].map((benefit) => {
              const Icon = benefit.icon;
              return (
                <div
                  key={benefit.title}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2"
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

      {/* PLANS OVERVIEW (Free, Pro, Business — synced directly with PLANS & Paystack) */}
      <section
        id="plans-overview"
        className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
      >
        <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-14 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                Transparent monthly pricing
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Plans for every workload
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-xl">
                Start on Free, or unlock advanced financial calculators, business tools,
                ad-free access, and unlimited history with Pro and Business.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <CurrencySwitcher currency={currency} onChange={onCurrencyChange} />
              <button
                type="button"
                onClick={onOpenPlans}
                className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Compare All Plans
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {orderedPlans.map((planId) => {
              const planDef = PLANS[planId];
              const priceLabel = planDef.prices[currency].label;
              const isCurrent = currentPlan === planId;
              const isFeatured = planId === 'pro';

              return (
                <div
                  key={planId}
                  className={`rounded-xl p-6 flex flex-col justify-between gap-6 border ${
                    isFeatured
                      ? 'bg-[#F6F7F9] dark:bg-slate-950 border-blue-600 dark:border-blue-500'
                      : 'bg-[#F6F7F9] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {planDef.kicker}
                      </p>
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                          {planDef.name}
                        </h3>
                        {isFeatured && (
                          <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                            Most Popular
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-baseline gap-1 tabular-nums">
                      <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                        {priceLabel}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">/ month</span>
                    </div>

                    <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      {planDef.summaryFeatures(currency, priceLabel).map((feat) => (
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
                      {isCurrent ? 'Open Free Calculator' : 'Start Free'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        isCurrent ? onOpenDashboard() : onSelectPaidPlan(planId)
                      }
                      className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        isFeatured
                          ? 'bg-blue-600 hover:bg-blue-700 text-white'
                          : 'bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900'
                      }`}
                    >
                      {isCurrent
                        ? 'Current Plan · Dashboard'
                        : `Choose ${planDef.name}`}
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
          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-medium text-blue-100">Ready in seconds</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Start calculating with Numera today
            </h2>
            <p className="text-sm text-blue-100/90">
              Run instant calculations and unit conversions right in your browser, or sign in to
              save history and unlock scientific graphing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onLaunchCalculator({ panelMode: 'calculator' })}
              className="px-5 py-2.5 rounded-lg bg-white hover:bg-blue-50 text-blue-700 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Open Calculator
            </button>
            <button
              type="button"
              onClick={authUser ? onOpenDashboard : () => onOpenAuth('register')}
              className="px-5 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-white text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {authUser ? 'View Dashboard' : 'Sign Up Free'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
