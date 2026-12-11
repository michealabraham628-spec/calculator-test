import crypto from 'node:crypto';
import {
  SERVER_PLAN_PRICING,
  formatMinorAmount,
  normalizeCurrency,
  type PaidPlanId,
  type PlanId,
  type SupportedCurrency,
} from './currency.ts';

export type SubscriptionStatus =
  | 'active'
  | 'non-renewing'
  | 'attention'
  | 'cancelled'
  | 'expired';

export interface PaystackServerConfig {
  secretKey: string;
  publicKey: string;
  webhookSecret: string;
  planCodes: {
    pro: Record<SupportedCurrency, string>;
    business: Record<SupportedCurrency, string>;
  };
  amountsMinor: {
    pro: Record<SupportedCurrency, number>;
    business: Record<SupportedCurrency, number>;
  };
}

export interface PaystackSubscriptionRecord {
  email: string;
  userId: string | null;
  planId: PlanId;
  currency: SupportedCurrency;
  status: SubscriptionStatus;
  subscriptionCode: string | null;
  customerCode: string | null;
  planCode: string | null;
  lastReference: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  nextPaymentDate: string | null;
  cancelledAt: string | null;
  updatedAt: string;
}

export interface PaystackPublicConfig {
  configured: boolean;
  mode: 'live' | 'test' | 'unconfigured';
  publicKey: string;
  currencies: SupportedCurrency[];
  planCodesConfigured: {
    NGN: { pro: boolean; business: boolean };
    USD: { pro: boolean; business: boolean };
  };
  plans: {
    free: {
      limit: number;
      NGN: { amountMinor: number; formatted: string; hasPlanCode: boolean };
      USD: { amountMinor: number; formatted: string; hasPlanCode: boolean };
    };
    pro: {
      limit: number;
      NGN: { amountMinor: number; formatted: string; hasPlanCode: boolean };
      USD: { amountMinor: number; formatted: string; hasPlanCode: boolean };
    };
    business: {
      limit: null;
      NGN: { amountMinor: number; formatted: string; hasPlanCode: boolean };
      USD: { amountMinor: number; formatted: string; hasPlanCode: boolean };
    };
  };
}

export interface StartupEnvDiagnostics {
  supabaseConfigured: boolean;
  paystackConfigured: boolean;
  paystackMode: 'live' | 'test' | 'unconfigured';
  webhookConfigured: boolean;
  ngnPlanCodesConfigured: boolean;
  usdPlanCodesConfigured: boolean;
  missingRequired: string[];
  missingOptional: string[];
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) return fallback;
  return n;
}

