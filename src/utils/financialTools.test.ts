import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCalculationExplanation } from './explanations.ts';
import {
  computeWorkspaceAnalytics,
  createDefaultWorkspace,
  evaluateBusinessTool,
  evaluateFinancialTool,
  type SmartWorkspaceData,
} from './financialTools.ts';

test('buildCalculationExplanation returns standard summary for Free and step-by-step formula breakdown for Pro/Business', () => {
  const std = buildCalculationExplanation({
    expression: '12 + 34',
    resultFormatted: '46',
    detailLevel: 'standard',
  });
  assert.equal(std.level, 'standard');
  assert.ok(std.summary.includes('46'));
  assert.equal(std.steps, undefined);

  const detailed = buildCalculationExplanation({
    expression: 'sin(30) + 200 * 15%',
    resultFormatted: '30.5',
    angleUnit: 'deg',
    detailLevel: 'detailed',
  });
  assert.equal(detailed.level, 'detailed');
  assert.ok(detailed.formulaNote?.includes('degrees'));
  assert.ok(Array.isArray(detailed.steps) && detailed.steps.length >= 4);
  assert.ok(detailed.steps.some((s) => s.includes('15% = 0.15')));
  assert.ok(detailed.steps.some((s) => s.includes('sin(30) = 0.5')));
});

test('evaluates all 6 Pro financial calculators accurately and rejects invalid inputs', () => {
  const ci = evaluateFinancialTool(
    'compound_interest',
    {
      principal: 100000,
      monthlyContribution: 0,
      annualRate: 12,
      years: 1,
      compounding: 'annually',
    },
    'NGN'
  );
  assert.equal(ci.ok, true);
  if (ci.ok) {
    assert.equal(ci.metrics[0].value, '₦112,000');
  }

  const ir = evaluateFinancialTool(
    'investment_return',
    {
      initialInvestment: 100000,
      monthlyContribution: 0,
      annualReturnPct: 10,
      years: 2,
      inflationPct: 0,
    },
    'USD'
  );
  assert.equal(ir.ok, true);
  if (ir.ok) {
    assert.equal(ir.metrics[0].value, '$121,000');
  }

  const loan = evaluateFinancialTool(
    'advanced_loan',
    {
      loanAmount: 120000,
      annualRate: 0,
      termMonths: 12,
      extraMonthly: 0,
    },
    'NGN'
  );
  assert.equal(loan.ok, true);
  if (loan.ok) {
    assert.equal(loan.metrics[0].value, '₦10,000');
  }

  const goal = evaluateFinancialTool(
    'savings_goal',
    {
      targetAmount: 120000,
      currentSavings: 0,
      months: 12,
      annualRate: 0,
    },
    'NGN'
  );
  assert.equal(goal.ok, true);
  if (goal.ok) {
    assert.equal(goal.metrics[0].value, '₦10,000');
  }

  const margin = evaluateFinancialTool(
    'profit_margin_markup',
    {
      costPrice: 4000,
      sellingPrice: 5000,
    },
    'NGN'
  );
  assert.equal(margin.ok, true);
  if (margin.ok) {
    assert.equal(margin.metrics[0].value, '20%');
    assert.equal(margin.metrics[1].value, '25%');
  }

  const bep = evaluateFinancialTool(
    'break_even',
    {
      fixedCosts: 150000,
      variableCostPerUnit: 2500,
      sellingPricePerUnit: 5000,
    },
    'NGN'
  );
  assert.equal(bep.ok, true);
  if (bep.ok) {
    assert.equal(bep.metrics[0].value, '60 units');
    assert.equal(bep.metrics[1].value, '₦300,000');
  }

  const invalidBep = evaluateFinancialTool(
    'break_even',
    {
      fixedCosts: 10000,
      variableCostPerUnit: 5000,
      sellingPricePerUnit: 4000,
    },
    'NGN'
  );
  assert.equal(invalidBep.ok, false);
});

