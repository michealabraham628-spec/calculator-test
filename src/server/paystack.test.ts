import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  currencyForCountry,
  detectCountryAndCurrency,
  formatCurrencyAmount,
} from './currency.ts';
import {
  buildInitializePayload,
  clearPaystackVerificationCache,
  getExpiredFeatureErrorMessage,
  getPublicPaystackConfig,
  isSubscriptionExpired,
  isValidEmail,
  isValidPaystackReference,
  loadPaystackConfig,
  processPaystackWebhookEvent,
  resolveEffectivePlan,
  resolveSubscriptionState,
  sanitizeCallbackUrl,
  verifyPaystackCurrencySupport,
  verifyPaystackPlanWithApi,
  verifyPaystackTransactionData,
  verifyWebhookSignature,
  type PaystackSubscriptionRecord,
} from './paystack.ts';

test('detects NG as NGN, US as USD, and other countries as USD', () => {
  assert.equal(currencyForCountry('NG'), 'NGN');
  assert.equal(currencyForCountry('ng'), 'NGN');
  assert.equal(currencyForCountry('US'), 'USD');
  assert.equal(currencyForCountry('GB'), 'USD');
  assert.equal(currencyForCountry(null), 'USD');

  const ngDetected = detectCountryAndCurrency({ 'cf-ipcountry': 'NG' });
  assert.equal(ngDetected.countryCode, 'NG');
  assert.equal(ngDetected.currency, 'NGN');
  assert.equal(ngDetected.source, 'geo-header');

  const gbDetected = detectCountryAndCurrency({ 'x-vercel-ip-country': 'GB' });
  assert.equal(gbDetected.countryCode, 'GB');
  assert.equal(gbDetected.currency, 'USD');

  const langDetected = detectCountryAndCurrency({ 'accept-language': 'en-NG,en;q=0.9' });
  assert.equal(langDetected.countryCode, 'NG');
  assert.equal(langDetected.currency, 'NGN');
  assert.equal(langDetected.source, 'accept-language');

  const defaultDetected = detectCountryAndCurrency({});
  assert.equal(defaultDetected.currency, 'USD');
  assert.equal(defaultDetected.source, 'default');
});

test('formats NGN and USD plan pricing cleanly', () => {
  assert.equal(formatCurrencyAmount(2000, 'NGN'), '₦2,000');
  assert.equal(formatCurrencyAmount(5000, 'NGN'), '₦5,000');
  assert.equal(formatCurrencyAmount(2, 'USD'), '$2');
  assert.equal(formatCurrencyAmount(5, 'USD'), '$5');
});

