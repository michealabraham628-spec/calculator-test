import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCalculationExplanation } from './explanations.ts';
import {
  computeWorkspaceAnalytics,
  createDefaultPriceOptions,
  createDefaultWorkspace,
  createProjectFromWorkspaceTemplate,
  evaluateBusinessTool,
  evaluateFinancialTool,
  normalizeWorkspaceData,
  syncWorkspaceWithProject,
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

  const savedToolExplanation = buildCalculationExplanation({
    expression: 'Compound Interest Calculator (Final Balance)',
    resultFormatted: '₦112,000',
    detailLevel: 'detailed',
  });
  assert.equal(savedToolExplanation.level, 'detailed');
  assert.ok(savedToolExplanation.formulaNote?.includes('A = P(1 + r/n)'));
  assert.ok(Array.isArray(savedToolExplanation.steps) && savedToolExplanation.steps.length >= 2);
});

test('evaluates all 7 Pro financial calculators accurately and rejects invalid inputs', () => {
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
    assert.ok(ci.enteredValues.length >= 4);
    assert.ok(ci.formula.length > 0);
    assert.ok(ci.breakdown.length > 0);
    assert.ok(ci.explanationSteps.length > 0);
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
    assert.ok(ir.enteredValues.length >= 4);
    assert.ok(ir.formula.length > 0);
    assert.ok(ir.breakdown.length > 0);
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
    assert.ok(loan.enteredValues.length >= 3);
    assert.ok(loan.breakdown.length > 0);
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
    assert.ok(goal.enteredValues.length >= 3);
    assert.ok(goal.breakdown.length > 0);
  }

  const profitMargin = evaluateFinancialTool(
    'profit_margin',
    {
      sellingPrice: 5000,
      costPrice: 4000,
      operatingExpenses: 500,
    },
    'NGN'
  );
  assert.equal(profitMargin.ok, true);
  if (profitMargin.ok) {
    assert.equal(profitMargin.metrics[0].value, '20%');
    assert.equal(profitMargin.metrics[1].value, '10%');
    assert.equal(profitMargin.metrics[2].value, '₦1,000');
    assert.equal(profitMargin.metrics[3].value, '₦500');
    assert.ok(profitMargin.enteredValues.length >= 3);
    assert.ok(profitMargin.formula.includes('Revenue'));
    assert.ok(profitMargin.breakdown.length >= 3);
  }

  const markup = evaluateFinancialTool(
    'markup',
    {
      costPrice: 4000,
      markupPct: 50,
    },
    'NGN'
  );
  assert.equal(markup.ok, true);
  if (markup.ok) {
    assert.equal(markup.metrics[0].value, '₦6,000');
    assert.equal(markup.metrics[1].value, '₦2,000');
    assert.equal(markup.metrics[2].value, '1.50×');
    assert.equal(markup.metrics[3].value, '33.33%');
    assert.ok(markup.enteredValues.length >= 2);
    assert.ok(markup.formula.includes('Markup'));
    assert.ok(markup.breakdown.length >= 2);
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
    assert.ok(bep.enteredValues.length >= 3);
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

  const invalidMargin = evaluateFinancialTool(
    'profit_margin',
    {
      sellingPrice: 0,
      costPrice: 4000,
    },
    'NGN'
  );
  assert.equal(invalidMargin.ok, false);

  const invalidMarkup = evaluateFinancialTool(
    'markup',
    {
      costPrice: 0,
      markupPct: -10,
    },
    'NGN'
  );
  assert.equal(invalidMarkup.ok, false);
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

  // Reject invalid Business inputs
  assert.equal(
    evaluateBusinessTool(
      'business_profit',
      { revenue: -1000, cogs: 200, operatingExpenses: 100, taxRatePct: 10 },
      'NGN'
    ).ok,
    false
  );
  assert.equal(
    evaluateBusinessTool(
      'business_break_even',
      { monthlyOverhead: 100000, avgUnitPrice: 4000, avgVariableCost: 5000, targetProfit: 0 },
      'NGN'
    ).ok,
    false
  );
  assert.equal(
    evaluateBusinessTool(
      'business_discount',
      { originalPrice: 10000, unitCost: 5000, discountPct: 120, quantity: 10 },
      'NGN'
    ).ok,
    false
  );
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

test('supports multi-project Smart Workspace, reporting periods, and price-option what-if comparisons', () => {
  // 1. Legacy flat workspace normalizes cleanly into multi-project structure
  const legacyFlat: SmartWorkspaceData = {
    businessName: 'Legacy Retail',
    monthlyFixedOverhead: 50000,
    taxRatePct: 10,
    products: [
      {
        id: 'legacy_p1',
        name: 'Standard Pack',
        unitCost: 2000,
        sellingPrice: 5000,
        monthlyUnits: 100,
        allocatedOverhead: 0,
      },
    ],
    scenarios: [],
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const normalized = normalizeWorkspaceData(legacyFlat);
  assert.equal(normalized.projects?.length, 1);
  assert.equal(normalized.businessName, 'Legacy Retail');
  assert.equal(normalized.priceOptions?.length, 3);
  assert.equal(normalized.priceOptions?.[0].sellingPrice, 5000);
  assert.equal(normalized.priceOptions?.[1].sellingPrice, 6000);
  assert.equal(normalized.priceOptions?.[2].sellingPrice, 7000);

  // 2. Quarterly & Annual reporting period multipliers scale report figures
  const quarterlyAnalytics = computeWorkspaceAnalytics({
    ...normalized,
    reportingPeriod: 'quarterly',
  });
  assert.equal(quarterlyAnalytics.periodMultiplier, 3);
  assert.equal(quarterlyAnalytics.reportingPeriodLabel, 'Quarterly (3 Months)');
  assert.equal(quarterlyAnalytics.summary.totalMonthlyRevenue, 500000);
  assert.equal(quarterlyAnalytics.summary.periodRevenue, 1500000);
  assert.equal(quarterlyAnalytics.summary.periodExpenses, 750000); // (200k COGS + 50k overhead) * 3
  assert.equal(quarterlyAnalytics.summary.periodGrossProfit, 900000);

  // 3. Price-Option What-If comparisons (Option A: 5,000, Option B: 6,000, Option C: 7,000)
  const defaultOpts = createDefaultPriceOptions();
  const optAnalytics = computeWorkspaceAnalytics({
    ...normalized,
    taxRatePct: 10,
    priceOptions: defaultOpts,
  });
  assert.equal(optAnalytics.priceOptionComparisons.length, 3);
  const optA = optAnalytics.priceOptionComparisons[0];
  const optB = optAnalytics.priceOptionComparisons[1];
  const optC = optAnalytics.priceOptionComparisons[2];
  // Option A: 5000 * 150 = 750,000 rev; COGS 3000 * 150 = 450,000; overhead 120,000 -> total exp 570,000 -> preTax 180,000 -> afterTax 162,000
  assert.equal(optA.revenue, 750000);
  assert.equal(optA.totalExpenses, 570000);
  assert.equal(optA.netProfitAfterTax, 162000);
  // Option B: 6000 * 140 = 840,000 rev; COGS 3000 * 140 = 420,000; overhead 120,000 -> total exp 540,000 -> preTax 300,000 -> afterTax 270,000
  assert.equal(optB.revenue, 840000);
  assert.equal(optB.totalExpenses, 540000);
  assert.equal(optB.netProfitAfterTax, 270000);
  // Option C: 7000 * 120 = 840,000 rev; COGS 3000 * 120 = 360,000; overhead 120,000 -> total exp 480,000 -> preTax 360,000 -> afterTax 324,000
  assert.equal(optC.revenue, 840000);
  assert.equal(optC.totalExpenses, 480000);
  assert.equal(optC.netProfitAfterTax, 324000);
  assert.equal(optAnalytics.bestPriceOption, 'Option C');

  // Modifying Option A selling price to 8,000 recalculates and updates bestPriceOption
  const updatedOpts = defaultOpts.map((o, i) => (i === 0 ? { ...o, sellingPrice: 8000 } : o));
  const recalcOptAnalytics = computeWorkspaceAnalytics({
    ...normalized,
    taxRatePct: 10,
    priceOptions: updatedOpts,
  });
  assert.equal(recalcOptAnalytics.priceOptionComparisons[0].revenue, 1200000);
  assert.equal(recalcOptAnalytics.bestPriceOption, 'Option A');

  // 4. Multi-project switching updates synced top-level workspace fields
  const secondProj = createProjectFromWorkspaceTemplate({
    id: 'proj_q4',
    name: 'Q4 Expansion',
    businessName: 'Numera Wholesale Ltd',
    reportingPeriod: 'annual',
    monthlyFixedOverhead: 300000,
  });
  const multiWs = syncWorkspaceWithProject(
    {
      ...normalized,
      projects: [...(normalized.projects ?? []), secondProj],
    },
    'proj_q4'
  );
  assert.equal(multiWs.activeProjectId, 'proj_q4');
  assert.equal(multiWs.businessName, 'Numera Wholesale Ltd');
  assert.equal(multiWs.reportingPeriod, 'annual');
  assert.equal(multiWs.monthlyFixedOverhead, 300000);
});

test('dual-currency support preserves NGN and USD on all Pro/Business tools and isolates Smart Workspace projects', () => {
  const proTools = [
    'compound_interest',
    'investment_return',
    'advanced_loan',
    'savings_goal',
    'profit_margin',
    'markup',
    'profit_margin_markup',
    'break_even',
  ] as const;
  for (const toolId of proTools) {
    const ngn = evaluateFinancialTool(toolId, {}, 'NGN');
    const usd = evaluateFinancialTool(toolId, {}, 'USD');
    assert.equal(ngn.ok, true, `${toolId} NGN failed`);
    assert.equal(usd.ok, true, `${toolId} USD failed`);
    assert.equal(ngn.currency, 'NGN');
    assert.equal(usd.currency, 'USD');
    assert.ok(ngn.summary.includes('₦') || ngn.metrics.some((m) => m.value.includes('₦')));
    assert.ok(usd.summary.includes('$') || usd.metrics.some((m) => m.value.includes('$')));
  }

  const bizTools = [
    'business_profit',
    'product_pricing',
    'profit_and_loss',
    'business_expenses',
    'sales_revenue',
    'business_break_even',
    'business_discount',
  ] as const;
  for (const toolId of bizTools) {
    const ngn = evaluateBusinessTool(toolId, {}, 'NGN');
    const usd = evaluateBusinessTool(toolId, {}, 'USD');
    assert.equal(ngn.ok, true, `${toolId} NGN failed`);
    assert.equal(usd.ok, true, `${toolId} USD failed`);
    assert.equal(ngn.currency, 'NGN');
    assert.equal(usd.currency, 'USD');
    assert.ok(ngn.summary.includes('₦') || ngn.metrics.some((m) => m.value.includes('₦')));
    assert.ok(usd.summary.includes('$') || usd.metrics.some((m) => m.value.includes('$')));
  }

  // Legacy flat workspace defaults to NGN
  const legacyFlat = normalizeWorkspaceData({
    businessName: 'Legacy Shop',
    monthlyFixedOverhead: 50000,
    taxRatePct: 10,
    products: [],
    scenarios: [],
    updatedAt: '2026-01-01T00:00:00.000Z',
  } as SmartWorkspaceData);
  assert.equal(legacyFlat.currency, 'NGN');
  assert.equal(legacyFlat.projects?.[0].currency, 'NGN');

  // Coexisting NGN and USD projects remain isolated with zero FX conversion
  const ngnProject = createProjectFromWorkspaceTemplate({
    id: 'proj_ngn',
    name: 'Lagos Retail',
    currency: 'NGN',
    monthlyFixedOverhead: 120000,
    products: [
      {
        id: 'p_ngn',
        name: 'Ankara Pack',
        unitCost: 3000,
        sellingPrice: 5000,
        monthlyUnits: 100,
        allocatedOverhead: 0,
      },
    ],
  });
  const usdProject = createProjectFromWorkspaceTemplate({
    id: 'proj_usd',
    name: 'Global SaaS',
    currency: 'USD',
    monthlyFixedOverhead: 400,
    products: [
      {
        id: 'p_usd',
        name: 'Team Seat',
        unitCost: 10,
        sellingPrice: 25,
        monthlyUnits: 80,
        allocatedOverhead: 0,
      },
    ],
    savedCalculations: [
      {
        id: 'sc_ngn',
        name: 'Legacy NGN Run',
        toolId: 'business_profit',
        inputs: {},
        currency: 'NGN',
        primaryMetricLabel: 'Net Profit After Tax',
        primaryMetricValue: '₦100,000',
        summary: 'Stored in NGN',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  });

  const combinedWs = normalizeWorkspaceData({
    ...legacyFlat,
    projects: [ngnProject, usdProject],
    activeProjectId: 'proj_usd',
  });
  assert.equal(combinedWs.currency, 'USD');
  const usdAnalytics = computeWorkspaceAnalytics(combinedWs);
  assert.equal(usdAnalytics.currency, 'USD');
  assert.equal(usdAnalytics.summary.totalMonthlyRevenue, 2000); // 25 * 80, never mixed with ₦500,000
  assert.equal(combinedWs.savedCalculations?.[0].currency, 'NGN'); // preserved original tag

  const switchedToNgn = syncWorkspaceWithProject(combinedWs, 'proj_ngn');
  assert.equal(switchedToNgn.currency, 'NGN');
  const ngnAnalytics = computeWorkspaceAnalytics(switchedToNgn);
  assert.equal(ngnAnalytics.currency, 'NGN');
  assert.equal(ngnAnalytics.summary.totalMonthlyRevenue, 500000); // 5000 * 100, untouched
});

