export type SupportedCurrency = 'NGN' | 'USD';
export type PlanId = 'free' | 'pro' | 'business';
export type PaidPlanId = 'pro' | 'business';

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
  features: (currency: SupportedCurrency, priceLabel: string) => string[];
}

export interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  timestamp: string;
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    kicker: 'For trying out the calculator',
    name: 'Free',
    prices: {
      NGN: { major: 0, minor: 0, label: '₦0' },
      USD: { major: 0, minor: 0, label: '$0' },
    },
    descriptionByCurrency: {
      NGN: 'Includes 5 free calculations before a monthly plan is required.',
      USD: 'Includes 5 free calculations before a monthly plan is required.',
    },
    shortDescription: '5 free calculations included.',
    limit: 5,
    features: () => [
      '5 calculations included',
      'Standard arithmetic (+, −, ×, ÷, %)',
      'Keyboard & keypad input',
    ],
  },
  pro: {
    id: 'pro',
    kicker: 'For regular individual use',
    name: 'Pro Plan',
    prices: {
      NGN: { major: 2000, minor: 200000, label: '₦2,000' },
      USD: { major: 2, minor: 200, label: '$2' },
    },
    descriptionByCurrency: {
      NGN: 'Includes 100 calculations per month with cloud history, recall and copy.',
      USD: 'Includes 100 calculations per month with cloud history, recall and copy.',
    },
    shortDescription: '100 calculations per month, scientific mode & live graphing.',
    limit: 100,
    features: (_currency, priceLabel) => [
      '100 calculations per month',
      'Scientific mode (sin, cos, tan, log, ln, xʸ)',
      'Live function graphing (f(x))',
      'Saved calculation history & recall',
      `Billed ${priceLabel} monthly`,
    ],
  },
  business: {
    id: 'business',
    kicker: 'For heavy & team use',
    name: 'Business Plan',
    prices: {
      NGN: { major: 5000, minor: 500000, label: '₦5,000' },
      USD: { major: 5, minor: 500, label: '$5' },
    },
    descriptionByCurrency: {
      NGN: 'Unlimited calculations per month for teams and high-volume work.',
      USD: 'Unlimited calculations per month for teams and high-volume work.',
    },
    shortDescription: 'Unlimited calculations, scientific mode & live graphing.',
    limit: null,
    features: (_currency, priceLabel) => [
      'Unlimited calculations per month',
      'Scientific mode (sin, cos, tan, log, ln, xʸ)',
      'Live function graphing (f(x))',
      'Saved calculation history & Paystack portal',
      `Billed ${priceLabel} monthly`,
    ],
  },
};

export const STORAGE_KEYS = {
  theme: 'numera_theme_v1',
  currencyOverride: 'numera_currency_v1',
  guestHistory: 'numera_guest_history_v1',
} as const;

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
    return `Free plan · ${remaining} of 5 calculations left`;
  }
  if (plan === 'pro') {
    const remaining = getRemainingCalculations('pro', used) ?? 0;
    const label = PLANS.pro.prices[currency].label;
    return `Pro Plan (${label}/month) · ${remaining} of 100 calculations left`;
  }
  const label = PLANS.business.prices[currency].label;
  return `Business Plan (${label}/month) · Unlimited calculations`;
}