test('validates emails, references, and callback URLs strictly', () => {
  assert.equal(isValidEmail('user@example.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidPaystackReference('numera_ref_123456'), true);
  assert.equal(isValidPaystackReference('../admin'), false);

  const origin = 'https://numera.example.com';
  assert.equal(
    sanitizeCallbackUrl('https://numera.example.com/plans?tab=1', origin),
    'https://numera.example.com/plans?tab=1'
  );
  assert.equal(
    sanitizeCallbackUrl('https://evil.example.com/phish', origin),
    'https://numera.example.com'
  );
});

test('verifies Paystack HMAC-SHA512 webhook signatures securely', () => {
  const secret = 'whsec_test_example_secret_123';
  const rawBody = Buffer.from(
    JSON.stringify({ event: 'charge.success', data: { reference: 'ref_123456' } }),
    'utf8'
  );
  const validSig = crypto
    .createHmac('sha512', secret)
    .update(rawBody)
    .digest('hex');

  assert.equal(verifyWebhookSignature(rawBody, validSig, secret), true);
  assert.equal(verifyWebhookSignature(rawBody, 'deadbeef', secret), false);
  assert.equal(verifyWebhookSignature(rawBody, undefined, secret), false);

  const tamperedBody = Buffer.from(
    JSON.stringify({ event: 'charge.success', data: { reference: 'ref_hacked' } }),
    'utf8'
  );
  assert.equal(verifyWebhookSignature(tamperedBody, validSig, secret), false);
});

test('loads dual-currency NGN/USD config and never leaks secrets in public projection', () => {
  const config = loadPaystackConfig({
    PAYSTACK_SECRET_KEY: 'sk_test_secret_value',
    PAYSTACK_PUBLIC_KEY: 'pk_test_public_value',
    PAYSTACK_WEBHOOK_SECRET: 'whsec_test_value',
    PAYSTACK_PRO_NGN_PLAN_CODE: 'PLN_pro_ngn',
    PAYSTACK_BUSINESS_NGN_PLAN_CODE: 'PLN_biz_ngn',
  });

  const publicConfig = getPublicPaystackConfig(config);
  assert.equal(publicConfig.configured, true);
  assert.equal(publicConfig.mode, 'test');
  assert.equal(publicConfig.planCodesConfigured.NGN.pro, true);
  assert.equal(publicConfig.planCodesConfigured.NGN.business, true);
  assert.equal(publicConfig.planCodesConfigured.USD.pro, false);
  assert.equal(publicConfig.plans.pro.NGN.amountMinor, 200000);
  assert.equal(publicConfig.plans.pro.USD.amountMinor, 200);
  assert.equal(publicConfig.plans.business.NGN.amountMinor, 500000);
  assert.equal(publicConfig.plans.business.USD.amountMinor, 500);
  assert.equal('secretKey' in publicConfig, false);
  assert.equal('webhookSecret' in publicConfig, false);
});

test('builds Paystack initialize payload with server-enforced NGN and USD amounts', () => {
  const config = loadPaystackConfig({
    PAYSTACK_SECRET_KEY: 'sk_test_123',
    PAYSTACK_PRO_NGN_PLAN_CODE: 'PLN_pro_ngn',
    PAYSTACK_BUSINESS_USD_PLAN_CODE: 'PLN_biz_usd',
  });

  const ngnPro = buildInitializePayload({
    planId: 'pro',
    currency: 'NGN',
    email: 'Customer@Example.com',
    reference: 'numera_pro_123456',
    callbackUrl: 'https://numera.example.com/',
    config,
  });
  assert.equal(ngnPro.amount, 200000);
  assert.equal(ngnPro.currency, 'NGN');
  assert.equal(ngnPro.plan, 'PLN_pro_ngn');

  const usdBiz = buildInitializePayload({
    planId: 'business',
    currency: 'USD',
    email: 'Customer@Example.com',
    reference: 'numera_biz_123456',
    callbackUrl: 'https://numera.example.com/',
    config,
  });
  assert.equal(usdBiz.amount, 500);
  assert.equal(usdBiz.currency, 'USD');
  assert.equal(usdBiz.plan, 'PLN_biz_usd');
});

test('verifies Paystack transaction data strictly and rejects amount/currency mismatches or failures', () => {
  const config = loadPaystackConfig({
    PAYSTACK_SECRET_KEY: 'sk_test_123',
    PAYSTACK_PRO_NGN_PLAN_CODE: 'PLN_pro_ngn',
    PAYSTACK_BUSINESS_NGN_PLAN_CODE: 'PLN_biz_ngn',
  });

  const valid = verifyPaystackTransactionData(
    {
      id: 9991,
      status: 'success',
      amount: 200000,
      currency: 'NGN',
      plan: 'PLN_pro_ngn',
      customer: { email: 'payer@example.com', customer_code: 'CUS_1' },
    },
    config,
    { planId: 'pro', currency: 'NGN', expectedAmountMinor: 200000 }
  );
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.planId, 'pro');
    assert.equal(valid.currency, 'NGN');
  }

  const underpaid = verifyPaystackTransactionData(
    {
      status: 'success',
      amount: 50000,
      currency: 'NGN',
      plan: 'PLN_pro_ngn',
      customer: { email: 'payer@example.com' },
    },
    config,
    { planId: 'pro', currency: 'NGN', expectedAmountMinor: 200000 }
  );
  assert.equal(underpaid.ok, false);
  if (!underpaid.ok) assert.equal(underpaid.reason, 'mismatch');

  const wrongCurrency = verifyPaystackTransactionData(
    {
      status: 'success',
      amount: 200000,
      currency: 'USD',
      plan: 'PLN_pro_ngn',
      customer: { email: 'payer@example.com' },
    },
    config,
    { planId: 'pro', currency: 'NGN', expectedAmountMinor: 200000 }
  );
  assert.equal(wrongCurrency.ok, false);
  if (!wrongCurrency.ok) assert.equal(wrongCurrency.reason, 'mismatch');

  const failed = verifyPaystackTransactionData(
    {
      status: 'failed',
      amount: 200000,
      currency: 'NGN',
      customer: { email: 'payer@example.com' },
    },
    config
  );
  assert.equal(failed.ok, false);
  if (!failed.ok) assert.equal(failed.reason, 'unsuccessful');

  const abandoned = verifyPaystackTransactionData(
    {
      status: 'abandoned',
      amount: 200000,
      currency: 'NGN',
      customer: { email: 'payer@example.com' },
    },
    config,
    { planId: 'pro', currency: 'NGN', expectedAmountMinor: 200000 }
  );
  assert.equal(abandoned.ok, false);
  if (!abandoned.ok) assert.equal(abandoned.reason, 'abandoned');

  const wrongPlanCode = verifyPaystackTransactionData(
    {
      status: 'success',
      amount: 200000,
      currency: 'NGN',
      plan: 'PLN_pro_ngn',
      customer: { email: 'payer@example.com' },
    },
    config,
    { planId: 'business', currency: 'NGN', expectedAmountMinor: 500000 }
  );
  assert.equal(wrongPlanCode.ok, false);
  if (!wrongPlanCode.ok) assert.equal(wrongPlanCode.reason, 'mismatch');
});