export function loadPaystackConfig(
  env: Record<string, string | undefined> = process.env
): PaystackServerConfig {
  const secretKey = (env.PAYSTACK_SECRET_KEY ?? '').trim();
  const publicKey = (env.PAYSTACK_PUBLIC_KEY ?? '').trim();
  const webhookSecret = (env.PAYSTACK_WEBHOOK_SECRET ?? '').trim() || secretKey;

  const legacyProCode = (env.PAYSTACK_PRO_PLAN_CODE ?? '').trim();
  const legacyBizCode = (env.PAYSTACK_BUSINESS_PLAN_CODE ?? '').trim();
  const legacyCurrency = normalizeCurrency(env.PAYSTACK_CURRENCY, 'USD');

  const proNgnCode =
    (env.PAYSTACK_PRO_NGN_PLAN_CODE ?? '').trim() ||
    (legacyCurrency === 'NGN' ? legacyProCode : '');
  const businessNgnCode =
    (env.PAYSTACK_BUSINESS_NGN_PLAN_CODE ?? '').trim() ||
    (legacyCurrency === 'NGN' ? legacyBizCode : '');

  const proUsdCode =
    (env.PAYSTACK_PRO_USD_PLAN_CODE ?? '').trim() ||
    (legacyCurrency === 'USD' ? legacyProCode : '');
  const businessUsdCode =
    (env.PAYSTACK_BUSINESS_USD_PLAN_CODE ?? '').trim() ||
    (legacyCurrency === 'USD' ? legacyBizCode : '');

  const proNgnAmountMinor = parsePositiveInt(
    env.PAYSTACK_PRO_NGN_AMOUNT,
    SERVER_PLAN_PRICING.pro.NGN.defaultMinorAmount
  );
  const businessNgnAmountMinor = parsePositiveInt(
    env.PAYSTACK_BUSINESS_NGN_AMOUNT,
    SERVER_PLAN_PRICING.business.NGN.defaultMinorAmount
  );
  const proUsdAmountMinor = parsePositiveInt(
    env.PAYSTACK_PRO_USD_AMOUNT,
    SERVER_PLAN_PRICING.pro.USD.defaultMinorAmount
  );
  const businessUsdAmountMinor = parsePositiveInt(
    env.PAYSTACK_BUSINESS_USD_AMOUNT,
    SERVER_PLAN_PRICING.business.USD.defaultMinorAmount
  );

  return {
    secretKey,
    publicKey,
    webhookSecret,
    planCodes: {
      pro: {
        NGN: proNgnCode,
        USD: proUsdCode,
      },
      business: {
        NGN: businessNgnCode,
        USD: businessUsdCode,
      },
    },
    amountsMinor: {
      pro: {
        NGN: proNgnAmountMinor,
        USD: proUsdAmountMinor,
      },
      business: {
        NGN: businessNgnAmountMinor,
        USD: businessUsdAmountMinor,
      },
    },
  };
}

export function validateEnvironmentStartup(
  env: Record<string, string | undefined> = process.env
): StartupEnvDiagnostics {
  const paystack = loadPaystackConfig(env);
  const supabaseUrl = (env.SUPABASE_URL ?? '').trim();
  const supabaseSecret = (env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();

  const missingRequired: string[] = [];
  if (!supabaseUrl) missingRequired.push('SUPABASE_URL');
  if (!supabaseSecret) missingRequired.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!paystack.secretKey) missingRequired.push('PAYSTACK_SECRET_KEY');
  if (!paystack.publicKey) missingRequired.push('PAYSTACK_PUBLIC_KEY');
  if (!paystack.webhookSecret) missingRequired.push('PAYSTACK_WEBHOOK_SECRET');
  if (!paystack.planCodes.pro.NGN) missingRequired.push('PAYSTACK_PRO_NGN_PLAN_CODE');
  if (!paystack.planCodes.business.NGN) {
    missingRequired.push('PAYSTACK_BUSINESS_NGN_PLAN_CODE');
  }

  const missingOptional: string[] = [];
  if (!paystack.planCodes.pro.USD) missingOptional.push('PAYSTACK_PRO_USD_PLAN_CODE');
  if (!paystack.planCodes.business.USD) {
    missingOptional.push('PAYSTACK_BUSINESS_USD_PLAN_CODE');
  }

  let paystackMode: 'live' | 'test' | 'unconfigured' = 'unconfigured';
  if (paystack.secretKey) {
    paystackMode = paystack.secretKey.startsWith('sk_live_') ? 'live' : 'test';
  }

  return {
    supabaseConfigured: Boolean(supabaseUrl && supabaseSecret),
    paystackConfigured: Boolean(paystack.secretKey),
    paystackMode,
    webhookConfigured: Boolean(paystack.webhookSecret),
    ngnPlanCodesConfigured: Boolean(
      paystack.planCodes.pro.NGN && paystack.planCodes.business.NGN
    ),
    usdPlanCodesConfigured: Boolean(
      paystack.planCodes.pro.USD && paystack.planCodes.business.USD
    ),
    missingRequired,
    missingOptional,
  };
}

