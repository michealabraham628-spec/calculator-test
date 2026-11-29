import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MemorySubscriptionStore,
  SupabaseSubscriptionStore,
  buildSupabaseAuthHeaders,
  createSubscriptionStore,
  isAllowedSupabaseUrl,
} from './storage.ts';

test('validates Supabase URLs and blocks private/non-https targets', () => {
  assert.equal(isAllowedSupabaseUrl('https://xyzproject.supabase.co'), true);
  assert.equal(isAllowedSupabaseUrl('http://xyzproject.supabase.co'), false);
  assert.equal(isAllowedSupabaseUrl('https://127.0.0.1:5432'), false);
  assert.equal(isAllowedSupabaseUrl('https://169.254.169.254/latest'), false);
  assert.equal(isAllowedSupabaseUrl('not-a-url'), false);
});

test('selects memory store when Supabase env vars are not configured or publishable key is used', async () => {
  const store = createSubscriptionStore({});
  assert.equal(store.mode, 'memory');

  const publishableStore = createSubscriptionStore({
    SUPABASE_URL: 'https://demo.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'sb_publishable_demo_key',
  });
  assert.equal(publishableStore.mode, 'memory');

  await store.upsert({
    email: 'User@Example.com',
    planId: 'pro',
    status: 'active',
    subscriptionCode: 'SUB_123',
    customerCode: 'CUS_123',
    lastReference: 'ref_123456',
    nextPaymentDate: null,
    updatedAt: '2026-11-28T00:00:00.000Z',
  });

  const fetched = await store.getByEmail('user@example.com');
  assert.ok(fetched);
  assert.equal(fetched.planId, 'pro');
});

test('builds correct Supabase headers for sb_secret_ vs legacy service_role keys', () => {
  const secretHeaders = buildSupabaseAuthHeaders('sb_secret_test_key');
  assert.deepEqual(secretHeaders, { apikey: 'sb_secret_test_key' });

  const legacyHeaders = buildSupabaseAuthHeaders('eyJhbGciOiJIUzI1NiJ9.test');
  assert.deepEqual(legacyHeaders, {
    apikey: 'eyJhbGciOiJIUzI1NiJ9.test',
    Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.test',
  });
});

test('selects Supabase store when valid HTTPS Supabase config is provided and maps rows accurately', async () => {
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
          plan_id: 'business',
          status: 'active',
          subscription_code: 'SUB_biz1',
          customer_code: 'CUS_biz1',
          last_reference: 'ref_biz1',
          next_payment_date: null,
          updated_at: '2026-11-28T00:00:00.000Z',
        },
      ]),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  };

  const store = new SupabaseSubscriptionStore({
    supabaseUrl: 'https://demo.supabase.co',
    serviceRoleKey: 'sb_secret_test_key',
    fetchImpl: fakeFetch,
  });

  const saved = await store.upsert({
    email: 'Billing@Example.com',
    planId: 'business',
    status: 'active',
    subscriptionCode: 'SUB_biz1',
    customerCode: 'CUS_biz1',
    lastReference: 'ref_biz1',
    nextPaymentDate: null,
    updatedAt: '2026-11-28T00:00:00.000Z',
  });
  assert.equal(saved.email, 'billing@example.com');
  assert.equal(saved.planId, 'business');

  const loaded = await store.getByEmail('billing@example.com');
  assert.ok(loaded);
  assert.equal(loaded.subscriptionCode, 'SUB_biz1');
  assert.equal(requests.length, 2);
  assert.ok(requests[0].url.includes('/rest/v1/numera_subscriptions?on_conflict=email'));
  assert.equal(requests[0].headers.apikey, 'sb_secret_test_key');
  assert.equal(requests[0].headers.Authorization, undefined);
  assert.ok(requests[1].url.includes('email=eq.billing%40example.com'));

  const envStore = createSubscriptionStore({
    SUPABASE_URL: 'https://demo.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_test_key',
  });
  assert.equal(envStore.mode, 'supabase');
  assert.equal(new MemorySubscriptionStore().mode, 'memory');
});