test('evaluates all 7 Business calculators accurately including loss warnings', () => {
  const bizProfit = evaluateBusinessTool(
    'business_profit',
    {
      revenue: 1000000,
      cogs: 400000,
      operatingExpenses: 200000,
      taxRatePct: 10,
    },
    'NGN'
  );
  assert.equal(bizProfit.ok, true);
  if (bizProfit.ok) {
    assert.equal(bizProfit.metrics[0].value, '₦360,000');
    assert.equal(bizProfit.metrics[3].value, '36%');
  }

  const pricing = evaluateBusinessTool(
    'product_pricing',
    {
      unitCost: 500,
      packagingShipping: 100,
      overheadPerUnit: 0,
      targetMarginPct: 40,
      platformFeePct: 0,
    },
    'USD'
  );
  assert.equal(pricing.ok, true);
  if (pricing.ok) {
    assert.equal(pricing.metrics[0].value, '$1,000');
  }

  const pnl = evaluateBusinessTool(
    'profit_and_loss',
    {
      grossSales: 500000,
      discountsReturns: 50000,
      cogs: 200000,
      payrollRent: 100000,
      marketingOps: 50000,
      taxes: 10000,
    },
    'NGN'
  );
  assert.equal(pnl.ok, true);
  if (pnl.ok) {
    assert.equal(pnl.metrics[0].value, '₦90,000');
  }

  const expenses = evaluateBusinessTool(
    'business_expenses',
    {
      rentUtilities: 100000,
      payroll: 200000,
      inventorySupplies: 100000,
      marketingSoftware: 50000,
      miscExpenses: 50000,
      monthlyRevenue: 1000000,
    },
    'NGN'
  );
  assert.equal(expenses.ok, true);
  if (expenses.ok) {
    assert.equal(expenses.metrics[0].value, '₦500,000');
    assert.equal(expenses.metrics[2].value, '50%');
  }

  const sales = evaluateBusinessTool(
    'sales_revenue',
    {
      unitsSold: 100,
      unitPrice: 1000,
      discountPct: 10,
      refundPct: 0,
      taxRatePct: 10,
    },
    'NGN'
  );
  assert.equal(sales.ok, true);
  if (sales.ok) {
    assert.equal(sales.metrics[0].value, '₦90,000');
    assert.equal(sales.metrics[3].value, '₦99,000');
  }

  const bizBep = evaluateBusinessTool(
    'business_break_even',
    {
      monthlyOverhead: 200000,
      avgUnitPrice: 10000,
      avgVariableCost: 6000,
      targetProfit: 100000,
    },
    'NGN'
  );
  assert.equal(bizBep.ok, true);
  if (bizBep.ok) {
    assert.equal(bizBep.metrics[0].value, '50');
    assert.equal(bizBep.metrics[2].value, '75');
  }

  const discountLoss = evaluateBusinessTool(
    'business_discount',
    {
      originalPrice: 10000,
      unitCost: 8000,
      discountPct: 30,
      quantity: 10,
    },
    'NGN'
  );
  assert.equal(discountLoss.ok, true);
  if (discountLoss.ok) {
    assert.ok(discountLoss.warning?.includes('below unit cost'));
  }
});

test('computes Smart Workspace analytics and what-if scenario deltas', () => {
  const ws: SmartWorkspaceData = {
    ...createDefaultWorkspace(),
    monthlyFixedOverhead: 100000,
    taxRatePct: 10,
    products: [
      {
        id: 'p1',
        name: 'Product A',
        unitCost: 400,
        sellingPrice: 1000,
        monthlyUnits: 300,
        allocatedOverhead: 20000,
      },
      {
        id: 'p2',
        name: 'Product B',
        unitCost: 700,
        sellingPrice: 1000,
        monthlyUnits: 100,
        allocatedOverhead: 10000,
      },
    ],
    scenarios: [
      {
        id: 's1',
        name: '+10% Price Lift',
        priceChangePct: 10,
        costChangePct: 0,
        volumeChangePct: 0,
        overheadChangePct: 0,
      },
    ],
  };

  const analytics = computeWorkspaceAnalytics(ws);
  assert.equal(analytics.summary.totalMonthlyRevenue, 400000);
  assert.equal(analytics.summary.totalMonthlyCogs, 190000);
  assert.equal(analytics.summary.totalMonthlyOverhead, 130000);
  assert.equal(analytics.summary.netProfitBeforeTax, 80000);
  assert.equal(analytics.summary.estimatedTax, 8000);
  assert.equal(analytics.summary.netProfitAfterTax, 72000);
  assert.equal(analytics.topProfitProduct, 'Product A');
  assert.equal(analytics.lowestMarginProduct, 'Product B');

  assert.equal(analytics.scenarioComparisons.length, 2);
  const priceLift = analytics.scenarioComparisons[1];
  assert.equal(priceLift.monthlyRevenue, 440000);
  assert.ok(priceLift.profitDelta > 0);
});
