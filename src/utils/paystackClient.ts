import type { CalculationExplanation } from './explanations';
import type {
  BusinessToolId,
  FinancialToolId,
  SmartWorkspaceData,
  ToolEvaluationResult,
} from './financialTools';
import type { PaidPlanId, PlanId, SupportedCurrency } from './plans';

export interface RuntimePublicConfig {
  configured: boolean;
  mode: 'live' | 'test' | 'unconfigured';
  publicKey: string;
  currencies: SupportedCurrency[];
  authConfigured: boolean;
  detectedCountry: string | null;
  detectedCurrency: SupportedCurrency;
  detectionSource: 'geo-header' | 'accept-language' | 'default';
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

export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  fullName: string | null;
  createdAt: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string | null;
  preferredCurrency: SupportedCurrency;
  detectedCountry: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaystackSubscriptionRecord {
  email: string;
  userId: string | null;
  planId: PlanId;
  currency: SupportedCurrency;
  status: 'active' | 'non-renewing' | 'attention' | 'cancelled' | 'expired';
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

export interface UsageSummary {
  used: number;
  limit: number | null;
  remaining: number | null;
  periodKey: string;
}

export interface PaymentTransactionItem {
  id: string;
  reference: string;
  userId: string | null;
  email: string;
  planId: PaidPlanId;
  currency: SupportedCurrency;
  expectedAmountMinor: number;
  paidAmountMinor: number | null;
  status: 'pending' | 'success' | 'failed' | 'abandoned' | 'mismatch';
  paystackTransactionId: string | null;
  paystackPlanCode: string | null;
  channel: string | null;
  failureReason: string | null;
  paidAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CloudCalculationItem {
  id: string;
  userId: string | null;
  email: string;
  expression: string;
  result: string;
  createdAt: string;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  user: AuthUser | null;
  profile: UserProfile | null;
  effectivePlan: PlanId;
  adEligible?: boolean;
  subscriptionVerified?: boolean;
  subscription: PaystackSubscriptionRecord | null;
  usage: UsageSummary;
  detectedCountry: string | null;
  detectedCurrency: SupportedCurrency;
}

export interface DashboardResponse {
  user: AuthUser;
  profile: UserProfile;
  effectivePlan: PlanId;
  adEligible?: boolean;
  subscriptionVerified?: boolean;
  subscription: PaystackSubscriptionRecord | null;
  usage: UsageSummary;
  transactions: PaymentTransactionItem[];
  calculations: CloudCalculationItem[];
}

async function apiRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'Numera');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers,
  });

  const rawText = await res.text().catch(() => '');
  let data = {} as T & {
    error?: string;
    needsVerification?: boolean;
    limitReached?: boolean;
  };
  if (rawText) {
    try {
      data = JSON.parse(rawText) as typeof data;
    } catch {
      // non-JSON error body (e.g. HTML 404/502)
    }
  }

  if (!res.ok) {
    const fallbackMessage =
      res.status === 404
        ? `Backend API endpoint returned 404 (${url}).`
        : `Request failed (${res.status})`;
    const err = new Error(data.error || fallbackMessage) as Error & {
      status?: number;
      requestUrl?: string;
      needsVerification?: boolean;
      limitReached?: boolean;
      upgradeRequired?: boolean;
      payload?: unknown;
    };
    err.status = res.status;
    err.requestUrl = url;
    err.needsVerification = data.needsVerification;
    err.limitReached = data.limitReached;
    err.upgradeRequired = Boolean((data as { upgradeRequired?: unknown }).upgradeRequired);
    err.payload = data;
    throw err;
  }

  return data;
}

export async function fetchRuntimeConfig(): Promise<RuntimePublicConfig> {
  return apiRequest<RuntimePublicConfig>('/api/config');
}

export async function fetchAuthSession(): Promise<AuthSessionResponse> {
  return apiRequest<AuthSessionResponse>('/api/auth/session');
}