export function getPublicPaystackConfig(
  config: PaystackServerConfig
): PaystackPublicConfig {
  const configured = Boolean(config.secretKey);
  let mode: 'live' | 'test' | 'unconfigured' = 'unconfigured';
  if (configured) {
    mode = config.secretKey.startsWith('sk_live_') ? 'live' : 'test';
  }

  return {
    configured,
    mode,
    publicKey: config.publicKey,
    currencies: ['NGN', 'USD'],
    planCodesConfigured: {
      NGN: {
        pro: Boolean(config.planCodes.pro.NGN),
        business: Boolean(config.planCodes.business.NGN),
      },
      USD: {
        pro: Boolean(config.planCodes.pro.USD),
        business: Boolean(config.planCodes.business.USD),
      },
    },
    plans: {
      free: {
        limit: 5,
        NGN: { amountMinor: 0, formatted: '₦0', hasPlanCode: true },
        USD: { amountMinor: 0, formatted: '$0', hasPlanCode: true },
      },
      pro: {
        limit: 100,
        NGN: {
          amountMinor: config.amountsMinor.pro.NGN,
          formatted: formatMinorAmount(config.amountsMinor.pro.NGN, 'NGN'),
          hasPlanCode: Boolean(config.planCodes.pro.NGN),
        },
        USD: {
          amountMinor: config.amountsMinor.pro.USD,
          formatted: formatMinorAmount(config.amountsMinor.pro.USD, 'USD'),
          hasPlanCode: Boolean(config.planCodes.pro.USD),
        },
      },
      business: {
        limit: null,
        NGN: {
          amountMinor: config.amountsMinor.business.NGN,
          formatted: formatMinorAmount(config.amountsMinor.business.NGN, 'NGN'),
          hasPlanCode: Boolean(config.planCodes.business.NGN),
        },
        USD: {
          amountMinor: config.amountsMinor.business.USD,
          formatted: formatMinorAmount(config.amountsMinor.business.USD, 'USD'),
          hasPlanCode: Boolean(config.planCodes.business.USD),
        },
      },
    },
  };
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidPaystackReference(reference: string): boolean {
  return /^[a-zA-Z0-9._-]{6,128}$/.test(reference.trim());
}

export function isValidSubscriptionCode(code: string): boolean {
  return /^SUB_[a-zA-Z0-9]+$/.test(code.trim());
}

export function isPaidPlanId(value: unknown): value is PaidPlanId {
  return value === 'pro' || value === 'business';
}

export function generatePaystackReference(planId: PaidPlanId): string {
  const suffix = crypto.randomBytes(8).toString('hex');
  return `numera_${planId}_${Date.now()}_${suffix}`;
}

export function sanitizeCallbackUrl(
  rawUrl: string | undefined,
  requestOrigin: string
): string {
  let originUrl: URL;
  try {
    originUrl = new URL(requestOrigin);
  } catch {
    return '/';
  }

  if (!rawUrl || typeof rawUrl !== 'string') {
    return originUrl.toString();
  }

  try {
    const parsed = new URL(rawUrl, originUrl.origin);
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.origin === originUrl.origin
    ) {
      return parsed.toString();
    }
  } catch {
    // Fallback to request origin if malformed
  }
  return originUrl.origin;
}

export function verifyWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  secret: string
): boolean {
  if (!secret || !signatureHeader || rawBody.length === 0) {
    return false;
  }

  const expectedHex = crypto
    .createHmac('sha512', secret)
    .update(rawBody)
    .digest('hex');

  const actualNormalized = signatureHeader.trim().toLowerCase();
  if (actualNormalized.length !== expectedHex.length) {
    return false;
  }

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expectedHex, 'utf8'),
      Buffer.from(actualNormalized, 'utf8')
    );
  } catch {
    return false;
  }
}

export function getExpectedPlanConfig(
  planId: PaidPlanId,
  currency: SupportedCurrency,
  config: PaystackServerConfig
): { amountMinor: number; planCode: string; currency: SupportedCurrency } {
  return {
    amountMinor: config.amountsMinor[planId][currency],
    planCode: config.planCodes[planId][currency],
    currency,
  };
}

