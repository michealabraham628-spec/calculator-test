import type { SmartWorkspaceData } from '../utils/financialTools.ts';
import type { PaidPlanId, PlanId, SupportedCurrency } from './currency.ts';
import type {
  BillingInterval,
  PaymentProvider,
  PaystackSubscriptionRecord,
  SubscriptionStatus,
} from './paystack.ts';
import {
  isAllowedSupabaseUrl,
  normalizeSupabaseBaseUrl,
} from './supabaseAuth.ts';

export interface UserProfileRecord {
  id: string;
  email: string;
  fullName: string | null;
  preferredCurrency: SupportedCurrency;
  detectedCountry: string | null;
  createdAt: string;
  updatedAt: string;
}

export type TransactionStatus =
  | 'pending'
  | 'success'
  | 'failed'
  | 'abandoned'
  | 'mismatch';

export interface PaymentTransactionRecord {
  id: string;
  reference: string;
  userId: string | null;
  email: string;
  planId: PaidPlanId;
  currency: SupportedCurrency;
  expectedAmountMinor: number;
  paidAmountMinor: number | null;
  status: TransactionStatus;
  paystackTransactionId: string | null;
  paystackPlanCode: string | null;
  channel: string | null;
  failureReason: string | null;
  paidAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookEventRecord {
  eventKey: string;
  eventType: string;
  reference: string | null;
  email: string | null;
  payloadHash: string;
  status: 'processed' | 'ignored' | 'failed';
  processedAt: string;
}

export interface MonthlyUsageRecord {
  userId: string;
  periodKey: string;
  calculationsUsed: number;
  updatedAt: string;
}

export interface CalculationRecord {
  id: string;
  userId: string | null;
  email: string;
  expression: string;
  result: string;
  createdAt: string;
}

export interface BusinessWorkspaceRecord {
  userId: string;
  email: string;
  workspace: SmartWorkspaceData;
  updatedAt: string;
}

export interface DataStore {
  readonly mode: 'supabase' | 'memory';

  // Profiles
  getProfileById(userId: string): Promise<UserProfileRecord | null>;
  getProfileByEmail(email: string): Promise<UserProfileRecord | null>;
  upsertProfile(profile: UserProfileRecord): Promise<UserProfileRecord>;

  // Subscriptions
  getSubscriptionByEmail(email: string): Promise<PaystackSubscriptionRecord | null>;
  getSubscriptionByUserId(userId: string): Promise<PaystackSubscriptionRecord | null>;
  upsertSubscription(
    record: PaystackSubscriptionRecord
  ): Promise<PaystackSubscriptionRecord>;

