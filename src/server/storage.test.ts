import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MemoryDataStore,
  SupabaseDataStore,
  buildSupabaseAuthHeaders,
  createDataStore,
} from './storage.ts';
import {
  isAllowedSupabaseUrl,
  normalizeSupabaseBaseUrl,
} from './supabaseAuth.ts';

test('normalizes Supabase URLs (stripping /rest/v1) and blocks private/non-https targets', () => {
  assert.equal(
    normalizeSupabaseBaseUrl('https://demo.supabase.co/rest/v1/'),
    'https://demo.supabase.co'
  );
  assert.equal(isAllowedSupabaseUrl('https://xyzproject.supabase.co/rest/v1/'), true);
  assert.equal(isAllowedSupabaseUrl('http://xyzproject.supabase.co'), false);
  assert.equal(isAllowedSupabaseUrl('https://127.0.0.1:5432'), false);
  assert.equal(isAllowedSupabaseUrl('https://169.254.169.254/latest'), false);
  assert.equal(isAllowedSupabaseUrl('not-a-url'), false);
});

test('selects memory store when Supabase env vars are missing or publishable key is used', async () => {
  const store = createDataStore({});
  assert.equal(store.mode, 'memory');

  const publishableStore = createDataStore({
    SUPABASE_URL: 'https://demo.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'sb_publishable_demo_key',
  });
  assert.equal(publishableStore.mode, 'memory');

  await store.upsertSubscription({
    email: 'User@Example.com',
    userId: 'usr_1',
    planId: 'pro',
    currency: 'NGN',
    status: 'active',
    subscriptionCode: 'SUB_123',
    customerCode: 'CUS_123',
    planCode: 'PLN_pro_ngn',
    lastReference: 'ref_123456',
    currentPeriodStart: '2026-12-01T00:00:00.000Z',
    currentPeriodEnd: '2027-01-01T00:00:00.000Z',
    nextPaymentDate: '2027-01-01T00:00:00.000Z',
    cancelledAt: null,
    updatedAt: '2026-12-01T00:00:00.000Z',
  });

  const fetched = await store.getSubscriptionByEmail('user@example.com');
  assert.ok(fetched);
  assert.equal(fetched.planId, 'pro');
  assert.equal(fetched.currency, 'NGN');
});

test('builds correct Supabase headers for sb_secret_ vs legacy service_role keys', () => {
  assert.deepEqual(buildSupabaseAuthHeaders('sb_secret_test_key'), {
    apikey: 'sb_secret_test_key',
  });

  assert.deepEqual(buildSupabaseAuthHeaders('eyJhbGciOiJIUzI1NiJ9.test'), {
    apikey: 'eyJhbGciOiJIUzI1NiJ9.test',
    Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.test',
  });
});

test('selects Supabase store, normalizes base URL, and maps subscription & transaction rows', async () => {
  const requests: Array<{
    url: string;
    method: string;
    headers: Record<string, string>;
  }> = [];

  const fakeFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    requests.push({
      url,
      method,
      headers: (init?.headers as Record<string, string>) ?? {},
    });

    if (method === 'POST') {
      const parsed = JSON.parse(String(init?.body ?? '{}'));
      return new Response(JSON.stringify([parsed]), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify([
        {
          email: 'billing@example.com',
          user_id: 'usr_9',
          plan_id: 'business',
          currency: 'NGN',
          status: 'active',
          subscription_code: 'SUB_biz1',
          customer_code: 'CUS_biz1',
          plan_code: 'PLN_biz_ngn',
          last_reference: 'ref_biz1',
          current_period_start: null,
          current_period_end: null,
          next_payment_date: null,
          cancelled_at: null,
          updated_at: '2026-12-01T00:00:00.000Z',
        },
      ]),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  };

  const store = new SupabaseDataStore({
    supabaseUrl: 'https://demo.supabase.co/rest/v1/',
    serviceRoleKey: 'sb_secret_test_key',
    fetchImpl: fakeFetch,
  });

  assert.equal(store.baseUrl, 'https://demo.supabase.co');

  const saved = await store.upsertSubscription({
    email: 'Billing@Example.com',
    userId: 'usr_9',
    planId: 'business',
    currency: 'NGN',
    status: 'active',
    subscriptionCode: 'SUB_biz1',
    customerCode: 'CUS_biz1',
    planCode: 'PLN_biz_ngn',
    lastReference: 'ref_biz1',
    currentPeriodStart: null,
    currentPeriodEnd: null,
    nextPaymentDate: null,
    cancelledAt: null,
    updatedAt: '2026-12-01T00:00:00.000Z',
  });
  assert.equal(saved.email, 'billing@example.com');
  assert.equal(saved.planId, 'business');
  assert.equal(saved.billingInterval, 'monthly');
  assert.equal(saved.paymentProvider, 'paystack');
  assert.ok(saved.createdAt);

  const loaded = await store.getSubscriptionByEmail('billing@example.com');
  assert.ok(loaded);
  assert.equal(loaded.subscriptionCode, 'SUB_biz1');
  assert.equal(loaded.billingInterval, 'monthly');
  assert.equal(loaded.paymentProvider, 'paystack');
  assert.equal(requests[0].url, 'https://demo.supabase.co/rest/v1/numera_subscriptions?on_conflict=email');
  assert.equal(requests[0].headers.apikey, 'sb_secret_test_key');
  assert.equal(requests[0].headers.Authorization, undefined);

  const envStore = createDataStore({
    SUPABASE_URL: 'https://demo.supabase.co/rest/v1/',
    SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_test_key',
  });
  assert.equal(envStore.mode, 'supabase');
  assert.equal(new MemoryDataStore().mode, 'memory');
});
