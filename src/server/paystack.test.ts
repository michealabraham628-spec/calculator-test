import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInitializePayload,
  getPublicPaystackConfig,
  isValidEmail,
  isValidPaystackReference,
  loadPaystackConfig,
  processPaystackWebhookEvent,
  resolvePlanFromPaystackData,
  sanitizeCallbackUrl,
  verifyWebhookSignature,
  type PaystackSubscriptionRecord,
} from './paystack.ts';

test('validates emails and Paystack references strictly', () => {
  assert.equal(isValidEmail('user@example.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidEmail('a@b'), false);

  assert.equal(isValidPaystackReference('numera_ref_123456'), true);
  assert.equal(isValidPaystackReference('../admin'), false);
  assert.equal(isValidPaystackReference('ref with space'), false);
  assert.equal(isValidPaystackReference('short'), false);
});

test('sanitizes callback URL to strictly enforce same-origin', () => {
  const origin = 'https://numera.example.com';
  assert.equal(
    sanitizeCallbackUrl('https://numera.example.com/plans?tab=1', origin),
    'https://numera.example.com/plans?tab=1'
  );
  assert.equal(
    sanitizeCallbackUrl('https://evil.example.com/phish', origin),
    'https://numera.example.com'
  );
  assert.equal(
    sanitizeCallbackUrl('javascript:alert(1)', origin),
    'https://numera.example.com'
  );
});

test('verifies Paystack HMAC-SHA512 webhook signatures securely', () => {
  const secret = 'sk_test_example_secret_123';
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

test('loads config safely and never leaks secret key in public config', () => {
  const config = loadPaystackConfig({
    PAYSTACK_SECRET_KEY: 'sk_test_secret_value',
    PAYSTACK_PUBLIC_KEY: 'pk_test_public_value',
    PAYSTACK_PRO_PLAN_CODE: 'PLN_pro123',
    PAYSTACK_CURRENCY: 'USD',
  });

  const publicConfig = getPublicPaystackConfig(config);
  assert.equal(publicConfig.configured, true);
  assert.equal(publicConfig.mode, 'test');
  assert.equal(publicConfig.publicKey, 'pk_test_public_value');
  assert.equal(publicConfig.planCodesConfigured.pro, true);
  assert.equal(publicConfig.planCodesConfigured.business, false);
  assert.equal('secretKey' in publicConfig, false);
});

test('builds Paystack initialize payload with server-enforced plan and amount', () => {
  const config = loadPaystackConfig({
    PAYSTACK_SECRET_KEY: 'sk_test_123',
    PAYSTACK_PRO_PLAN_CODE: 'PLN_pro_monthly',
    PAYSTACK_PRO_AMOUNT: '100',
    PAYSTACK_BUSINESS_AMOUNT: '200',
    PAYSTACK_CURRENCY: 'USD',
  });

  const proPayload = buildInitializePayload({
    planId: 'pro',
    email: 'Customer@Example.com',
    callbackUrl: 'https://numera.example.com/',
    config,
  });

  assert.equal(proPayload.email, 'customer@example.com');
  assert.equal(proPayload.amount, 100);
  assert.equal(proPayload.currency, 'USD');
  assert.equal(proPayload.plan, 'PLN_pro_monthly');
});

test('resolves plan and processes subscription webhook lifecycle events', () => {
  const config = loadPaystackConfig({
    PAYSTACK_SECRET_KEY: 'sk_test_123',
    PAYSTACK_PRO_PLAN_CODE: 'PLN_pro',
    PAYSTACK_BUSINESS_PLAN_CODE: 'PLN_biz',
  });
  const store = new Map<string, PaystackSubscriptionRecord>();

  const created = processPaystackWebhookEvent(
    {
      event: 'subscription.create',
      data: {
        subscription_code: 'SUB_abc123',
        next_payment_date: '2026-12-28T00:00:00.000Z',
        plan: { plan_code: 'PLN_biz' },
        customer: { email: 'team@example.com', customer_code: 'CUS_xyz' },
      },
    },
    config,
    store
  );

  assert.ok(created);
  assert.equal(created.planId, 'business');
  assert.equal(created.status, 'active');
  assert.equal(created.subscriptionCode, 'SUB_abc123');

  const disabled = processPaystackWebhookEvent(
    {
      event: 'subscription.disable',
      data: {
        subscription_code: 'SUB_abc123',
        customer: { email: 'team@example.com' },
      },
    },
    config,
    store
  );

  assert.ok(disabled);
  assert.equal(disabled.status, 'cancelled');
  assert.equal(
    resolvePlanFromPaystackData({ metadata: { planId: 'pro' } }, config),
    'pro'
  );
});