  // Payment Transactions
  getTransactionByReference(reference: string): Promise<PaymentTransactionRecord | null>;
  createPendingTransaction(
    tx: Omit<PaymentTransactionRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<PaymentTransactionRecord>;
  updateTransactionByReference(
    reference: string,
    patch: Partial<
      Pick<
        PaymentTransactionRecord,
        | 'userId'
        | 'paidAmountMinor'
        | 'status'
        | 'paystackTransactionId'
        | 'paystackPlanCode'
        | 'channel'
        | 'failureReason'
        | 'paidAt'
        | 'verifiedAt'
      >
    >
  ): Promise<PaymentTransactionRecord | null>;
  listTransactionsByUser(
    userId: string,
    email: string,
    limit?: number
  ): Promise<PaymentTransactionRecord[]>;

  // Webhook Event Idempotency
  hasWebhookEvent(eventKey: string): Promise<boolean>;
  recordWebhookEvent(event: WebhookEventRecord): Promise<void>;

  // Monthly Calculation Usage
  getMonthlyUsage(userId: string, periodKey: string): Promise<number>;
  incrementMonthlyUsage(userId: string, periodKey: string): Promise<number>;
  resetMonthlyUsage(userId: string, periodKey: string): Promise<void>;

  // Calculation History
  countCalculations(userId: string, email: string): Promise<number>;
  listCalculations(
    userId: string,
    email: string,
    limit?: number | null
  ): Promise<CalculationRecord[]>;
  insertCalculation(
    entry: Omit<CalculationRecord, 'id' | 'createdAt'>
  ): Promise<CalculationRecord>;
  deleteCalculationById(id: string, userId: string, email: string): Promise<boolean>;
  clearCalculations(userId: string, email: string): Promise<void>;

  // Business Smart Workspaces
  getBusinessWorkspace(userId: string): Promise<BusinessWorkspaceRecord | null>;
  upsertBusinessWorkspace(
    record: BusinessWorkspaceRecord
  ): Promise<BusinessWorkspaceRecord>;
  deleteBusinessWorkspace(userId: string): Promise<void>;
}

export function getCurrentPeriodKey(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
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

export class MemoryDataStore implements DataStore {
  readonly mode = 'memory' as const;
  private readonly profiles = new Map<string, UserProfileRecord>();
  private readonly subscriptionsByEmail = new Map<string, PaystackSubscriptionRecord>();
  private readonly transactionsByRef = new Map<string, PaymentTransactionRecord>();
  private readonly webhookEvents = new Map<string, WebhookEventRecord>();
  private readonly usageByKey = new Map<string, number>();
  private readonly calculations: CalculationRecord[] = [];
  private readonly workspacesByUser = new Map<string, BusinessWorkspaceRecord>();
  private txCounter = 0;

  async getProfileById(userId: string): Promise<UserProfileRecord | null> {
    return this.profiles.get(userId) ?? null;
  }

  async getProfileByEmail(email: string): Promise<UserProfileRecord | null> {
    const cleanEmail = email.trim().toLowerCase();
    for (const profile of this.profiles.values()) {
      if (profile.email === cleanEmail) return profile;
    }
    return null;
  }

  async upsertProfile(profile: UserProfileRecord): Promise<UserProfileRecord> {
    const normalized: UserProfileRecord = {
      ...profile,
      email: profile.email.trim().toLowerCase(),
    };
    this.profiles.set(normalized.id, normalized);
    return normalized;
  }

  async getSubscriptionByEmail(
    email: string
  ): Promise<PaystackSubscriptionRecord | null> {
    return this.subscriptionsByEmail.get(email.trim().toLowerCase()) ?? null;
  }

  async getSubscriptionByUserId(
    userId: string
  ): Promise<PaystackSubscriptionRecord | null> {
    for (const sub of this.subscriptionsByEmail.values()) {
      if (sub.userId === userId) return sub;
    }
    return null;
  }

  async upsertSubscription(
    record: PaystackSubscriptionRecord
  ): Promise<PaystackSubscriptionRecord> {
    const cleanEmail = record.email.trim().toLowerCase();
    const existing = this.subscriptionsByEmail.get(cleanEmail);
    const createdAt = record.createdAt ?? existing?.createdAt ?? record.updatedAt;
    const normalized: PaystackSubscriptionRecord = {
      ...record,
      email: cleanEmail,
      billingInterval: 'monthly',
      paymentProvider:
        record.paymentProvider !== undefined
          ? record.paymentProvider
          : record.planId === 'free'
            ? null
            : 'paystack',
      lastPaymentDate:
        record.lastPaymentDate !== undefined
          ? record.lastPaymentDate
          : record.planId === 'free'
            ? null
            : record.currentPeriodStart ?? null,
      createdAt,
    };
    this.subscriptionsByEmail.set(normalized.email, normalized);
    return normalized;
  }

  async getTransactionByReference(
    reference: string
  ): Promise<PaymentTransactionRecord | null> {
    return this.transactionsByRef.get(reference.trim()) ?? null;
  }

  async createPendingTransaction(
    tx: Omit<PaymentTransactionRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<PaymentTransactionRecord> {
    const existing = this.transactionsByRef.get(tx.reference.trim());
    if (existing) return existing;

    const now = new Date().toISOString();
    this.txCounter += 1;
    const created: PaymentTransactionRecord = {
      ...tx,
      id: `mem_tx_${this.txCounter}`,
      email: tx.email.trim().toLowerCase(),
      createdAt: now,
      updatedAt: now,
    };
    this.transactionsByRef.set(created.reference, created);
    return created;
  }

  async updateTransactionByReference(
    reference: string,
    patch: Partial<
      Pick<
        PaymentTransactionRecord,
        | 'userId'
        | 'paidAmountMinor'
        | 'status'
        | 'paystackTransactionId'
        | 'paystackPlanCode'
        | 'channel'
        | 'failureReason'
        | 'paidAt'
        | 'verifiedAt'
      >
    >
  ): Promise<PaymentTransactionRecord | null> {
    const existing = this.transactionsByRef.get(reference.trim());
    if (!existing) return null;
    const updated: PaymentTransactionRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.transactionsByRef.set(updated.reference, updated);
    return updated;
  }

  async listTransactionsByUser(
    userId: string,
    email: string,
    limit = 25
  ): Promise<PaymentTransactionRecord[]> {
    const cleanEmail = email.trim().toLowerCase();
    return Array.from(this.transactionsByRef.values())
      .filter((tx) => tx.userId === userId || tx.email === cleanEmail)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, limit);
  }

  async hasWebhookEvent(eventKey: string): Promise<boolean> {
    return this.webhookEvents.has(eventKey);
  }

  async recordWebhookEvent(event: WebhookEventRecord): Promise<void> {
    this.webhookEvents.set(event.eventKey, event);
  }

  async getMonthlyUsage(userId: string, periodKey: string): Promise<number> {
    return this.usageByKey.get(`${userId}:${periodKey}`) ?? 0;
  }

  async incrementMonthlyUsage(userId: string, periodKey: string): Promise<number> {
    const key = `${userId}:${periodKey}`;
    const next = (this.usageByKey.get(key) ?? 0) + 1;
    this.usageByKey.set(key, next);
    return next;
  }

  async resetMonthlyUsage(userId: string, periodKey: string): Promise<void> {
    this.usageByKey.set(`${userId}:${periodKey}`, 0);
  }

  async countCalculations(userId: string, email: string): Promise<number> {
    const cleanEmail = email.trim().toLowerCase();
    return this.calculations.filter(
      (item) => item.userId === userId || item.email === cleanEmail
    ).length;
  }

  async listCalculations(
    userId: string,
    email: string,
    limit: number | null = 500
  ): Promise<CalculationRecord[]> {
    const cleanEmail = email.trim().toLowerCase();
    const matched = this.calculations.filter(
      (item) => item.userId === userId || item.email === cleanEmail
    );
    if (limit === null) return matched;
    return matched.slice(0, limit);
  }

  async insertCalculation(
    entry: Omit<CalculationRecord, 'id' | 'createdAt'>
  ): Promise<CalculationRecord> {
    const record: CalculationRecord = {
      ...entry,
      email: entry.email.trim().toLowerCase(),
      id: `mem_calc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    this.calculations.unshift(record);
    return record;
  }

  async deleteCalculationById(
    id: string,
    userId: string,
    email: string
  ): Promise<boolean> {
    const cleanEmail = email.trim().toLowerCase();
    const index = this.calculations.findIndex(
      (item) =>
        item.id === id && (item.userId === userId || item.email === cleanEmail)
    );
    if (index < 0) return false;
    this.calculations.splice(index, 1);
    return true;
  }

  async clearCalculations(userId: string, email: string): Promise<void> {
    const cleanEmail = email.trim().toLowerCase();
    for (let i = this.calculations.length - 1; i >= 0; i -= 1) {
      const item = this.calculations[i];
      if (item.userId === userId || item.email === cleanEmail) {
        this.calculations.splice(i, 1);
      }
    }
  }

  async getBusinessWorkspace(
    userId: string
  ): Promise<BusinessWorkspaceRecord | null> {
    return this.workspacesByUser.get(userId) ?? null;
  }

  async upsertBusinessWorkspace(
    record: BusinessWorkspaceRecord
  ): Promise<BusinessWorkspaceRecord> {
    const normalized: BusinessWorkspaceRecord = {
      ...record,
      email: record.email.trim().toLowerCase(),
    };
    this.workspacesByUser.set(normalized.userId, normalized);
    return normalized;
  }

  async deleteBusinessWorkspace(userId: string): Promise<void> {
    this.workspacesByUser.delete(userId);
  }
}

interface SupabaseProfileRow {
  id: string;
  email: string;
  full_name: string | null;
  preferred_currency: SupportedCurrency;
  detected_country: string | null;
  created_at: string;
  updated_at: string;
}

interface SupabaseSubscriptionRow {
  email: string;
  user_id: string | null;
  plan_id: PlanId;
  currency: SupportedCurrency;
  status: SubscriptionStatus;
  billing_interval?: BillingInterval | null;
  payment_provider?: PaymentProvider | null;
  subscription_code: string | null;
  customer_code: string | null;
  plan_code: string | null;
  last_reference: string | null;
  last_payment_date?: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  next_payment_date: string | null;
  cancelled_at: string | null;
  created_at?: string | null;
  updated_at: string;
}

interface SupabaseTransactionRow {
  id: string;
  reference: string;
  user_id: string | null;
  email: string;
  plan_id: PaidPlanId;
  currency: SupportedCurrency;
  expected_amount_minor: number;
  paid_amount_minor: number | null;
  status: TransactionStatus;
  paystack_transaction_id: string | null;
  paystack_plan_code: string | null;
  channel: string | null;
  failure_reason: string | null;
  paid_at: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

interface SupabaseUsageRow {
  user_id: string;
  period_key: string;
  calculations_used: number;
  updated_at: string;
}

interface SupabaseCalculationRow {
  id: string;
  user_id: string | null;
  email: string;
  expression: string;
  result: string;
  created_at: string;
}

interface SupabaseWorkspaceRow {
  user_id: string;
  email: string;
  business_name: string;
  workspace_json: SmartWorkspaceData;
  updated_at: string;
}

function mapProfileRow(row: SupabaseProfileRow): UserProfileRecord {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    preferredCurrency: row.preferred_currency === 'NGN' ? 'NGN' : 'USD',
    detectedCountry: row.detected_country,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSubscriptionRow(row: SupabaseSubscriptionRow): PaystackSubscriptionRecord {
  const paymentProvider: PaymentProvider =
    row.payment_provider !== undefined
      ? row.payment_provider
      : row.plan_id === 'free'
        ? null
        : 'paystack';

  return {
    email: row.email,
    userId: row.user_id ?? null,
    planId: row.plan_id,
    currency: row.currency === 'NGN' ? 'NGN' : 'USD',
    status: row.status,
    billingInterval: 'monthly',
    paymentProvider,
    subscriptionCode: row.subscription_code,
    customerCode: row.customer_code,
    planCode: row.plan_code ?? null,
    lastReference: row.last_reference,
    lastPaymentDate:
      row.last_payment_date !== undefined
        ? row.last_payment_date
        : row.plan_id === 'free'
          ? null
          : row.current_period_start ?? null,
    currentPeriodStart: row.current_period_start ?? null,
    currentPeriodEnd: row.current_period_end ?? null,
    nextPaymentDate: row.next_payment_date,
    cancelledAt: row.cancelled_at ?? null,
    createdAt: row.created_at ?? row.updated_at,
    updatedAt: row.updated_at,
  };
}

function mapTransactionRow(row: SupabaseTransactionRow): PaymentTransactionRecord {
  return {
    id: row.id,
    reference: row.reference,
    userId: row.user_id,
    email: row.email,
    planId: row.plan_id,
    currency: row.currency,
    expectedAmountMinor: row.expected_amount_minor,
    paidAmountMinor: row.paid_amount_minor,
    status: row.status,
    paystackTransactionId: row.paystack_transaction_id,
    paystackPlanCode: row.paystack_plan_code,
    channel: row.channel,
    failureReason: row.failure_reason,
    paidAt: row.paid_at,
    verifiedAt: row.verified_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseDataStore implements DataStore {
  readonly mode = 'supabase' as const;
  readonly baseUrl: string;
  private readonly serviceRoleKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(params: {
    supabaseUrl: string;
    serviceRoleKey: string;
    fetchImpl?: typeof fetch;
  }) {
    this.baseUrl = normalizeSupabaseBaseUrl(params.supabaseUrl);
    this.serviceRoleKey = params.serviceRoleKey.trim();
    this.fetchImpl = params.fetchImpl ?? fetch;
  }

  private async rest<T>(
    pathWithQuery: string,
    options: {
      method?: string;
      body?: unknown;
      prefer?: string;
    } = {}
  ): Promise<T> {
    const headers: Record<string, string> = {
      ...buildSupabaseAuthHeaders(this.serviceRoleKey),
      Accept: 'application/json',
    };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.prefer) {
      headers.Prefer = options.prefer;
    }

    const res = await this.fetchImpl(`${this.baseUrl}/rest/v1/${pathWithQuery}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => '');
      throw new Error(
        `Supabase database error (${res.status}): ${errorText.slice(0, 200)}`
      );
    }

    if (res.status === 204) {
      return undefined as T;
    }

    const raw = await res.text();
    if (!raw) {
      return undefined as T;
    }
    return JSON.parse(raw) as T;
  }

  async getProfileById(userId: string): Promise<UserProfileRecord | null> {
    const rows = await this.rest<SupabaseProfileRow[]>(
      `numera_profiles?id=eq.${encodeURIComponent(userId)}&select=*&limit=1`
    );
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return mapProfileRow(rows[0]);
  }

  async getProfileByEmail(email: string): Promise<UserProfileRecord | null> {
    const cleanEmail = email.trim().toLowerCase();
    const rows = await this.rest<SupabaseProfileRow[]>(
      `numera_profiles?email=eq.${encodeURIComponent(cleanEmail)}&select=*&limit=1`
    );
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return mapProfileRow(rows[0]);
  }

  async upsertProfile(profile: UserProfileRecord): Promise<UserProfileRecord> {
    const rows = await this.rest<SupabaseProfileRow[]>(
      'numera_profiles?on_conflict=id',
      {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: {
          id: profile.id,
          email: profile.email.trim().toLowerCase(),
          full_name: profile.fullName,
          preferred_currency: profile.preferredCurrency,
          detected_country: profile.detectedCountry,
          updated_at: profile.updatedAt,
        },
      }
    );
    if (Array.isArray(rows) && rows.length > 0) {
      return mapProfileRow(rows[0]);
    }
    return profile;
  }

  async getSubscriptionByEmail(
    email: string
  ): Promise<PaystackSubscriptionRecord | null> {
    const normalized = email.trim().toLowerCase();
    const rows = await this.rest<SupabaseSubscriptionRow[]>(
      `numera_subscriptions?email=eq.${encodeURIComponent(normalized)}&select=*&limit=1`
    );
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return mapSubscriptionRow(rows[0]);
  }

  async getSubscriptionByUserId(
    userId: string
  ): Promise<PaystackSubscriptionRecord | null> {
    const rows = await this.rest<SupabaseSubscriptionRow[]>(
      `numera_subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=*&limit=1`
    );
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return mapSubscriptionRow(rows[0]);
  }

  async upsertSubscription(
    record: PaystackSubscriptionRecord
  ): Promise<PaystackSubscriptionRecord> {
    const cleanEmail = record.email.trim().toLowerCase();
    const paymentProvider: PaymentProvider =
      record.paymentProvider !== undefined
        ? record.paymentProvider
        : record.planId === 'free'
          ? null
          : 'paystack';
    const lastPaymentDate =
      record.lastPaymentDate !== undefined
        ? record.lastPaymentDate
        : record.planId === 'free'
          ? null
          : record.currentPeriodStart ?? null;

    const body: Record<string, unknown> = {
      email: cleanEmail,
      user_id: record.userId,
      plan_id: record.planId,
      currency: record.currency,
      status: record.status,
      billing_interval: 'monthly',
      payment_provider: paymentProvider,
      subscription_code: record.subscriptionCode,
      customer_code: record.customerCode,
      plan_code: record.planCode,
      last_reference: record.lastReference,
      last_payment_date: lastPaymentDate,
      current_period_start: record.currentPeriodStart,
      current_period_end: record.currentPeriodEnd,
      next_payment_date: record.nextPaymentDate,
      cancelled_at: record.cancelledAt,
      updated_at: record.updatedAt,
    };
    if (record.createdAt) {
      body.created_at = record.createdAt;
    }

    const rows = await this.rest<SupabaseSubscriptionRow[]>(
      'numera_subscriptions?on_conflict=email',
      {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body,
      }
    );
    if (Array.isArray(rows) && rows.length > 0) {
      return mapSubscriptionRow(rows[0]);
    }
    return {
      ...record,
      email: cleanEmail,
      billingInterval: 'monthly',
      paymentProvider,
      lastPaymentDate,
      createdAt: record.createdAt ?? record.updatedAt,
    };
  }

  async getTransactionByReference(
    reference: string
  ): Promise<PaymentTransactionRecord | null> {
    const rows = await this.rest<SupabaseTransactionRow[]>(
      `numera_transactions?reference=eq.${encodeURIComponent(reference.trim())}&select=*&limit=1`
    );
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return mapTransactionRow(rows[0]);
  }

  async createPendingTransaction(
    tx: Omit<PaymentTransactionRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<PaymentTransactionRecord> {
    const rows = await this.rest<SupabaseTransactionRow[]>(
      'numera_transactions?on_conflict=reference',
      {
        method: 'POST',
        prefer: 'resolution=ignore-duplicates,return=representation',
        body: {
          reference: tx.reference.trim(),
          user_id: tx.userId,
          email: tx.email.trim().toLowerCase(),
          plan_id: tx.planId,
          currency: tx.currency,
          expected_amount_minor: tx.expectedAmountMinor,
          paid_amount_minor: tx.paidAmountMinor,
          status: tx.status,
          paystack_transaction_id: tx.paystackTransactionId,
          paystack_plan_code: tx.paystackPlanCode,
          channel: tx.channel,
          failure_reason: tx.failureReason,
          paid_at: tx.paidAt,
          verified_at: tx.verifiedAt,
        },
      }
    );
    if (Array.isArray(rows) && rows.length > 0) {
      return mapTransactionRow(rows[0]);
    }
    const existing = await this.getTransactionByReference(tx.reference);
    if (!existing) {
      throw new Error('Failed to create pending payment transaction.');
    }
    return existing;
  }

  async updateTransactionByReference(
    reference: string,
    patch: Partial<
      Pick<
        PaymentTransactionRecord,
        | 'userId'
        | 'paidAmountMinor'
        | 'status'
        | 'paystackTransactionId'
        | 'paystackPlanCode'
        | 'channel'
        | 'failureReason'
        | 'paidAt'
        | 'verifiedAt'
      >
    >
  ): Promise<PaymentTransactionRecord | null> {
    const body: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.userId !== undefined) body.user_id = patch.userId;
    if (patch.paidAmountMinor !== undefined) {
      body.paid_amount_minor = patch.paidAmountMinor;
    }
    if (patch.status !== undefined) body.status = patch.status;
    if (patch.paystackTransactionId !== undefined) {
      body.paystack_transaction_id = patch.paystackTransactionId;
    }
    if (patch.paystackPlanCode !== undefined) {
      body.paystack_plan_code = patch.paystackPlanCode;
    }
    if (patch.channel !== undefined) body.channel = patch.channel;
    if (patch.failureReason !== undefined) body.failure_reason = patch.failureReason;
    if (patch.paidAt !== undefined) body.paid_at = patch.paidAt;
    if (patch.verifiedAt !== undefined) body.verified_at = patch.verifiedAt;

    const rows = await this.rest<SupabaseTransactionRow[]>(
      `numera_transactions?reference=eq.${encodeURIComponent(reference.trim())}`,
      {
        method: 'PATCH',
        prefer: 'return=representation',
        body,
      }
    );
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return mapTransactionRow(rows[0]);
  }

  async listTransactionsByUser(
    userId: string,
    email: string,
    limit = 25
  ): Promise<PaymentTransactionRecord[]> {
    const cleanEmail = email.trim().toLowerCase();
    const filter = `or=(user_id.eq.${encodeURIComponent(userId)},email.eq.${encodeURIComponent(cleanEmail)})`;
    const rows = await this.rest<SupabaseTransactionRow[]>(
      `numera_transactions?${filter}&select=*&order=created_at.desc&limit=${limit}`
    );
    return Array.isArray(rows) ? rows.map(mapTransactionRow) : [];
  }

  async hasWebhookEvent(eventKey: string): Promise<boolean> {
    const rows = await this.rest<Array<{ event_key: string }>>(
      `numera_webhook_events?event_key=eq.${encodeURIComponent(eventKey)}&select=event_key&limit=1`
    );
    return Array.isArray(rows) && rows.length > 0;
  }

  async recordWebhookEvent(event: WebhookEventRecord): Promise<void> {
    await this.rest<unknown>('numera_webhook_events?on_conflict=event_key', {
      method: 'POST',
      prefer: 'resolution=ignore-duplicates',
      body: {
        event_key: event.eventKey,
        event_type: event.eventType,
        reference: event.reference,
        email: event.email,
        payload_hash: event.payloadHash,
        status: event.status,
        processed_at: event.processedAt,
      },
    });
  }

  async getMonthlyUsage(userId: string, periodKey: string): Promise<number> {
    const rows = await this.rest<SupabaseUsageRow[]>(
      `numera_usage?user_id=eq.${encodeURIComponent(userId)}&period_key=eq.${encodeURIComponent(
        periodKey
      )}&select=*&limit=1`
    );
    if (!Array.isArray(rows) || rows.length === 0) return 0;
    return rows[0].calculations_used ?? 0;
  }

  async incrementMonthlyUsage(userId: string, periodKey: string): Promise<number> {
    const current = await this.getMonthlyUsage(userId, periodKey);
    const next = current + 1;
    await this.rest<SupabaseUsageRow[]>(
      'numera_usage?on_conflict=user_id,period_key',
      {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: {
          user_id: userId,
          period_key: periodKey,
          calculations_used: next,
          updated_at: new Date().toISOString(),
        },
      }
    );
    return next;
  }

  async resetMonthlyUsage(userId: string, periodKey: string): Promise<void> {
    await this.rest<SupabaseUsageRow[]>(
      'numera_usage?on_conflict=user_id,period_key',
      {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          user_id: userId,
          period_key: periodKey,
          calculations_used: 0,
          updated_at: new Date().toISOString(),
        },
      }
    );
  }

