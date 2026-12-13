export type SupportedCurrency = 'NGN' | 'USD';
export type PlanId = 'free' | 'pro' | 'business';
export type PaidPlanId = 'pro' | 'business';

export interface PlanFeatureItem {
  label: string;
  subItems?: string[];
}

export interface PlanDefinition {
  id: PlanId;
  kicker: string;
  name: string;
  prices: Record<
    SupportedCurrency,
    {
      major: number;
      minor: number;
      label: string;
    }
  >;
  descriptionByCurrency: Record<SupportedCurrency, string>;
  shortDescription: string;
  limit: number | null;
  historyLimit: number | null;
  summaryFeatures: (currency: SupportedCurrency, priceLabel: string) => string[];
  featureItems: (currency: SupportedCurrency, priceLabel: string) => PlanFeatureItem[];
  features: (currency: SupportedCurrency, priceLabel: string) => string[];
}

export interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  timestamp: string;
}

export const FREE_HISTORY_LIMIT = 10;

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    kicker: 'Everyday essentials',
    name: 'Free',
    prices: {
      NGN: { major: 0, minor: 0, label: '₦0' },
      USD: { major: 0, minor: 0, label: '$0' },
    },
    descriptionByCurrency: {
      NGN: 'Essential everyday calculation tools with standard explanations and ad-supported access.',
      USD: 'Essential everyday calculation tools with standard explanations and ad-supported access.',
    },
    shortDescription:
      'Basic everyday calculators, max 10 saved history records, and standard explanations.',
    limit: 5,
    historyLimit: FREE_HISTORY_LIMIT,
    summaryFeatures: () => [
      'Basic everyday calculators',
      'Basic calculation results',
      'Maximum of 10 saved calculation history records',
      'Standard calculation explanations',
      'Advertisements',
    ],
    featureItems: () => [
      { label: 'Basic everyday calculators' },
      { label: 'Basic calculation results' },
      { label: 'Maximum of 10 saved calculation history records' },
      { label: 'Standard calculation explanations' },
      { label: 'Advertisements' },
    ],
    features: () => [
      'Basic everyday calculators',
      'Basic calculation results',
      'Maximum of 10 saved calculation history records',
      'Standard calculation explanations',
      'Advertisements',
    ],
  },
  pro: {
    id: 'pro',
    kicker: 'For individuals & financial planning',
    name: 'Pro',
    prices: {
      NGN: { major: 2000, minor: 200000, label: '₦2,000' },
      USD: { major: 2, minor: 200, label: '$2' },
    },
    descriptionByCurrency: {
      NGN: 'Ad-free calculations with unlimited history, advanced financial calculators, and PDF reports.',
      USD: 'Ad-free calculations with unlimited history, advanced financial calculators, and PDF reports.',
    },
    shortDescription:
      'Unlimited history, 6 advanced financial calculators, PDF reports & ad-free.',
    limit: 100,
    historyLimit: null,
    summaryFeatures: (_currency, priceLabel) => [
      'Everything in Free',
      'Unlimited saved calculation history',
      '6 advanced financial calculators (Compound interest, Investment, Loan, Savings, Margin, Break-even)',
      'Downloadable PDF calculation reports',
      'Detailed formula explanations',
      `Ad-free experience · ${priceLabel}/month`,
    ],
    featureItems: () => [
      { label: 'Everything in Free' },
      { label: 'Unlimited saved calculation history' },
      {
        label: 'Advanced financial calculators',
        subItems: [
          'Compound interest calculator',
          'Investment return calculator',
          'Advanced loan calculator',
          'Savings goal calculator',
          'Profit margin and markup calculators',
          'Break-even calculator',
        ],
      },
      { label: 'Scientific mode & live function graphing' },
      { label: 'Downloadable PDF calculation reports' },
      { label: 'Detailed formula explanations' },
      { label: 'Ad-free experience' },
    ],
    features: (_currency, priceLabel) => [
      'Everything in Free',
      'Unlimited saved calculation history',
      'Advanced financial calculators (Compound interest, Investment return, Advanced loan, Savings goal, Profit margin & markup, Break-even)',
      'Downloadable PDF calculation reports',
      'Detailed formula explanations',
      `Ad-free experience · Billed ${priceLabel} monthly`,
    ],
  },
  business: {
    id: 'business',
    kicker: 'For businesses & pricing workflows',
    name: 'Business',
    prices: {
      NGN: { major: 5000, minor: 500000, label: '₦5,000' },
      USD: { major: 5, minor: 500, label: '$5' },
    },
    descriptionByCurrency: {
      NGN: 'Full business profit, pricing & financial reporting suite with Smart Workspace.',
      USD: 'Full business profit, pricing & financial reporting suite with Smart Workspace.',
    },
    shortDescription:
      'Business profit & pricing suite, financial reports, Smart Workspace & exports.',
    limit: null,
    historyLimit: null,
    summaryFeatures: (_currency, priceLabel) => [
      'Everything in Pro',
      '7 business calculators (Profit, Pricing, P&L, Expenses, Sales revenue, Break-even, Discount)',
      'Advanced financial reports & margin analysis',
      'Personalised Smart Workspace & what-if scenario comparisons',
      'Exportable business reports',
      `Ad-free · Billed ${priceLabel}/month`,
    ],
    featureItems: () => [
      { label: 'Everything in Pro' },
      {
        label: 'Business calculators',
        subItems: [
          'Business profit calculator',
          'Product pricing calculator',
          'Profit and loss calculator',
          'Business expenses calculator',
          'Sales revenue calculator',
          'Business break-even calculator',
          'Business discount calculator',
        ],
      },
      {
        label: 'Advanced financial reports',
        subItems: [
          'Revenue, expense and profit summaries',
          'Profit margin analysis',
          'Product performance comparisons',
        ],
      },
      {
        label: 'Personalised business calculation workspace',
        subItems: ['Smart Workspace', 'What-if scenario comparisons'],
      },
      { label: 'Exportable business reports' },
    ],
    features: (_currency, priceLabel) => [
      'Everything in Pro',
      'Business profit, product pricing, P&L, expenses, sales revenue, break-even & discount calculators',
      'Advanced financial reports (Revenue/expense summaries, Margin analysis, Product comparisons)',
      'Personalised Smart Workspace & what-if scenario comparisons',
      'Exportable business reports',
      `Billed ${priceLabel} monthly`,
    ],
  },
};

