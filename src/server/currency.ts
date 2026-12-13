export type SupportedCurrency = 'NGN' | 'USD';
export type PlanId = 'free' | 'pro' | 'business';
export type PaidPlanId = 'pro' | 'business';

export interface PlanPricing {
  currency: SupportedCurrency;
  symbol: string;
  majorAmount: number;
  minorAmount: number;
  formattedPrice: string;
}

export const SUPPORTED_CURRENCIES: readonly SupportedCurrency[] = ['NGN', 'USD'];

export const CURRENCY_META: Record<
  SupportedCurrency,
  { code: SupportedCurrency; symbol: string; name: string }
> = {
  NGN: { code: 'NGN', symbol: '₦', name: 'Nigerian Naira' },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar' },
};

export const SERVER_PLAN_PRICING: Record<
  PlanId,
  Record<SupportedCurrency, { majorAmount: number; defaultMinorAmount: number }>
> = {
  free: {
    NGN: { majorAmount: 0, defaultMinorAmount: 0 },
    USD: { majorAmount: 0, defaultMinorAmount: 0 },
  },
  pro: {
    NGN: { majorAmount: 2000, defaultMinorAmount: 200000 },
    USD: { majorAmount: 2, defaultMinorAmount: 200 },
  },
  business: {
    NGN: { majorAmount: 5000, defaultMinorAmount: 500000 },
    USD: { majorAmount: 5, defaultMinorAmount: 500 },
  },
};

export function isSupportedCurrency(value: unknown): value is SupportedCurrency {
  return value === 'NGN' || value === 'USD';
}

export function normalizeCurrency(
  value: unknown,
  fallback: SupportedCurrency = 'USD'
): SupportedCurrency {
  if (typeof value === 'string') {
    const upper = value.trim().toUpperCase();
    if (upper === 'NGN' || upper === 'USD') {
      return upper;
    }
  }
  return fallback;
}

export function formatCurrencyAmount(
  majorAmount: number,
  currency: SupportedCurrency
): string {
  const symbol = CURRENCY_META[currency].symbol;
  const formatted = majorAmount.toLocaleString('en-US', {
    maximumFractionDigits: Number.isInteger(majorAmount) ? 0 : 2,
  });
  return `${symbol}${formatted}`;
}

export function formatMinorAmount(
  minorAmount: number,
  currency: SupportedCurrency
): string {
  return formatCurrencyAmount(minorAmount / 100, currency);
}

export interface CountryDetectionResult {
  countryCode: string | null;
  currency: SupportedCurrency;
  source: 'geo-header' | 'accept-language' | 'default';
}

const GEO_HEADER_NAMES = [
  'cf-ipcountry',
  'x-vercel-ip-country',
  'x-appengine-country',
  'x-cloud-run-country',
  'x-country',
  'x-nf-country',
  'x-geo-country',
  'x-country-code',
] as const;

export function currencyForCountry(countryCode: string | null | undefined): SupportedCurrency {
  if (!countryCode) return 'USD';
  const normalized = countryCode.trim().toUpperCase();
  if (normalized === 'NG') return 'NGN';
  if (normalized === 'US') return 'USD';
  return 'USD';
}

export function detectCountryAndCurrency(
  headers: Record<string, string | string[] | undefined>
): CountryDetectionResult {
  const normalizedHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (typeof v === 'string') {
      normalizedHeaders[k.toLowerCase()] = v;
    } else if (Array.isArray(v) && typeof v[0] === 'string') {
      normalizedHeaders[k.toLowerCase()] = v[0];
    }
  }

  for (const headerName of GEO_HEADER_NAMES) {
    const raw = normalizedHeaders[headerName];
    if (raw) {
      const code = raw.trim().toUpperCase();
      if (/^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'T1') {
        return {
          countryCode: code,
          currency: currencyForCountry(code),
          source: 'geo-header',
        };
      }
    }
  }

  const nfGeoHeader = normalizedHeaders['x-nf-geo'];
  if (nfGeoHeader) {
    try {
      const parsed = JSON.parse(Buffer.from(nfGeoHeader, 'base64').toString('utf8')) as {
        country?: { code?: unknown };
      };
      if (typeof parsed.country?.code === 'string') {
        const code = parsed.country.code.trim().toUpperCase();
        if (/^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'T1') {
          return {
            countryCode: code,
            currency: currencyForCountry(code),
            source: 'geo-header',
          };
        }
      }
    } catch {
      // Ignore malformed x-nf-geo header
    }
  }

  const acceptLanguage = normalizedHeaders['accept-language'];
  if (acceptLanguage) {
    const firstLocale = acceptLanguage.split(',')[0]?.split(';')[0]?.trim() ?? '';
    const regionMatch = firstLocale.match(/^[a-z]{2,3}[-_]([A-Z]{2})$/i);
    if (regionMatch) {
      const code = regionMatch[1].toUpperCase();
      return {
        countryCode: code,
        currency: currencyForCountry(code),
        source: 'accept-language',
      };
    }
  }

  return {
    countryCode: null,
    currency: 'USD',
    source: 'default',
  };
}
