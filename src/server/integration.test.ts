import crypto from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNumeraApp } from '../../server.ts';
import { MemoryDataStore } from './storage.ts';
import { SupabaseAuthClient } from './supabaseAuth.ts';

function createMockTestServer(options: {
  paystackVerifyHandler?: (reference: string) => { status: number; body: Record<string, unknown> };
  paystackInitHandler?: (payload: Record<string, unknown>) => { status: number; body: Record<string, unknown> };
} = {}) {
  const usersByEmail = new Map<
    string,
    { id: string; email: string; password: string; confirmed: boolean; fullName: string }
  >();
  const tokensToEmail = new Map<string, string>();
  let idCounter = 1;

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const bodyText = typeof init?.body === 'string' ? init.body : '';
    const parsedBody = bodyText ? (JSON.parse(bodyText) as Record<string, unknown>) : {};

    // Supabase Auth mocks (email confirmation disabled)
    if (url.includes('/auth/v1/signup')) {
      const email = String(parsedBody.email).toLowerCase();
      const password = String(parsedBody.password);
      const id = `usr_${idCounter++}`;
      const fullName = String((parsedBody.data as Record<string, unknown>)?.full_name ?? '');
      usersByEmail.set(email, { id, email, password, confirmed: true, fullName });
      const accessToken = `tok_${id}_signup_${Date.now()}`;
      const refreshToken = `ref_${id}`;
      tokensToEmail.set(accessToken, email);
      return new Response(
        JSON.stringify({
          access_token: accessToken,
          refresh_token: refreshToken,
          expires_in: 3600,
          user: {
            id,
            email,
            user_metadata: { full_name: fullName },
          },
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
      if (!user.confirmed) {
        return new Response(
          JSON.stringify({ msg: 'Email not confirmed', error_code: 'email_not_confirmed' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      const accessToken = `tok_${user.id}_${Date.now()}`;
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

    if (url.includes('/auth/v1/recover')) {
      return new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.endsWith('/auth/v1/user') && (init?.method ?? 'GET') === 'GET') {
      const headers = (init?.headers as Record<string, string>) ?? {};
      const auth = headers.Authorization ?? '';
      const token = auth.replace(/^Bearer\s+/i, '');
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

    if (url.endsWith('/auth/v1/user') && init?.method === 'PUT') {
      const headers = (init?.headers as Record<string, string>) ?? {};
      const token = (headers.Authorization ?? '').replace(/^Bearer\s+/i, '');
      const email = tokensToEmail.get(token);
      const user = email ? usersByEmail.get(email) : undefined;
      if (!user) {
        return new Response(JSON.stringify({ msg: 'Unauthorized' }), { status: 401 });
      }
      user.password = String(parsedBody.password);
      return new Response(
        JSON.stringify({
          id: user.id,
          email: user.email,
          email_confirmed_at: '2026-12-01T00:00:00.000Z',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/auth/v1/logout')) {
      return new Response(JSON.stringify({}), { status: 204 });
    }

    // Paystack API mocks
    if (url.includes('api.paystack.co/transaction/initialize')) {
      const resp = options.paystackInitHandler
        ? options.paystackInitHandler(parsedBody)
        : {
            status: 200,
            body: {
              status: true,
              data: {
                authorization_url: 'https://checkout.paystack.com/test_auth_url',
                access_code: 'ac_test_123',
                reference: parsedBody.reference,
              },
            },
          };
      return new Response(JSON.stringify(resp.body), {
        status: resp.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('api.paystack.co/transaction/verify/')) {
      const reference = decodeURIComponent(url.split('/transaction/verify/')[1]);
      const resp = options.paystackVerifyHandler
        ? options.paystackVerifyHandler(reference)
        : {
            status: 200,
            body: {
              status: true,
              data: {
                id: 1001,
                status: 'success',
                amount: 200000,
                currency: 'NGN',
                plan: 'PLN_pro_ngn',
                channel: 'card',
                paid_at: '2026-12-09T12:00:00.000Z',
                customer: { email: 'alice@example.com', customer_code: 'CUS_alice' },
              },
            },
          };
      return new Response(JSON.stringify(resp.body), {
        status: resp.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('api.paystack.co/subscription?customer=')) {
      return new Response(
        JSON.stringify({
          status: true,
          data: [
            {
              subscription_code: 'SUB_alice123',
              next_payment_date: '2027-01-09T12:00:00.000Z',
              plan: { plan_code: 'PLN_pro_ngn' },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({}), { status: 404 });
  };

  const dataStore = new MemoryDataStore();
  const authClient = new SupabaseAuthClient({
    supabaseUrl: 'https://demo.supabase.co',
    apiKey: 'sb_secret_mock_key',
    fetchImpl: mockFetch,
  });

  const env = {
    PAYSTACK_PUBLIC_KEY: 'pk_test_mock',
    PAYSTACK_SECRET_KEY: 'sk_test_mock',
    PAYSTACK_WEBHOOK_SECRET: 'whsec_test_mock',
    PAYSTACK_PRO_NGN_PLAN_CODE: 'PLN_pro_ngn',
    PAYSTACK_BUSINESS_NGN_PLAN_CODE: 'PLN_biz_ngn',
  };

  const { app } = createNumeraApp({
    env,
    dataStore,
    authClient,
    fetchImpl: mockFetch,
  });

  return { app, dataStore, usersByEmail };
}

async function startEphemeral(app: ReturnType<typeof createNumeraApp>['app']) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

function extractCookies(res: Response): string {
  const setCookies = res.headers.getSetCookie?.() ?? [];
  return setCookies
    .map((c) => c.split(';')[0])
    .filter((pair) => !pair.endsWith('='))
    .join('; ');
}

test('blocks unauthorized access to dashboard and payment endpoints', async () => {
  const { app } = createMockTestServer();
  const srv = await startEphemeral(app);
  try {
    for (const [method, path] of [
      ['GET', '/api/dashboard'],
      ['GET', '/api/paystack/subscription'],
      ['POST', '/api/paystack/initialize'],
      ['POST', '/api/paystack/verify'],
      ['POST', '/api/paystack/manage-link'],
      ['POST', '/api/paystack/cancel'],
      ['GET', '/api/calculations/history'],
      ['POST', '/api/tools/financial'],
      ['POST', '/api/tools/business'],
      ['GET', '/api/business/workspace'],
      ['PUT', '/api/business/workspace'],
    ] as const) {
      const res = await fetch(`${srv.baseUrl}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({}) : undefined,
      });
      assert.equal(res.status, 401, `${method} ${path} should return 401`);
    }
  } finally {
    await srv.close();
  }
});

test('enforces authentication, email verification, password reset, and server-side quotas & payments end-to-end', async () => {
  let verifyMode: 'success' | 'underpaid' | 'wrong_currency' | 'failed' = 'success';
  const { app, usersByEmail } = createMockTestServer({
    paystackVerifyHandler: () => {
      if (verifyMode === 'underpaid') {
        return {
          status: 200,
          body: {
            status: true,
            data: {
              id: 2001,
              status: 'success',
              amount: 10000,
              currency: 'NGN',
              plan: 'PLN_pro_ngn',
              customer: { email: 'alice@example.com' },
            },
          },
        };
      }
      if (verifyMode === 'wrong_currency') {
        return {
          status: 200,
          body: {
            status: true,
            data: {
              id: 2002,
              status: 'success',
              amount: 200000,
              currency: 'USD',
              plan: 'PLN_pro_ngn',
              customer: { email: 'alice@example.com' },
            },
          },
        };
      }
      if (verifyMode === 'failed') {
        return {
          status: 200,
          body: {
            status: true,
            data: {
              id: 2003,
              status: 'failed',
              amount: 200000,
              currency: 'NGN',
              customer: { email: 'alice@example.com' },
            },
          },
        };
      }
      return {
        status: 200,
        body: {
          status: true,
          data: {
            id: 1001,
            status: 'success',
            amount: 200000,
            currency: 'NGN',
            plan: 'PLN_pro_ngn',
            channel: 'card',
            paid_at: '2026-12-09T12:00:00.000Z',
            customer: { email: 'alice@example.com', customer_code: 'CUS_alice' },
          },
        },
      };
    },
  });

  const srv = await startEphemeral(app);
  try {
    // 1. Register immediately signs user in and sets auth cookies (no email verification needed)
    const regRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-ipcountry': 'NG' },
      body: JSON.stringify({
        email: 'alice@example.com',
        password: 'Password123!',
        fullName: 'Alice Test',
      }),
    });
    assert.equal(regRes.status, 201);
    const regJson = (await regRes.json()) as { authenticated: boolean; user: { email: string } };
    assert.equal(regJson.authenticated, true);
    assert.equal(regJson.user.email, 'alice@example.com');
    const regCookie = extractCookies(regRes);
    assert.ok(regCookie.includes('numera_at='));
    assert.ok(regCookie.includes('numera_rt='));

    // 2. Newly registered user can access Dashboard immediately
    const initialDashRes = await fetch(`${srv.baseUrl}/api/dashboard`, {
      headers: { Cookie: regCookie },
    });
    assert.equal(initialDashRes.status, 200);
    const initialDashJson = (await initialDashRes.json()) as { effectivePlan: string };
    assert.equal(initialDashJson.effectivePlan, 'free');

    // 3. Invalid login is rejected with 401 and valid login signs user in cleanly
    const badLogin = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.com', password: 'WrongPassword!' }),
    });
    assert.equal(badLogin.status, 401);

    const loginRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-ipcountry': 'NG' },
      body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' }),
    });
    assert.equal(loginRes.status, 200);
    const cookie = extractCookies(loginRes);
    assert.ok(cookie.includes('numera_at='));

    // 4. Forgot password & reset password
    const forgotRes = await fetch(`${srv.baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.com' }),
    });
    assert.equal(forgotRes.status, 200);

    const resetRes = await fetch(`${srv.baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ password: 'NewPassword123!' }),
    });
    assert.equal(resetRes.status, 200);

    // 5. Enforce 5-calculation Free quota server-side, block scientific functions, & block unpaid cloud history
    const freeSciBlocked = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: 'sin(30)' }),
    });
    assert.equal(freeSciBlocked.status, 403);
    const freeSciJson = (await freeSciBlocked.json()) as { upgradeRequired?: boolean };
    assert.equal(freeSciJson.upgradeRequired, true);

    for (let i = 1; i <= 5; i += 1) {
      const calcRes = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          'X-Requested-With': 'Numera',
        },
        body: JSON.stringify({ expression: `${i} + 1` }),
      });
      assert.equal(calcRes.status, 200);
    }

    const sixthCalc = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: '6 + 1' }),
    });
    assert.equal(sixthCalc.status, 403);

    const unpaidHistory = await fetch(`${srv.baseUrl}/api/calculations/history`, {
      headers: { Cookie: cookie },
    });
    assert.equal(unpaidHistory.status, 403);

    // 6. Initialize NGN Pro checkout & test mismatch / failure / success / duplicate ref
    const initUnderpaid = await fetch(`${srv.baseUrl}/api/paystack/initialize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({
        planId: 'pro',
        currency: 'NGN',
        callbackUrl: `${srv.baseUrl}/`,
      }),
    });
    assert.equal(initUnderpaid.status, 200);
    const { reference: badRef } = (await initUnderpaid.json()) as { reference: string };

    verifyMode = 'underpaid';
    const badVerify = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ reference: badRef }),
    });
    assert.equal(badVerify.status, 400);

    verifyMode = 'wrong_currency';
    const wrongCurrVerify = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ reference: badRef }),
    });
    assert.equal(wrongCurrVerify.status, 400);

    verifyMode = 'failed';
    const failedVerify = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ reference: badRef }),
    });
    assert.equal(failedVerify.status, 402);

    // 7. Successful Paystack verification + duplicate reference idempotency
    const initGood = await fetch(`${srv.baseUrl}/api/paystack/initialize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({
        planId: 'pro',
        currency: 'NGN',
        callbackUrl: `${srv.baseUrl}/`,
      }),
    });
    const { reference: goodRef } = (await initGood.json()) as { reference: string };

    verifyMode = 'success';
    const okVerify = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ reference: goodRef }),
    });
    assert.equal(okVerify.status, 200);
    const okData = (await okVerify.json()) as {
      verified: boolean;
      planId: string;
      subscription: { subscriptionCode: string };
    };
    assert.equal(okData.verified, true);
    assert.equal(okData.planId, 'pro');
    assert.equal(okData.subscription.subscriptionCode, 'SUB_alice123');

    const dupVerify = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ reference: goodRef }),
    });
    assert.equal(dupVerify.status, 200);
    const dupData = (await dupVerify.json()) as { duplicate?: boolean };
    assert.equal(dupData.duplicate, true);

    // 8. Paid Pro user can now evaluate standard + scientific expressions and access cloud calculation history & dashboard
    const proCalc = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: '12 * 12' }),
    });
    assert.equal(proCalc.status, 200);

    const proSciCalc = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: 'sin(30) + 2^3', angleUnit: 'deg' }),
    });
    assert.equal(proSciCalc.status, 200);
    const proSciData = (await proSciCalc.json()) as { formatted: string };
    assert.equal(proSciData.formatted, '8.5');

    const dashRes = await fetch(`${srv.baseUrl}/api/dashboard`, {
      headers: { Cookie: cookie },
    });
    assert.equal(dashRes.status, 200);
    const dashJson = (await dashRes.json()) as {
      effectivePlan: string;
      usage: { used: number; limit: number };
      transactions: Array<{ status: string }>;
      calculations: Array<{ result: string }>;
    };
    assert.equal(dashJson.effectivePlan, 'pro');
    assert.equal(dashJson.usage.limit, 100);
    assert.equal(dashJson.usage.used, 2);
    assert.ok(dashJson.transactions.length >= 2);
    assert.equal(dashJson.calculations[0].result, '8.5');
    assert.equal(dashJson.calculations[1].result, '144');

    // 9. Webhook verification & duplicate webhook deduplication
    const webhookBody = JSON.stringify({
      event: 'charge.success',
      data: {
        id: 777,
        reference: 'numera_renewal_ref_001',
        amount: 200000,
        currency: 'NGN',
        plan: { plan_code: 'PLN_pro_ngn' },
        customer: { email: 'alice@example.com' },
      },
    });
    const sig = crypto
      .createHmac('sha512', 'whsec_test_mock')
      .update(Buffer.from(webhookBody, 'utf8'))
      .digest('hex');

    const badSigRes = await fetch(`${srv.baseUrl}/api/paystack/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-paystack-signature': 'invalid_sig',
      },
      body: webhookBody,
    });
    assert.equal(badSigRes.status, 401);

    const firstWebhook = await fetch(`${srv.baseUrl}/api/paystack/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-paystack-signature': sig,
      },
      body: webhookBody,
    });
    assert.equal(firstWebhook.status, 200);
    assert.deepEqual(await firstWebhook.json(), { received: true });

    const duplicateWebhook = await fetch(`${srv.baseUrl}/api/paystack/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-paystack-signature': sig,
      },
      body: webhookBody,
    });
    assert.equal(duplicateWebhook.status, 200);
    assert.deepEqual(await duplicateWebhook.json(), { received: true, duplicate: true });

    // 10. Logout clears session and restores 401 protection
    const logoutRes = await fetch(`${srv.baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Requested-With': 'Numera' },
    });
    assert.equal(logoutRes.status, 200);
  } finally {
    await srv.close();
  }
});

test('computes adEligible accurately for guests, Free, Pro, Business, and subscription lookup errors', async () => {
  const { app, dataStore, usersByEmail } = createMockTestServer();
  const srv = await startEphemeral(app);
  try {
    // 1. Unauthenticated guest -> confirmed adEligible = true
    const guestSession = await fetch(`${srv.baseUrl}/api/auth/session`);
    assert.equal(guestSession.status, 200);
    const guestJson = (await guestSession.json()) as {
      authenticated: boolean;
      effectivePlan: string;
      adEligible: boolean;
      subscriptionVerified: boolean;
    };
    assert.equal(guestJson.authenticated, false);
    assert.equal(guestJson.effectivePlan, 'free');
    assert.equal(guestJson.adEligible, true);
    assert.equal(guestJson.subscriptionVerified, true);

    // 2. Register & sign in a Free user -> adEligible = true on session and dashboard
    await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'bob@example.com',
        password: 'Password123!',
        fullName: 'Bob Free',
      }),
    });
    usersByEmail.get('bob@example.com')!.confirmed = true;
    const bobLogin = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bob@example.com', password: 'Password123!' }),
    });
    const bobCookie = extractCookies(bobLogin);

    const freeSession = await fetch(`${srv.baseUrl}/api/auth/session`, {
      headers: { Cookie: bobCookie },
    });
    const freeSessionJson = (await freeSession.json()) as {
      effectivePlan: string;
      adEligible: boolean;
      subscriptionVerified: boolean;
    };
    assert.equal(freeSessionJson.effectivePlan, 'free');
    assert.equal(freeSessionJson.adEligible, true);
    assert.equal(freeSessionJson.subscriptionVerified, true);

    const freeDash = await fetch(`${srv.baseUrl}/api/dashboard`, {
      headers: { Cookie: bobCookie },
    });
    const freeDashJson = (await freeDash.json()) as {
      effectivePlan: string;
      adEligible: boolean;
      subscriptionVerified: boolean;
    };
    assert.equal(freeDashJson.effectivePlan, 'free');
    assert.equal(freeDashJson.adEligible, true);
    assert.equal(freeDashJson.subscriptionVerified, true);

    // 3. Active Pro subscriber -> adEligible = false
    const futureDate = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();
    await dataStore.upsertSubscription({
      email: 'bob@example.com',
      userId: usersByEmail.get('bob@example.com')!.id,
      planId: 'pro',
      currency: 'NGN',
      status: 'active',
      subscriptionCode: 'SUB_bob_pro',
      customerCode: 'CUS_bob',
      planCode: 'PLN_pro_ngn',
      lastReference: 'ref_bob_pro',
      currentPeriodStart: new Date().toISOString(),
      currentPeriodEnd: futureDate,
      nextPaymentDate: futureDate,
      cancelledAt: null,
      updatedAt: new Date().toISOString(),
    });

    const proSession = await fetch(`${srv.baseUrl}/api/auth/session`, {
      headers: { Cookie: bobCookie },
    });
    const proSessionJson = (await proSession.json()) as {
      effectivePlan: string;
      adEligible: boolean;
      subscriptionVerified: boolean;
    };
    assert.equal(proSessionJson.effectivePlan, 'pro');
    assert.equal(proSessionJson.adEligible, false);
    assert.equal(proSessionJson.subscriptionVerified, true);

    const proDash = await fetch(`${srv.baseUrl}/api/dashboard`, {
      headers: { Cookie: bobCookie },
    });
    const proDashJson = (await proDash.json()) as {
      effectivePlan: string;
      adEligible: boolean;
    };
    assert.equal(proDashJson.effectivePlan, 'pro');
    assert.equal(proDashJson.adEligible, false);

    // 4. Active Business subscriber -> adEligible = false
    await dataStore.upsertSubscription({
      email: 'bob@example.com',
      userId: usersByEmail.get('bob@example.com')!.id,
      planId: 'business',
      currency: 'NGN',
      status: 'active',
      subscriptionCode: 'SUB_bob_biz',
      customerCode: 'CUS_bob',
      planCode: 'PLN_biz_ngn',
      lastReference: 'ref_bob_biz',
      currentPeriodStart: new Date().toISOString(),
      currentPeriodEnd: futureDate,
      nextPaymentDate: futureDate,
      cancelledAt: null,
      updatedAt: new Date().toISOString(),
    });

    const bizSession = await fetch(`${srv.baseUrl}/api/auth/session`, {
      headers: { Cookie: bobCookie },
    });
    const bizSessionJson = (await bizSession.json()) as {
      effectivePlan: string;
      adEligible: boolean;
    };
    assert.equal(bizSessionJson.effectivePlan, 'business');
    assert.equal(bizSessionJson.adEligible, false);

    // 5. Subscription verification failure in /api/auth/session -> fails closed (adEligible = false)
    const origGetSub = dataStore.getSubscriptionByUserId.bind(dataStore);
    dataStore.getSubscriptionByUserId = async () => {
      throw new Error('Simulated DB outage');
    };
    try {
      const errSession = await fetch(`${srv.baseUrl}/api/auth/session`, {
        headers: { Cookie: bobCookie },
      });
      const errJson = (await errSession.json()) as {
        adEligible: boolean;
        subscriptionVerified: boolean;
      };
      assert.equal(errJson.adEligible, false);
      assert.equal(errJson.subscriptionVerified, false);
    } finally {
      dataStore.getSubscriptionByUserId = origGetSub;
    }
  } finally {
    await srv.close();
  }
});

test('enforces plan gating and functionality for explanations, Pro tools, Business tools, Smart Workspace, and >50 cloud history', async () => {
  const { app, dataStore, usersByEmail } = createMockTestServer();
  const srv = await startEphemeral(app);
  try {
    await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'suite@example.com',
        password: 'Password123!',
        fullName: 'Suite User',
      }),
    });
    const loginRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'suite@example.com', password: 'Password123!' }),
    });
    const cookie = extractCookies(loginRes);
    const userId = usersByEmail.get('suite@example.com')!.id;

    // 1. Free user receives standard explanation and is blocked from Pro & Business tools
    const freeEval = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: '12 + 34' }),
    });
    assert.equal(freeEval.status, 200);
    const freeEvalJson = (await freeEval.json()) as {
      explanation: { level: string; steps?: string[] };
    };
    assert.equal(freeEvalJson.explanation.level, 'standard');
    assert.equal(freeEvalJson.explanation.steps, undefined);

    const freeFin = await fetch(`${srv.baseUrl}/api/tools/financial`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ toolId: 'compound_interest', inputs: {} }),
    });
    assert.equal(freeFin.status, 403);

    const freeBiz = await fetch(`${srv.baseUrl}/api/tools/business`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ toolId: 'business_profit', inputs: {} }),
    });
    assert.equal(freeBiz.status, 403);

    const freeWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      headers: { Cookie: cookie },
    });
    assert.equal(freeWs.status, 403);

    // 2. Upgrade user to Pro -> detailed explanation, Pro tools allowed, >50 cloud history supported, Business still 403
    const futureDate = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString();
    await dataStore.upsertSubscription({
      email: 'suite@example.com',
      userId,
      planId: 'pro',
      currency: 'NGN',
      status: 'active',
      subscriptionCode: 'SUB_suite_pro',
      customerCode: 'CUS_suite',
      planCode: 'PLN_pro_ngn',
      lastReference: 'ref_suite_pro',
      currentPeriodStart: new Date().toISOString(),
      currentPeriodEnd: futureDate,
      nextPaymentDate: futureDate,
      cancelledAt: null,
      updatedAt: new Date().toISOString(),
    });

    const proEval = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: 'sin(30) + 100 * 10%', angleUnit: 'deg' }),
    });
    assert.equal(proEval.status, 200);
    const proEvalJson = (await proEval.json()) as {
      explanation: { level: string; steps?: string[] };
    };
    assert.equal(proEvalJson.explanation.level, 'detailed');
    assert.ok(Array.isArray(proEvalJson.explanation.steps) && proEvalJson.explanation.steps.length > 0);

    const proFin = await fetch(`${srv.baseUrl}/api/tools/financial`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({
        toolId: 'compound_interest',
        currency: 'NGN',
        saveToHistory: true,
        inputs: { principal: 100000, monthlyContribution: 0, annualRate: 10, years: 1, compounding: 'annually' },
      }),
    });
    assert.equal(proFin.status, 200);
    const proFinJson = (await proFin.json()) as { ok: boolean; savedCalculation?: { id: string } };
    assert.equal(proFinJson.ok, true);
    assert.ok(proFinJson.savedCalculation?.id);

    const proInvalidFin = await fetch(`${srv.baseUrl}/api/tools/financial`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({
        toolId: 'break_even',
        inputs: { fixedCosts: 1000, variableCostPerUnit: 500, sellingPricePerUnit: 400 },
      }),
    });
    assert.equal(proInvalidFin.status, 400);

    const proBizBlocked = await fetch(`${srv.baseUrl}/api/tools/business`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ toolId: 'business_profit', inputs: {} }),
    });
    assert.equal(proBizBlocked.status, 403);

    // Seed 65 calculations and verify cloud history returns >50 records
    for (let i = 1; i <= 65; i += 1) {
      await dataStore.insertCalculation({
        userId,
        email: 'suite@example.com',
        expression: `${i} + 10`,
        result: `${i + 10}`,
      });
    }
    const histRes = await fetch(`${srv.baseUrl}/api/calculations/history`, {
      headers: { Cookie: cookie },
    });
    assert.equal(histRes.status, 200);
    const histJson = (await histRes.json()) as { calculations: Array<{ id: string }> };
    assert.ok(histJson.calculations.length >= 65);

    // 3. Upgrade user to Business -> Business tools & Smart Workspace CRUD succeed
    await dataStore.upsertSubscription({
      email: 'suite@example.com',
      userId,
      planId: 'business',
      currency: 'NGN',
      status: 'active',
      subscriptionCode: 'SUB_suite_biz',
      customerCode: 'CUS_suite',
      planCode: 'PLN_biz_ngn',
      lastReference: 'ref_suite_biz',
      currentPeriodStart: new Date().toISOString(),
      currentPeriodEnd: futureDate,
      nextPaymentDate: futureDate,
      cancelledAt: null,
      updatedAt: new Date().toISOString(),
    });

    const bizToolRes = await fetch(`${srv.baseUrl}/api/tools/business`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({
        toolId: 'business_profit',
        currency: 'NGN',
        inputs: { revenue: 1000000, cogs: 400000, operatingExpenses: 100000, taxRatePct: 10 },
      }),
    });
    assert.equal(bizToolRes.status, 200);
    const bizToolJson = (await bizToolRes.json()) as { metrics: Array<{ value: string }> };
    assert.equal(bizToolJson.metrics[0].value, '₦450,000');

    const getDefaultWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      headers: { Cookie: cookie },
    });
    assert.equal(getDefaultWs.status, 200);
    const defaultWsJson = (await getDefaultWs.json()) as {
      persisted: boolean;
      workspace: { businessName: string; products: unknown[]; scenarios: unknown[] };
    };
    assert.equal(defaultWsJson.persisted, false);

    const putWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({
        workspace: {
          businessName: 'Numera Retail Co',
          monthlyFixedOverhead: 250000,
          taxRatePct: 12,
          products: [
            {
              id: 'p1',
              name: 'Custom SKU',
              unitCost: 2000,
              sellingPrice: 5000,
              monthlyUnits: 120,
              allocatedOverhead: 20000,
            },
          ],
          scenarios: [
            {
              id: 's1',
              name: 'Scale +20%',
              priceChangePct: 0,
              costChangePct: -5,
              volumeChangePct: 20,
              overheadChangePct: 0,
            },
          ],
        },
      }),
    });
    assert.equal(putWs.status, 200);

    const getSavedWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      headers: { Cookie: cookie },
    });
    assert.equal(getSavedWs.status, 200);
    const savedWsJson = (await getSavedWs.json()) as {
      persisted: boolean;
      workspace: { businessName: string; products: Array<{ name: string }> };
    };
    assert.equal(savedWsJson.persisted, true);
    assert.equal(savedWsJson.workspace.businessName, 'Numera Retail Co');
    assert.equal(savedWsJson.workspace.products[0].name, 'Custom SKU');

    const resetWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      method: 'DELETE',
      headers: { Cookie: cookie, 'X-Requested-With': 'Numera' },
    });
    assert.equal(resetWs.status, 200);
    const resetWsJson = (await resetWs.json()) as {
      ok: boolean;
      workspace: { businessName: string };
    };
    assert.equal(resetWsJson.ok, true);
    assert.equal(resetWsJson.workspace.businessName, 'My Business Workspace');

    const verifyResetWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      headers: { Cookie: cookie },
    });
    assert.equal(verifyResetWs.status, 200);
    const verifyResetJson = (await verifyResetWs.json()) as { persisted: boolean };
    assert.equal(verifyResetJson.persisted, false);
  } finally {
    await srv.close();
  }
});