test('processes webhook lifecycle events and resolves subscription expiration accurately', () => {
  const config = loadPaystackConfig({
    PAYSTACK_SECRET_KEY: 'sk_test_123',
    PAYSTACK_PRO_NGN_PLAN_CODE: 'PLN_pro_ngn',
    PAYSTACK_BUSINESS_NGN_PLAN_CODE: 'PLN_biz_ngn',
  });

  const failedCharge = processPaystackWebhookEvent(
    {
      event: 'charge.failed',
      data: {
        reference: 'numera_failed_001',
        amount: 200000,
        currency: 'NGN',
        gateway_response: 'Insufficient funds',
        plan: { plan_code: 'PLN_pro_ngn' },
        customer: { email: 'freeuser@example.com' },
      },
    },
    config,
    null
  );
  assert.equal(failedCharge.action, 'ignored');
  assert.equal(failedCharge.record, null);
  assert.equal(failedCharge.transactionUpdate?.status, 'failed');
  assert.equal(failedCharge.transactionUpdate?.failureReason, 'Insufficient funds');

  const created = processPaystackWebhookEvent(
    {
      event: 'subscription.create',
      data: {
        subscription_code: 'SUB_abc123',
        next_payment_date: '2027-01-10T00:00:00.000Z',
        plan: { plan_code: 'PLN_biz_ngn' },
        customer: { email: 'team@example.com', customer_code: 'CUS_xyz' },
      },
    },
    config,
    null
  );

  assert.equal(created.action, 'upsert_subscription');
  assert.ok(created.record);
  assert.equal(created.record.planId, 'business');
  assert.equal(created.record.currency, 'NGN');
  assert.equal(resolveEffectivePlan(created.record, new Date('2026-12-10T00:00:00.000Z')), 'business');

  const disabled = processPaystackWebhookEvent(
    {
      event: 'subscription.disable',
      data: {
        subscription_code: 'SUB_abc123',
        customer: { email: 'team@example.com' },
      },
    },
    config,
    created.record
  );
  assert.ok(disabled.record);
  assert.equal(disabled.record.status, 'cancelled');
  assert.equal(isSubscriptionExpired(disabled.record), true);
  assert.equal(resolveEffectivePlan(disabled.record), 'free');

  const nonRenewingFuture: PaystackSubscriptionRecord = {
    ...created.record,
    status: 'non-renewing',
    currentPeriodEnd: '2027-01-10T00:00:00.000Z',
  };
  assert.equal(resolveEffectivePlan(nonRenewingFuture, new Date('2026-12-20T00:00:00.000Z')), 'business');
  assert.equal(resolveEffectivePlan(nonRenewingFuture, new Date('2027-02-01T00:00:00.000Z')), 'free');
});

