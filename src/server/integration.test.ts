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
  paystackPlanHandler?: (planCode: string) => { status: number; body: Record<string, unknown> };
  envOverrides?: Record<string, string>;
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

    if (url.includes('api.paystack.co/plan/') && options.paystackPlanHandler) {
      const planCode = decodeURIComponent(url.split('/plan/')[1].split('?')[0]);
      const resp = options.paystackPlanHandler(planCode);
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

    if (url.includes('api.paystack.co/subscription/disable')) {
      return new Response(JSON.stringify({ status: true, message: 'Disabled' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('api.paystack.co/subscription/SUB_')) {
      return new Response(
        JSON.stringify({
          status: true,
          data: { email_token: 'tok_disable_123' },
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
    ...(options.envOverrides ?? {}),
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
      ['POST', '/api/calculations/history'],
      ['DELETE', '/api/calculations/history/calc_1'],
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

    // 2. Newly registered user receives a default Free subscription record and can access Dashboard immediately
    const initialDashRes = await fetch(`${srv.baseUrl}/api/dashboard`, {
      headers: { Cookie: regCookie },
    });
    assert.equal(initialDashRes.status, 200);
    const initialDashJson = (await initialDashRes.json()) as {
      effectivePlan: string;
      subscription: {
        planId: string;
        status: string;
        currency: string;
        billingInterval: string;
        paymentProvider: string | null;
        currentPeriodStart: string | null;
        currentPeriodEnd: string | null;
        createdAt: string;
        updatedAt: string;
      } | null;
    };
    assert.equal(initialDashJson.effectivePlan, 'free');
    assert.ok(initialDashJson.subscription);
    assert.equal(initialDashJson.subscription.planId, 'free');
    assert.equal(initialDashJson.subscription.status, 'active');
    assert.equal(initialDashJson.subscription.currency, 'NGN');
    assert.equal(initialDashJson.subscription.billingInterval, 'monthly');
    assert.equal(initialDashJson.subscription.paymentProvider, null);
    assert.ok(initialDashJson.subscription.currentPeriodStart);
    assert.equal(initialDashJson.subscription.currentPeriodEnd, null);
    assert.ok(initialDashJson.subscription.createdAt);
    assert.ok(initialDashJson.subscription.updatedAt);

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

    // 5. Block scientific functions on Free, allow basic calculations, and enforce 10-slot history cap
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

    for (let i = 1; i <= 10; i += 1) {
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
      const calcJson = (await calcRes.json()) as {
        savedCalculation: { id: string } | null;
        totalSaved: number;
      };
      assert.ok(calcJson.savedCalculation);
      assert.equal(calcJson.totalSaved, i);
    }

    // 11th basic calculation still evaluates 200 OK, but refuses saving an 11th history row
    const eleventhCalc = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: '11 + 1' }),
    });
    assert.equal(eleventhCalc.status, 200);
    const eleventhJson = (await eleventhCalc.json()) as {
      formatted: string;
      savedCalculation: unknown;
      historyLimitReached: boolean;
      historySaveBlocked: boolean;
    };
    assert.equal(eleventhJson.formatted, '12');
    assert.equal(eleventhJson.savedCalculation, null);
    assert.equal(eleventhJson.historyLimitReached, true);
    assert.equal(eleventhJson.historySaveBlocked, true);

    const freeHistory = await fetch(`${srv.baseUrl}/api/calculations/history`, {
      headers: { Cookie: cookie },
    });
    assert.equal(freeHistory.status, 200);
    const freeHistoryJson = (await freeHistory.json()) as {
      calculations: Array<{ id: string }>;
      historyLimit: number | null;
      totalSaved: number;
    };
    assert.equal(freeHistoryJson.historyLimit, 10);
    assert.equal(freeHistoryJson.calculations.length, 10);
    assert.equal(freeHistoryJson.totalSaved, 10);

    // Reject non-monthly checkout intervals (Rule 5: Paid subscriptions must be monthly only)
    const annualBlocked = await fetch(`${srv.baseUrl}/api/paystack/initialize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({
        planId: 'pro',
        currency: 'NGN',
        billingInterval: 'annual',
        callbackUrl: `${srv.baseUrl}/`,
      }),
    });
    assert.equal(annualBlocked.status, 400);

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
      subscription: {
        subscriptionCode: string;
        billingInterval: string;
        paymentProvider: string | null;
        lastReference: string | null;
        lastPaymentDate: string | null;
        currentPeriodStart: string | null;
        currentPeriodEnd: string | null;
        nextPaymentDate: string | null;
        createdAt: string;
        updatedAt: string;
      };
    };
    assert.equal(okData.verified, true);
    assert.equal(okData.planId, 'pro');
    assert.equal(okData.subscription.subscriptionCode, 'SUB_alice123');
    assert.equal(okData.subscription.billingInterval, 'monthly');
    assert.equal(okData.subscription.paymentProvider, 'paystack');
    assert.equal(okData.subscription.lastReference, goodRef);
    assert.ok(okData.subscription.lastPaymentDate);
    assert.ok(okData.subscription.currentPeriodStart);
    assert.ok(okData.subscription.currentPeriodEnd);
    assert.ok(okData.subscription.nextPaymentDate);
    assert.ok(okData.subscription.createdAt);
    assert.ok(okData.subscription.updatedAt);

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
    assert.equal(dashJson.usage.limit, null);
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

    const freeMe = await fetch(`${srv.baseUrl}/api/auth/session`, {
      headers: { Cookie: cookie },
    });
    assert.equal(freeMe.status, 200);
    const freeMeJson = (await freeMe.json()) as { adEligible: boolean };
    assert.equal(freeMeJson.adEligible, true);

    const proToolSamples: Array<{ toolId: string; inputs: Record<string, unknown> }> = [
      {
        toolId: 'compound_interest',
        inputs: { principal: 100000, monthlyContribution: 0, annualRate: 10, years: 1, compounding: 'annually' },
      },
      {
        toolId: 'investment_return',
        inputs: { initialInvestment: 100000, monthlyContribution: 0, annualReturnPct: 12, years: 2, inflationPct: 2 },
      },
      {
        toolId: 'advanced_loan',
        inputs: { loanAmount: 120000, annualRate: 12, termMonths: 12, extraMonthly: 0 },
      },
      {
        toolId: 'savings_goal',
        inputs: { targetAmount: 240000, currentSavings: 0, months: 12, annualRate: 0 },
      },
      {
        toolId: 'profit_margin',
        inputs: { sellingPrice: 6000, costPrice: 4000, operatingExpenses: 500 },
      },
      {
        toolId: 'markup',
        inputs: { costPrice: 4000, markupPct: 50 },
      },
      {
        toolId: 'break_even',
        inputs: { fixedCosts: 150000, variableCostPerUnit: 2500, sellingPricePerUnit: 5000 },
      },
    ];

    for (const sample of proToolSamples) {
      const freeBlocked = await fetch(`${srv.baseUrl}/api/tools/financial`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          'X-Requested-With': 'Numera',
        },
        body: JSON.stringify({ toolId: sample.toolId, inputs: sample.inputs }),
      });
      assert.equal(freeBlocked.status, 403);
      const blockedJson = (await freeBlocked.json()) as { upgradeRequired?: boolean };
      assert.equal(blockedJson.upgradeRequired, true);
    }

    const bizToolSamples = [
      {
        toolId: 'business_profit',
        inputs: { revenue: 1000000, cogs: 400000, operatingExpenses: 100000, taxRatePct: 10 },
        expectedPrimary: '₦450,000',
      },
      {
        toolId: 'product_pricing',
        inputs: {
          unitCost: 500,
          packagingShipping: 100,
          overheadPerUnit: 0,
          targetMarginPct: 40,
          platformFeePct: 0,
        },
        expectedPrimary: '₦1,000',
      },
      {
        toolId: 'profit_and_loss',
        inputs: {
          grossSales: 500000,
          discountsReturns: 50000,
          cogs: 200000,
          payrollRent: 100000,
          marketingOps: 50000,
          taxes: 10000,
        },
        expectedPrimary: '₦90,000',
      },
      {
        toolId: 'business_expenses',
        inputs: {
          rentUtilities: 100000,
          payroll: 200000,
          inventorySupplies: 100000,
          marketingSoftware: 50000,
          miscExpenses: 50000,
          monthlyRevenue: 1000000,
        },
        expectedPrimary: '₦500,000',
      },
      {
        toolId: 'sales_revenue',
        inputs: { unitsSold: 100, unitPrice: 1000, discountPct: 10, refundPct: 0, taxRatePct: 10 },
        expectedPrimary: '₦90,000',
      },
      {
        toolId: 'business_break_even',
        inputs: {
          monthlyOverhead: 200000,
          avgUnitPrice: 10000,
          avgVariableCost: 6000,
          targetProfit: 100000,
        },
        expectedPrimary: '50',
      },
      {
        toolId: 'business_discount',
        inputs: { originalPrice: 10000, unitCost: 5000, discountPct: 20, quantity: 10 },
        expectedPrimary: '₦8,000',
      },
    ];

    for (const bizSample of bizToolSamples) {
      const freeBiz = await fetch(`${srv.baseUrl}/api/tools/business`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          'X-Requested-With': 'Numera',
        },
        body: JSON.stringify({ toolId: bizSample.toolId, inputs: bizSample.inputs }),
      });
      assert.equal(freeBiz.status, 403);
      const freeBizJson = (await freeBiz.json()) as { upgradeRequired?: boolean };
      assert.equal(freeBizJson.upgradeRequired, true);
    }

    const freeWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      headers: { Cookie: cookie },
    });
    assert.equal(freeWs.status, 403);
    const freePutWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ workspace: { businessName: 'Attempted Bypass' } }),
    });
    assert.equal(freePutWs.status, 403);

    // 2. Upgrade user to Pro -> ad-free, detailed explanation, all 7 Pro tools allowed, >100 unlimited history supported, Business still 403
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

    const proMe = await fetch(`${srv.baseUrl}/api/auth/session`, {
      headers: { Cookie: cookie },
    });
    assert.equal(proMe.status, 200);
    const proMeJson = (await proMe.json()) as { adEligible: boolean };
    assert.equal(proMeJson.adEligible, false);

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

    for (const sample of proToolSamples) {
      const proFin = await fetch(`${srv.baseUrl}/api/tools/financial`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          'X-Requested-With': 'Numera',
        },
        body: JSON.stringify({
          toolId: sample.toolId,
          currency: 'NGN',
          saveToHistory: sample.toolId === 'compound_interest',
          inputs: sample.inputs,
        }),
      });
      assert.equal(proFin.status, 200);
      const proFinJson = (await proFin.json()) as {
        ok: boolean;
        enteredValues?: Array<{ label: string; value: string }>;
        formula?: string;
        breakdown?: Array<{ label: string; value: string }>;
        explanationSteps?: string[];
        savedCalculation?: { id: string };
      };
      assert.equal(proFinJson.ok, true);
      assert.ok(Array.isArray(proFinJson.enteredValues) && proFinJson.enteredValues.length > 0);
      assert.ok(typeof proFinJson.formula === 'string' && proFinJson.formula.length > 0);
      assert.ok(Array.isArray(proFinJson.breakdown) && proFinJson.breakdown.length > 0);
      assert.ok(Array.isArray(proFinJson.explanationSteps) && proFinJson.explanationSteps.length > 0);
      if (sample.toolId === 'compound_interest') {
        assert.ok(proFinJson.savedCalculation?.id);
      }
    }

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

    for (const bizSample of bizToolSamples) {
      const proBizBlocked = await fetch(`${srv.baseUrl}/api/tools/business`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          'X-Requested-With': 'Numera',
        },
        body: JSON.stringify({ toolId: bizSample.toolId, inputs: bizSample.inputs }),
      });
      assert.equal(proBizBlocked.status, 403);
      const proBizJson = (await proBizBlocked.json()) as { upgradeRequired?: boolean };
      assert.equal(proBizJson.upgradeRequired, true);
    }

    const proWsGetBlocked = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      headers: { Cookie: cookie },
    });
    assert.equal(proWsGetBlocked.status, 403);
    const proWsPutBlocked = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ workspace: { businessName: 'Pro Bypass' } }),
    });
    assert.equal(proWsPutBlocked.status, 403);
    const proWsDelBlocked = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      method: 'DELETE',
      headers: { Cookie: cookie, 'X-Requested-With': 'Numera' },
    });
    assert.equal(proWsDelBlocked.status, 403);

    // Seed 105 calculations and verify unlimited cloud history & >100 evaluation still succeed for Pro
    for (let i = 1; i <= 105; i += 1) {
      await dataStore.insertCalculation({
        userId,
        email: 'suite@example.com',
        expression: `${i} + 10`,
        result: `${i + 10}`,
      });
    }
    const proEval106 = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: '200 + 50' }),
    });
    assert.equal(proEval106.status, 200);

    const histRes = await fetch(`${srv.baseUrl}/api/calculations/history`, {
      headers: { Cookie: cookie },
    });
    assert.equal(histRes.status, 200);
    const histJson = (await histRes.json()) as {
      calculations: Array<{ id: string }>;
      historyLimit: number | null;
    };
    assert.equal(histJson.historyLimit, null);
    assert.ok(histJson.calculations.length >= 106);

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

    // Evaluate and verify all 7 Business calculators for Business plan users
    for (const bizSample of bizToolSamples) {
      const bizToolRes = await fetch(`${srv.baseUrl}/api/tools/business`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          'X-Requested-With': 'Numera',
        },
        body: JSON.stringify({
          toolId: bizSample.toolId,
          currency: 'NGN',
          inputs: bizSample.inputs,
        }),
      });
      assert.equal(bizToolRes.status, 200);
      const bizToolJson = (await bizToolRes.json()) as {
        ok: boolean;
        metrics: Array<{ label: string; value: string }>;
        enteredValues?: Array<{ label: string; value: string }>;
        formula?: string;
        breakdown?: Array<{ label: string; value: string }>;
        explanationSteps?: string[];
      };
      assert.equal(bizToolJson.ok, true);
      assert.equal(bizToolJson.metrics[0].value, bizSample.expectedPrimary);
      assert.ok(Array.isArray(bizToolJson.enteredValues) && bizToolJson.enteredValues.length > 0);
      assert.ok(typeof bizToolJson.formula === 'string' && bizToolJson.formula.length > 0);
      assert.ok(Array.isArray(bizToolJson.breakdown) && bizToolJson.breakdown.length > 0);
      assert.ok(Array.isArray(bizToolJson.explanationSteps) && bizToolJson.explanationSteps.length > 0);
    }

    const getDefaultWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      headers: { Cookie: cookie },
    });
    assert.equal(getDefaultWs.status, 200);
    const defaultWsJson = (await getDefaultWs.json()) as {
      persisted: boolean;
      workspace: {
        businessName: string;
        products: unknown[];
        scenarios: unknown[];
        priceOptions?: unknown[];
        projects?: unknown[];
      };
    };
    assert.equal(defaultWsJson.persisted, false);
    assert.ok(Array.isArray(defaultWsJson.workspace.projects) && defaultWsJson.workspace.projects.length === 1);
    assert.ok(Array.isArray(defaultWsJson.workspace.priceOptions) && defaultWsJson.workspace.priceOptions.length === 3);

    // Reject workspace saves containing invalid calculation inputs
    const invalidSavedCalcRes = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({
        workspace: {
          businessName: 'Numera Retail Co',
          savedCalculations: [
            {
              id: 'calc_bad',
              name: 'Broken Break-Even',
              toolId: 'business_break_even',
              currency: 'NGN',
              inputs: {
                monthlyOverhead: '100000',
                avgUnitPrice: '3000',
                avgVariableCost: '4000',
                targetProfit: '0',
              },
            },
          ],
        },
      }),
    });
    assert.equal(invalidSavedCalcRes.status, 400);

    // Save multi-project workspace with price options (5k/6k/7k), quarterly reporting period, and saved project calculations
    const putWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({
        workspace: {
          activeProjectId: 'proj_retail_q1',
          projects: [
            {
              id: 'proj_retail_q1',
              name: 'Q1 Retail Launch',
              businessName: 'Numera Retail Co',
              reportingPeriod: 'quarterly',
              reportingPeriodLabel: 'Quarterly (3 Months)',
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
              priceOptions: [
                { id: 'opt_a', label: 'Option A (₦5,000)', sellingPrice: 5000, unitCost: 2000, expectedUnits: 120, fixedOverhead: 250000 },
                { id: 'opt_b', label: 'Option B (₦6,000)', sellingPrice: 6000, unitCost: 2000, expectedUnits: 105, fixedOverhead: 250000 },
                { id: 'opt_c', label: 'Option C (₦7,000)', sellingPrice: 7000, unitCost: 2000, expectedUnits: 88, fixedOverhead: 250000 },
              ],
              savedCalculations: [
                {
                  id: 'sc_1',
                  name: 'Q1 Profit Forecast',
                  toolId: 'business_profit',
                  currency: 'NGN',
                  inputs: {
                    revenue: '1000000',
                    cogs: '400000',
                    operatingExpenses: '100000',
                    taxRatePct: '10',
                  },
                  note: 'Baseline launch calculation',
                },
              ],
            },
            {
              id: 'proj_wholesale_q2',
              name: 'Q2 Wholesale Plan',
              businessName: 'Numera Wholesale Co',
              reportingPeriod: 'annual',
              monthlyFixedOverhead: 400000,
              taxRatePct: 10,
              products: [
                {
                  id: 'p2',
                  name: 'Bulk Carton',
                  unitCost: 15000,
                  sellingPrice: 25000,
                  monthlyUnits: 60,
                  allocatedOverhead: 50000,
                },
              ],
              scenarios: [],
              priceOptions: [],
              savedCalculations: [],
            },
          ],
        },
      }),
    });
    assert.equal(putWs.status, 200);
    const putWsJson = (await putWs.json()) as {
      persisted: boolean;
      workspace: {
        activeProjectId: string;
        reportingPeriod: string;
        savedCalculations: Array<{ id: string; primaryMetricValue: string }>;
        projects: Array<{ id: string; name: string }>;
      };
    };
    assert.equal(putWsJson.persisted, true);
    assert.equal(putWsJson.workspace.activeProjectId, 'proj_retail_q1');
    assert.equal(putWsJson.workspace.reportingPeriod, 'quarterly');
    assert.equal(putWsJson.workspace.projects.length, 2);
    assert.equal(putWsJson.workspace.savedCalculations[0].primaryMetricValue, '₦450,000');

    // Edit saved calculation input in the project and verify recalculated server-verified output persists
    const editCalcWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({
        workspace: {
          ...putWsJson.workspace,
          projects: [
            {
              id: 'proj_retail_q1',
              name: 'Q1 Retail Launch',
              businessName: 'Numera Retail Co',
              reportingPeriod: 'quarterly',
              reportingPeriodLabel: 'Quarterly (3 Months)',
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
              priceOptions: [
                { id: 'opt_a', label: 'Option A (₦5,000)', sellingPrice: 5000, unitCost: 2000, expectedUnits: 120, fixedOverhead: 250000 },
                { id: 'opt_b', label: 'Option B (₦6,000)', sellingPrice: 6000, unitCost: 2000, expectedUnits: 105, fixedOverhead: 250000 },
                { id: 'opt_c', label: 'Option C (₦7,000)', sellingPrice: 7000, unitCost: 2000, expectedUnits: 88, fixedOverhead: 250000 },
              ],
              savedCalculations: [
                {
                  id: 'sc_1',
                  name: 'Q1 Profit Forecast (Revised)',
                  toolId: 'business_profit',
                  currency: 'NGN',
                  inputs: {
                    revenue: '2000000',
                    cogs: '400000',
                    operatingExpenses: '100000',
                    taxRatePct: '10',
                  },
                  note: 'Revised after input edit',
                },
              ],
            },
            {
              id: 'proj_wholesale_q2',
              name: 'Q2 Wholesale Plan',
              businessName: 'Numera Wholesale Co',
              reportingPeriod: 'annual',
              monthlyFixedOverhead: 400000,
              taxRatePct: 10,
              products: [
                {
                  id: 'p2',
                  name: 'Bulk Carton',
                  unitCost: 15000,
                  sellingPrice: 25000,
                  monthlyUnits: 60,
                  allocatedOverhead: 50000,
                },
              ],
              scenarios: [],
              priceOptions: [],
              savedCalculations: [],
            },
          ],
        },
      }),
    });
    assert.equal(editCalcWs.status, 200);

    const getSavedWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      headers: { Cookie: cookie },
    });
    assert.equal(getSavedWs.status, 200);
    const savedWsJson = (await getSavedWs.json()) as {
      persisted: boolean;
      workspace: {
        businessName: string;
        reportingPeriod: string;
        products: Array<{ name: string }>;
        priceOptions: Array<{ sellingPrice: number }>;
        savedCalculations: Array<{ name: string; primaryMetricValue: string }>;
        projects: Array<{ id: string; name: string }>;
      };
    };
    assert.equal(savedWsJson.persisted, true);
    assert.equal(savedWsJson.workspace.businessName, 'Numera Retail Co');
    assert.equal(savedWsJson.workspace.reportingPeriod, 'quarterly');
    assert.equal(savedWsJson.workspace.products[0].name, 'Custom SKU');
    assert.equal(savedWsJson.workspace.priceOptions.length, 3);
    assert.equal(savedWsJson.workspace.savedCalculations[0].name, 'Q1 Profit Forecast (Revised)');
    assert.equal(savedWsJson.workspace.savedCalculations[0].primaryMetricValue, '₦1,350,000');
    assert.equal(savedWsJson.workspace.projects.length, 2);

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

    // 4. Subscription expiry reconciles status -> expired, reverts access -> free, and preserves all saved calculations (Rules 2, 6, 7)
    const pastIso = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
    await dataStore.upsertSubscription({
      email: 'suite@example.com',
      userId,
      planId: 'business',
      currency: 'NGN',
      status: 'non-renewing',
      billingInterval: 'monthly',
      paymentProvider: 'paystack',
      subscriptionCode: 'SUB_suite_biz',
      customerCode: 'CUS_suite',
      planCode: 'PLN_biz_ngn',
      lastReference: 'ref_suite_biz',
      lastPaymentDate: new Date(Date.now() - 32 * 24 * 60 * 60 * 1000).toISOString(),
      currentPeriodStart: new Date(Date.now() - 32 * 24 * 60 * 60 * 1000).toISOString(),
      currentPeriodEnd: pastIso,
      nextPaymentDate: null,
      cancelledAt: pastIso,
      updatedAt: new Date().toISOString(),
    });

    const expiredSessionRes = await fetch(`${srv.baseUrl}/api/auth/session`, {
      headers: { Cookie: cookie },
    });
    assert.equal(expiredSessionRes.status, 200);
    const expiredSessionJson = (await expiredSessionRes.json()) as {
      effectivePlan: string;
      planIdentity: string;
      subscriptionState: string;
      isSubscriptionExpired: boolean;
      expiredAt: string | null;
      adEligible: boolean;
      subscription: { planId: string; status: string; nextPaymentDate: string | null };
    };
    assert.equal(expiredSessionJson.effectivePlan, 'free');
    assert.equal(expiredSessionJson.planIdentity, 'business');
    assert.equal(expiredSessionJson.subscriptionState, 'business_expired');
    assert.equal(expiredSessionJson.isSubscriptionExpired, true);
    assert.equal(expiredSessionJson.expiredAt, pastIso);
    assert.equal(expiredSessionJson.adEligible, true);
    assert.equal(expiredSessionJson.subscription.planId, 'business');
    assert.equal(expiredSessionJson.subscription.status, 'expired');
    assert.equal(expiredSessionJson.subscription.nextPaymentDate, null);

    // Pro & Business endpoints return 403 once expired with renewal message
    const expiredFinRes = await fetch(`${srv.baseUrl}/api/tools/financial`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ toolId: 'compound_interest', inputs: {} }),
    });
    assert.equal(expiredFinRes.status, 403);
    const expiredFinJson = (await expiredFinRes.json()) as {
      error: string;
      subscriptionExpired?: boolean;
      planIdentity?: string;
    };
    assert.equal(expiredFinJson.subscriptionExpired, true);
    assert.equal(expiredFinJson.planIdentity, 'business');
    assert.match(expiredFinJson.error, /Business subscription has expired/i);

    // Saved calculations (>65) were NOT deleted when subscription expired; Free returns max 10
    const expiredHistRes = await fetch(`${srv.baseUrl}/api/calculations/history`, {
      headers: { Cookie: cookie },
    });
    assert.equal(expiredHistRes.status, 200);
    const expiredHistJson = (await expiredHistRes.json()) as {
      calculations: Array<{ id: string }>;
      historyLimit: number | null;
      totalSaved: number;
    };
    assert.equal(expiredHistJson.historyLimit, 10);
    assert.equal(expiredHistJson.calculations.length, 10);
    assert.ok(expiredHistJson.totalSaved >= 65);
    assert.ok((await dataStore.countCalculations(userId, 'suite@example.com')) >= 65);

    // Evaluating on Free when >=10 exist skips adding an 11th row and does not delete existing records
    const freeAfterExpiryEval = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: '5 + 5' }),
    });
    assert.equal(freeAfterExpiryEval.status, 200);
    const freeAfterExpiryJson = (await freeAfterExpiryEval.json()) as {
      savedCalculation: unknown;
      historyLimitReached: boolean;
    };
    assert.equal(freeAfterExpiryJson.savedCalculation, null);
    assert.equal(freeAfterExpiryJson.historyLimitReached, true);
    assert.ok((await dataStore.countCalculations(userId, 'suite@example.com')) >= 65);
  } finally {
    await srv.close();
  }
});

test('handles successful, failed, cancelled, cross-user, unsupported-currency, and repeated webhook payment flows', async () => {
  let mockVerifyOutcome: Record<string, unknown> = {
    id: 2001,
    status: 'success',
    amount: 200000,
    currency: 'NGN',
    plan: 'PLN_pro_ngn',
    channel: 'card',
    paid_at: '2026-12-10T10:00:00.000Z',
    customer: { email: 'payer@example.com', customer_code: 'CUS_payer' },
  };

  const { app, dataStore, usersByEmail } = createMockTestServer({
    paystackVerifyHandler: (ref) => ({
      status: 200,
      body: {
        status: true,
        data: {
          reference: ref,
          ...mockVerifyOutcome,
        },
      },
    }),
  });
  const srv = await startEphemeral(app);
  try {
    // Register primary payer & secondary attacker account
    await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'payer@example.com',
        password: 'Password123!',
        fullName: 'Payer One',
      }),
    });
    const loginPayer = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'payer@example.com', password: 'Password123!' }),
    });
    const payerCookie = extractCookies(loginPayer);

    await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'other@example.com',
        password: 'Password123!',
        fullName: 'Other User',
      }),
    });
    const loginOther = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'other@example.com', password: 'Password123!' }),
    });
    const otherCookie = extractCookies(loginOther);

    // 1. Free plan cannot be initialized; unsupported USD currency returns clear 400
    const freeCheckout = await fetch(`${srv.baseUrl}/api/paystack/initialize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: payerCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ planId: 'free', currency: 'NGN' }),
    });
    assert.equal(freeCheckout.status, 400);

    const usdUnavailable = await fetch(`${srv.baseUrl}/api/paystack/initialize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: payerCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ planId: 'pro', currency: 'USD' }),
    });
    assert.equal(usdUnavailable.status, 400);
    const usdUnavailableJson = (await usdUnavailable.json()) as { error: string };
    assert.match(usdUnavailableJson.error, /USD/i);

    // 2. Cancelled checkout (Paystack status: 'abandoned') -> status 'abandoned', plan stays 'free'
    const initAbandoned = await fetch(`${srv.baseUrl}/api/paystack/initialize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: payerCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ planId: 'pro', currency: 'NGN', callbackUrl: `${srv.baseUrl}/` }),
    });
    assert.equal(initAbandoned.status, 200);
    const { reference: abandonedRef } = (await initAbandoned.json()) as { reference: string };

    mockVerifyOutcome = {
      id: 2002,
      status: 'abandoned',
      amount: 200000,
      currency: 'NGN',
      plan: 'PLN_pro_ngn',
      customer: { email: 'payer@example.com' },
    };
    const abandonedVerify = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: payerCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ reference: abandonedRef }),
    });
    assert.equal(abandonedVerify.status, 402);
    const abandonedVerifyJson = (await abandonedVerify.json()) as {
      verified: boolean;
      status: string;
      cancelled: boolean;
    };
    assert.equal(abandonedVerifyJson.verified, false);
    assert.equal(abandonedVerifyJson.status, 'abandoned');
    assert.equal(abandonedVerifyJson.cancelled, true);
    const abandonedTx = await dataStore.getTransactionByReference(abandonedRef);
    assert.equal(abandonedTx?.status, 'abandoned');

    // 3. Cross-user reference hijack blocked with 403
    const hijackVerify = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: otherCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ reference: abandonedRef }),
    });
    assert.equal(hijackVerify.status, 403);

    // 4. Failed charge webhook does not activate subscription & updates tx -> failed
    const failedWebhookBody = JSON.stringify({
      event: 'charge.failed',
      data: {
        id: 2003,
        reference: abandonedRef,
        amount: 200000,
        currency: 'NGN',
        gateway_response: 'Declined by bank',
        plan: { plan_code: 'PLN_pro_ngn' },
        customer: { email: 'payer@example.com' },
      },
    });
    const failedSig = crypto
      .createHmac('sha512', 'whsec_test_mock')
      .update(Buffer.from(failedWebhookBody, 'utf8'))
      .digest('hex');
    const failedHookRes = await fetch(`${srv.baseUrl}/api/paystack/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-paystack-signature': failedSig,
      },
      body: failedWebhookBody,
    });
    assert.equal(failedHookRes.status, 200);
    const failedTx = await dataStore.getTransactionByReference(abandonedRef);
    assert.equal(failedTx?.status, 'failed');

    const sessStillFree = await fetch(`${srv.baseUrl}/api/auth/session`, {
      headers: { Cookie: payerCookie },
    });
    const sessFreeJson = (await sessStillFree.json()) as { effectivePlan: string };
    assert.equal(sessFreeJson.effectivePlan, 'free');

    // 5. Reference mismatch from Paystack rejected with 400
    const initGood = await fetch(`${srv.baseUrl}/api/paystack/initialize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: payerCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ planId: 'pro', currency: 'NGN', callbackUrl: `${srv.baseUrl}/` }),
    });
    const { reference: goodRef } = (await initGood.json()) as { reference: string };

    mockVerifyOutcome = {
      id: 2004,
      reference: 'tampered_other_ref_999',
      status: 'success',
      amount: 200000,
      currency: 'NGN',
      plan: 'PLN_pro_ngn',
      customer: { email: 'payer@example.com' },
    };
    const mismatchRefRes = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: payerCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ reference: goodRef }),
    });
    assert.equal(mismatchRefRes.status, 400);

    // 6. Successful verification activates Pro; user runs 2 calculations; repeated charge.success webhook does NOT reset usage!
    mockVerifyOutcome = {
      id: 2005,
      reference: goodRef,
      status: 'success',
      amount: 200000,
      currency: 'NGN',
      plan: 'PLN_pro_ngn',
      channel: 'card',
      paid_at: '2026-12-10T10:00:00.000Z',
      next_payment_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      customer: { email: 'payer@example.com', customer_code: 'CUS_payer' },
    };
    const verifyOk = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: payerCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ reference: goodRef }),
    });
    assert.equal(verifyOk.status, 200);

    for (const expr of ['2 + 2', '3 * 9']) {
      const calcRes = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: payerCookie,
          'X-Requested-With': 'Numera',
        },
        body: JSON.stringify({ expression: expr }),
      });
      assert.equal(calcRes.status, 200);
    }

    const chargeSuccessSameRef = JSON.stringify({
      event: 'charge.success',
      data: {
        id: 2005,
        reference: goodRef,
        amount: 200000,
        currency: 'NGN',
        subscription_code: 'SUB_from_webhook',
        plan: { plan_code: 'PLN_pro_ngn' },
        customer: { email: 'payer@example.com', customer_code: 'CUS_payer' },
      },
    });
    const chargeSuccessSig = crypto
      .createHmac('sha512', 'whsec_test_mock')
      .update(Buffer.from(chargeSuccessSameRef, 'utf8'))
      .digest('hex');

    const hookDupAfterVerify = await fetch(`${srv.baseUrl}/api/paystack/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-paystack-signature': chargeSuccessSig,
      },
      body: chargeSuccessSameRef,
    });
    assert.equal(hookDupAfterVerify.status, 200);
    assert.deepEqual(await hookDupAfterVerify.json(), { received: true, duplicate: true });

    const repeatedHook = await fetch(`${srv.baseUrl}/api/paystack/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-paystack-signature': chargeSuccessSig,
      },
      body: chargeSuccessSameRef,
    });
    assert.equal(repeatedHook.status, 200);
    assert.deepEqual(await repeatedHook.json(), { received: true, duplicate: true });

    const dashAfterDup = await fetch(`${srv.baseUrl}/api/dashboard`, {
      headers: { Cookie: payerCookie },
    });
    const dashAfterDupJson = (await dashAfterDup.json()) as {
      effectivePlan: string;
      usage: { used: number };
      subscription: { subscriptionCode: string | null };
    };
    assert.equal(dashAfterDupJson.effectivePlan, 'pro');
    assert.equal(dashAfterDupJson.usage.used, 2);
    assert.ok(dashAfterDupJson.subscription.subscriptionCode);

    // 7. Cancel subscription + subscription.disable webhook -> reverts to Free
    const cancelRes = await fetch(`${srv.baseUrl}/api/paystack/cancel`, {
      method: 'POST',
      headers: { Cookie: payerCookie, 'X-Requested-With': 'Numera' },
    });
    assert.equal(cancelRes.status, 200);
    const cancelJson = (await cancelRes.json()) as {
      cancelled: boolean;
      subscription: { status: string };
    };
    assert.equal(cancelJson.cancelled, true);
    assert.equal(cancelJson.subscription.status, 'non-renewing');

    const disableHookBody = JSON.stringify({
      event: 'subscription.disable',
      data: {
        id: 9001,
        subscription_code: dashAfterDupJson.subscription.subscriptionCode,
        customer: { email: 'payer@example.com' },
      },
    });
    const disableSig = crypto
      .createHmac('sha512', 'whsec_test_mock')
      .update(Buffer.from(disableHookBody, 'utf8'))
      .digest('hex');
    const disableRes = await fetch(`${srv.baseUrl}/api/paystack/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-paystack-signature': disableSig,
      },
      body: disableHookBody,
    });
    assert.equal(disableRes.status, 200);

    const finalSess = await fetch(`${srv.baseUrl}/api/auth/session`, {
      headers: { Cookie: payerCookie },
    });
    const finalSessJson = (await finalSess.json()) as { effectivePlan: string };
    assert.equal(finalSessJson.effectivePlan, 'free');

    // Verify userId linkage via profile lookup on webhook for second account
    const otherId = usersByEmail.get('other@example.com')!.id;
    const otherProfile = await dataStore.getProfileByEmail('other@example.com');
    assert.equal(otherProfile?.id, otherId);
  } finally {
    await srv.close();
  }
});

test('supports USD Business monthly payment flow when USD plan codes are configured', async () => {
  const { app } = createMockTestServer({
    envOverrides: {
      PAYSTACK_PRO_USD_PLAN_CODE: 'PLN_pro_usd',
      PAYSTACK_BUSINESS_USD_PLAN_CODE: 'PLN_biz_usd',
    },
    paystackVerifyHandler: (ref) => ({
      status: 200,
      body: {
        status: true,
        data: {
          reference: ref,
          id: 3001,
          status: 'success',
          amount: 500,
          currency: 'USD',
          plan: 'PLN_biz_usd',
          channel: 'card',
          paid_at: '2026-12-10T10:00:00.000Z',
          customer: { email: 'usdbiz@example.com', customer_code: 'CUS_usd' },
        },
      },
    }),
  });
  const srv = await startEphemeral(app);
  try {
    await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'usdbiz@example.com',
        password: 'Password123!',
        fullName: 'USD Business',
      }),
    });
    const loginRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'usdbiz@example.com', password: 'Password123!' }),
    });
    const cookie = extractCookies(loginRes);

    const initRes = await fetch(`${srv.baseUrl}/api/paystack/initialize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({
        planId: 'business',
        currency: 'USD',
        callbackUrl: `${srv.baseUrl}/`,
      }),
    });
    assert.equal(initRes.status, 200);
    const initJson = (await initRes.json()) as {
      reference: string;
      currency: string;
      amountMinor: number;
    };
    assert.equal(initJson.currency, 'USD');
    assert.equal(initJson.amountMinor, 500);

    const verifyRes = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ reference: initJson.reference }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyJson = (await verifyRes.json()) as {
      verified: boolean;
      planId: string;
      currency: string;
    };
    assert.equal(verifyJson.verified, true);
    assert.equal(verifyJson.planId, 'business');
    assert.equal(verifyJson.currency, 'USD');
  } finally {
    await srv.close();
  }
});