export function buildInitializePayload(params: {
  planId: PaidPlanId;
  currency: SupportedCurrency;
  email: string;
  userId?: string | null;
  reference: string;
  callbackUrl: string;
  config: PaystackServerConfig;
}): Record<string, unknown> {
  const { planId, currency, email, userId, reference, callbackUrl, config } = params;
  const expected = getExpectedPlanConfig(planId, currency, config);

  const payload: Record<string, unknown> = {
    email: normalizeEmail(email),
    amount: expected.amountMinor,
    currency: expected.currency,
    reference,
    callback_url: callbackUrl,
    metadata: {
      app: 'numera',
      planId,
      currency: expected.currency,
      userId: userId ?? undefined,
    },
  };

  if (expected.planCode) {
    payload.plan = expected.planCode;
  }

  return payload;
}

export function extractPaystackPlanCode(data: Record<string, unknown>): string {
  if (typeof data.plan === 'string') return data.plan.trim();
  if (typeof data.plan === 'object' && data.plan !== null) {
    const planObj = data.plan as Record<string, unknown>;
    if (typeof planObj.plan_code === 'string') return planObj.plan_code.trim();
  }
  if (typeof data.plan_object === 'object' && data.plan_object !== null) {
    const planObj = data.plan_object as Record<string, unknown>;
    if (typeof planObj.plan_code === 'string') return planObj.plan_code.trim();
  }
  return '';
}

export function matchPlanCode(
  planCode: string,
  config: PaystackServerConfig
): { planId: PaidPlanId; currency: SupportedCurrency } | null {
  if (!planCode) return null;
  const currencies: SupportedCurrency[] = ['NGN', 'USD'];
  for (const currency of currencies) {
    if (config.planCodes.business[currency] && planCode === config.planCodes.business[currency]) {
      return { planId: 'business', currency };
    }
    if (config.planCodes.pro[currency] && planCode === config.planCodes.pro[currency]) {
      return { planId: 'pro', currency };
    }
  }
  return null;
}

export type VerifiedTransactionOutcome =
  | {
      ok: true;
      planId: PaidPlanId;
      currency: SupportedCurrency;
      paidAmountMinor: number;
      expectedAmountMinor: number;
      planCode: string | null;
      email: string;
      customerCode: string | null;
      subscriptionCode: string | null;
      paystackTransactionId: string | null;
      channel: string | null;
      paidAt: string | null;
      nextPaymentDate: string | null;
    }
  | {
      ok: false;
      reason: 'unsuccessful' | 'mismatch' | 'unknown_plan' | 'invalid_customer';
      message: string;
      paidAmountMinor: number | null;
      currency: string | null;
      planId: PaidPlanId | null;
    };

