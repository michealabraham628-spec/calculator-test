import type {
  PaidPlanId,
  PaystackSubscriptionRecord,
  SubscriptionStatus,
} from './paystack.ts';

export interface SubscriptionStore {
  readonly mode: 'supabase' | 'memory';
  getByEmail(email: string): Promise<PaystackSubscriptionRecord | null>;
  upsert(record: PaystackSubscriptionRecord): Promise<PaystackSubscriptionRecord>;
}

export function isAllowedSupabaseUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export class MemorySubscriptionStore implements SubscriptionStore {
  readonly mode = 'memory' as const;
  private readonly map = new Map<string, PaystackSubscriptionRecord>();

  async getByEmail(email: string): Promise<PaystackSubscriptionRecord | null> {
    return this.map.get(email.trim().toLowerCase()) ?? null;
  }

  async upsert(
    record: PaystackSubscriptionRecord
  ): Promise<PaystackSubscriptionRecord> {
    const normalized: PaystackSubscriptionRecord = {
      ...record,
      email: record.email.trim().toLowerCase(),
    };
    this.map.set(normalized.email, normalized);
    return normalized;
  }
}

interface SupabaseRow {
  email: string;
  plan_id: PaidPlanId;
  status: SubscriptionStatus;
  subscription_code: string | null;
  customer_code: string | null;
  last_reference: string | null;
  next_payment_date: string | null;
  updated_at: string;
}

function rowToRecord(row: SupabaseRow): PaystackSubscriptionRecord {
  return {
    email: row.email,
    planId: row.plan_id,
    status: row.status,
    subscriptionCode: row.subscription_code,
    customerCode: row.customer_code,
    lastReference: row.last_reference,
    nextPaymentDate: row.next_payment_date,
    updatedAt: row.updated_at,
  };
}

function recordToRow(record: PaystackSubscriptionRecord): SupabaseRow {
  return {
    email: record.email.trim().toLowerCase(),
    plan_id: record.planId,
    status: record.status,
    subscription_code: record.subscriptionCode,
    customer_code: record.customerCode,
    last_reference: record.lastReference,
    next_payment_date: record.nextPaymentDate,
    updated_at: record.updatedAt,
  };
}

export function isAllowedSupabaseServiceKey(rawKey: string): boolean {
  const trimmed = rawKey.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('sb_publishable_')) return false;
  return true;
}

export function buildSupabaseAuthHeaders(key: string): Record<string, string> {
  const trimmed = key.trim();
  if (trimmed.startsWith('sb_secret_')) {
    return {
      apikey: trimmed,
    };
  }
  return {
    apikey: trimmed,
    Authorization: `Bearer ${trimmed}`,
  };
}

export class SupabaseSubscriptionStore implements SubscriptionStore {
  readonly mode = 'supabase' as const;
  private readonly baseUrl: string;
  private readonly serviceRoleKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(params: {
    supabaseUrl: string;
    serviceRoleKey: string;
    fetchImpl?: typeof fetch;
  }) {
    this.baseUrl = params.supabaseUrl.trim().replace(/\/+$/, '');
    this.serviceRoleKey = params.serviceRoleKey.trim();
    this.fetchImpl = params.fetchImpl ?? fetch;
  }

  async getByEmail(email: string): Promise<PaystackSubscriptionRecord | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const url = `${this.baseUrl}/rest/v1/numera_subscriptions?email=eq.${encodeURIComponent(
      normalizedEmail
    )}&select=*&limit=1`;

    const res = await this.fetchImpl(url, {
      method: 'GET',
      headers: {
        ...buildSupabaseAuthHeaders(this.serviceRoleKey),
        Accept: 'application/json',
      },
    });

    if (!res.ok) {
      throw new Error('Unable to read subscription record from Supabase.');
    }

    const rows = (await res.json()) as SupabaseRow[];
    if (!Array.isArray(rows) || rows.length === 0) {
      return null;
    }
    return rowToRecord(rows[0]);
  }

  async upsert(
    record: PaystackSubscriptionRecord
  ): Promise<PaystackSubscriptionRecord> {
    const url = `${this.baseUrl}/rest/v1/numera_subscriptions?on_conflict=email`;
    const row = recordToRow(record);

    const res = await this.fetchImpl(url, {
      method: 'POST',
      headers: {
        ...buildSupabaseAuthHeaders(this.serviceRoleKey),
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation',
      },
      body: JSON.stringify(row),
    });

    if (!res.ok) {
      throw new Error('Unable to save subscription record to Supabase.');
    }

    const rows = (await res.json()) as SupabaseRow[];
    if (Array.isArray(rows) && rows.length > 0) {
      return rowToRecord(rows[0]);
    }
    return record;
  }
}

export function createSubscriptionStore(
  env: Record<string, string | undefined> = process.env
): SubscriptionStore {
  const supabaseUrl = (env.SUPABASE_URL ?? '').trim();
  const serviceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();

  if (
    supabaseUrl &&
    isAllowedSupabaseUrl(supabaseUrl) &&
    isAllowedSupabaseServiceKey(serviceRoleKey)
  ) {
    return new SupabaseSubscriptionStore({
      supabaseUrl,
      serviceRoleKey,
    });
  }

  return new MemorySubscriptionStore();
}
