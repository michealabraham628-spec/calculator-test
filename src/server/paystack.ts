import crypto from 'node:crypto';

export type PaidPlanId = 'pro' | 'business';
export type SubscriptionStatus =
  | 'active'
  | 'non-renewing'
  | 'attention'
  | 'cancelled';

export interface PaystackServerConfig {
  secretKey: string;
  publicKey: string;
  webhookSecret: string;
  currency: string;
  proPlanCode: string;
  businessPlanCode: string;
  proAmountMinor: number;
  businessAmountMinor: number;
}

export interface PaystackSubscriptionRecord {
  email: string;
  planId: PaidPlanId;
  status: SubscriptionStatus;
  subscriptionCode: string | null;
  customerCode: string | null;
  lastReference: string | null;
  nextPaymentDate: string | null;
  updatedAt: string;
}

export interface PaystackPublicConfig {
  configured: boolean;
  mode: 'live' | 'test' | 'unconfigured';
  publicKey: string;
  currency: string;
  planCodesConfigured: {
    pro: boolean;
    business: boolean;
  };
  plans: {
    pro: {
      amountMinor: number;
      hasPlanCode: boolean;
    };
    business: {
      amountMinor: number;
      hasPlanCode: boolean;
    };
  };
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
  const currency = (env.PAYSTACK_CURRENCY ?? 'USD').trim().toUpperCase() || 'USD';
  const proPlanCode = (env.PAYSTACK_PRO_PLAN_CODE ?? '').trim();
  const businessPlanCode = (env.PAYSTACK_BUSINESS_PLAN_CODE ?? '').trim();
  const proAmountMinor = parsePositiveInt(env.PAYSTACK_PRO_AMOUNT, 100);
  const businessAmountMinor = parsePositiveInt(env.PAYSTACK_BUSINESS_AMOUNT, 200);

  return {
    secretKey,
    publicKey,
    webhookSecret,
    currency,
    proPlanCode,
    businessPlanCode,
    proAmountMinor,
    businessAmountMinor,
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
    currency: config.currency,
    planCodesConfigured: {
      pro: Boolean(config.proPlanCode),
      business: Boolean(config.businessPlanCode),
    },
    plans: {
      pro: {
        amountMinor: config.proAmountMinor,
        hasPlanCode: Boolean(config.proPlanCode),
      },
      business: {
        amountMinor: config.businessAmountMinor,
        hasPlanCode: Boolean(config.businessPlanCode),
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

export function buildInitializePayload(params: {
  planId: PaidPlanId;
  email: string;
  callbackUrl: string;
  config: PaystackServerConfig;
}): Record<string, unknown> {
  const { planId, email, callbackUrl, config } = params;
  const amount =
    planId === 'pro' ? config.proAmountMinor : config.businessAmountMinor;
  const planCode =
    planId === 'pro' ? config.proPlanCode : config.businessPlanCode;

  const payload: Record<string, unknown> = {
    email: normalizeEmail(email),
    amount,
    currency: config.currency,
    callback_url: callbackUrl,
    metadata: {
      app: 'numera',
      planId,
    },
  };

  if (planCode) {
    payload.plan = planCode;
  }

  return payload;
}

export function resolvePlanFromPaystackData(
  data: Record<string, unknown>,
  config: PaystackServerConfig
): PaidPlanId | null {
  const planObj =
    typeof data.plan === 'object' && data.plan !== null
      ? (data.plan as Record<string, unknown>)
      : null;
  const planCode =
    typeof data.plan === 'string'
      ? data.plan
      : typeof planObj?.plan_code === 'string'
        ? planObj.plan_code
        : '';

  if (planCode) {
    if (config.businessPlanCode && planCode === config.businessPlanCode) {
      return 'business';
    }
    if (config.proPlanCode && planCode === config.proPlanCode) {
      return 'pro';
    }
  }

  const metadata =
    typeof data.metadata === 'object' && data.metadata !== null
      ? (data.metadata as Record<string, unknown>)
      : null;
  if (metadata && isPaidPlanId(metadata.planId)) {
    return metadata.planId;
  }

  if (typeof data.amount === 'number') {
    if (data.amount === config.businessAmountMinor) return 'business';
    if (data.amount === config.proAmountMinor) return 'pro';
  }

  return null;
}

export function processPaystackWebhookEvent(
  eventPayload: unknown,
  config: PaystackServerConfig,
  store: Map<string, PaystackSubscriptionRecord>
): PaystackSubscriptionRecord | null {
  if (typeof eventPayload !== 'object' || eventPayload === null) {
    return null;
  }

  const payload = eventPayload as Record<string, unknown>;
  const eventName = typeof payload.event === 'string' ? payload.event : '';
  const data =
    typeof payload.data === 'object' && payload.data !== null
      ? (payload.data as Record<string, unknown>)
      : null;

  if (!eventName || !data) {
    return null;
  }

  const customer =
    typeof data.customer === 'object' && data.customer !== null
      ? (data.customer as Record<string, unknown>)
      : null;
  const rawEmail = typeof customer?.email === 'string' ? customer.email : '';
  if (!isValidEmail(rawEmail)) {
    return null;
  }

  const email = normalizeEmail(rawEmail);
  const existing = store.get(email);
  const resolvedPlan = resolvePlanFromPaystackData(data, config) ?? existing?.planId;
  if (!resolvedPlan) {
    return null;
  }

  const subscriptionCode =
    typeof data.subscription_code === 'string'
      ? data.subscription_code
      : existing?.subscriptionCode ?? null;
  const customerCode =
    typeof customer?.customer_code === 'string'
      ? customer.customer_code
      : existing?.customerCode ?? null;
  const reference =
    typeof data.reference === 'string'
      ? data.reference
      : existing?.lastReference ?? null;
  const nextPaymentDate =
    typeof data.next_payment_date === 'string'
      ? data.next_payment_date
      : existing?.nextPaymentDate ?? null;

  let nextStatus: SubscriptionStatus = existing?.status ?? 'active';
  if (eventName === 'subscription.create' || eventName === 'charge.success') {
    nextStatus = 'active';
  } else if (eventName === 'subscription.not_renew') {
    nextStatus = 'non-renewing';
  } else if (eventName === 'invoice.payment_failed') {
    nextStatus = 'attention';
  } else if (eventName === 'subscription.disable') {
    nextStatus = 'cancelled';
  } else {
    return null;
  }

  const record: PaystackSubscriptionRecord = {
    email,
    planId: resolvedPlan,
    status: nextStatus,
    subscriptionCode,
    customerCode,
    lastReference: reference,
    nextPaymentDate,
    updatedAt: new Date().toISOString(),
  };

  store.set(email, record);
  return record;
}
