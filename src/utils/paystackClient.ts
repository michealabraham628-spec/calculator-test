export type PaidPlanId = 'pro' | 'business';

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

export interface PaystackSubscriptionRecord {
  email: string;
  planId: PaidPlanId;
  status: 'active' | 'non-renewing' | 'attention' | 'cancelled';
  subscriptionCode: string | null;
  customerCode: string | null;
  lastReference: string | null;
  nextPaymentDate: string | null;
  updatedAt: string;
}

export async function fetchPaystackConfig(): Promise<PaystackPublicConfig> {
  const res = await fetch('/api/paystack/config');
  if (!res.ok) {
    throw new Error('Failed to load Paystack configuration.');
  }
  return (await res.json()) as PaystackPublicConfig;
}

export async function initializePaystackCheckout(params: {
  planId: PaidPlanId;
  email: string;
  callbackUrl: string;
}): Promise<{
  authorizationUrl: string;
  accessCode: string | null;
  reference: string | null;
}> {
  const res = await fetch('/api/paystack/initialize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as {
    authorizationUrl?: string;
    accessCode?: string | null;
    reference?: string | null;
    error?: string;
  };
  if (!res.ok || !data.authorizationUrl) {
    throw new Error(data.error || 'Could not start Paystack checkout.');
  }
  return {
    authorizationUrl: data.authorizationUrl,
    accessCode: data.accessCode ?? null,
    reference: data.reference ?? null,
  };
}

export async function verifyPaystackTransaction(reference: string): Promise<{
  verified: boolean;
  planId: PaidPlanId;
  subscription: PaystackSubscriptionRecord;
}> {
  const res = await fetch('/api/paystack/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reference }),
  });
  const data = (await res.json()) as {
    verified?: boolean;
    planId?: PaidPlanId;
    subscription?: PaystackSubscriptionRecord;
    error?: string;
  };
  if (!res.ok || !data.verified || !data.planId || !data.subscription) {
    throw new Error(data.error || 'Could not verify Paystack payment.');
  }
  return {
    verified: data.verified,
    planId: data.planId,
    subscription: data.subscription,
  };
}

export async function fetchPaystackSubscription(
  email: string
): Promise<PaystackSubscriptionRecord | null> {
  const res = await fetch(
    `/api/paystack/subscription?email=${encodeURIComponent(email)}`
  );
  if (!res.ok) return null;
  const data = (await res.json()) as {
    subscription?: PaystackSubscriptionRecord | null;
  };
  return data.subscription ?? null;
}

export async function requestPaystackManageLink(email: string): Promise<string> {
  const res = await fetch('/api/paystack/manage-link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = (await res.json()) as { link?: string; error?: string };
  if (!res.ok || !data.link) {
    throw new Error(data.error || 'Could not load Paystack billing portal.');
  }
  return data.link;
}
