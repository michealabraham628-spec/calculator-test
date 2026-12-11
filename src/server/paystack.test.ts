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
  getPublicPaystackConfig,
  isSubscriptionExpired,
  isValidEmail,
  isValidPaystackReference,
  loadPaystackConfig,
  processPaystackWebhookEvent,
  resolveEffectivePlan,
  sanitizeCallbackUrl,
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
});

test('processes webhook lifecycle events and resolves subscription expiration accurately', () => {
  const config = loadPaystackConfig({
    PAYSTACK_SECRET_KEY: 'sk_test_123',
    PAYSTACK_PRO_NGN_PLAN_CODE: 'PLN_pro_ngn',
    PAYSTACK_BUSINESS_NGN_PLAN_CODE: 'PLN_biz_ngn',
  });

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
