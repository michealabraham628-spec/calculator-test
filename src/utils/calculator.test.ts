import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendDigitOrDot,
  appendExponent,
  appendOperator,
  appendParenthesis,
  appendPercent,
  appendScientificConstant,
  appendScientificFunction,
  autoCloseParentheses,
  backspaceExpression,
  evaluateExpression,
  toggleSign,
  tryEvaluatePreview,
  usesScientificFeatures,
} from './calculator';
import {
  PLANS,
  capHistoryForPlan,
  getPlanStatusSummary,
  getRemainingCalculations,
  isPlanLimitReached,
} from './plans';

test('evaluates basic arithmetic with correct operator precedence', () => {
  const r1 = evaluateExpression('12 + 34');
  assert.equal(r1.ok, true);
  if (r1.ok) assert.equal(r1.value, 46);

  const r2 = evaluateExpression('2 + 3 * 4');
  assert.equal(r2.ok, true);
  if (r2.ok) assert.equal(r2.value, 14);

  const r3 = evaluateExpression('12 * (3 + 4)');
  assert.equal(r3.ok, true);
  if (r3.ok) assert.equal(r3.value, 84);

  const r4 = evaluateExpression('100 ÷ 4');
  assert.equal(r4.ok, true);
  if (r4.ok) assert.equal(r4.value, 25);
});

test('handles floating point precision and formatting', () => {
  const r1 = evaluateExpression('0.1 + 0.2');
  assert.equal(r1.ok, true);
  if (r1.ok) {
    assert.equal(r1.value, 0.3);
    assert.equal(r1.formatted, '0.3');
  }

  const r2 = evaluateExpression('12 + 34100 / 4');
  assert.equal(r2.ok, true);
  if (r2.ok) {
    assert.equal(r2.value, 8537);
    assert.equal(r2.formatted, '8,537');
  }
});

test('evaluates percentages and unary signs accurately', () => {
  const r1 = evaluateExpression('50%');
  assert.equal(r1.ok, true);
  if (r1.ok) assert.equal(r1.value, 0.5);

  const r2 = evaluateExpression('-(50%)');
  assert.equal(r2.ok, true);
  if (r2.ok) assert.equal(r2.value, -0.5);

  const r3 = evaluateExpression('200 * 15%');
  assert.equal(r3.ok, true);
  if (r3.ok) assert.equal(r3.value, 30);
});

test('returns explicit validation errors for division by zero and invalid expressions', () => {
  const divZero = evaluateExpression('5 / 0');
  assert.deepEqual(divZero, { ok: false, error: 'Division by zero' });

  const unknownVar = evaluateExpression('abc');
  assert.deepEqual(unknownVar, { ok: false, error: 'Unknown variable "abc"' });

  const unmatched = evaluateExpression('(12 + 3');
  assert.equal(unmatched.ok, false);
});

test('preview suppresses trailing operator noise and shows live result', () => {
  assert.equal(tryEvaluatePreview('12 + '), null);
  assert.equal(tryEvaluatePreview('42'), null);
  assert.equal(tryEvaluatePreview('12 + 34'), '= 46');
  assert.equal(tryEvaluatePreview('5 / 0'), 'Division by zero');
  assert.equal(tryEvaluatePreview('abc'), 'Unknown variable "abc"');
});

test('expression editing helpers behave cleanly', () => {
  assert.equal(appendDigitOrDot('', '.', false), '0.');
  assert.equal(appendDigitOrDot('12.3', '.', false), '12.3');
  assert.equal(appendOperator('100', '÷', '0', false), '100 / ');
  assert.equal(appendOperator('100 + ', '×', '0', false), '100 * ');
  assert.equal(backspaceExpression('100 + '), '100');
  assert.equal(appendPercent('50', '0', false), '50%');
  assert.equal(toggleSign('50%', '0', false), '-(50%)');
  assert.equal(toggleSign('-(50%)', '0', false), '50%');
});

test('plan quotas, prices, history caps, and status summaries compute accurately', () => {
  assert.equal(PLANS.free.name, 'Free');
  assert.equal(PLANS.pro.name, 'Pro');
  assert.equal(PLANS.business.name, 'Business');
  assert.equal(PLANS.free.prices.NGN.label, '₦0');
  assert.equal(PLANS.free.prices.USD.label, '$0');
  assert.equal(PLANS.pro.prices.NGN.label, '₦2,000');
  assert.equal(PLANS.pro.prices.USD.label, '$2');
  assert.equal(PLANS.business.prices.NGN.label, '₦5,000');
  assert.equal(PLANS.business.prices.USD.label, '$5');
  assert.equal(PLANS.free.historyLimit, 10);
  assert.equal(PLANS.pro.historyLimit, null);
  assert.equal(PLANS.business.historyLimit, null);

  const sampleHistory = Array.from({ length: 14 }, (_, idx) => ({
    id: String(idx),
    expression: `${idx} + 1`,
    result: String(idx + 1),
    timestamp: '12:00 PM',
  }));
  assert.equal(capHistoryForPlan(sampleHistory, 'free').length, 10);
  assert.equal(capHistoryForPlan(sampleHistory, 'pro').length, 14);
  assert.equal(capHistoryForPlan(sampleHistory, 'business').length, 14);

  assert.equal(getRemainingCalculations('free', 0), null);
  assert.equal(getRemainingCalculations('free', 50), null);
  assert.equal(isPlanLimitReached('free', 4), false);
  assert.equal(isPlanLimitReached('free', 50), false);
  assert.equal(getRemainingCalculations('pro', 12), null);
  assert.equal(isPlanLimitReached('pro', 150), false);
  assert.equal(getRemainingCalculations('business', 500), null);
  assert.equal(isPlanLimitReached('business', 500), false);
  assert.equal(
    getPlanStatusSummary('free', 2),
    'Free · Basic calculators · Max 10 saved history'
  );
  assert.equal(
    getPlanStatusSummary('pro', 0, 'USD'),
    'Pro ($2/month) · Unlimited calculations & history'
  );
  assert.equal(
    getPlanStatusSummary('pro', 0, 'NGN'),
    'Pro (₦2,000/month) · Unlimited calculations & history'
  );
  assert.equal(
    getPlanStatusSummary('business', 42, 'USD'),
    'Business ($5/month) · Unlimited calculations'
  );
  assert.equal(
    getPlanStatusSummary('business', 42, 'NGN'),
    'Business (₦5,000/month) · Unlimited calculations'
  );
});