test('verifyPaystackPlanWithApi enforces currency, monthly interval, amount, and active status', async () => {
  clearPaystackVerificationCache();
  const makeFetch = (statusCode: number, body: unknown): typeof fetch => {
    return (async () =>
      new Response(JSON.stringify(body), {
        status: statusCode,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
  };

  // Valid NGN monthly plan
  const verifiedNgn = await verifyPaystackPlanWithApi({
    secretKey: 'sk_test_verify',
    planCode: 'PLN_pro_ngn',
    expectedPlanId: 'pro',
    expectedCurrency: 'NGN',
    expectedAmountMinor: 200000,
    fetchImpl: makeFetch(200, {
      status: true,
      data: {
        plan_code: 'PLN_pro_ngn',
        currency: 'NGN',
        interval: 'monthly',
        amount: 200000,
        is_deleted: false,
        is_archived: false,
      },
    }),
  });
  assert.equal(verifiedNgn.status, 'verified');
  assert.equal(verifiedNgn.providerVerified, true);
  assert.equal(verifiedNgn.blocked, false);

  // Wrong currency (USD requested, Paystack plan is NGN) -> mismatch & blocked
  const wrongCurrency = await verifyPaystackPlanWithApi({
    secretKey: 'sk_test_verify',
    planCode: 'PLN_pro_usd',
    expectedPlanId: 'pro',
    expectedCurrency: 'USD',
    expectedAmountMinor: 200,
    fetchImpl: makeFetch(200, {
      status: true,
      data: {
        plan_code: 'PLN_pro_usd',
        currency: 'NGN',
        interval: 'monthly',
        amount: 200000,
      },
    }),
  });
  assert.equal(wrongCurrency.status, 'mismatch');
  assert.equal(wrongCurrency.providerVerified, false);
  assert.equal(wrongCurrency.blocked, true);

  // Annual interval rejected (monthly only)
  const annualInterval = await verifyPaystackPlanWithApi({
    secretKey: 'sk_test_verify',
    planCode: 'PLN_pro_usd',
    expectedPlanId: 'pro',
    expectedCurrency: 'USD',
    expectedAmountMinor: 200,
    fetchImpl: makeFetch(200, {
      status: true,
      data: {
        plan_code: 'PLN_pro_usd',
        currency: 'USD',
        interval: 'annually',
        amount: 200,
      },
    }),
  });
  assert.equal(annualInterval.status, 'mismatch');
  assert.equal(annualInterval.blocked, true);

  // Amount mismatch rejected
  const wrongAmount = await verifyPaystackPlanWithApi({
    secretKey: 'sk_test_verify',
    planCode: 'PLN_pro_usd',
    expectedPlanId: 'pro',
    expectedCurrency: 'USD',
    expectedAmountMinor: 200,
    fetchImpl: makeFetch(200, {
      status: true,
      data: {
        plan_code: 'PLN_pro_usd',
        currency: 'USD',
        interval: 'monthly',
        amount: 500,
      },
    }),
  });
  assert.equal(wrongAmount.status, 'mismatch');
  assert.equal(wrongAmount.blocked, true);

  // Archived plan rejected
  const archived = await verifyPaystackPlanWithApi({
    secretKey: 'sk_test_verify',
    planCode: 'PLN_biz_usd',
    expectedPlanId: 'business',
    expectedCurrency: 'USD',
    expectedAmountMinor: 500,
    fetchImpl: makeFetch(200, {
      status: true,
      data: {
        plan_code: 'PLN_biz_usd',
        currency: 'USD',
        interval: 'monthly',
        amount: 500,
        is_archived: true,
      },
    }),
  });
  assert.equal(archived.status, 'inactive');
  assert.equal(archived.blocked, true);

  // Paystack explicit status: false rejected
  const rejected = await verifyPaystackPlanWithApi({
    secretKey: 'sk_test_verify',
    planCode: 'PLN_biz_usd',
    expectedPlanId: 'business',
    expectedCurrency: 'USD',
    expectedAmountMinor: 500,
    fetchImpl: makeFetch(404, { status: false, message: 'Plan not found' }),
  });
  assert.equal(rejected.status, 'rejected');
  assert.equal(rejected.blocked, true);

  // Transient upstream 500 is unverified (never claims verified, does not hard-block mocks)
  const transient = await verifyPaystackPlanWithApi({
    secretKey: 'sk_test_verify',
    planCode: 'PLN_biz_ngn',
    expectedPlanId: 'business',
    expectedCurrency: 'NGN',
    expectedAmountMinor: 500000,
    fetchImpl: makeFetch(500, { error: 'Temporary error' }),
  });
  assert.equal(transient.status, 'unverified');
  assert.equal(transient.providerVerified, false);
  assert.equal(transient.blocked, false);

  // verifyPaystackCurrencySupport aggregates NGN verified & USD missing_plan_code
  const config = loadPaystackConfig({
    PAYSTACK_SECRET_KEY: 'sk_test_verify',
    PAYSTACK_PUBLIC_KEY: 'pk_test_verify',
    PAYSTACK_PRO_NGN_PLAN_CODE: 'PLN_pro_ngn',
    PAYSTACK_BUSINESS_NGN_PLAN_CODE: 'PLN_biz_ngn',
  });
  const summary = await verifyPaystackCurrencySupport(
    config,
    (async (url: string | URL | Request) => {
      const s = String(url);
      if (s.endsWith('/plan/PLN_pro_ngn')) {
        return new Response(
          JSON.stringify({
            status: true,
            data: { currency: 'NGN', interval: 'monthly', amount: 200000 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          status: true,
          data: { currency: 'NGN', interval: 'monthly', amount: 500000 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch,
    { useCache: false }
  );
  assert.equal(summary.NGN.providerVerified, true);
  assert.equal(summary.NGN.checkoutReady, true);
  assert.equal(summary.NGN.pro.status, 'verified');
  assert.equal(summary.NGN.business.status, 'verified');
  assert.equal(summary.USD.configured, false);
  assert.equal(summary.USD.providerVerified, false);
  assert.equal(summary.USD.checkoutReady, false);
  assert.equal(summary.USD.pro.status, 'unconfigured');
  assert.equal(summary.USD.pro.blocked, true);
  assert.equal(summary.USD.business.status, 'unconfigured');
  assert.equal(summary.USD.business.blocked, true);
});

test('resolveSubscriptionState distinguishes all 5 states without downgrading expired paid plans to Free', () => {
  const now = new Date('2026-12-18T12:00:00.000Z');
  const futureIso = '2027-01-18T12:00:00.000Z';
  const pastIso = '2026-12-10T12:00:00.000Z';

  // 1. Free
  const freeState = resolveSubscriptionState(null, now);
  assert.equal(freeState.state, 'free');
  assert.equal(freeState.planIdentity, 'free');
  assert.equal(freeState.effectivePlan, 'free');
  assert.equal(freeState.isExpired, false);
  assert.equal(freeState.hasPaidAccess, false);

  const basePaid: PaystackSubscriptionRecord = {
    email: 'owner@example.com',
    userId: 'u_1',
    planId: 'pro',
    currency: 'NGN',
    status: 'active',
    billingInterval: 'monthly',
    paymentProvider: 'paystack',
    subscriptionCode: 'SUB_1',
    customerCode: 'CUS_1',
    planCode: 'PLN_pro_ngn',
    lastReference: 'ref_1',
    lastPaymentDate: '2026-12-01T12:00:00.000Z',
    currentPeriodStart: '2026-12-01T12:00:00.000Z',
    currentPeriodEnd: futureIso,
    nextPaymentDate: futureIso,
    cancelledAt: null,
    updatedAt: now.toISOString(),
  };

  // 2. Pro Active
  const proActive = resolveSubscriptionState(basePaid, now);
  assert.equal(proActive.state, 'pro_active');
  assert.equal(proActive.planIdentity, 'pro');
  assert.equal(proActive.effectivePlan, 'pro');
  assert.equal(proActive.isExpired, false);
  assert.equal(proActive.hasPaidAccess, true);

  // 3. Pro Expired (retains planIdentity: 'pro', locks effectivePlan: 'free')
  const proExpired = resolveSubscriptionState(
    { ...basePaid, planId: 'pro', status: 'expired', currentPeriodEnd: pastIso, nextPaymentDate: null },
    now
  );
  assert.equal(proExpired.state, 'pro_expired');
  assert.equal(proExpired.planIdentity, 'pro');
  assert.equal(proExpired.effectivePlan, 'free');
  assert.equal(proExpired.isExpired, true);
  assert.equal(proExpired.hasPaidAccess, false);
  assert.equal(proExpired.expiredAt, pastIso);
  assert.match(
    getExpiredFeatureErrorMessage(proExpired, 'Upgrade required'),
    /Pro subscription has expired/i
  );

  // 4. Business Active
  const bizActive = resolveSubscriptionState({ ...basePaid, planId: 'business' }, now);
  assert.equal(bizActive.state, 'business_active');
  assert.equal(bizActive.planIdentity, 'business');
  assert.equal(bizActive.effectivePlan, 'business');
  assert.equal(bizActive.isExpired, false);
  assert.equal(bizActive.hasPaidAccess, true);

  // 5. Business Expired (retains planIdentity: 'business', locks effectivePlan: 'free')
  const bizExpired = resolveSubscriptionState(
    {
      ...basePaid,
      planId: 'business',
      status: 'non-renewing',
      currentPeriodEnd: pastIso,
      nextPaymentDate: null,
    },
    now
  );
  assert.equal(bizExpired.state, 'business_expired');
  assert.equal(bizExpired.planIdentity, 'business');
  assert.equal(bizExpired.effectivePlan, 'free');
  assert.equal(bizExpired.isExpired, true);
  assert.equal(bizExpired.hasPaidAccess, false);
  assert.equal(bizExpired.expiredAt, pastIso);
  assert.match(
    getExpiredFeatureErrorMessage(bizExpired, 'Upgrade required'),
    /Business subscription has expired/i
  );

  // Non-renewing before currentPeriodEnd keeps paid access
  const bizNonRenewingActive = resolveSubscriptionState(
    { ...basePaid, planId: 'business', status: 'non-renewing', currentPeriodEnd: futureIso, nextPaymentDate: null },
    now
  );
  assert.equal(bizNonRenewingActive.state, 'business_active');
  assert.equal(bizNonRenewingActive.hasPaidAccess, true);

  // Failed renewal webhook keeps expired status and does not reactivate paid access
  const config = loadPaystackConfig({
    PAYSTACK_SECRET_KEY: 'sk_test_expiry',
    PAYSTACK_PUBLIC_KEY: 'pk_test_expiry',
    PAYSTACK_PRO_NGN_PLAN_CODE: 'PLN_pro_ngn',
    PAYSTACK_BUSINESS_NGN_PLAN_CODE: 'PLN_biz_ngn',
  });
  const expiredProRecord: PaystackSubscriptionRecord = {
    ...basePaid,
    planId: 'pro',
    status: 'expired',
    currentPeriodEnd: pastIso,
    nextPaymentDate: null,
  };
  const failedCharge = processPaystackWebhookEvent(
    {
      event: 'charge.failed',
      data: {
        reference: 'ref_failed_renew',
        amount: 200000,
        currency: 'NGN',
        gateway_response: 'Insufficient funds',
        plan: { plan_code: 'PLN_pro_ngn' },
        customer: { email: 'owner@example.com' },
      },
    },
    config,
    expiredProRecord
  );
  assert.equal(failedCharge.action, 'ignored');
  assert.equal(failedCharge.record, null);
  assert.equal(resolveSubscriptionState(expiredProRecord, now).state, 'pro_expired');

  // Successful renewal webhook restores active status and paid access
  const renewedCharge = processPaystackWebhookEvent(
    {
      event: 'charge.success',
      data: {
        reference: 'ref_renew_ok',
        amount: 200000,
        currency: 'NGN',
        paid_at: now.toISOString(),
        next_payment_date: futureIso,
        plan: { plan_code: 'PLN_pro_ngn' },
        customer: { email: 'owner@example.com', customer_code: 'CUS_1' },
      },
    },
    config,
    expiredProRecord
  );
  assert.equal(renewedCharge.action, 'upsert_subscription');
  assert.ok(renewedCharge.record);
  const afterRenew = resolveSubscriptionState(renewedCharge.record, now);
  assert.equal(afterRenew.state, 'pro_active');
  assert.equal(afterRenew.planIdentity, 'pro');
  assert.equal(afterRenew.effectivePlan, 'pro');
  assert.equal(afterRenew.hasPaidAccess, true);
});


