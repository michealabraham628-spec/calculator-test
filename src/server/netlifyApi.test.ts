import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createNetlifyApiHandler,
  normalizeApiPath,
  normalizeNetlifyEvent,
} from '../../netlify/functions/api.ts';
import { MemoryDataStore } from './storage.ts';
import { SupabaseAuthClient } from './supabaseAuth.ts';

function extractCookieHeader(multiSetCookie: string[] | undefined, singleSetCookie?: string): string {
  const list = multiSetCookie && multiSetCookie.length > 0
    ? multiSetCookie
    : singleSetCookie
      ? [singleSetCookie]
      : [];
  return list
    .map((entry) => entry.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');
}

function createMockDependencies() {
  const usersByEmail = new Map<
    string,
    { id: string; email: string; password: string; fullName: string }
  >([
    [
      'ada@example.com',
      {
        id: 'usr_netlify_1',
        email: 'ada@example.com',
        password: 'Password123!',
        fullName: 'Ada Lovelace',
      },
    ],
  ]);
  const tokensToEmail = new Map<string, string>();

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const bodyText = typeof init?.body === 'string' ? init.body : '';
    const parsedBody = bodyText ? (JSON.parse(bodyText) as Record<string, unknown>) : {};

    if (url.includes('/auth/v1/signup')) {
      const email = String(parsedBody.email).toLowerCase();
      const password = String(parsedBody.password);
      const fullName = String((parsedBody.data as Record<string, unknown>)?.full_name ?? '');
      const id = `usr_reg_${usersByEmail.size + 1}`;
      usersByEmail.set(email, { id, email, password, fullName });

      if (email === 'fallback@example.com') {
        return new Response(
          JSON.stringify({
            user: { id, email, user_metadata: { full_name: fullName } },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const accessToken = `tok_${id}`;
      const refreshToken = `ref_${id}`;
      tokensToEmail.set(accessToken, email);
      return new Response(
        JSON.stringify({
          access_token: accessToken,
          refresh_token: refreshToken,
          expires_in: 3600,
          user: { id, email, user_metadata: { full_name: fullName } },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/auth/v1/token?grant_type=password')) {
      const email = String(parsedBody.email).toLowerCase();
      const password = String(parsedBody.password);
      const user = usersByEmail.get(email);
      if (!user || user.password !== password) {
        return new Response(JSON.stringify({ msg: 'Invalid login credentials' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const accessToken = `tok_${user.id}`;
      const refreshToken = `ref_${user.id}`;
      tokensToEmail.set(accessToken, user.email);
      return new Response(
        JSON.stringify({
          access_token: accessToken,
          refresh_token: refreshToken,
          expires_in: 3600,
          user: {
            id: user.id,
            email: user.email,
            email_confirmed_at: '2026-12-01T00:00:00.000Z',
            user_metadata: { full_name: user.fullName },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.endsWith('/auth/v1/user') && (init?.method ?? 'GET') === 'GET') {
      const headers = (init?.headers as Record<string, string>) ?? {};
      const token = (headers.Authorization ?? '').replace(/^Bearer\s+/i, '');
      const email = tokensToEmail.get(token);
      const user = email ? usersByEmail.get(email) : undefined;
      if (!user) {
        return new Response(JSON.stringify({ msg: 'Invalid JWT' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          id: user.id,
          email: user.email,
          email_confirmed_at: '2026-12-01T00:00:00.000Z',
          user_metadata: { full_name: user.fullName },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ error: `Unexpected mock fetch: ${url}` }), {
      status: 500,
    });
  };

  const env: Record<string, string> = {
    PAYSTACK_PUBLIC_KEY: 'pk_test_netlify',
    PAYSTACK_SECRET_KEY: 'sk_test_netlify',
    PAYSTACK_WEBHOOK_SECRET: 'whsec_netlify_test',
    PAYSTACK_PRO_NGN_PLAN_CODE: 'PLN_pro_ngn',
    PAYSTACK_BUSINESS_NGN_PLAN_CODE: 'PLN_biz_ngn',
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_ANON_KEY: 'anon_test_key',
    SUPABASE_SERVICE_ROLE_KEY: 'service_role_test_key',
  };

  const dataStore = new MemoryDataStore();
  const authClient = new SupabaseAuthClient({
    supabaseUrl: env.SUPABASE_URL,
    apiKey: env.SUPABASE_ANON_KEY,
    fetchImpl: mockFetch,
  });

  return { env, dataStore, authClient, mockFetch };
}

test('normalizeApiPath maps direct and Netlify-rewritten paths to /api/*', () => {
  assert.equal(normalizeApiPath('/api/config'), '/api/config');
  assert.equal(normalizeApiPath('/.netlify/functions/api/config'), '/api/config');
  assert.equal(normalizeApiPath('/.netlify/functions/api/paystack/webhook'), '/api/paystack/webhook');
  assert.equal(normalizeApiPath('/.netlify/functions/api'), '/api');
  assert.equal(normalizeApiPath('/health'), '/api/health');
  assert.equal(
    normalizeApiPath('/', 'https://numeracal.netlify.app/api/plans?currency=NGN'),
    '/api/plans'
  );
});

test('Netlify handler serves /api/config with null GET body, geo detection, and rawQuery', async () => {
  const deps = createMockDependencies();
  const handler = createNetlifyApiHandler({
    env: deps.env,
    dataStore: deps.dataStore,
    authClient: deps.authClient,
    fetchImpl: deps.mockFetch,
  });

  const configRes = await handler({
    httpMethod: 'GET',
    path: '/.netlify/functions/api/config',
    headers: {
      host: 'numeracal.netlify.app',
      'x-forwarded-proto': 'https',
      'x-country': 'NG',
    },
    body: null,
  });

  assert.equal(configRes.statusCode, 200);
  const configBody = JSON.parse(configRes.body);
  assert.equal(configBody.configured, true);
  assert.equal(configBody.authConfigured, true);
  assert.equal(configBody.detectedCurrency, 'NGN');

  const healthRes = await handler({
    httpMethod: 'GET',
    path: '/api/health',
    rawQuery: 'probe=netlify',
    headers: { host: 'numeracal.netlify.app', 'x-forwarded-proto': 'https' },
  });
  assert.equal(healthRes.statusCode, 200);
  const healthBody = JSON.parse(healthRes.body);
  assert.equal(healthBody.ok, true);
  assert.equal(healthBody.authConfigured, true);

  const normalized = normalizeNetlifyEvent({
    httpMethod: 'GET',
    path: '/.netlify/functions/api/config',
    rawQuery: 'currency=USD&tag=a&tag=b',
  });
  assert.equal(normalized.path, '/api/config');
  assert.deepEqual(normalized.multiValueQueryStringParameters, {
    currency: ['USD'],
    tag: ['a', 'b'],
  });
});

test('Netlify handler preserves multi-value Set-Cookie headers across login and session verification', async () => {
  const deps = createMockDependencies();
  const handler = createNetlifyApiHandler({
    env: deps.env,
    dataStore: deps.dataStore,
    authClient: deps.authClient,
    fetchImpl: deps.mockFetch,
  });

  const loginRes = await handler({
    httpMethod: 'POST',
    path: '/api/auth/login',
    headers: {
      host: 'numeracal.netlify.app',
      origin: 'https://numeracal.netlify.app',
      'x-forwarded-proto': 'https',
      'content-type': 'application/json',
      'x-requested-with': 'Numera',
    },
    body: JSON.stringify({
      email: 'ada@example.com',
      password: 'Password123!',
    }),
  });

  assert.equal(loginRes.statusCode, 200);
  const setCookies = loginRes.multiValueHeaders?.['set-cookie'] ?? [];
  assert.ok(setCookies.some((c) => c.startsWith('numera_at=')));
  assert.ok(setCookies.some((c) => c.startsWith('numera_rt=')));

  const cookieHeader = extractCookieHeader(setCookies, loginRes.headers?.['set-cookie']);
  const sessionRes = await handler({
    httpMethod: 'GET',
    path: '/.netlify/functions/api/auth/session',
    headers: {
      host: 'numeracal.netlify.app',
      'x-forwarded-proto': 'https',
      cookie: cookieHeader,
    },
  });

  assert.equal(sessionRes.statusCode, 200);
  const sessionBody = JSON.parse(sessionRes.body);
  assert.equal(sessionBody.authenticated, true);
  assert.equal(sessionBody.user.email, 'ada@example.com');
  assert.equal(sessionBody.adEligible, true);
});

test('Netlify handler persists signed guest quota cookies across separate handler instances', async () => {
  const deps1 = createMockDependencies();
  const handler1 = createNetlifyApiHandler({
    env: deps1.env,
    dataStore: deps1.dataStore,
    authClient: deps1.authClient,
    fetchImpl: deps1.mockFetch,
  });

  const evalRes1 = await handler1({
    httpMethod: 'POST',
    path: '/api/calculations/evaluate',
    headers: {
      host: 'numeracal.netlify.app',
      origin: 'https://numeracal.netlify.app',
      'x-forwarded-proto': 'https',
      'content-type': 'application/json',
      'x-requested-with': 'Numera',
    },
    body: JSON.stringify({
      expression: '6*7',
      mode: 'standard',
      angleUnit: 'deg',
    }),
  });

  assert.equal(evalRes1.statusCode, 200);
  const evalBody1 = JSON.parse(evalRes1.body);
  assert.equal(evalBody1.formatted, '42');
  assert.equal(evalBody1.usage.used, 1);

  const cookieHeader = extractCookieHeader(
    evalRes1.multiValueHeaders?.['set-cookie'],
    evalRes1.headers?.['set-cookie']
  );
  assert.ok(cookieHeader.includes('numera_guest_quota='));

  // Simulate cold start on another serverless instance with identical env secrets
  const deps2 = createMockDependencies();
  const handler2 = createNetlifyApiHandler({
    env: deps2.env,
    dataStore: deps2.dataStore,
    authClient: deps2.authClient,
    fetchImpl: deps2.mockFetch,
  });

  const evalRes2 = await handler2({
    httpMethod: 'POST',
    path: '/api/calculations/evaluate',
    headers: {
      host: 'numeracal.netlify.app',
      origin: 'https://numeracal.netlify.app',
      'x-forwarded-proto': 'https',
      'content-type': 'application/json',
      'x-requested-with': 'Numera',
      cookie: cookieHeader,
    },
    body: JSON.stringify({
      expression: '10+5',
      mode: 'standard',
      angleUnit: 'deg',
    }),
  });

  assert.equal(evalRes2.statusCode, 200);
  const evalBody2 = JSON.parse(evalRes2.body);
  assert.equal(evalBody2.formatted, '15');
  assert.equal(evalBody2.usage.used, 2);
});

test('Netlify handler preserves raw and base64 Paystack webhook bodies for HMAC-SHA512 verification', async () => {
  const deps = createMockDependencies();
  const handler = createNetlifyApiHandler({
    env: deps.env,
    dataStore: deps.dataStore,
    authClient: deps.authClient,
    fetchImpl: deps.mockFetch,
  });

  const rawPayload = JSON.stringify({
    event: 'charge.success',
    data: {
      id: 987654,
      reference: 'numera_netlify_wh_1',
      status: 'success',
      amount: 200000,
      currency: 'NGN',
      paid_at: '2026-12-13T10:00:00.000Z',
      customer: { email: 'ada@example.com' },
      metadata: { planId: 'pro', currency: 'NGN', userId: 'usr_netlify_1' },
    },
  });

  const sig = crypto
    .createHmac('sha512', deps.env.PAYSTACK_WEBHOOK_SECRET)
    .update(rawPayload)
    .digest('hex');

  const webhookRes = await handler({
    httpMethod: 'POST',
    path: '/api/paystack/webhook',
    headers: {
      host: 'numeracal.netlify.app',
      'x-forwarded-proto': 'https',
      'content-type': 'application/json',
      'x-paystack-signature': sig,
    },
    body: Buffer.from(rawPayload, 'utf8').toString('base64'),
    isBase64Encoded: true,
  });

  assert.equal(webhookRes.statusCode, 200);
  const webhookBody = JSON.parse(webhookRes.body);
  assert.equal(webhookBody.received, true);

  const sub = await deps.dataStore.getSubscriptionByEmail('ada@example.com');
  assert.equal(sub?.planId, 'pro');
  assert.equal(sub?.status, 'active');
});

test('Netlify handler signs users in immediately on registration without email verification', async () => {
  const deps = createMockDependencies();
  const handler = createNetlifyApiHandler({
    env: deps.env,
    dataStore: deps.dataStore,
    authClient: deps.authClient,
    fetchImpl: deps.mockFetch,
  });

  // Case A: Supabase returns session tokens directly on signup
  const regRes = await handler({
    httpMethod: 'POST',
    path: '/api/auth/register',
    headers: {
      host: 'numeracal.netlify.app',
      origin: 'https://numeracal.netlify.app',
      'x-forwarded-proto': 'https',
      'content-type': 'application/json',
      'x-requested-with': 'Numera',
    },
    body: JSON.stringify({
      email: 'newuser@example.com',
      password: 'Password123!',
      fullName: 'New User',
    }),
  });

  assert.equal(regRes.statusCode, 201);
  const regBody = JSON.parse(regRes.body);
  assert.equal(regBody.authenticated, true);
  assert.equal(regBody.user.email, 'newuser@example.com');

  const regCookies = regRes.multiValueHeaders?.['set-cookie'] ?? [];
  assert.ok(regCookies.some((c) => c.startsWith('numera_at=')));
  assert.ok(regCookies.some((c) => c.startsWith('numera_rt=')));

  const dashRes = await handler({
    httpMethod: 'GET',
    path: '/api/dashboard',
    headers: {
      host: 'numeracal.netlify.app',
      'x-forwarded-proto': 'https',
      cookie: extractCookieHeader(regCookies, regRes.headers?.['set-cookie']),
    },
  });
  assert.equal(dashRes.statusCode, 200);
  const dashBody = JSON.parse(dashRes.body);
  assert.equal(dashBody.effectivePlan, 'free');

  // Case B: Supabase omits session tokens on signup -> server signs in immediately
  const fallbackRes = await handler({
    httpMethod: 'POST',
    path: '/api/auth/register',
    headers: {
      host: 'numeracal.netlify.app',
      origin: 'https://numeracal.netlify.app',
      'x-forwarded-proto': 'https',
      'content-type': 'application/json',
      'x-requested-with': 'Numera',
    },
    body: JSON.stringify({
      email: 'fallback@example.com',
      password: 'Password123!',
      fullName: 'Fallback User',
    }),
  });

  assert.equal(fallbackRes.statusCode, 201);
  const fallbackBody = JSON.parse(fallbackRes.body);
  assert.equal(fallbackBody.authenticated, true);
  assert.equal(fallbackBody.user.email, 'fallback@example.com');
  const fallbackCookies = fallbackRes.multiValueHeaders?.['set-cookie'] ?? [];
  assert.ok(fallbackCookies.some((c) => c.startsWith('numera_at=')));
});