test('Free plan rules: all 10 history slots, 11th save block, direct API bypass prevention, record deletion, and >10 preservation', async () => {
  const { app, dataStore, usersByEmail } = createMockTestServer();
  const srv = await startEphemeral(app);
  try {
    // Register primary Free user + secondary Free user
    const regPrimary = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'freeuser@example.com',
        password: 'Password123!',
        fullName: 'Free Tester',
      }),
    });
    assert.equal(regPrimary.status, 201);
    const primaryCookie = extractCookies(regPrimary);

    const regSecondary = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'legacyfree@example.com',
        password: 'Password123!',
        fullName: 'Legacy Free',
      }),
    });
    assert.equal(regSecondary.status, 201);
    const secondaryCookie = extractCookies(regSecondary);
    const secondaryId = usersByEmail.get('legacyfree@example.com')!.id;

    // 1. Default Free plan + adEligible + 0/10 history slots
    const initSess = await fetch(`${srv.baseUrl}/api/auth/session`, {
      headers: { Cookie: primaryCookie },
    });
    const initSessJson = (await initSess.json()) as {
      effectivePlan: string;
      adEligible: boolean;
      history: { totalSaved: number; limit: number | null; remainingSlots: number | null; limitReached: boolean };
    };
    assert.equal(initSessJson.effectivePlan, 'free');
    assert.equal(initSessJson.adEligible, true);
    assert.deepEqual(initSessJson.history, {
      totalSaved: 0,
      limit: 10,
      remainingSlots: 10,
      limitReached: false,
    });

    // 2. Fill all 10 history slots (slots 1 through 10)
    const savedIds: string[] = [];
    for (let slot = 1; slot <= 10; slot += 1) {
      const res = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: primaryCookie,
          'X-Requested-With': 'Numera',
        },
        body: JSON.stringify({ expression: `${slot} * 10` }),
      });
      assert.equal(res.status, 200);
      const json = (await res.json()) as {
        formatted: string;
        savedCalculation: { id: string } | null;
        totalSaved: number;
        historyLimit: number;
        historyLimitReached: boolean;
        historySaveBlocked: boolean;
      };
      assert.equal(json.formatted, String(slot * 10));
      assert.ok(json.savedCalculation?.id, `Slot ${slot} should save`);
      savedIds.push(json.savedCalculation!.id);
      assert.equal(json.totalSaved, slot);
      assert.equal(json.historyLimit, 10);
      assert.equal(json.historySaveBlocked, false);
      assert.equal(json.historyLimitReached, slot === 10);
    }

    // 3. 11th calculation attempt via /api/calculations/evaluate: basic calculator still works, saving is blocked
    const eleventhEval = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: primaryCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: '11 + 11' }),
    });
    assert.equal(eleventhEval.status, 200);
    const eleventhEvalJson = (await eleventhEval.json()) as {
      formatted: string;
      savedCalculation: unknown;
      totalSaved: number;
      historyLimit: number;
      historyLimitReached: boolean;
      historySaveBlocked: boolean;
    };
    assert.equal(eleventhEvalJson.formatted, '22');
    assert.equal(eleventhEvalJson.savedCalculation, null);
    assert.equal(eleventhEvalJson.totalSaved, 10);
    assert.equal(eleventhEvalJson.historyLimit, 10);
    assert.equal(eleventhEvalJson.historyLimitReached, true);
    assert.equal(eleventhEvalJson.historySaveBlocked, true);

    // 4. Direct API bypass attempt via POST /api/calculations/history -> 403 FREE_HISTORY_LIMIT_REACHED
    const directBypassRes = await fetch(`${srv.baseUrl}/api/calculations/history`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: primaryCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: '99 + 1', result: '100' }),
    });
    assert.equal(directBypassRes.status, 403);
    const directBypassJson = (await directBypassRes.json()) as {
      error: string;
      historyLimitReached: boolean;
      upgradeRequired: boolean;
      totalSaved: number;
      historyLimit: number;
    };
    assert.equal(directBypassJson.historyLimitReached, true);
    assert.equal(directBypassJson.upgradeRequired, true);
    assert.equal(directBypassJson.totalSaved, 10);
    assert.equal(directBypassJson.historyLimit, 10);
    assert.match(directBypassJson.error, /Free plan history limit/i);

    // Original 10 records remain intact (none overwritten)
    const histAfter11 = await fetch(`${srv.baseUrl}/api/calculations/history`, {
      headers: { Cookie: primaryCookie },
    });
    const histAfter11Json = (await histAfter11.json()) as {
      calculations: Array<{ id: string; expression: string }>;
      totalSaved: number;
      historyLimitReached: boolean;
    };
    assert.equal(histAfter11Json.totalSaved, 10);
    assert.equal(histAfter11Json.calculations.length, 10);
    assert.equal(histAfter11Json.historyLimitReached, true);
    assert.ok(!histAfter11Json.calculations.some((c) => c.expression === '11 + 11'));

    // 5. Another user cannot delete primary user's saved record (returns 404)
    const crossDeleteRes = await fetch(
      `${srv.baseUrl}/api/calculations/history/${encodeURIComponent(savedIds[0])}`,
      {
        method: 'DELETE',
        headers: { Cookie: secondaryCookie, 'X-Requested-With': 'Numera' },
      }
    );
    assert.equal(crossDeleteRes.status, 404);

    // 6. Primary user deletes an old saved record -> totalSaved drops to 9, freeing space
    const deleteRes = await fetch(
      `${srv.baseUrl}/api/calculations/history/${encodeURIComponent(savedIds[0])}`,
      {
        method: 'DELETE',
        headers: { Cookie: primaryCookie, 'X-Requested-With': 'Numera' },
      }
    );
    assert.equal(deleteRes.status, 200);
    const deleteJson = (await deleteRes.json()) as {
      ok: boolean;
      deletedId: string;
      totalSaved: number;
      historyLimitReached: boolean;
    };
    assert.equal(deleteJson.ok, true);
    assert.equal(deleteJson.deletedId, savedIds[0]);
    assert.equal(deleteJson.totalSaved, 9);
    assert.equal(deleteJson.historyLimitReached, false);

    // 7. New calculation now saves into the freed 10th slot, and the next attempt is blocked again
    const refillRes = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: primaryCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: '50 + 50' }),
    });
    assert.equal(refillRes.status, 200);
    const refillJson = (await refillRes.json()) as {
      formatted: string;
      savedCalculation: { id: string; expression: string } | null;
      totalSaved: number;
      historySaveBlocked: boolean;
    };
    assert.equal(refillJson.formatted, '100');
    assert.equal(refillJson.savedCalculation?.expression, '50 + 50');
    assert.equal(refillJson.totalSaved, 10);
    assert.equal(refillJson.historySaveBlocked, false);

    const blockedAgain = await fetch(`${srv.baseUrl}/api/calculations/history`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: primaryCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: '12 + 12', result: '24' }),
    });
    assert.equal(blockedAgain.status, 403);

    // 8. Existing Free user with >10 pre-existing records: preserve all 12, block new saves until <10
    const seededIds: string[] = [];
    for (let i = 1; i <= 12; i += 1) {
      const inserted = await dataStore.insertCalculation({
        userId: secondaryId,
        email: 'legacyfree@example.com',
        expression: `legacy ${i}`,
        result: String(i),
      });
      seededIds.push(inserted.id);
    }

    const legacyEval = await fetch(`${srv.baseUrl}/api/calculations/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: secondaryCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: '2 + 3' }),
    });
    assert.equal(legacyEval.status, 200);
    const legacyEvalJson = (await legacyEval.json()) as {
      formatted: string;
      savedCalculation: unknown;
      totalSaved: number;
      historySaveBlocked: boolean;
      historyLimitReached: boolean;
    };
    assert.equal(legacyEvalJson.formatted, '5');
    assert.equal(legacyEvalJson.savedCalculation, null);
    assert.equal(legacyEvalJson.totalSaved, 12);
    assert.equal(legacyEvalJson.historySaveBlocked, true);
    assert.equal(legacyEvalJson.historyLimitReached, true);
    assert.equal(await dataStore.countCalculations(secondaryId, 'legacyfree@example.com'), 12);

    // Deleting 3 of the 12 records brings totalSaved to 9 -> user can now save again
    for (const delId of seededIds.slice(0, 3)) {
      const delRes = await fetch(
        `${srv.baseUrl}/api/calculations/history/${encodeURIComponent(delId)}`,
        {
          method: 'DELETE',
          headers: { Cookie: secondaryCookie, 'X-Requested-With': 'Numera' },
        }
      );
      assert.equal(delRes.status, 200);
    }

    const afterCleanupSave = await fetch(`${srv.baseUrl}/api/calculations/history`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: secondaryCookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ expression: '7 * 8', result: '56' }),
    });
    assert.equal(afterCleanupSave.status, 201);
    const afterCleanupJson = (await afterCleanupSave.json()) as { totalSaved: number };
    assert.equal(afterCleanupJson.totalSaved, 10);
  } finally {
    await srv.close();
  }
});

test('dual-currency verification: /api/config plan check, USD mismatch block, tool APIs, and isolated NGN/USD workspace', async () => {
  const { app } = createMockTestServer({
    envOverrides: {
      PAYSTACK_PRO_USD_PLAN_CODE: 'PLN_pro_usd',
      PAYSTACK_BUSINESS_USD_PLAN_CODE: 'PLN_biz_usd',
    },
    paystackPlanHandler: (planCode) => {
      if (planCode === 'PLN_pro_ngn') {
        return {
          status: 200,
          body: { status: true, data: { plan_code: planCode, currency: 'NGN', interval: 'monthly', amount: 200000 } },
        };
      }
      if (planCode === 'PLN_biz_ngn') {
        return {
          status: 200,
          body: { status: true, data: { plan_code: planCode, currency: 'NGN', interval: 'monthly', amount: 500000 } },
        };
      }
      // Simulate misconfigured USD plan (Paystack says NGN currency)
      if (planCode === 'PLN_pro_usd') {
        return {
          status: 200,
          body: { status: true, data: { plan_code: planCode, currency: 'NGN', interval: 'monthly', amount: 200000 } },
        };
      }
      // Simulate valid USD Business plan
      return {
        status: 200,
        body: { status: true, data: { plan_code: planCode, currency: 'USD', interval: 'monthly', amount: 500 } },
      };
    },
    paystackInitHandler: (payload) => ({
      status: 200,
      body: {
        status: true,
        data: {
          authorization_url: 'https://checkout.paystack.com/mock-dual',
          access_code: 'ac_dual',
          reference: payload.reference,
        },
      },
    }),
    paystackVerifyHandler: () => ({
      status: 200,
      body: {
        status: true,
        data: {
          id: 9001,
          status: 'success',
          amount: 500,
          currency: 'USD',
          plan: 'PLN_biz_usd',
          channel: 'card',
          paid_at: '2026-12-10T10:00:00.000Z',
          customer: { email: 'dual@example.com', customer_code: 'CUS_dual' },
        },
      },
    }),
  });

  const srv = await startEphemeral(app);
  try {
    // 1. /api/config surfaces verified NGN and partial/blocked USD honestly
    const cfgRes = await fetch(`${srv.baseUrl}/api/config`);
    assert.equal(cfgRes.status, 200);
    const cfg = (await cfgRes.json()) as {
      currencyVerification: {
        NGN: { providerVerified: boolean; checkoutReady: boolean };
        USD: {
          providerVerified: boolean;
          checkoutReady: boolean;
          pro: { status: string; blocked: boolean };
          business: { status: string; providerVerified: boolean; blocked: boolean };
        };
      };
    };
    assert.equal(cfg.currencyVerification.NGN.providerVerified, true);
    assert.equal(cfg.currencyVerification.NGN.checkoutReady, true);
    assert.equal(cfg.currencyVerification.USD.pro.status, 'mismatch');
    assert.equal(cfg.currencyVerification.USD.pro.blocked, true);
    assert.equal(cfg.currencyVerification.USD.business.status, 'verified');
    assert.equal(cfg.currencyVerification.USD.business.providerVerified, true);

    // Register user
    const regRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'Numera' },
      body: JSON.stringify({
        email: 'dual@example.com',
        password: 'StrongPassword!99',
        fullName: 'Dual Currency User',
      }),
    });
    assert.equal(regRes.status, 201);
    const cookie = regRes.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');

    // 2. Misconfigured USD Pro checkout is strictly blocked server-side
    const blockedInit = await fetch(`${srv.baseUrl}/api/paystack/initialize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-Requested-With': 'Numera' },
      body: JSON.stringify({ planId: 'pro', currency: 'USD' }),
    });
    assert.equal(blockedInit.status, 400);
    const blockedJson = (await blockedInit.json()) as { error: string };
    assert.match(blockedJson.error, /NGN|currency|monthly/i);

    // 3. Verified USD Business checkout succeeds and activates Business plan in USD
    const usdInit = await fetch(`${srv.baseUrl}/api/paystack/initialize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-Requested-With': 'Numera' },
      body: JSON.stringify({ planId: 'business', currency: 'USD' }),
    });
    assert.equal(usdInit.status, 200);
    const usdInitJson = (await usdInit.json()) as { reference: string; currency: string; amountMinor: number };
    assert.equal(usdInitJson.currency, 'USD');
    assert.equal(usdInitJson.amountMinor, 500);

    const verifyRes = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-Requested-With': 'Numera' },
      body: JSON.stringify({ reference: usdInitJson.reference }),
    });
    assert.equal(verifyRes.status, 200);

    // 4. Pro & Business tool APIs retain explicit NGN and USD currencies on outputs & history
    const finNgn = await fetch(`${srv.baseUrl}/api/tools/financial`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-Requested-With': 'Numera' },
      body: JSON.stringify({ toolId: 'profit_margin', currency: 'NGN', inputs: { sellingPrice: 6000, costPrice: 4000 }, saveToHistory: true }),
    });
    assert.equal(finNgn.status, 200);
    const finNgnJson = (await finNgn.json()) as { currency: string; savedCalculation: { expression: string; result: string } };
    assert.equal(finNgnJson.currency, 'NGN');
    assert.ok(finNgnJson.savedCalculation.expression.includes('NGN'));
    assert.ok(finNgnJson.savedCalculation.result.includes('NGN'));

    const bizUsd = await fetch(`${srv.baseUrl}/api/tools/business`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-Requested-With': 'Numera' },
      body: JSON.stringify({ toolId: 'business_profit', currency: 'USD', inputs: { revenue: 12000, cogs: 5000, operatingExpenses: 2000, taxRatePct: 10 }, saveToHistory: true }),
    });
    assert.equal(bizUsd.status, 200);
    const bizUsdJson = (await bizUsd.json()) as { currency: string; savedCalculation: { result: string } };
    assert.equal(bizUsdJson.currency, 'USD');
    assert.ok(bizUsdJson.savedCalculation.result.includes('$'));

    // 5. Smart Workspace persists isolated NGN and USD projects without mixing or converting
    const wsPut = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-Requested-With': 'Numera' },
      body: JSON.stringify({
        workspace: {
          activeProjectId: 'proj_usd',
          projects: [
            {
              id: 'proj_ngn',
              name: 'Lagos Store',
              businessName: 'Lagos Store',
              currency: 'NGN',
              reportingPeriod: 'monthly',
              monthlyFixedOverhead: 100000,
              taxRatePct: 10,
              products: [{ id: 'p1', name: 'Item A', unitCost: 2000, sellingPrice: 5000, monthlyUnits: 50, allocatedOverhead: 0 }],
              scenarios: [],
              priceOptions: [],
              savedCalculations: [],
            },
            {
              id: 'proj_usd',
              name: 'US Export',
              businessName: 'US Export',
              currency: 'USD',
              reportingPeriod: 'monthly',
              monthlyFixedOverhead: 300,
              taxRatePct: 15,
              products: [{ id: 'p2', name: 'Item B', unitCost: 15, sellingPrice: 40, monthlyUnits: 100, allocatedOverhead: 0 }],
              scenarios: [],
              priceOptions: [],
              savedCalculations: [
                {
                  id: 'sc_ngn_1',
                  name: 'Old NGN Check',
                  toolId: 'business_profit',
                  inputs: { revenue: '500000' },
                  currency: 'NGN',
                  primaryMetricLabel: 'Net Profit',
                  primaryMetricValue: '₦120,000',
                  summary: 'Kept in NGN',
                },
              ],
            },
          ],
        },
      }),
    });
    assert.equal(wsPut.status, 200);
    const wsSaved = (await wsPut.json()) as {
      workspace: {
        currency: string;
        activeProjectId: string;
        projects: Array<{ id: string; currency: string; savedCalculations: Array<{ currency: string }> }>;
      };
    };
    assert.equal(wsSaved.workspace.activeProjectId, 'proj_usd');
    assert.equal(wsSaved.workspace.currency, 'USD');
    const savedNgn = wsSaved.workspace.projects.find((p) => p.id === 'proj_ngn');
    const savedUsd = wsSaved.workspace.projects.find((p) => p.id === 'proj_usd');
    assert.equal(savedNgn?.currency, 'NGN');
    assert.equal(savedUsd?.currency, 'USD');
    assert.equal(savedUsd?.savedCalculations[0].currency, 'NGN');
  } finally {
    await srv.close();
  }
});

test('subscription expiration retains Pro/Business identity, preserves workspace & history, blocks failed renewals, and restores on verified renewal', async () => {
  const email = 'lifecycle@example.com';
  const futureIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const pastIso = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();

  const { app, dataStore } = createMockTestServer({
    paystackVerifyHandler: (reference) => {
      if (reference === 'ref_failed_renew') {
        return {
          status: 200,
          body: {
            status: true,
            data: {
              status: 'failed',
              reference: 'ref_failed_renew',
              amount: 500000,
              currency: 'NGN',
              gateway_response: 'Card declined',
              customer: { email },
            },
          },
        };
      }
      return {
        status: 200,
        body: {
          status: true,
          data: {
            status: 'success',
            id: 98765,
            reference: 'ref_renew_biz_ok',
            amount: 500000,
            currency: 'NGN',
            paid_at: new Date().toISOString(),
            plan: 'PLN_biz_ngn',
            channel: 'card',
            customer: { email, customer_code: 'CUS_life' },
            metadata: { planId: 'business', currency: 'NGN' },
          },
        },
      };
    },
  });

  const srv = await startEphemeral(app);
  try {
    const regRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'Numera' },
      body: JSON.stringify({
        email,
        password: 'StrongPassword!99',
        fullName: 'Lifecycle User',
      }),
    });
    assert.equal(regRes.status, 201);
    const cookie = regRes.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    const regJson = (await regRes.json()) as { user: { id: string } };
    const userId = regJson.user.id;

    // 1. New user starts as Free
    const initialSess = (await (
      await fetch(`${srv.baseUrl}/api/auth/session`, { headers: { Cookie: cookie } })
    ).json()) as { planIdentity: string; subscriptionState: string; isSubscriptionExpired: boolean };
    assert.equal(initialSess.planIdentity, 'free');
    assert.equal(initialSess.subscriptionState, 'free');
    assert.equal(initialSess.isSubscriptionExpired, false);

    // 2. Seed active Business subscription & save a Business Smart Workspace project
    await dataStore.upsertSubscription({
      email,
      userId,
      planId: 'business',
      currency: 'NGN',
      status: 'active',
      billingInterval: 'monthly',
      paymentProvider: 'paystack',
      subscriptionCode: 'SUB_life_biz',
      customerCode: 'CUS_life',
      planCode: 'PLN_biz_ngn',
      lastReference: 'ref_initial_biz',
      lastPaymentDate: new Date().toISOString(),
      currentPeriodStart: new Date().toISOString(),
      currentPeriodEnd: futureIso,
      nextPaymentDate: futureIso,
      cancelledAt: null,
      updatedAt: new Date().toISOString(),
    });

    const saveWsRes = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({
        workspace: {
          businessName: 'Lagos Retail Hub',
          currency: 'NGN',
          reportingPeriod: 'monthly',
          monthlyFixedOverhead: 120000,
          taxRatePct: 7.5,
          activeProjectId: 'proj_keep',
          products: [
            { id: 'p1', name: 'Sneakers', unitCost: 15000, sellingPrice: 28000, monthlyUnits: 40, allocatedOverhead: 0 },
          ],
          scenarios: [],
          priceOptions: [],
          savedCalculations: [],
          projects: [
            {
              id: 'proj_keep',
              name: 'Q4 Launch Plan',
              businessName: 'Lagos Retail Hub',
              currency: 'NGN',
              reportingPeriod: 'monthly',
              monthlyFixedOverhead: 120000,
              taxRatePct: 7.5,
              products: [
                { id: 'p1', name: 'Sneakers', unitCost: 15000, sellingPrice: 28000, monthlyUnits: 40, allocatedOverhead: 0 },
              ],
              scenarios: [],
              priceOptions: [],
              savedCalculations: [],
            },
          ],
        },
      }),
    });
    assert.equal(saveWsRes.status, 200);

    // 3. Expire Business subscription (simulate past period end)
    await dataStore.upsertSubscription({
      email,
      userId,
      planId: 'business',
      currency: 'NGN',
      status: 'active',
      billingInterval: 'monthly',
      paymentProvider: 'paystack',
      subscriptionCode: 'SUB_life_biz',
      customerCode: 'CUS_life',
      planCode: 'PLN_biz_ngn',
      lastReference: 'ref_initial_biz',
      lastPaymentDate: pastIso,
      currentPeriodStart: pastIso,
      currentPeriodEnd: pastIso,
      nextPaymentDate: pastIso,
      cancelledAt: null,
      updatedAt: new Date().toISOString(),
    });

    const dashRes = await fetch(`${srv.baseUrl}/api/dashboard`, {
      headers: { Cookie: cookie },
    });
    assert.equal(dashRes.status, 200);
    const dashJson = (await dashRes.json()) as {
      effectivePlan: string;
      planIdentity: string;
      subscriptionState: string;
      isSubscriptionExpired: boolean;
      expiredAt: string | null;
      subscription: { planId: string; status: string };
    };
    assert.equal(dashJson.effectivePlan, 'free');
    assert.equal(dashJson.planIdentity, 'business');
    assert.equal(dashJson.subscriptionState, 'business_expired');
    assert.equal(dashJson.isSubscriptionExpired, true);
    assert.equal(dashJson.expiredAt, pastIso);
    assert.equal(dashJson.subscription.planId, 'business');
    assert.equal(dashJson.subscription.status, 'expired');

    // Business endpoints locked while expired
    const lockedWsGet = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      headers: { Cookie: cookie },
    });
    assert.equal(lockedWsGet.status, 403);
    const lockedWsPut = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ workspace: { businessName: 'Overwrite Attempt' } }),
    });
    assert.equal(lockedWsPut.status, 403);
    const lockedBizTool = await fetch(`${srv.baseUrl}/api/tools/business`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ toolId: 'business_profit', inputs: {} }),
    });
    assert.equal(lockedBizTool.status, 403);
    const lockedBizJson = (await lockedBizTool.json()) as { error: string };
    assert.match(lockedBizJson.error, /Business subscription has expired/i);

    // 4. Failed renewal does NOT restore access
    const failedVerify = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ reference: 'ref_failed_renew' }),
    });
    assert.equal(failedVerify.status, 402);

    const stillLockedWs = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      headers: { Cookie: cookie },
    });
    assert.equal(stillLockedWs.status, 403);

    // 5. Successful Paystack-verified renewal restores Business Active & preserved workspace!
    const okVerify = await fetch(`${srv.baseUrl}/api/paystack/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'Numera',
      },
      body: JSON.stringify({ reference: 'ref_renew_biz_ok' }),
    });
    assert.equal(okVerify.status, 200);
    const okVerifyJson = (await okVerify.json()) as {
      verified: boolean;
      subscriptionState: string;
      planIdentity: string;
      isSubscriptionExpired: boolean;
    };
    assert.equal(okVerifyJson.verified, true);
    assert.equal(okVerifyJson.subscriptionState, 'business_active');
    assert.equal(okVerifyJson.planIdentity, 'business');
    assert.equal(okVerifyJson.isSubscriptionExpired, false);

    // Preserved Smart Workspace project is completely intact after renewal!
    const restoredWsRes = await fetch(`${srv.baseUrl}/api/business/workspace`, {
      headers: { Cookie: cookie },
    });
    assert.equal(restoredWsRes.status, 200);
    const restoredWsJson = (await restoredWsRes.json()) as {
      workspace: { businessName: string; projects: Array<{ id: string; name: string }> };
    };
    assert.equal(restoredWsJson.workspace.businessName, 'Lagos Retail Hub');
    assert.equal(restoredWsJson.workspace.projects[0].name, 'Q4 Launch Plan');
  } finally {
    await srv.close();
  }
});