export async function registerAccount(params: {
  email: string;
  password: string;
  fullName?: string;
}): Promise<{
  authenticated: boolean;
  user: AuthUser;
  message?: string;
}> {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function loginAccount(params: {
  email: string;
  password: string;
}): Promise<{
  authenticated: boolean;
  user: AuthUser;
  profile: UserProfile | null;
  effectivePlan: PlanId;
}> {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function sendForgotPasswordEmail(email: string): Promise<{ message: string }> {
  return apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetAccountPassword(password: string): Promise<{
  updated: boolean;
  user: AuthUser;
  message: string;
}> {
  return apiRequest('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export async function exchangeAuthTokens(params: {
  accessToken?: string;
  refreshToken?: string;
  tokenHash?: string;
  type?: 'signup' | 'recovery' | 'email';
}): Promise<{
  authenticated: boolean;
  user: AuthUser;
  recovery: boolean;
}> {
  return apiRequest('/api/auth/exchange', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function logoutAccount(): Promise<void> {
  await apiRequest('/api/auth/logout', { method: 'POST' });
}

export async function updatePreferredCurrency(
  currency: SupportedCurrency
): Promise<{ profile: UserProfile }> {
  return apiRequest('/api/account/currency', {
    method: 'PATCH',
    body: JSON.stringify({ currency }),
  });
}

export async function fetchDashboardData(): Promise<DashboardResponse> {
  return apiRequest('/api/dashboard');
}

export async function evaluateCalculationOnServer(
  expression: string,
  angleUnit: 'deg' | 'rad' = 'deg'
): Promise<{
  ok: true;
  value: number;
  formatted: string;
  explanation?: CalculationExplanation;
  effectivePlan: PlanId;
  savedCalculation?: CloudCalculationItem | null;
  usage: UsageSummary;
}> {
  return apiRequest('/api/calculations/evaluate', {
    method: 'POST',
    body: JSON.stringify({ expression, angleUnit }),
  });
}

export async function fetchCloudHistory(limit = 1000): Promise<{
  calculations: CloudCalculationItem[];
}> {
  return apiRequest(`/api/calculations/history?limit=${limit}`);
}

export async function clearCloudHistory(): Promise<void> {
  await apiRequest('/api/calculations/history', { method: 'DELETE' });
}

export async function evaluateFinancialToolOnServer(params: {
  toolId: FinancialToolId;
  inputs: Record<string, unknown>;
  currency: SupportedCurrency;
  saveToHistory?: boolean;
}): Promise<
  Extract<ToolEvaluationResult, { ok: true }> & {
    currency: SupportedCurrency;
    effectivePlan: PlanId;
    savedCalculation?: CloudCalculationItem | null;
  }
> {
  return apiRequest('/api/tools/financial', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function evaluateBusinessToolOnServer(params: {
  toolId: BusinessToolId;
  inputs: Record<string, unknown>;
  currency: SupportedCurrency;
  saveToHistory?: boolean;
}): Promise<
  Extract<ToolEvaluationResult, { ok: true }> & {
    currency: SupportedCurrency;
    effectivePlan: PlanId;
    savedCalculation?: CloudCalculationItem | null;
  }
> {
  return apiRequest('/api/tools/business', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function fetchBusinessWorkspace(): Promise<{
  workspace: SmartWorkspaceData;
  persisted: boolean;
  effectivePlan: PlanId;
}> {
  return apiRequest('/api/business/workspace');
}

export async function saveBusinessWorkspace(
  workspace: SmartWorkspaceData
): Promise<{
  workspace: SmartWorkspaceData;
  persisted: boolean;
  effectivePlan: PlanId;
}> {
  return apiRequest('/api/business/workspace', {
    method: 'PUT',
    body: JSON.stringify({ workspace }),
  });
}

export async function resetBusinessWorkspace(): Promise<{
  ok: boolean;
  workspace: SmartWorkspaceData;
}> {
  return apiRequest('/api/business/workspace', { method: 'DELETE' });
}

export async function initializePaystackCheckout(params: {
  planId: PaidPlanId;
  currency: SupportedCurrency;
  callbackUrl: string;
}): Promise<{
  authorizationUrl: string;
  accessCode: string | null;
  reference: string | null;
  currency: SupportedCurrency;
  amountMinor: number;
}> {
  return apiRequest('/api/paystack/initialize', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function verifyPaystackTransaction(reference: string): Promise<{
  verified: boolean;
  duplicate?: boolean;
  planId: PaidPlanId;
  currency: SupportedCurrency;
  subscription: PaystackSubscriptionRecord;
  transaction: PaymentTransactionItem;
}> {
  return apiRequest('/api/paystack/verify', {
    method: 'POST',
    body: JSON.stringify({ reference }),
  });
}

export async function requestPaystackManageLink(): Promise<string> {
  const res = await apiRequest<{ link: string }>('/api/paystack/manage-link', {
    method: 'POST',
  });
  return res.link;
}

export async function cancelPaystackSubscription(): Promise<{
  cancelled: boolean;
  subscription: PaystackSubscriptionRecord;
  effectivePlan: PlanId;
}> {
  return apiRequest('/api/paystack/cancel', { method: 'POST' });
}