  async countCalculations(userId: string, email: string): Promise<number> {
    const cleanEmail = email.trim().toLowerCase();
    const filter = `or=(user_id.eq.${encodeURIComponent(userId)},email.eq.${encodeURIComponent(cleanEmail)})`;
    const headers: Record<string, string> = {
      ...buildSupabaseAuthHeaders(this.serviceRoleKey),
      Accept: 'application/json',
      Prefer: 'count=exact',
    };

    const res = await this.fetchImpl(
      `${this.baseUrl}/rest/v1/numera_calculations?${filter}&select=id&limit=1`,
      {
        method: 'GET',
        headers,
      }
    );

    if (!res.ok) {
      const errorText = await res.text().catch(() => '');
      throw new Error(
        `Supabase database error (${res.status}): ${errorText.slice(0, 200)}`
      );
    }

    const contentRange = res.headers.get('content-range');
    if (contentRange) {
      const slashIdx = contentRange.lastIndexOf('/');
      if (slashIdx >= 0) {
        const total = Number(contentRange.slice(slashIdx + 1).trim());
        if (Number.isInteger(total) && total >= 0) {
          return total;
        }
      }
    }

    const rows = (await res.json().catch(() => [])) as SupabaseCalculationRow[];
    return Array.isArray(rows) ? rows.length : 0;
  }