export function verifyPaystackTransactionData(
  data: Record<string, unknown>,
  config: PaystackServerConfig,
  pendingHint?: { planId: PaidPlanId; currency: SupportedCurrency; expectedAmountMinor: number }
): VerifiedTransactionOutcome {
  const txStatus = typeof data.status === 'string' ? data.status : '';
  const paidAmountMinor = typeof data.amount === 'number' ? data.amount : null;
  const rawCurrency =
    typeof data.currency === 'string' ? data.currency.trim().toUpperCase() : null;

  if (txStatus !== 'success') {
    return {
      ok: false,
      reason: 'unsuccessful',
      message: 'Transaction was not completed successfully.',
      paidAmountMinor,
      currency: rawCurrency,
      planId: pendingHint?.planId ?? null,
    };
  }

  const customer =
    typeof data.customer === 'object' && data.customer !== null
      ? (data.customer as Record<string, unknown>)
      : null;
  const rawEmail = typeof customer?.email === 'string' ? customer.email : '';
  if (!isValidEmail(rawEmail)) {
    return {
      ok: false,
      reason: 'invalid_customer',
      message: 'Verified transaction is missing a valid customer email.',
      paidAmountMinor,
      currency: rawCurrency,
      planId: pendingHint?.planId ?? null,
    };
  }

  const planCode = extractPaystackPlanCode(data);
  const codeMatch = matchPlanCode(planCode, config);

  const metadata =
    typeof data.metadata === 'object' && data.metadata !== null
      ? (data.metadata as Record<string, unknown>)
      : null;

  let resolvedPlan: PaidPlanId | null = codeMatch?.planId ?? pendingHint?.planId ?? null;
  let resolvedCurrency: SupportedCurrency | null =
    codeMatch?.currency ?? pendingHint?.currency ?? null;

  if (!resolvedPlan && metadata && isPaidPlanId(metadata.planId)) {
    resolvedPlan = metadata.planId;
  }
  if (!resolvedCurrency && rawCurrency && (rawCurrency === 'NGN' || rawCurrency === 'USD')) {
    resolvedCurrency = rawCurrency;
  }
  if (!resolvedCurrency && metadata && (metadata.currency === 'NGN' || metadata.currency === 'USD')) {
    resolvedCurrency = metadata.currency;
  }

  if (!resolvedPlan || !resolvedCurrency) {
    // Final strict attempt: match exact currency + configured minor amount
    if (rawCurrency === 'NGN' || rawCurrency === 'USD') {
      if (paidAmountMinor === config.amountsMinor.business[rawCurrency]) {
        resolvedPlan = 'business';
        resolvedCurrency = rawCurrency;
      } else if (paidAmountMinor === config.amountsMinor.pro[rawCurrency]) {
        resolvedPlan = 'pro';
        resolvedCurrency = rawCurrency;
      }
    }
  }

  if (!resolvedPlan || !resolvedCurrency) {
    return {
      ok: false,
      reason: 'unknown_plan',
      message: 'Could not match payment to a valid Numera subscription plan.',
      paidAmountMinor,
      currency: rawCurrency,
      planId: null,
    };
  }

  const expectedAmountMinor =
    pendingHint &&
    pendingHint.planId === resolvedPlan &&
    pendingHint.currency === resolvedCurrency
      ? pendingHint.expectedAmountMinor
      : config.amountsMinor[resolvedPlan][resolvedCurrency];

  if (rawCurrency !== resolvedCurrency) {
    return {
      ok: false,
      reason: 'mismatch',
      message: `Currency mismatch: expected ${resolvedCurrency}, received ${rawCurrency ?? 'unknown'}.`,
      paidAmountMinor,
      currency: rawCurrency,
      planId: resolvedPlan,
    };
  }

  if (paidAmountMinor === null || paidAmountMinor < expectedAmountMinor) {
    return {
      ok: false,
      reason: 'mismatch',
      message: `Amount mismatch: expected at least ${expectedAmountMinor} minor units in ${resolvedCurrency}.`,
      paidAmountMinor,
      currency: rawCurrency,
      planId: resolvedPlan,
    };
  }

  const subscriptionCode =
    typeof data.subscription_code === 'string' && isValidSubscriptionCode(data.subscription_code)
      ? data.subscription_code
      : null;
  const customerCode =
    typeof customer?.customer_code === 'string' ? customer.customer_code : null;
  const paystackTransactionId =
    data.id !== undefined && data.id !== null ? String(data.id) : null;
  const channel = typeof data.channel === 'string' ? data.channel : null;
  const paidAt = typeof data.paid_at === 'string' ? data.paid_at : null;
  const nextPaymentDate =
    typeof data.next_payment_date === 'string' ? data.next_payment_date : null;

  return {
    ok: true,
    planId: resolvedPlan,
    currency: resolvedCurrency,
    paidAmountMinor,
    expectedAmountMinor,
    planCode: planCode || config.planCodes[resolvedPlan][resolvedCurrency] || null,
    email: normalizeEmail(rawEmail),
    customerCode,
    subscriptionCode,
    paystackTransactionId,
    channel,
    paidAt,
    nextPaymentDate,
  };
}