test('evaluates scientific functions, constants, and exponents in deg and rad modes', () => {
  const sinDeg = evaluateExpression('sin(30)', { angleUnit: 'deg' });
  assert.equal(sinDeg.ok, true);
  if (sinDeg.ok) assert.equal(sinDeg.value, 0.5);

  const cosDeg = evaluateExpression('cos(60)', { angleUnit: 'deg' });
  assert.equal(cosDeg.ok, true);
  if (cosDeg.ok) assert.equal(cosDeg.value, 0.5);

  const tanDeg = evaluateExpression('tan(45)', { angleUnit: 'deg' });
  assert.equal(tanDeg.ok, true);
  if (tanDeg.ok) assert.equal(tanDeg.value, 1);

  const sinRad = evaluateExpression('sin(π / 2)', { angleUnit: 'rad' });
  assert.equal(sinRad.ok, true);
  if (sinRad.ok) assert.equal(sinRad.value, 1);

  const logs = evaluateExpression('log(100) + ln(e)');
  assert.equal(logs.ok, true);
  if (logs.ok) assert.equal(logs.value, 3);

  const root = evaluateExpression('√(144)');
  assert.equal(root.ok, true);
  if (root.ok) assert.equal(root.value, 12);

  const exp1 = evaluateExpression('2^3^2');
  assert.equal(exp1.ok, true);
  if (exp1.ok) assert.equal(exp1.value, 512);

  const expNeg = evaluateExpression('-2^2');
  assert.equal(expNeg.ok, true);
  if (expNeg.ok) assert.equal(expNeg.value, -4);

  const expParenNeg = evaluateExpression('(-2)^2');
  assert.equal(expParenNeg.ok, true);
  if (expParenNeg.ok) assert.equal(expParenNeg.value, 4);

  const expNegPow = evaluateExpression('2^-2');
  assert.equal(expNegPow.ok, true);
  if (expNegPow.ok) assert.equal(expNegPow.value, 0.25);
});

test('validates scientific domain errors and enforces paid-plan gating', () => {
  assert.equal(evaluateExpression('tan(90)', { angleUnit: 'deg' }).ok, false);
  assert.equal(evaluateExpression('log(0)').ok, false);
  assert.equal(evaluateExpression('ln(-5)').ok, false);
  assert.equal(evaluateExpression('sqrt(-9)').ok, false);

  assert.equal(usesScientificFeatures('12 + 34'), false);
  assert.equal(usesScientificFeatures('50%'), false);
  assert.equal(usesScientificFeatures('sin(30)'), true);
  assert.equal(usesScientificFeatures('2^5'), true);
  assert.equal(usesScientificFeatures('√(9)'), true);

  const gated = evaluateExpression('sin(30)', { allowScientific: false });
  assert.equal(gated.ok, false);
  if (!gated.ok) {
    assert.match(gated.error, /Pro or Business/);
  }

  assert.equal(tryEvaluatePreview('sin(30)'), '= 0.5');
  assert.equal(tryEvaluatePreview('sin(30'), '= 0.5');
  assert.equal(autoCloseParentheses('sin(30'), 'sin(30)');
  assert.equal(autoCloseParentheses('2 * (3 + 4'), '2 * (3 + 4)');
  assert.equal(autoCloseParentheses('sin('), 'sin(');
  const autoEval = evaluateExpression('sin(30', { autoCloseParens: true, angleUnit: 'deg' });
  assert.equal(autoEval.ok, true);
  if (autoEval.ok) assert.equal(autoEval.value, 0.5);
});

test('scientific keypad helpers format expressions cleanly', () => {
  assert.equal(appendScientificFunction('', 'sin', false), 'sin(');
  assert.equal(appendScientificFunction('2', 'cos', false), '2 * cos(');
  assert.equal(appendScientificFunction('9', 'sqrt', false), '9 * √(');
  assert.equal(appendScientificConstant('2', 'π', false), '2 * π');
  assert.equal(appendExponent('5', '^', '0', false), '5^');
  assert.equal(appendExponent('', '^2', '12', true), '12^2');
  assert.equal(appendParenthesis('3', '(', false), '3 * (');
  assert.equal(backspaceExpression('sin('), '');
});