  async listCalculations(
    userId: string,
    email: string,
    limit: number | null = 500
  ): Promise<CalculationRecord[]> {
    const cleanEmail = email.trim().toLowerCase();
    const filter = `or=(user_id.eq.${encodeURIComponent(userId)},email.eq.${encodeURIComponent(cleanEmail)})`;

    if (limit !== null) {
      const rows = await this.rest<SupabaseCalculationRow[]>(
        `numera_calculations?${filter}&select=*&order=created_at.desc&limit=${limit}`
      );
      return Array.isArray(rows)
        ? rows.map((row) => ({
            id: row.id,
            userId: row.user_id,
            email: row.email,
            expression: row.expression,
            result: row.result,
            createdAt: row.created_at,
          }))
        : [];
    }

    const pageSize = 1000;
    const all: CalculationRecord[] = [];
    let offset = 0;
    while (offset < 20000) {
      const rows = await this.rest<SupabaseCalculationRow[]>(
        `numera_calculations?${filter}&select=*&order=created_at.desc&limit=${pageSize}&offset=${offset}`
      );
      if (!Array.isArray(rows) || rows.length === 0) break;
      for (const row of rows) {
        all.push({
          id: row.id,
          userId: row.user_id,
          email: row.email,
          expression: row.expression,
          result: row.result,
          createdAt: row.created_at,
        });
      }
      if (rows.length < pageSize) break;
      offset += pageSize;
    }
    return all;
  }