export function buildWebhookEventKey(
  eventName: string,
  data: Record<string, unknown>,
  rawBody: Buffer
): string {
  const ref = typeof data.reference === 'string' ? data.reference.trim() : '';
  const invoiceCode =
    typeof data.invoice_code === 'string' ? data.invoice_code.trim() : '';
  const subCode =
    typeof data.subscription_code === 'string' ? data.subscription_code.trim() : '';
  const idPart =
    data.id !== undefined && data.id !== null ? String(data.id).trim() : '';
  const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16);

  if (eventName === 'charge.success' && ref) {
    return `charge.success:${ref}`;
  }
  if (invoiceCode) {
    return `${eventName}:${invoiceCode}`;
  }
  if (idPart) {
    return `${eventName}:id:${idPart}`;
  }
  if (subCode) {
    return `${eventName}:${subCode}:${payloadHash}`;
  }
  return `${eventName}:${payloadHash}`;
}

export function addOneMonthIso(fromIso?: string | null): string {
  const base = fromIso ? new Date(fromIso) : new Date();
  const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const next = new Date(safeBase.getTime());
  next.setMonth(next.getMonth() + 1);
  return next.toISOString();
}

export function isSubscriptionExpired(
  record: PaystackSubscriptionRecord | null,
  now: Date = new Date()
): boolean {
  if (!record || record.planId === 'free') return false;
  if (record.status === 'cancelled' || record.status === 'expired') return true;
  if (record.status === 'active') {
    if (record.currentPeriodEnd) {
      const endMs = Date.parse(record.currentPeriodEnd);
      // Grace period of 24h for renewal webhook delivery unless explicitly past deadline
      if (!Number.isNaN(endMs) && now.getTime() > endMs + 24 * 60 * 60 * 1000) {
        return true;
      }
    }
    return false;
  }
  // non-renewing or attention: remains valid until currentPeriodEnd or nextPaymentDate
  const expiryIso = record.currentPeriodEnd || record.nextPaymentDate;
  if (!expiryIso) {
    return record.status === 'attention';
  }
  const expiryMs = Date.parse(expiryIso);
  if (Number.isNaN(expiryMs)) return record.status === 'attention';
  return now.getTime() > expiryMs;
}

export function resolveEffectivePlan(
  record: PaystackSubscriptionRecord | null,
  now: Date = new Date()
): PlanId {
  if (!record || record.planId === 'free') return 'free';
  if (isSubscriptionExpired(record, now)) return 'free';
  return record.planId;
}

export function isAdEligibleForPlan(effectivePlan: PlanId): boolean {
  return effectivePlan === 'free';
}