export const STORAGE_KEYS = {
  theme: 'numera_theme_v1',
  currencyOverride: 'numera_currency_v1',
  guestHistory: 'numera_guest_history_v1',
} as const;

export function capHistoryForPlan(
  items: HistoryItem[],
  plan: PlanId
): HistoryItem[] {
  const historyLimit = PLANS[plan].historyLimit;
  if (historyLimit === null) return items;
  return items.slice(0, historyLimit);
}

export function formatMoneyFromMinor(
  minorAmount: number,
  currency: SupportedCurrency
): string {
  const symbol = currency === 'NGN' ? '₦' : '$';
  const major = minorAmount / 100;
  return `${symbol}${major.toLocaleString('en-US', {
    maximumFractionDigits: Number.isInteger(major) ? 0 : 2,
  })}`;
}

export function isValidBillingEmail(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function getRemainingCalculations(plan: PlanId, used: number): number | null {
  const limit = PLANS[plan].limit;
  if (limit === null) return null;
  return Math.max(0, limit - used);
}

export function isPlanLimitReached(plan: PlanId, used: number): boolean {
  const remaining = getRemainingCalculations(plan, used);
  return remaining !== null && remaining <= 0;
}

export function getPlanStatusSummary(
  plan: PlanId,
  used: number,
  currency: SupportedCurrency = 'USD'
): string {
  if (plan === 'free') {
    const remaining = getRemainingCalculations('free', used) ?? 0;
    return `Free · ${remaining} of 5 calculations left`;
  }
  if (plan === 'pro') {
    const remaining = getRemainingCalculations('pro', used) ?? 0;
    const label = PLANS.pro.prices[currency].label;
    return `Pro (${label}/month) · ${remaining} of 100 calculations left`;
  }
  const label = PLANS.business.prices[currency].label;
  return `Business (${label}/month) · Unlimited calculations`;
}