  async insertCalculation(
    entry: Omit<CalculationRecord, 'id' | 'createdAt'>
  ): Promise<CalculationRecord> {
    const rows = await this.rest<SupabaseCalculationRow[]>(
      'numera_calculations',
      {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          user_id: entry.userId,
          email: entry.email.trim().toLowerCase(),
          expression: entry.expression,
          result: entry.result,
        },
      }
    );
    if (Array.isArray(rows) && rows.length > 0) {
      const row = rows[0];
      return {
        id: row.id,
        userId: row.user_id,
        email: row.email,
        expression: row.expression,
        result: row.result,
        createdAt: row.created_at,
      };
    }
    return {
      ...entry,
      id: `${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
  }

  async deleteCalculationById(
    id: string,
    userId: string,
    email: string
  ): Promise<boolean> {
    const cleanEmail = email.trim().toLowerCase();
    const filter = `id=eq.${encodeURIComponent(id)}&or=(user_id.eq.${encodeURIComponent(
      userId
    )},email.eq.${encodeURIComponent(cleanEmail)})`;
    const rows = await this.rest<SupabaseCalculationRow[]>(
      `numera_calculations?${filter}`,
      {
        method: 'DELETE',
        prefer: 'return=representation',
      }
    );
    return Array.isArray(rows) && rows.length > 0;
  }

  async clearCalculations(userId: string, email: string): Promise<void> {
    const cleanEmail = email.trim().toLowerCase();
    const filter = `or=(user_id.eq.${encodeURIComponent(userId)},email.eq.${encodeURIComponent(cleanEmail)})`;
    await this.rest<unknown>(`numera_calculations?${filter}`, {
      method: 'DELETE',
    });
  }

  async getBusinessWorkspace(
    userId: string
  ): Promise<BusinessWorkspaceRecord | null> {
    try {
      const rows = await this.rest<SupabaseWorkspaceRow[]>(
        `numera_workspaces?user_id=eq.${encodeURIComponent(userId)}&select=*&limit=1`
      );
      if (!Array.isArray(rows) || rows.length === 0) return null;
      const row = rows[0];
      return {
        userId: row.user_id,
        email: row.email,
        workspace: row.workspace_json,
        updatedAt: row.updated_at,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('(404)') || msg.includes('PGRST205')) {
        return null;
      }
      throw err;
    }
  }

  async upsertBusinessWorkspace(
    record: BusinessWorkspaceRecord
  ): Promise<BusinessWorkspaceRecord> {
    const rows = await this.rest<SupabaseWorkspaceRow[]>(
      'numera_workspaces?on_conflict=user_id',
      {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: {
          user_id: record.userId,
          email: record.email.trim().toLowerCase(),
          business_name: record.workspace.businessName,
          workspace_json: record.workspace,
          updated_at: record.updatedAt,
        },
      }
    );
    if (Array.isArray(rows) && rows.length > 0) {
      const row = rows[0];
      return {
        userId: row.user_id,
        email: row.email,
        workspace: row.workspace_json,
        updatedAt: row.updated_at,
      };
    }
    return record;
  }

  async deleteBusinessWorkspace(userId: string): Promise<void> {
    await this.rest<unknown>(
      `numera_workspaces?user_id=eq.${encodeURIComponent(userId)}`,
      { method: 'DELETE' }
    );
  }
}

export function createDataStore(
  env: Record<string, string | undefined> = process.env
): DataStore {
  const supabaseUrl = (env.SUPABASE_URL ?? '').trim();
  const serviceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();

  if (
    supabaseUrl &&
    isAllowedSupabaseUrl(supabaseUrl) &&
    isAllowedSupabaseServiceKey(serviceRoleKey)
  ) {
    return new SupabaseDataStore({
      supabaseUrl,
      serviceRoleKey,
    });
  }

  return new MemoryDataStore();
}