export function processPaystackWebhookEvent(
  eventPayload: unknown,
  config: PaystackServerConfig,
  existingByEmail: PaystackSubscriptionRecord | null
): {
  action: 'upsert_subscription' | 'ignored' | 'rejected_mismatch';
  record: PaystackSubscriptionRecord | null;
  reason?: string;
  resetMonthlyUsage?: boolean;
  transactionUpdate?: {
    reference: string;
    email: string;
    planId: PaidPlanId;
    currency: SupportedCurrency;
    expectedAmountMinor: number;
    paidAmountMinor: number | null;
    status: 'success' | 'failed' | 'mismatch';
    failureReason: string | null;
    paidAt: string | null;
  };
} {
  if (typeof eventPayload !== 'object' || eventPayload === null) {
    return { action: 'ignored', record: null, reason: 'Invalid payload object' };
  }

  const payload = eventPayload as Record<string, unknown>;
  const eventName = typeof payload.event === 'string' ? payload.event : '';
  const data =
    typeof payload.data === 'object' && payload.data !== null
      ? (payload.data as Record<string, unknown>)
      : null;

  if (!eventName || !data) {
    return { action: 'ignored', record: null, reason: 'Missing event or data' };
  }

  const customer =
    typeof data.customer === 'object' && data.customer !== null
      ? (data.customer as Record<string, unknown>)
      : null;
  const rawEmail = typeof customer?.email === 'string' ? customer.email : '';
  if (!isValidEmail(rawEmail)) {
    return { action: 'ignored', record: null, reason: 'Missing valid customer email' };
  }

  const email = normalizeEmail(rawEmail);
  const planCode = extractPaystackPlanCode(data);
  const codeMatch = matchPlanCode(planCode, config);
  const metadata =
    typeof data.metadata === 'object' && data.metadata !== null
      ? (data.metadata as Record<string, unknown>)
      : null;

  const rawCurrency =
    typeof data.currency === 'string' ? data.currency.trim().toUpperCase() : '';
  const resolvedCurrency: SupportedCurrency =
    codeMatch?.currency ??
    (rawCurrency === 'NGN' || rawCurrency === 'USD'
      ? rawCurrency
      : metadata && (metadata.currency === 'NGN' || metadata.currency === 'USD')
        ? metadata.currency
        : existingByEmail?.currency ?? 'NGN');

  const resolvedPlanId: PaidPlanId | null =
    codeMatch?.planId ??
    (metadata && isPaidPlanId(metadata.planId)
      ? metadata.planId
      : existingByEmail && isPaidPlanId(existingByEmail.planId)
        ? existingByEmail.planId
        : null);

  if (!resolvedPlanId) {
    return { action: 'ignored', record: null, reason: 'Could not map event to plan' };
  }

  const expectedAmountMinor = config.amountsMinor[resolvedPlanId][resolvedCurrency];
  const reference =
    typeof data.reference === 'string' ? data.reference.trim() : null;
  const paidAmountMinor = typeof data.amount === 'number' ? data.amount : null;
  const subscriptionCode =
    typeof data.subscription_code === 'string' && isValidSubscriptionCode(data.subscription_code)
      ? data.subscription_code
      : existingByEmail?.subscriptionCode ?? null;
  const customerCode =
    typeof customer?.customer_code === 'string'
      ? customer.customer_code
      : existingByEmail?.customerCode ?? null;
  const nextPaymentDate =
    typeof data.next_payment_date === 'string'
      ? data.next_payment_date
      : existingByEmail?.nextPaymentDate ?? addOneMonthIso();
  const nowIso = new Date().toISOString();

  if (eventName === 'charge.success') {
    if (rawCurrency && rawCurrency !== resolvedCurrency) {
      return {
        action: 'rejected_mismatch',
        record: null,
        reason: `Currency mismatch in webhook: ${rawCurrency} vs ${resolvedCurrency}`,
        transactionUpdate: reference
          ? {
              reference,
              email,
              planId: resolvedPlanId,
              currency: resolvedCurrency,
              expectedAmountMinor,
              paidAmountMinor,
              status: 'mismatch',
              failureReason: `Currency mismatch (${rawCurrency})`,
              paidAt: null,
            }
          : undefined,
      };
    }
    if (paidAmountMinor !== null && paidAmountMinor < expectedAmountMinor) {
      return {
        action: 'rejected_mismatch',
        record: null,
        reason: `Amount mismatch in webhook: ${paidAmountMinor} < ${expectedAmountMinor}`,
        transactionUpdate: reference
          ? {
              reference,
              email,
              planId: resolvedPlanId,
              currency: resolvedCurrency,
              expectedAmountMinor,
              paidAmountMinor,
              status: 'mismatch',
              failureReason: `Underpaid amount (${paidAmountMinor} < ${expectedAmountMinor})`,
              paidAt: null,
            }
          : undefined,
      };
    }

    const paidAt = typeof data.paid_at === 'string' ? data.paid_at : nowIso;
    const record: PaystackSubscriptionRecord = {
      email,
      userId: existingByEmail?.userId ?? null,
      planId: resolvedPlanId,
      currency: resolvedCurrency,
      status: 'active',
      subscriptionCode,
      customerCode,
      planCode: planCode || config.planCodes[resolvedPlanId][resolvedCurrency] || null,
      lastReference: reference ?? existingByEmail?.lastReference ?? null,
      currentPeriodStart: paidAt,
      currentPeriodEnd: nextPaymentDate || addOneMonthIso(paidAt),
      nextPaymentDate: nextPaymentDate || addOneMonthIso(paidAt),
      cancelledAt: null,
      updatedAt: nowIso,
    };

    return {
      action: 'upsert_subscription',
      record,
      resetMonthlyUsage: true,
      transactionUpdate: reference
        ? {
            reference,
            email,
            planId: resolvedPlanId,
            currency: resolvedCurrency,
            expectedAmountMinor,
            paidAmountMinor: paidAmountMinor ?? expectedAmountMinor,
            status: 'success',
            failureReason: null,
            paidAt,
          }
        : undefined,
    };
  }

  if (eventName === 'subscription.create') {
    const record: PaystackSubscriptionRecord = {
      email,
      userId: existingByEmail?.userId ?? null,
      planId: resolvedPlanId,
      currency: resolvedCurrency,
      status: 'active',
      subscriptionCode,
      customerCode,
      planCode: planCode || config.planCodes[resolvedPlanId][resolvedCurrency] || null,
      lastReference: reference ?? existingByEmail?.lastReference ?? null,
      currentPeriodStart: existingByEmail?.currentPeriodStart ?? nowIso,
      currentPeriodEnd:
        existingByEmail?.currentPeriodEnd ?? nextPaymentDate ?? addOneMonthIso(nowIso),
      nextPaymentDate,
      cancelledAt: null,
      updatedAt: nowIso,
    };
    return { action: 'upsert_subscription', record };
  }

  if (eventName === 'subscription.not_renew') {
    const record: PaystackSubscriptionRecord = {
      email,
      userId: existingByEmail?.userId ?? null,
      planId: resolvedPlanId,
      currency: resolvedCurrency,
      status: 'non-renewing',
      subscriptionCode,
      customerCode,
      planCode: planCode || existingByEmail?.planCode || null,
      lastReference: reference ?? existingByEmail?.lastReference ?? null,
      currentPeriodStart: existingByEmail?.currentPeriodStart ?? nowIso,
      currentPeriodEnd:
        existingByEmail?.currentPeriodEnd ?? nextPaymentDate ?? addOneMonthIso(nowIso),
      nextPaymentDate,
      cancelledAt: nowIso,
      updatedAt: nowIso,
    };
    return { action: 'upsert_subscription', record };
  }

  if (eventName === 'invoice.payment_failed') {
    const record: PaystackSubscriptionRecord = {
      email,
      userId: existingByEmail?.userId ?? null,
      planId: resolvedPlanId,
      currency: resolvedCurrency,
      status: 'attention',
      subscriptionCode,
      customerCode,
      planCode: planCode || existingByEmail?.planCode || null,
      lastReference: reference ?? existingByEmail?.lastReference ?? null,
      currentPeriodStart: existingByEmail?.currentPeriodStart ?? null,
      currentPeriodEnd: existingByEmail?.currentPeriodEnd ?? null,
      nextPaymentDate,
      cancelledAt: existingByEmail?.cancelledAt ?? null,
      updatedAt: nowIso,
    };
    return {
      action: 'upsert_subscription',
      record,
      transactionUpdate: reference
        ? {
            reference,
            email,
            planId: resolvedPlanId,
            currency: resolvedCurrency,
            expectedAmountMinor,
            paidAmountMinor,
            status: 'failed',
            failureReason: 'Invoice payment failed on Paystack.',
            paidAt: null,
          }
        : undefined,
    };
  }

  if (eventName === 'subscription.disable') {
    const record: PaystackSubscriptionRecord = {
      email,
      userId: existingByEmail?.userId ?? null,
      planId: resolvedPlanId,
      currency: resolvedCurrency,
      status: 'cancelled',
      subscriptionCode,
      customerCode,
      planCode: planCode || existingByEmail?.planCode || null,
      lastReference: reference ?? existingByEmail?.lastReference ?? null,
      currentPeriodStart: existingByEmail?.currentPeriodStart ?? null,
      currentPeriodEnd: existingByEmail?.currentPeriodEnd ?? nowIso,
      nextPaymentDate: null,
      cancelledAt: nowIso,
      updatedAt: nowIso,
    };
    return { action: 'upsert_subscription', record };
  }

  return { action: 'ignored', record: null, reason: `Unhandled event ${eventName}` };
}
