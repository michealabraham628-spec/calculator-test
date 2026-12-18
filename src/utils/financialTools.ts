import type { SupportedCurrency } from './plans.ts';

export type FinancialToolId =
  | 'compound_interest'
  | 'investment_return'
  | 'advanced_loan'
  | 'savings_goal'
  | 'profit_margin'
  | 'markup'
  | 'break_even'
  | 'profit_margin_markup';

export type BusinessToolId =
  | 'business_profit'
  | 'product_pricing'
  | 'profit_and_loss'
  | 'business_expenses'
  | 'sales_revenue'
  | 'business_break_even'
  | 'business_discount';

export interface ToolEnteredValue {
  label: string;
  value: string;
}

export interface ToolMetric {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface ToolBreakdownRow {
  label: string;
  value: string;
  note?: string;
}

export type ToolEvaluationResult =
  | {
      ok: true;
      toolId: FinancialToolId | BusinessToolId;
      tier: 'pro' | 'business';
      currency: SupportedCurrency;
      title: string;
      summary: string;
      enteredValues: ToolEnteredValue[];
      metrics: ToolMetric[];
      breakdown: ToolBreakdownRow[];
      formula: string;
      explanationSteps: string[];
      warning?: string;
    }
  | {
      ok: false;
      error: string;
    };

export interface WorkspaceProduct {
  id: string;
  name: string;
  unitCost: number;
  sellingPrice: number;
  monthlyUnits: number;
  allocatedOverhead: number;
}

export interface WorkspaceScenario {
  id: string;
  name: string;
  priceChangePct: number;
  costChangePct: number;
  volumeChangePct: number;
  overheadChangePct: number;
}

export interface WorkspacePriceOption {
  id: string;
  label: string;
  sellingPrice: number;
  unitCost: number;
  expectedUnits: number;
  fixedOverhead: number;
}

export interface WorkspaceSavedCalculation {
  id: string;
  name: string;
  toolId: BusinessToolId | FinancialToolId;
  inputs: Record<string, string>;
  currency: SupportedCurrency;
  primaryMetricLabel: string;
  primaryMetricValue: string;
  summary: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export type ReportingPeriodId = 'monthly' | 'quarterly' | 'annual' | 'custom';

export interface WorkspaceProject {
  id: string;
  name: string;
  businessName: string;
  currency: SupportedCurrency;
  reportingPeriod: ReportingPeriodId;
  reportingPeriodLabel: string;
  monthlyFixedOverhead: number;
  taxRatePct: number;
  products: WorkspaceProduct[];
  scenarios: WorkspaceScenario[];
  priceOptions: WorkspacePriceOption[];
  savedCalculations: WorkspaceSavedCalculation[];
  createdAt: string;
  updatedAt: string;
}

export interface SmartWorkspaceData {
  businessName: string;
  currency?: SupportedCurrency;
  monthlyFixedOverhead: number;
  taxRatePct: number;
  reportingPeriod?: ReportingPeriodId;
  reportingPeriodLabel?: string;
  products: WorkspaceProduct[];
  scenarios: WorkspaceScenario[];
  priceOptions?: WorkspacePriceOption[];
  savedCalculations?: WorkspaceSavedCalculation[];
  activeProjectId?: string;
  projects?: WorkspaceProject[];
  updatedAt: string;
}

export interface ProductPerformanceMetric {
  id: string;
  name: string;
  unitCost: number;
  sellingPrice: number;
  monthlyUnits: number;
  unitProfit: number;
  grossMarginPct: number;
  markupPct: number;
  monthlyRevenue: number;
  monthlyCogs: number;
  allocatedOverhead: number;
  monthlyNetProfit: number;
  revenueSharePct: number;
}

export interface ScenarioComparisonMetric {
  id: string;
  name: string;
  isBaseline: boolean;
  monthlyRevenue: number;
  monthlyExpenses: number;
  netProfitBeforeTax: number;
  netProfitAfterTax: number;
  netMarginPct: number;
  profitDelta: number;
  profitDeltaPct: number;
  breakEvenRevenue: number | null;
}

export interface PriceOptionComparisonMetric {
  id: string;
  label: string;
  sellingPrice: number;
  unitCost: number;
  expectedUnits: number;
  fixedOverhead: number;
  revenue: number;
  cogs: number;
  totalExpenses: number;
  grossProfit: number;
  netProfitBeforeTax: number;
  estimatedTax: number;
  netProfitAfterTax: number;
  grossMarginPct: number;
  netMarginPct: number;
  profitPerUnit: number;
}

export interface WorkspaceAnalytics {
  currency: SupportedCurrency;
  reportingPeriod: ReportingPeriodId;
  reportingPeriodLabel: string;
  periodMultiplier: number;
  summary: {
    totalMonthlyRevenue: number;
    totalMonthlyCogs: number;
    totalMonthlyOverhead: number;
    totalMonthlyExpenses: number;
    grossProfit: number;
    grossMarginPct: number;
    netProfitBeforeTax: number;
    estimatedTax: number;
    netProfitAfterTax: number;
    netMarginPct: number;
    totalUnitsSold: number;
    periodRevenue: number;
    periodExpenses: number;
    periodGrossProfit: number;
    periodNetProfitAfterTax: number;
  };
  productPerformance: ProductPerformanceMetric[];
  topProfitProduct: string | null;
  lowestMarginProduct: string | null;
  scenarioComparisons: ScenarioComparisonMetric[];
  priceOptionComparisons: PriceOptionComparisonMetric[];
  bestPriceOption: string | null;
}

export const FINANCIAL_TOOL_META: Array<{
  id: FinancialToolId;
  title: string;
  shortTitle: string;
  description: string;
}> = [
  {
    id: 'compound_interest',
    title: 'Compound Interest Calculator',
    shortTitle: 'Compound Interest',
    description: 'Project compound growth with configurable frequency and recurring deposits.',
  },
  {
    id: 'investment_return',
    title: 'Investment Return Calculator',
    shortTitle: 'Investment Return',
    description: 'Measure future portfolio value, total ROI, and inflation-adjusted real return.',
  },
  {
    id: 'advanced_loan',
    title: 'Advanced Loan Calculator',
    shortTitle: 'Advanced Loan',
    description: 'Compute monthly repayments, total interest, and extra-payment payoff savings.',
  },
  {
    id: 'savings_goal',
    title: 'Savings Goal Calculator',
    shortTitle: 'Savings Goal',
    description: 'Calculate the monthly deposit required to reach a target savings milestone.',
  },
  {
    id: 'profit_margin',
    title: 'Profit Margin Calculator',
    shortTitle: 'Profit Margin',
    description: 'Compute gross margin %, net profit margin %, and profit per unit from revenue and costs.',
  },
  {
    id: 'markup',
    title: 'Markup Calculator',
    shortTitle: 'Markup',
    description: 'Calculate selling price, markup profit, and equivalent margin from cost and markup %.',
  },
  {
    id: 'break_even',
    title: 'Break-Even Calculator',
    shortTitle: 'Break-Even',
    description: 'Find exact break-even unit volume, revenue threshold, and contribution margin.',
  },
];

export const BUSINESS_TOOL_META: Array<{
  id: BusinessToolId;
  title: string;
  shortTitle: string;
  description: string;
}> = [
  {
    id: 'business_profit',
    title: 'Business Profit Calculator',
    shortTitle: 'Business Profit',
    description: 'Analyze gross profit, operating EBIT, taxes, and net profit margin.',
  },
  {
    id: 'product_pricing',
    title: 'Product Pricing Calculator',
    shortTitle: 'Product Pricing',
    description: 'Determine optimal selling price from landed unit cost, fees, and target margin.',
  },
  {
    id: 'profit_and_loss',
    title: 'Profit & Loss (P&L) Calculator',
    shortTitle: 'Profit & Loss',
    description: 'Build an itemized P&L statement from gross sales down to net income.',
  },
  {
    id: 'business_expenses',
    title: 'Business Expenses Calculator',
    shortTitle: 'Business Expenses',
    description: 'Break down monthly fixed/variable spend, annual burn rate, and revenue share.',
  },
  {
    id: 'sales_revenue',
    title: 'Sales Revenue Calculator',
    shortTitle: 'Sales Revenue',
    description: 'Calculate gross revenue, discounts, returns, net sales, and tax collected.',
  },
  {
    id: 'business_break_even',
    title: 'Business Break-Even Calculator',
    shortTitle: 'Biz Break-Even',
    description: 'Compute monthly overhead break-even pace and units needed for target profit.',
  },
  {
    id: 'business_discount',
    title: 'Business Discount Calculator',
    shortTitle: 'Discount & Margin',
    description: 'Calculate bulk/promo discounts while checking remaining profit margin.',
  },
];

export function formatToolCurrency(
  amount: number,
  currency: SupportedCurrency
): string {
  const symbol = currency === 'NGN' ? '₦' : '$';
  if (!Number.isFinite(amount)) return `${symbol}0`;
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(Number(abs.toFixed(2))) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${symbol}${formatted}`;
}

export function formatToolPercent(value: number): string {
  if (!Number.isFinite(value)) return '0%';
  return `${value.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}%`;
}

export function formatToolNumber(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

function readNum(
  inputs: Record<string, unknown>,
  key: string,
  fallback = 0
): number {
  const raw = inputs[key];
  if (raw === undefined || raw === null || raw === '') return fallback;
  const num = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, '').trim());
  return Number.isFinite(num) ? num : Number.NaN;
}

function assertNonNegative(name: string, val: number): string | null {
  if (!Number.isFinite(val)) return `${name} must be a valid number.`;
  if (val < 0) return `${name} cannot be negative.`;
  if (val > 1e12) return `${name} exceeds the supported calculation range.`;
  return null;
}

function assertPositive(name: string, val: number): string | null {
  const err = assertNonNegative(name, val);
  if (err) return err;
  if (val <= 0) return `${name} must be greater than zero.`;
  return null;
}

export function isFinancialToolId(value: unknown): value is FinancialToolId {
  return (
    value === 'profit_margin_markup' ||
    FINANCIAL_TOOL_META.some((item) => item.id === value)
  );
}

export function isBusinessToolId(value: unknown): value is BusinessToolId {
  return BUSINESS_TOOL_META.some((item) => item.id === value);
}

export function evaluateFinancialTool(
  toolId: FinancialToolId,
  inputs: Record<string, unknown>,
  currency: SupportedCurrency = 'NGN'
): ToolEvaluationResult {
  const money = (n: number) => formatToolCurrency(n, currency);

  switch (toolId) {
    case 'compound_interest': {
      const principal = readNum(inputs, 'principal', 100000);
      const ratePct = readNum(inputs, 'annualRate', 12);
      const years = readNum(inputs, 'years', 5);
      const monthlyDeposit = readNum(inputs, 'monthlyContribution', 5000);
      const freqRaw = String(inputs.compounding ?? 'monthly');
      const freqMap: Record<string, { n: number; label: string }> = {
        daily: { n: 365, label: 'Daily (365/yr)' },
        monthly: { n: 12, label: 'Monthly (12/yr)' },
        quarterly: { n: 4, label: 'Quarterly (4/yr)' },
        semiannually: { n: 2, label: 'Semi-annually (2/yr)' },
        annually: { n: 1, label: 'Annually (1/yr)' },
      };
      const freq = freqMap[freqRaw] ?? freqMap.monthly;

      const err =
        assertNonNegative('Principal', principal) ||
        assertNonNegative('Annual interest rate', ratePct) ||
        assertPositive('Time period (years)', years) ||
        assertNonNegative('Monthly contribution', monthlyDeposit);
      if (err) return { ok: false, error: err };
      if (years > 100) return { ok: false, error: 'Time period cannot exceed 100 years.' };
      if (ratePct > 500) return { ok: false, error: 'Annual interest rate cannot exceed 500%.' };

      const r = ratePct / 100;
      const totalMonths = Math.round(years * 12);
      const effectiveMonthlyRate = r === 0 ? 0 : Math.pow(1 + r / freq.n, freq.n / 12) - 1;
      let balance = principal;
      let totalContributions = principal;
      const breakdown: ToolBreakdownRow[] = [];

      for (let m = 1; m <= totalMonths; m += 1) {
        balance = balance * (1 + effectiveMonthlyRate) + monthlyDeposit;
        totalContributions += monthlyDeposit;
        if (m % 12 === 0 || m === totalMonths) {
          const yearNum = Math.ceil(m / 12);
          if (breakdown.length < 10 || m === totalMonths) {
            breakdown.push({
              label: `Year ${yearNum}`,
              value: money(balance),
              note: `Interest earned: ${money(balance - totalContributions)}`,
            });
          }
        }
      }

      const interestEarned = balance - totalContributions;
      const apy = r === 0 ? 0 : (Math.pow(1 + r / freq.n, freq.n) - 1) * 100;

      return {
        ok: true,
        toolId,
        tier: 'pro',
        currency,
        title: 'Compound Interest Calculator',
        summary: `After ${formatToolNumber(years)} years at ${formatToolPercent(ratePct)} compounded ${freq.label.toLowerCase()}, your balance reaches ${money(balance)}.`,
        enteredValues: [
          { label: 'Initial Principal', value: money(principal) },
          { label: 'Monthly Deposit', value: money(monthlyDeposit) },
          { label: 'Annual Interest Rate', value: formatToolPercent(ratePct) },
          { label: 'Time Period', value: `${formatToolNumber(years)} years` },
          { label: 'Compounding Frequency', value: freq.label },
        ],
        metrics: [
          { label: 'Final Balance', value: money(balance), highlight: true },
          { label: 'Total Principal & Deposits', value: money(totalContributions) },
          { label: 'Total Interest Earned', value: money(interestEarned) },
          { label: 'Effective Annual Yield (APY)', value: formatToolPercent(apy) },
        ],
        breakdown,
        formula: 'A = P(1 + r/n)^(nt) + PMT × [((1 + r_m)^m - 1) / r_m]',
        explanationSteps: [
          `1. Initial principal P = ${money(principal)}, nominal rate r = ${formatToolPercent(ratePct)}, compounding n = ${freq.n}/yr.`,
          `2. Effective monthly growth rate = (1 + ${r.toFixed(4)}/${freq.n})^(${freq.n}/12) - 1 = ${(effectiveMonthlyRate * 100).toFixed(4)}%.`,
          `3. Over ${totalMonths} months with ${money(monthlyDeposit)}/month deposits, total contributed = ${money(totalContributions)}.`,
          `4. Total compound interest earned = ${money(balance)} - ${money(totalContributions)} = ${money(interestEarned)}.`,
        ],
      };
    }

    case 'investment_return': {
      const initial = readNum(inputs, 'initialInvestment', 250000);
      const monthly = readNum(inputs, 'monthlyContribution', 15000);
      const annualReturn = readNum(inputs, 'annualReturnPct', 14);
      const years = readNum(inputs, 'years', 5);
      const inflationPct = readNum(inputs, 'inflationPct', 3);

      const err =
        assertNonNegative('Initial investment', initial) ||
        assertNonNegative('Monthly contribution', monthly) ||
        assertPositive('Duration (years)', years) ||
        assertNonNegative('Inflation rate', inflationPct);
      if (err) return { ok: false, error: err };
      if (!Number.isFinite(annualReturn) || annualReturn < -90 || annualReturn > 500) {
        return { ok: false, error: 'Expected annual return must be between -90% and 500%.' };
      }
      if (years > 100) return { ok: false, error: 'Duration cannot exceed 100 years.' };

      const rMonthly = Math.pow(1 + annualReturn / 100, 1 / 12) - 1;
      const months = Math.round(years * 12);
      let balance = initial;
      let totalInvested = initial;

      for (let m = 1; m <= months; m += 1) {
        balance = balance * (1 + rMonthly) + monthly;
        totalInvested += monthly;
      }

      const netProfit = balance - totalInvested;
      const roiPct = totalInvested > 0 ? (netProfit / totalInvested) * 100 : 0;
      const inflationFactor = Math.pow(1 + inflationPct / 100, years);
      const realValue = inflationFactor > 0 ? balance / inflationFactor : balance;

      return {
        ok: true,
        toolId,
        tier: 'pro',
        currency,
        title: 'Investment Return Calculator',
        summary: `Invested capital of ${money(totalInvested)} grows to ${money(balance)} nominal value (${formatToolPercent(roiPct)} ROI).`,
        enteredValues: [
          { label: 'Initial Investment', value: money(initial) },
          { label: 'Monthly Addition', value: money(monthly) },
          { label: 'Expected Annual Return', value: formatToolPercent(annualReturn) },
          { label: 'Investment Duration', value: `${formatToolNumber(years)} years` },
          { label: 'Expected Inflation', value: formatToolPercent(inflationPct) },
        ],
        metrics: [
          { label: 'Projected Portfolio Value', value: money(balance), highlight: true },
          { label: 'Total Capital Invested', value: money(totalInvested) },
          { label: 'Net Investment Gain', value: money(netProfit) },
          { label: 'Inflation-Adjusted Value', value: money(realValue) },
        ],
        breakdown: [
          { label: 'Total ROI', value: formatToolPercent(roiPct) },
          { label: 'Annualized Return (Nominal)', value: formatToolPercent(annualReturn) },
          {
            label: 'Real Purchasing Power Factor',
            value: `${(1 / inflationFactor * 100).toFixed(1)}%`,
            note: `At ${formatToolPercent(inflationPct)} inflation over ${formatToolNumber(years)} yrs`,
          },
        ],
        formula: 'FV = P(1 + r)^t + PMT × [((1 + r_m)^m - 1) / r_m], Real FV = FV / (1 + i)^t',
        explanationSteps: [
          `1. Starting capital ${money(initial)} + ${months} monthly additions of ${money(monthly)} = ${money(totalInvested)} invested.`,
          `2. Monthly equivalent return r_m = (1 + ${(annualReturn / 100).toFixed(4)})^(1/12) - 1 = ${(rMonthly * 100).toFixed(4)}%.`,
          `3. Nominal projected value = ${money(balance)}; net gain = ${money(netProfit)} (${formatToolPercent(roiPct)} ROI).`,
          `4. Adjusted for ${formatToolPercent(inflationPct)} annual inflation, today's purchasing power = ${money(realValue)}.`,
        ],
      };
    }

    case 'advanced_loan': {
      const principal = readNum(inputs, 'loanAmount', 1000000);
      const annualRate = readNum(inputs, 'annualRate', 18);
      const termMonths = readNum(inputs, 'termMonths', 24);
      const extraMonthly = readNum(inputs, 'extraMonthly', 0);

      const err =
        assertPositive('Loan amount', principal) ||
        assertNonNegative('Annual interest rate', annualRate) ||
        assertPositive('Loan term (months)', termMonths) ||
        assertNonNegative('Extra monthly payment', extraMonthly);
      if (err) return { ok: false, error: err };
      if (termMonths > 600) return { ok: false, error: 'Loan term cannot exceed 600 months.' };

      const monthlyRate = annualRate / 100 / 12;
      const basePayment =
        monthlyRate === 0
          ? principal / termMonths
          : (principal * (monthlyRate * Math.pow(1 + monthlyRate, termMonths))) /
            (Math.pow(1 + monthlyRate, termMonths) - 1);

      const baseTotalPaid = basePayment * termMonths;
      const baseTotalInterest = baseTotalPaid - principal;

      let balance = principal;
      let actualMonths = 0;
      let actualInterest = 0;
      const actualMonthlyTarget = basePayment + extraMonthly;

      while (balance > 0.01 && actualMonths < termMonths + 120) {
        actualMonths += 1;
        const interest = balance * monthlyRate;
        actualInterest += interest;
        const payment = Math.min(balance + interest, actualMonthlyTarget);
        balance = balance + interest - payment;
      }

      const monthsSaved = Math.max(0, Math.round(termMonths) - actualMonths);
      const interestSaved = Math.max(0, baseTotalInterest - actualInterest);

      return {
        ok: true,
        toolId,
        tier: 'pro',
        currency,
        title: 'Advanced Loan Calculator',
        summary: `Base monthly payment is ${money(basePayment)}/mo${extraMonthly > 0 ? `; adding ${money(extraMonthly)}/mo saves ${money(interestSaved)} in interest` : ''}.`,
        enteredValues: [
          { label: 'Loan Principal', value: money(principal) },
          { label: 'Annual Interest Rate', value: formatToolPercent(annualRate) },
          { label: 'Loan Term', value: `${Math.round(termMonths)} months` },
          { label: 'Extra Monthly Payment', value: money(extraMonthly) },
        ],
        metrics: [
          { label: 'Base Monthly Payment', value: money(basePayment), highlight: true },
          { label: 'Total Interest (With Plan)', value: money(actualInterest) },
          { label: 'Total Repayment', value: money(principal + actualInterest) },
          { label: 'Interest Saved by Extra Pay', value: money(interestSaved) },
        ],
        breakdown: [
          { label: 'Original Term', value: `${Math.round(termMonths)} months` },
          { label: 'Actual Payoff Time', value: `${actualMonths} months` },
          { label: 'Months Saved', value: `${monthsSaved} months` },
          { label: 'Effective Monthly Outflow', value: money(actualMonthlyTarget) },
        ],
        formula: 'M = P × [i(1 + i)^n] / [(1 + i)^n - 1]',
        explanationSteps: [
          `1. Loan principal P = ${money(principal)}, monthly interest rate i = ${(monthlyRate * 100).toFixed(4)}%, n = ${Math.round(termMonths)} months.`,
          `2. Standard amortized payment M = ${money(basePayment)}/month (total base interest ${money(baseTotalInterest)}).`,
          extraMonthly > 0
            ? `3. Applying ${money(extraMonthly)} extra each month pays off the loan in ${actualMonths} months (${monthsSaved} months earlier), saving ${money(interestSaved)}.`
            : `3. With no extra monthly payment, total interest across ${actualMonths} months is ${money(actualInterest)}.`,
        ],
      };
    }

    case 'savings_goal': {
      const targetAmount = readNum(inputs, 'targetAmount', 500000);
      const currentSavings = readNum(inputs, 'currentSavings', 50000);
      const months = readNum(inputs, 'months', 12);
      const annualRate = readNum(inputs, 'annualRate', 8);

      const err =
        assertPositive('Target goal amount', targetAmount) ||
        assertNonNegative('Current savings', currentSavings) ||
        assertPositive('Timeframe (months)', months) ||
        assertNonNegative('Annual interest rate', annualRate);
      if (err) return { ok: false, error: err };
      if (months > 600) return { ok: false, error: 'Timeframe cannot exceed 600 months.' };

      const monthlyRate = annualRate / 100 / 12;
      const n = Math.round(months);
      const futureOfCurrent = currentSavings * Math.pow(1 + monthlyRate, n);
      const gap = Math.max(0, targetAmount - futureOfCurrent);

      let requiredMonthly = 0;
      if (gap > 0) {
        if (monthlyRate === 0) {
          requiredMonthly = gap / n;
        } else {
          requiredMonthly = (gap * monthlyRate) / (Math.pow(1 + monthlyRate, n) - 1);
        }
      }

      const totalNewDeposits = requiredMonthly * n;
      const interestEarned = Math.max(0, targetAmount - currentSavings - totalNewDeposits);

      return {
        ok: true,
        toolId,
        tier: 'pro',
        currency,
        title: 'Savings Goal Calculator',
        summary:
          requiredMonthly === 0
            ? `Your current savings of ${money(currentSavings)} will already reach ${money(targetAmount)} in ${n} months.`
            : `Save ${money(requiredMonthly)}/month for ${n} months to reach ${money(targetAmount)}.`,
        enteredValues: [
          { label: 'Target Savings Goal', value: money(targetAmount) },
          { label: 'Current Savings', value: money(currentSavings) },
          { label: 'Target Timeframe', value: `${n} months` },
          { label: 'Annual Interest Rate', value: formatToolPercent(annualRate) },
        ],
        metrics: [
          { label: 'Required Monthly Deposit', value: money(requiredMonthly), highlight: true },
          { label: 'Target Goal', value: money(targetAmount) },
          { label: 'Total New Deposits', value: money(totalNewDeposits) },
          { label: 'Projected Interest Earned', value: money(interestEarned) },
        ],
        breakdown: [
          { label: 'Current Savings Starting Balance', value: money(currentSavings) },
          { label: 'Projected Growth of Current Balance', value: money(futureOfCurrent) },
          { label: 'Remaining Funding Needed', value: money(gap) },
        ],
        formula: 'PMT = [Target - Current(1 + i)^n] × i / [(1 + i)^n - 1]',
        explanationSteps: [
          `1. Current savings ${money(currentSavings)} grows over ${n} months at ${formatToolPercent(annualRate)}/yr to ${money(futureOfCurrent)}.`,
          `2. Remaining target shortfall = ${money(targetAmount)} - ${money(futureOfCurrent)} = ${money(gap)}.`,
          `3. Required monthly contribution = ${money(requiredMonthly)}/month (total deposits ${money(totalNewDeposits)}, interest earned ${money(interestEarned)}).`,
        ],
      };
    }

    case 'profit_margin': {
      const sellingPrice = readNum(inputs, 'sellingPrice', 6000);
      const costPrice = readNum(inputs, 'costPrice', 4000);
      const operatingExpenses = readNum(inputs, 'operatingExpenses', 0);

      const err =
        assertPositive('Revenue / Selling price', sellingPrice) ||
        assertNonNegative('Cost of goods / cost price', costPrice) ||
        assertNonNegative('Operating expenses', operatingExpenses);
      if (err) return { ok: false, error: err };

      const grossProfit = sellingPrice - costPrice;
      const grossMarginPct = (grossProfit / sellingPrice) * 100;
      const netProfit = grossProfit - operatingExpenses;
      const netMarginPct = (netProfit / sellingPrice) * 100;
      const costRatioPct = (costPrice / sellingPrice) * 100;
      const equivalentMarkupPct = costPrice > 0 ? (grossProfit / costPrice) * 100 : 0;

      return {
        ok: true,
        toolId,
        tier: 'pro',
        currency,
        title: 'Profit Margin Calculator',
        summary: `Revenue of ${money(sellingPrice)} with ${money(costPrice)} cost and ${money(operatingExpenses)} operating expenses yields a ${formatToolPercent(grossMarginPct)} gross margin and ${formatToolPercent(netMarginPct)} net margin.`,
        enteredValues: [
          { label: 'Revenue / Selling Price', value: money(sellingPrice) },
          { label: 'Cost of Goods / Cost Price', value: money(costPrice) },
          { label: 'Operating Expenses', value: money(operatingExpenses) },
        ],
        metrics: [
          { label: 'Gross Profit Margin', value: formatToolPercent(grossMarginPct), highlight: true },
          { label: 'Net Profit Margin', value: formatToolPercent(netMarginPct), highlight: true },
          { label: 'Gross Profit', value: money(grossProfit) },
          { label: 'Net Profit', value: money(netProfit) },
        ],
        breakdown: [
          { label: 'Revenue / Selling Price', value: money(sellingPrice) },
          { label: 'Cost of Goods / Cost Price', value: money(costPrice), note: `${formatToolPercent(costRatioPct)} of revenue` },
          { label: 'Operating Expenses', value: money(operatingExpenses) },
          { label: 'Equivalent Markup %', value: formatToolPercent(equivalentMarkupPct) },
        ],
        formula: 'Gross Margin = (Revenue - Cost) / Revenue × 100 | Net Margin = (Revenue - Cost - Expenses) / Revenue × 100',
        explanationSteps: [
          `1. Gross Profit = Revenue (${money(sellingPrice)}) - Cost (${money(costPrice)}) = ${money(grossProfit)}.`,
          `2. Gross Profit Margin = ${money(grossProfit)} ÷ ${money(sellingPrice)} × 100 = ${formatToolPercent(grossMarginPct)}.`,
          `3. Net Profit = ${money(grossProfit)} - Operating Expenses (${money(operatingExpenses)}) = ${money(netProfit)}.`,
          `4. Net Profit Margin = ${money(netProfit)} ÷ ${money(sellingPrice)} × 100 = ${formatToolPercent(netMarginPct)}.`,
        ],
        warning:
          netProfit < 0
            ? 'Total costs and operating expenses exceed revenue, resulting in a negative net profit margin.'
            : grossProfit < 0
              ? 'Cost price exceeds selling price, resulting in a negative gross margin.'
              : undefined,
      };
    }

    case 'markup': {
      const costPrice = readNum(inputs, 'costPrice', 4000);
      const markupPct = readNum(inputs, 'markupPct', 50);

      const err =
        assertPositive('Cost price', costPrice) ||
        assertNonNegative('Markup percentage', markupPct);
      if (err) return { ok: false, error: err };
      if (markupPct > 10000) {
        return { ok: false, error: 'Markup percentage cannot exceed 10,000%.' };
      }

      const markupAmount = costPrice * (markupPct / 100);
      const sellingPrice = costPrice + markupAmount;
      const multiplier = sellingPrice / costPrice;
      const equivalentMarginPct = sellingPrice > 0 ? (markupAmount / sellingPrice) * 100 : 0;

      return {
        ok: true,
        toolId,
        tier: 'pro',
        currency,
        title: 'Markup Calculator',
        summary: `Applying a ${formatToolPercent(markupPct)} markup to a ${money(costPrice)} cost gives a ${money(sellingPrice)} selling price (${money(markupAmount)} profit; ${formatToolPercent(equivalentMarginPct)} gross margin).`,
        enteredValues: [
          { label: 'Cost Price', value: money(costPrice) },
          { label: 'Markup Percentage', value: formatToolPercent(markupPct) },
        ],
        metrics: [
          { label: 'Recommended Selling Price', value: money(sellingPrice), highlight: true },
          { label: 'Markup Amount (Profit)', value: money(markupAmount), highlight: true },
          { label: 'Price Multiplier', value: `${multiplier.toFixed(2)}×` },
          { label: 'Equivalent Gross Margin', value: formatToolPercent(equivalentMarginPct) },
        ],
        breakdown: [
          { label: 'Base Cost Price', value: money(costPrice) },
          { label: 'Added Markup', value: money(markupAmount), note: formatToolPercent(markupPct) },
          { label: 'Cost Share of Selling Price', value: formatToolPercent(100 - equivalentMarginPct) },
        ],
        formula: 'Selling Price = Cost × (1 + Markup% / 100) | Equivalent Margin = Markup Profit / Selling Price × 100',
        explanationSteps: [
          `1. Markup Profit = Cost (${money(costPrice)}) × (${formatToolPercent(markupPct)} ÷ 100) = ${money(markupAmount)}.`,
          `2. Selling Price = ${money(costPrice)} + ${money(markupAmount)} = ${money(sellingPrice)} (${multiplier.toFixed(2)}× cost).`,
          `3. Equivalent Profit Margin = ${money(markupAmount)} ÷ ${money(sellingPrice)} × 100 = ${formatToolPercent(equivalentMarginPct)}.`,
        ],
      };
    }

    case 'profit_margin_markup': {
      const cost = readNum(inputs, 'costPrice', 4000);
      const sellingPrice = readNum(inputs, 'sellingPrice', 6000);

      const err =
        assertPositive('Cost price', cost) ||
        assertNonNegative('Selling price', sellingPrice);
      if (err) return { ok: false, error: err };

      const grossProfit = sellingPrice - cost;
      const marginPct = sellingPrice > 0 ? (grossProfit / sellingPrice) * 100 : 0;
      const markupPct = cost > 0 ? (grossProfit / cost) * 100 : 0;
      const multiplier = cost > 0 ? sellingPrice / cost : 0;

      return {
        ok: true,
        toolId,
        tier: 'pro',
        currency,
        title: 'Profit Margin & Markup Calculator',
        summary: `Selling at ${money(sellingPrice)} on a ${money(cost)} cost yields ${money(grossProfit)} profit (${formatToolPercent(marginPct)} margin, ${formatToolPercent(markupPct)} markup).`,
        enteredValues: [
          { label: 'Cost Price', value: money(cost) },
          { label: 'Selling Price', value: money(sellingPrice) },
        ],
        metrics: [
          { label: 'Gross Margin', value: formatToolPercent(marginPct), highlight: true },
          { label: 'Markup Percentage', value: formatToolPercent(markupPct), highlight: true },
          { label: 'Gross Profit per Unit', value: money(grossProfit) },
          { label: 'Price Multiplier', value: `${multiplier.toFixed(2)}×` },
        ],
        breakdown: [
          { label: 'Unit Cost', value: money(cost) },
          { label: 'Selling Price', value: money(sellingPrice) },
          { label: 'Cost Ratio of Revenue', value: formatToolPercent(100 - marginPct) },
        ],
        formula: 'Margin = (Price - Cost) / Price × 100 | Markup = (Price - Cost) / Cost × 100',
        explanationSteps: [
          `1. Gross profit = Selling Price (${money(sellingPrice)}) - Cost (${money(cost)}) = ${money(grossProfit)}.`,
          `2. Profit Margin = ${money(grossProfit)} ÷ ${money(sellingPrice)} × 100 = ${formatToolPercent(marginPct)}.`,
          `3. Markup = ${money(grossProfit)} ÷ ${money(cost)} × 100 = ${formatToolPercent(markupPct)}.`,
        ],
        warning:
          grossProfit < 0
            ? 'Selling price is below cost price, resulting in a negative margin.'
            : undefined,
      };
    }

    case 'break_even': {
      const fixedCosts = readNum(inputs, 'fixedCosts', 150000);
      const variableCost = readNum(inputs, 'variableCostPerUnit', 2500);
      const pricePerUnit = readNum(inputs, 'sellingPricePerUnit', 5000);

      const err =
        assertNonNegative('Fixed costs', fixedCosts) ||
        assertNonNegative('Variable cost per unit', variableCost) ||
        assertPositive('Selling price per unit', pricePerUnit);
      if (err) return { ok: false, error: err };

      const contribution = pricePerUnit - variableCost;
      if (contribution <= 0) {
        return {
          ok: false,
          error: 'Selling price per unit must exceed variable cost per unit to reach break-even.',
        };
      }

      const exactUnits = fixedCosts / contribution;
      const wholeUnits = Math.ceil(exactUnits);
      const breakEvenRevenue = exactUnits * pricePerUnit;
      const cmRatioPct = (contribution / pricePerUnit) * 100;

      return {
        ok: true,
        toolId,
        tier: 'pro',
        currency,
        title: 'Break-Even Calculator',
        summary: `Sell at least ${formatToolNumber(wholeUnits, 0)} units (${money(breakEvenRevenue)} in revenue) to cover ${money(fixedCosts)} in fixed costs.`,
        enteredValues: [
          { label: 'Total Fixed Costs', value: money(fixedCosts) },
          { label: 'Variable Cost / Unit', value: money(variableCost) },
          { label: 'Selling Price / Unit', value: money(pricePerUnit) },
        ],
        metrics: [
          { label: 'Break-Even Units', value: `${formatToolNumber(wholeUnits, 0)} units`, highlight: true },
          { label: 'Break-Even Revenue', value: money(breakEvenRevenue), highlight: true },
          { label: 'Contribution Margin / Unit', value: money(contribution) },
          { label: 'Contribution Margin Ratio', value: formatToolPercent(cmRatioPct) },
        ],
        breakdown: [
          { label: 'Exact Fractional Units', value: formatToolNumber(exactUnits, 2) },
          { label: 'Fixed Costs Covered', value: money(fixedCosts) },
          {
            label: 'Profit at +25% Volume',
            value: money(Math.ceil(wholeUnits * 1.25) * contribution - fixedCosts),
            note: `At ${Math.ceil(wholeUnits * 1.25)} units sold`,
          },
        ],
        formula: 'BEP (Units) = Fixed Costs / (Selling Price - Variable Cost)',
        explanationSteps: [
          `1. Unit contribution margin = ${money(pricePerUnit)} - ${money(variableCost)} = ${money(contribution)} (${formatToolPercent(cmRatioPct)} of price).`,
          `2. Exact break-even volume = ${money(fixedCosts)} ÷ ${money(contribution)} = ${formatToolNumber(exactUnits, 2)} units (rounded up to ${wholeUnits} units).`,
          `3. Break-even revenue = ${money(fixedCosts)} ÷ ${(cmRatioPct / 100).toFixed(4)} = ${money(breakEvenRevenue)}.`,
        ],
      };
    }
  }
}

export function evaluateBusinessTool(
  toolId: BusinessToolId,
  inputs: Record<string, unknown>,
  currency: SupportedCurrency = 'NGN'
): ToolEvaluationResult {
  const money = (n: number) => formatToolCurrency(n, currency);

  switch (toolId) {
    case 'business_profit': {
      const revenue = readNum(inputs, 'revenue', 1500000);
      const cogs = readNum(inputs, 'cogs', 650000);
      const operatingExpenses = readNum(inputs, 'operatingExpenses', 350000);
      const taxRatePct = readNum(inputs, 'taxRatePct', 15);

      const err =
        assertNonNegative('Total revenue', revenue) ||
        assertNonNegative('Cost of goods sold', cogs) ||
        assertNonNegative('Operating expenses', operatingExpenses) ||
        assertNonNegative('Tax rate', taxRatePct);
      if (err) return { ok: false, error: err };
      if (taxRatePct > 100) return { ok: false, error: 'Tax rate cannot exceed 100%.' };

      const grossProfit = revenue - cogs;
      const operatingProfit = grossProfit - operatingExpenses;
      const taxAmount = operatingProfit > 0 ? operatingProfit * (taxRatePct / 100) : 0;
      const netProfit = operatingProfit - taxAmount;
      const grossMarginPct = revenue > 0 ? (grossProfit / revenue) * 100 : 0;
      const netMarginPct = revenue > 0 ? (netProfit / revenue) * 100 : 0;

      return {
        ok: true,
        toolId,
        tier: 'business',
        currency,
        title: 'Business Profit Calculator',
        summary: `On ${money(revenue)} revenue, net profit after tax is ${money(netProfit)} (${formatToolPercent(netMarginPct)} net margin).`,
        enteredValues: [
          { label: 'Total Revenue', value: money(revenue) },
          { label: 'Cost of Goods Sold', value: money(cogs) },
          { label: 'Operating Expenses', value: money(operatingExpenses) },
          { label: 'Tax Rate', value: formatToolPercent(taxRatePct) },
        ],
        metrics: [
          { label: 'Net Profit After Tax', value: money(netProfit), highlight: true },
          { label: 'Gross Profit', value: money(grossProfit) },
          { label: 'Operating Profit (EBIT)', value: money(operatingProfit) },
          { label: 'Net Profit Margin', value: formatToolPercent(netMarginPct) },
        ],
        breakdown: [
          { label: 'Gross Margin', value: formatToolPercent(grossMarginPct) },
          { label: 'Total Costs & Expenses', value: money(cogs + operatingExpenses) },
          { label: 'Estimated Tax', value: money(taxAmount), note: `At ${formatToolPercent(taxRatePct)}` },
        ],
        formula: 'Net Profit = (Revenue - COGS - Operating Expenses) × (1 - Tax Rate)',
        explanationSteps: [
          `1. Gross Profit = ${money(revenue)} - ${money(cogs)} = ${money(grossProfit)} (${formatToolPercent(grossMarginPct)} gross margin).`,
          `2. Operating Profit (EBIT) = ${money(grossProfit)} - ${money(operatingExpenses)} = ${money(operatingProfit)}.`,
          `3. Taxes = ${money(taxAmount)}; Net Profit = ${money(operatingProfit)} - ${money(taxAmount)} = ${money(netProfit)}.`,
        ],
        warning: netProfit < 0 ? 'Operating costs and COGS exceed revenue (net loss).' : undefined,
      };
    }

    case 'product_pricing': {
      const unitCost = readNum(inputs, 'unitCost', 3000);
      const packagingShipping = readNum(inputs, 'packagingShipping', 450);
      const overheadPerUnit = readNum(inputs, 'overheadPerUnit', 300);
      const targetMarginPct = readNum(inputs, 'targetMarginPct', 35);
      const platformFeePct = readNum(inputs, 'platformFeePct', 2.5);

      const err =
        assertNonNegative('Unit cost', unitCost) ||
        assertNonNegative('Packaging & shipping', packagingShipping) ||
        assertNonNegative('Overhead per unit', overheadPerUnit) ||
        assertNonNegative('Target margin %', targetMarginPct) ||
        assertNonNegative('Platform/payment fee %', platformFeePct);
      if (err) return { ok: false, error: err };
      if (targetMarginPct + platformFeePct >= 99) {
        return {
          ok: false,
          error: 'Combined target margin % and fee % must stay below 99%.',
        };
      }

      const landedCost = unitCost + packagingShipping + overheadPerUnit;
      const denom = 1 - (targetMarginPct + platformFeePct) / 100;
      const recommendedPrice = landedCost / denom;
      const feeAmount = recommendedPrice * (platformFeePct / 100);
      const profitPerUnit = recommendedPrice - landedCost - feeAmount;
      const markupPct = landedCost > 0 ? ((recommendedPrice - landedCost) / landedCost) * 100 : 0;

      return {
        ok: true,
        toolId,
        tier: 'business',
        currency,
        title: 'Product Pricing Calculator',
        summary: `To achieve a ${formatToolPercent(targetMarginPct)} net margin after ${formatToolPercent(platformFeePct)} fees, price the product at ${money(recommendedPrice)}.`,
        enteredValues: [
          { label: 'Unit Cost', value: money(unitCost) },
          { label: 'Packaging & Shipping', value: money(packagingShipping) },
          { label: 'Overhead per Unit', value: money(overheadPerUnit) },
          { label: 'Target Margin %', value: formatToolPercent(targetMarginPct) },
          { label: 'Platform Fee %', value: formatToolPercent(platformFeePct) },
        ],
        metrics: [
          { label: 'Recommended Selling Price', value: money(recommendedPrice), highlight: true },
          { label: 'Total Landed Unit Cost', value: money(landedCost) },
          { label: 'Net Profit per Unit', value: money(profitPerUnit) },
          { label: 'Markup on Landed Cost', value: formatToolPercent(markupPct) },
        ],
        breakdown: [
          { label: 'Base Product Cost', value: money(unitCost) },
          { label: 'Packaging & Shipping', value: money(packagingShipping) },
          { label: 'Allocated Overhead', value: money(overheadPerUnit) },
          { label: 'Payment/Platform Fee', value: money(feeAmount), note: formatToolPercent(platformFeePct) },
        ],
        formula: 'Price = Landed Cost / (1 - Target Margin % - Fee %)',
        explanationSteps: [
          `1. Landed unit cost = ${money(unitCost)} + ${money(packagingShipping)} + ${money(overheadPerUnit)} = ${money(landedCost)}.`,
          `2. Combined margin + fee deduction = ${formatToolPercent(targetMarginPct + platformFeePct)} -> retaining ${(denom * 100).toFixed(2)}% of price for cost.`,
          `3. Recommended Price = ${money(landedCost)} ÷ ${denom.toFixed(4)} = ${money(recommendedPrice)} (net profit ${money(profitPerUnit)}/unit).`,
        ],
      };
    }

    case 'profit_and_loss': {
      const grossSales = readNum(inputs, 'grossSales', 2200000);
      const discountsReturns = readNum(inputs, 'discountsReturns', 120000);
      const cogs = readNum(inputs, 'cogs', 880000);
      const payrollRent = readNum(inputs, 'payrollRent', 420000);
      const marketingOps = readNum(inputs, 'marketingOps', 180000);
      const taxes = readNum(inputs, 'taxes', 90000);

      const err =
        assertNonNegative('Gross sales', grossSales) ||
        assertNonNegative('Discounts & returns', discountsReturns) ||
        assertNonNegative('COGS', cogs) ||
        assertNonNegative('Payroll & rent', payrollRent) ||
        assertNonNegative('Marketing & operations', marketingOps) ||
        assertNonNegative('Taxes', taxes);
      if (err) return { ok: false, error: err };

      const netSales = Math.max(0, grossSales - discountsReturns);
      const grossProfit = netSales - cogs;
      const totalOpEx = payrollRent + marketingOps;
      const operatingIncome = grossProfit - totalOpEx;
      const netIncome = operatingIncome - taxes;
      const netMargin = netSales > 0 ? (netIncome / netSales) * 100 : 0;

      return {
        ok: true,
        toolId,
        tier: 'business',
        currency,
        title: 'Profit & Loss (P&L) Calculator',
        summary: `Net sales of ${money(netSales)} produced ${money(operatingIncome)} operating income and ${money(netIncome)} net income.`,
        enteredValues: [
          { label: 'Gross Sales', value: money(grossSales) },
          { label: 'Discounts & Returns', value: money(discountsReturns) },
          { label: 'COGS', value: money(cogs) },
          { label: 'Payroll & Rent', value: money(payrollRent) },
          { label: 'Marketing & Ops', value: money(marketingOps) },
          { label: 'Taxes', value: money(taxes) },
        ],
        metrics: [
          { label: 'Net Income', value: money(netIncome), highlight: true },
          { label: 'Net Sales Revenue', value: money(netSales) },
          { label: 'Gross Profit', value: money(grossProfit) },
          { label: 'Operating Income (EBITDA)', value: money(operatingIncome) },
        ],
        breakdown: [
          { label: 'Gross Sales', value: money(grossSales) },
          { label: 'Less: Discounts & Returns', value: `-${money(discountsReturns)}` },
          { label: 'Less: Cost of Goods Sold', value: `-${money(cogs)}` },
          { label: 'Less: Operating Expenses', value: `-${money(totalOpEx)}` },
          { label: 'Less: Taxes', value: `-${money(taxes)}` },
          { label: 'Net Profit Margin', value: formatToolPercent(netMargin) },
        ],
        formula: 'Net Income = (Gross Sales - Returns - COGS) - Operating Expenses - Taxes',
        explanationSteps: [
          `1. Net Sales = ${money(grossSales)} - ${money(discountsReturns)} = ${money(netSales)}.`,
          `2. Gross Profit = ${money(netSales)} - ${money(cogs)} = ${money(grossProfit)}.`,
          `3. Operating Income = ${money(grossProfit)} - ${money(totalOpEx)} = ${money(operatingIncome)}.`,
          `4. Final Net Income = ${money(operatingIncome)} - ${money(taxes)} = ${money(netIncome)} (${formatToolPercent(netMargin)} margin).`,
        ],
      };
    }

    case 'business_expenses': {
      const rentUtilities = readNum(inputs, 'rentUtilities', 200000);
      const payroll = readNum(inputs, 'payroll', 320000);
      const inventorySupplies = readNum(inputs, 'inventorySupplies', 280000);
      const marketingSoftware = readNum(inputs, 'marketingSoftware', 95000);
      const miscExpenses = readNum(inputs, 'miscExpenses', 45000);
      const monthlyRevenue = readNum(inputs, 'monthlyRevenue', 1400000);

      const err =
        assertNonNegative('Rent & utilities', rentUtilities) ||
        assertNonNegative('Payroll', payroll) ||
        assertNonNegative('Inventory & supplies', inventorySupplies) ||
        assertNonNegative('Marketing & software', marketingSoftware) ||
        assertNonNegative('Miscellaneous', miscExpenses) ||
        assertNonNegative('Monthly revenue', monthlyRevenue);
      if (err) return { ok: false, error: err };

      const fixedTotal = rentUtilities + payroll;
      const variableTotal = inventorySupplies + marketingSoftware + miscExpenses;
      const totalMonthly = fixedTotal + variableTotal;
      const annualizedBurn = totalMonthly * 12;
      const expenseRatioPct = monthlyRevenue > 0 ? (totalMonthly / monthlyRevenue) * 100 : 0;

      const categories = [
        { name: 'Rent & Utilities', val: rentUtilities },
        { name: 'Payroll & Contractors', val: payroll },
        { name: 'Inventory & Supplies', val: inventorySupplies },
        { name: 'Marketing & Software', val: marketingSoftware },
        { name: 'Miscellaneous', val: miscExpenses },
      ].sort((a, b) => b.val - a.val);

      return {
        ok: true,
        toolId,
        tier: 'business',
        currency,
        title: 'Business Expenses Calculator',
        summary: `Monthly expenses total ${money(totalMonthly)} (${money(annualizedBurn)}/year), representing ${formatToolPercent(expenseRatioPct)} of revenue.`,
        enteredValues: [
          { label: 'Rent & Utilities', value: money(rentUtilities) },
          { label: 'Payroll', value: money(payroll) },
          { label: 'Inventory & Supplies', value: money(inventorySupplies) },
          { label: 'Marketing & Software', value: money(marketingSoftware) },
          { label: 'Miscellaneous', value: money(miscExpenses) },
          { label: 'Monthly Revenue', value: money(monthlyRevenue) },
        ],
        metrics: [
          { label: 'Total Monthly Expenses', value: money(totalMonthly), highlight: true },
          { label: 'Annualized Run-Rate', value: money(annualizedBurn) },
          { label: 'Expense-to-Revenue Ratio', value: formatToolPercent(expenseRatioPct) },
          { label: 'Top Cost Driver', value: categories[0].name },
        ],
        breakdown: categories.map((cat) => ({
          label: cat.name,
          value: money(cat.val),
          note:
            totalMonthly > 0
              ? `${((cat.val / totalMonthly) * 100).toFixed(1)}% of total spend`
              : '0%',
        })),
        formula: 'Total Monthly Spend = Fixed Costs + Variable Costs | Annual Run-Rate = Spend × 12',
        explanationSteps: [
          `1. Fixed overhead (Rent, Utilities, Payroll) = ${money(fixedTotal)}.`,
          `2. Variable operating spend (Inventory, Marketing, Software, Misc) = ${money(variableTotal)}.`,
          `3. Combined monthly outflow = ${money(totalMonthly)}; annualized run-rate = ${money(annualizedBurn)}.`,
        ],
      };
    }

    case 'sales_revenue': {
      const unitsSold = readNum(inputs, 'unitsSold', 450);
      const unitPrice = readNum(inputs, 'unitPrice', 5500);
      const discountPct = readNum(inputs, 'discountPct', 5);
      const refundPct = readNum(inputs, 'refundPct', 2);
      const taxRatePct = readNum(inputs, 'taxRatePct', 7.5);

      const err =
        assertNonNegative('Units sold', unitsSold) ||
        assertNonNegative('Unit price', unitPrice) ||
        assertNonNegative('Average discount %', discountPct) ||
        assertNonNegative('Refund/return %', refundPct) ||
        assertNonNegative('Sales tax/VAT %', taxRatePct);
      if (err) return { ok: false, error: err };
      if (discountPct > 100 || refundPct > 100 || taxRatePct > 100) {
        return { ok: false, error: 'Percentage inputs cannot exceed 100%.' };
      }

      const grossRevenue = unitsSold * unitPrice;
      const discountAmount = grossRevenue * (discountPct / 100);
      const afterDiscount = grossRevenue - discountAmount;
      const refundAmount = afterDiscount * (refundPct / 100);
      const netSales = afterDiscount - refundAmount;
      const taxCollected = netSales * (taxRatePct / 100);
      const totalBilled = netSales + taxCollected;

      return {
        ok: true,
        toolId,
        tier: 'business',
        currency,
        title: 'Sales Revenue Calculator',
        summary: `${formatToolNumber(unitsSold, 0)} units at ${money(unitPrice)} generate ${money(netSales)} net sales revenue (${money(totalBilled)} including tax).`,
        enteredValues: [
          { label: 'Units Sold', value: formatToolNumber(unitsSold, 0) },
          { label: 'Unit Price', value: money(unitPrice) },
          { label: 'Average Discount %', value: formatToolPercent(discountPct) },
          { label: 'Refund / Return %', value: formatToolPercent(refundPct) },
          { label: 'Sales Tax / VAT %', value: formatToolPercent(taxRatePct) },
        ],
        metrics: [
          { label: 'Net Sales Revenue', value: money(netSales), highlight: true },
          { label: 'Gross Sales Revenue', value: money(grossRevenue) },
          { label: 'Tax / VAT Collected', value: money(taxCollected) },
          { label: 'Total Customer Billing', value: money(totalBilled) },
        ],
        breakdown: [
          { label: 'Discounts Deducted', value: `-${money(discountAmount)}`, note: formatToolPercent(discountPct) },
          { label: 'Returns / Refunds', value: `-${money(refundAmount)}`, note: formatToolPercent(refundPct) },
          {
            label: 'Realized Avg Revenue / Unit',
            value: money(unitsSold > 0 ? netSales / unitsSold : 0),
          },
        ],
        formula: 'Net Sales = (Units × Price) × (1 - Discount%) × (1 - Refund%)',
        explanationSteps: [
          `1. Gross revenue = ${formatToolNumber(unitsSold, 0)} × ${money(unitPrice)} = ${money(grossRevenue)}.`,
          `2. After ${formatToolPercent(discountPct)} discounts (-${money(discountAmount)}) and ${formatToolPercent(refundPct)} refunds (-${money(refundAmount)}), net sales = ${money(netSales)}.`,
          `3. Adding ${formatToolPercent(taxRatePct)} tax (${money(taxCollected)}) brings total billed to ${money(totalBilled)}.`,
        ],
      };
    }

    case 'business_break_even': {
      const monthlyOverhead = readNum(inputs, 'monthlyOverhead', 450000);
      const avgUnitPrice = readNum(inputs, 'avgUnitPrice', 8000);
      const avgVariableCost = readNum(inputs, 'avgVariableCost', 3800);
      const targetProfit = readNum(inputs, 'targetProfit', 300000);

      const err =
        assertNonNegative('Monthly fixed overhead', monthlyOverhead) ||
        assertPositive('Average selling price', avgUnitPrice) ||
        assertNonNegative('Average variable cost', avgVariableCost) ||
        assertNonNegative('Target monthly profit', targetProfit);
      if (err) return { ok: false, error: err };

      const contribution = avgUnitPrice - avgVariableCost;
      if (contribution <= 0) {
        return {
          ok: false,
          error: 'Average selling price must exceed average variable cost.',
        };
      }

      const breakEvenUnits = Math.ceil(monthlyOverhead / contribution);
      const breakEvenRevenue = breakEvenUnits * avgUnitPrice;
      const targetUnits = Math.ceil((monthlyOverhead + targetProfit) / contribution);
      const targetRevenue = targetUnits * avgUnitPrice;

      return {
        ok: true,
        toolId,
        tier: 'business',
        currency,
        title: 'Business Break-Even Calculator',
        summary: `Break even at ${formatToolNumber(breakEvenUnits, 0)} orders/month (${money(breakEvenRevenue)}); reach ${money(targetProfit)} profit at ${formatToolNumber(targetUnits, 0)} orders.`,
        enteredValues: [
          { label: 'Monthly Fixed Overhead', value: money(monthlyOverhead) },
          { label: 'Average Selling Price', value: money(avgUnitPrice) },
          { label: 'Average Variable Cost', value: money(avgVariableCost) },
          { label: 'Target Monthly Profit', value: money(targetProfit) },
        ],
        metrics: [
          { label: 'Break-Even Orders / Month', value: `${formatToolNumber(breakEvenUnits, 0)}`, highlight: true },
          { label: 'Break-Even Revenue', value: money(breakEvenRevenue) },
          { label: 'Orders for Target Profit', value: `${formatToolNumber(targetUnits, 0)}`, highlight: true },
          { label: 'Revenue for Target Profit', value: money(targetRevenue) },
        ],
        breakdown: [
          { label: 'Contribution per Order', value: money(contribution) },
          { label: 'Daily Pace to Break Even (30d)', value: `${(breakEvenUnits / 30).toFixed(1)} orders/day` },
          { label: 'Daily Pace for Target Profit', value: `${(targetUnits / 30).toFixed(1)} orders/day` },
        ],
        formula: 'Target Units = (Fixed Overhead + Target Profit) / (Avg Price - Avg Variable Cost)',
        explanationSteps: [
          `1. Unit contribution = ${money(avgUnitPrice)} - ${money(avgVariableCost)} = ${money(contribution)}.`,
          `2. Monthly break-even = ceil(${money(monthlyOverhead)} ÷ ${money(contribution)}) = ${breakEvenUnits} orders (${money(breakEvenRevenue)}).`,
          `3. Target profit pace = ceil((${money(monthlyOverhead)} + ${money(targetProfit)}) ÷ ${money(contribution)}) = ${targetUnits} orders.`,
        ],
      };
    }

    case 'business_discount': {
      const originalPrice = readNum(inputs, 'originalPrice', 12000);
      const unitCost = readNum(inputs, 'unitCost', 6500);
      const discountPct = readNum(inputs, 'discountPct', 15);
      const quantity = readNum(inputs, 'quantity', 25);

      const err =
        assertPositive('Original unit price', originalPrice) ||
        assertNonNegative('Unit cost', unitCost) ||
        assertNonNegative('Discount %', discountPct) ||
        assertPositive('Order quantity', quantity);
      if (err) return { ok: false, error: err };
      if (discountPct > 100) return { ok: false, error: 'Discount % cannot exceed 100%.' };

      const savingsPerUnit = originalPrice * (discountPct / 100);
      const discountedPrice = originalPrice - savingsPerUnit;
      const totalOrderRevenue = discountedPrice * quantity;
      const totalSavings = savingsPerUnit * quantity;
      const unitProfitAfter = discountedPrice - unitCost;
      const postMarginPct = discountedPrice > 0 ? (unitProfitAfter / discountedPrice) * 100 : 0;
      const totalOrderProfit = unitProfitAfter * quantity;

      return {
        ok: true,
        toolId,
        tier: 'business',
        currency,
        title: 'Business Discount Calculator',
        summary: `A ${formatToolPercent(discountPct)} discount reduces unit price to ${money(discountedPrice)}, leaving ${formatToolPercent(postMarginPct)} margin across ${formatToolNumber(quantity, 0)} units.`,
        enteredValues: [
          { label: 'Original Unit Price', value: money(originalPrice) },
          { label: 'Unit Cost', value: money(unitCost) },
          { label: 'Discount %', value: formatToolPercent(discountPct) },
          { label: 'Order Quantity', value: `${formatToolNumber(quantity, 0)} units` },
        ],
        metrics: [
          { label: 'Discounted Unit Price', value: money(discountedPrice), highlight: true },
          { label: 'Total Order Revenue', value: money(totalOrderRevenue) },
          { label: 'Total Order Gross Profit', value: money(totalOrderProfit) },
          { label: 'Post-Discount Margin', value: formatToolPercent(postMarginPct), highlight: true },
        ],
        breakdown: [
          { label: 'Customer Savings / Unit', value: money(savingsPerUnit) },
          { label: 'Total Discount Given', value: money(totalSavings) },
          { label: 'Profit per Discounted Unit', value: money(unitProfitAfter) },
        ],
        formula: 'Sale Price = Original × (1 - Discount%) | Post Margin = (Sale Price - Cost) / Sale Price',
        explanationSteps: [
          `1. Discount per unit = ${money(originalPrice)} × ${formatToolPercent(discountPct)} = ${money(savingsPerUnit)} -> new price ${money(discountedPrice)}.`,
          `2. Total revenue for ${formatToolNumber(quantity, 0)} units = ${money(totalOrderRevenue)} (customer saves ${money(totalSavings)}).`,
          `3. Remaining gross profit = (${money(discountedPrice)} - ${money(unitCost)}) × ${formatToolNumber(quantity, 0)} = ${money(totalOrderProfit)} (${formatToolPercent(postMarginPct)} margin).`,
        ],
        warning:
          unitProfitAfter < 0
            ? 'Warning: this discount pushes the unit price below unit cost (selling at a loss).'
            : postMarginPct < 15
              ? 'Heads up: post-discount margin is under 15%.'
              : undefined,
      };
    }
  }
}

export function getReportingPeriodMeta(
  period?: ReportingPeriodId,
  customLabel?: string
): { id: ReportingPeriodId; label: string; multiplier: number } {
  switch (period) {
    case 'quarterly':
      return { id: 'quarterly', label: 'Quarterly (3 Months)', multiplier: 3 };
    case 'annual':
      return { id: 'annual', label: 'Annual (12 Months)', multiplier: 12 };
    case 'custom': {
      const cleaned = typeof customLabel === 'string' ? customLabel.trim() : '';
      return {
        id: 'custom',
        label: cleaned || 'Custom Reporting Period',
        multiplier: 1,
      };
    }
    default:
      return { id: 'monthly', label: 'Monthly (1 Month)', multiplier: 1 };
  }
}

export function createDefaultPriceOptions(): WorkspacePriceOption[] {
  return [
    {
      id: 'opt_a',
      label: 'Option A',
      sellingPrice: 5000,
      unitCost: 3000,
      expectedUnits: 150,
      fixedOverhead: 120000,
    },
    {
      id: 'opt_b',
      label: 'Option B',
      sellingPrice: 6000,
      unitCost: 3000,
      expectedUnits: 140,
      fixedOverhead: 120000,
    },
    {
      id: 'opt_c',
      label: 'Option C',
      sellingPrice: 7000,
      unitCost: 3000,
      expectedUnits: 120,
      fixedOverhead: 120000,
    },
  ];
}

export function createProjectFromWorkspaceTemplate(
  params: {
    id?: string;
    name?: string;
    businessName?: string;
    currency?: SupportedCurrency;
    reportingPeriod?: ReportingPeriodId;
    reportingPeriodLabel?: string;
    monthlyFixedOverhead?: number;
    taxRatePct?: number;
    products?: WorkspaceProduct[];
    scenarios?: WorkspaceScenario[];
    priceOptions?: WorkspacePriceOption[];
    savedCalculations?: WorkspaceSavedCalculation[];
  } = {}
): WorkspaceProject {
  const nowIso = new Date().toISOString();
  const projectCurrency: SupportedCurrency = params.currency === 'USD' ? 'USD' : 'NGN';
  const reportingPeriod = params.reportingPeriod ?? 'monthly';
  const periodMeta = getReportingPeriodMeta(reportingPeriod, params.reportingPeriodLabel);
  return {
    id: params.id ?? `proj_${Date.now()}`,
    name: params.name?.trim() || 'Core Retail Launch',
    businessName: params.businessName?.trim() || 'My Business Workspace',
    currency: projectCurrency,
    reportingPeriod,
    reportingPeriodLabel: periodMeta.label,
    monthlyFixedOverhead: params.monthlyFixedOverhead ?? 180000,
    taxRatePct: params.taxRatePct ?? 10,
    products: params.products ?? [
      {
        id: 'prod_1',
        name: 'Core Flagship Item',
        unitCost: 3200,
        sellingPrice: 6000,
        monthlyUnits: 140,
        allocatedOverhead: 45000,
      },
      {
        id: 'prod_2',
        name: 'Starter Bundle',
        unitCost: 1800,
        sellingPrice: 3500,
        monthlyUnits: 210,
        allocatedOverhead: 35000,
      },
      {
        id: 'prod_3',
        name: 'Pro Kit',
        unitCost: 7200,
        sellingPrice: 12500,
        monthlyUnits: 55,
        allocatedOverhead: 30000,
      },
    ],
    scenarios: params.scenarios ?? [
      {
        id: 'scen_1',
        name: '+10% Price Lift',
        priceChangePct: 10,
        costChangePct: 0,
        volumeChangePct: -3,
        overheadChangePct: 0,
      },
      {
        id: 'scen_2',
        name: 'Bulk Cost Reduction',
        priceChangePct: 0,
        costChangePct: -12,
        volumeChangePct: 15,
        overheadChangePct: 5,
      },
    ],
    priceOptions: params.priceOptions ?? createDefaultPriceOptions(),
    savedCalculations: params.savedCalculations ?? [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function syncWorkspaceWithProject(
  workspace: SmartWorkspaceData,
  projectId?: string
): SmartWorkspaceData {
  const projects =
    Array.isArray(workspace.projects) && workspace.projects.length > 0
      ? workspace.projects
      : [
          createProjectFromWorkspaceTemplate({
            id: workspace.activeProjectId ?? 'proj_default',
            name: workspace.businessName || 'Primary Business Project',
            businessName: workspace.businessName,
            currency: workspace.currency === 'USD' ? 'USD' : 'NGN',
            reportingPeriod: workspace.reportingPeriod,
            reportingPeriodLabel: workspace.reportingPeriodLabel,
            monthlyFixedOverhead: workspace.monthlyFixedOverhead,
            taxRatePct: workspace.taxRatePct,
            products: workspace.products,
            scenarios: workspace.scenarios,
            priceOptions: workspace.priceOptions,
            savedCalculations: workspace.savedCalculations,
          }),
        ];

  const targetId = projectId ?? workspace.activeProjectId;
  const active = projects.find((p) => p.id === targetId) ?? projects[0];
  const activeCurrency: SupportedCurrency = active.currency === 'USD' ? 'USD' : 'NGN';

  return {
    ...workspace,
    activeProjectId: active.id,
    projects,
    businessName: active.businessName,
    currency: activeCurrency,
    reportingPeriod: active.reportingPeriod,
    reportingPeriodLabel: active.reportingPeriodLabel,
    monthlyFixedOverhead: active.monthlyFixedOverhead,
    taxRatePct: active.taxRatePct,
    products: active.products,
    scenarios: active.scenarios,
    priceOptions: active.priceOptions,
    savedCalculations: active.savedCalculations,
  };
}

export function createDefaultWorkspace(): SmartWorkspaceData {
  const starterProject = createProjectFromWorkspaceTemplate({
    id: 'proj_default',
    name: 'Primary Operations Plan',
    currency: 'NGN',
  });
  return syncWorkspaceWithProject(
    {
      businessName: starterProject.businessName,
      currency: starterProject.currency,
      reportingPeriod: starterProject.reportingPeriod,
      reportingPeriodLabel: starterProject.reportingPeriodLabel,
      monthlyFixedOverhead: starterProject.monthlyFixedOverhead,
      taxRatePct: starterProject.taxRatePct,
      products: starterProject.products,
      scenarios: starterProject.scenarios,
      priceOptions: starterProject.priceOptions,
      savedCalculations: starterProject.savedCalculations,
      activeProjectId: starterProject.id,
      projects: [starterProject],
      updatedAt: starterProject.updatedAt,
    },
    starterProject.id
  );
}

export function normalizeWorkspaceData(
  raw: SmartWorkspaceData | null | undefined
): SmartWorkspaceData {
  if (!raw || typeof raw !== 'object') {
    return createDefaultWorkspace();
  }
  const hasProjects = Array.isArray(raw.projects) && raw.projects.length > 0;
  if (!hasProjects) {
    return syncWorkspaceWithProject(
      {
        ...raw,
        currency: raw.currency === 'USD' ? 'USD' : 'NGN',
        priceOptions:
          Array.isArray(raw.priceOptions) && raw.priceOptions.length > 0
            ? raw.priceOptions
            : createDefaultPriceOptions(),
        savedCalculations: Array.isArray(raw.savedCalculations) ? raw.savedCalculations : [],
      },
      raw.activeProjectId
    );
  }
  const normalizedProjects = raw.projects!.map((proj, idx) => {
    const periodMeta = getReportingPeriodMeta(proj.reportingPeriod, proj.reportingPeriodLabel);
    const projectCurrency: SupportedCurrency =
      proj.currency === 'USD' ? 'USD' : proj.currency === 'NGN' ? 'NGN' : raw.currency === 'USD' ? 'USD' : 'NGN';
    return {
      ...proj,
      id: proj.id || `proj_${idx + 1}`,
      name: proj.name || `Project ${idx + 1}`,
      businessName: proj.businessName || raw.businessName || 'My Business Workspace',
      currency: projectCurrency,
      reportingPeriod: periodMeta.id,
      reportingPeriodLabel: periodMeta.label,
      products: Array.isArray(proj.products) ? proj.products : [],
      scenarios: Array.isArray(proj.scenarios) ? proj.scenarios : [],
      priceOptions:
        Array.isArray(proj.priceOptions) && proj.priceOptions.length > 0
          ? proj.priceOptions
          : createDefaultPriceOptions(),
      savedCalculations: Array.isArray(proj.savedCalculations)
        ? proj.savedCalculations.map((item) => ({
            ...item,
            currency: (item.currency === 'USD' ? 'USD' : 'NGN') as SupportedCurrency,
          }))
        : [],
      createdAt: proj.createdAt || raw.updatedAt || new Date().toISOString(),
      updatedAt: proj.updatedAt || raw.updatedAt || new Date().toISOString(),
    };
  });
  return syncWorkspaceWithProject(
    {
      ...raw,
      projects: normalizedProjects,
    },
    raw.activeProjectId
  );
}

export function computeWorkspaceAnalytics(
  workspace: SmartWorkspaceData
): WorkspaceAnalytics {
  const safeProducts = Array.isArray(workspace.products) ? workspace.products : [];
  const periodMeta = getReportingPeriodMeta(
    workspace.reportingPeriod,
    workspace.reportingPeriodLabel
  );
  const totalRevenue = safeProducts.reduce(
    (sum, p) => sum + Math.max(0, p.sellingPrice) * Math.max(0, p.monthlyUnits),
    0
  );
  const totalCogs = safeProducts.reduce(
    (sum, p) => sum + Math.max(0, p.unitCost) * Math.max(0, p.monthlyUnits),
    0
  );
  const totalUnitsSold = safeProducts.reduce(
    (sum, p) => sum + Math.max(0, p.monthlyUnits),
    0
  );
  const productOverheadSum = safeProducts.reduce(
    (sum, p) => sum + Math.max(0, p.allocatedOverhead),
    0
  );
  const totalMonthlyOverhead = Math.max(0, workspace.monthlyFixedOverhead) + productOverheadSum;
  const totalMonthlyExpenses = totalCogs + totalMonthlyOverhead;
  const grossProfit = totalRevenue - totalCogs;
  const grossMarginPct = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
  const netProfitBeforeTax = grossProfit - totalMonthlyOverhead;
  const taxRate = Math.min(100, Math.max(0, workspace.taxRatePct || 0)) / 100;
  const estimatedTax = netProfitBeforeTax > 0 ? netProfitBeforeTax * taxRate : 0;
  const netProfitAfterTax = netProfitBeforeTax - estimatedTax;
  const netMarginPct = totalRevenue > 0 ? (netProfitAfterTax / totalRevenue) * 100 : 0;

  const productPerformance: ProductPerformanceMetric[] = safeProducts.map((p) => {
    const rev = Math.max(0, p.sellingPrice) * Math.max(0, p.monthlyUnits);
    const cogs = Math.max(0, p.unitCost) * Math.max(0, p.monthlyUnits);
    const unitProfit = p.sellingPrice - p.unitCost;
    const marginPct = p.sellingPrice > 0 ? (unitProfit / p.sellingPrice) * 100 : 0;
    const markupPct = p.unitCost > 0 ? (unitProfit / p.unitCost) * 100 : 0;
    const netProfit = rev - cogs - Math.max(0, p.allocatedOverhead);
    const sharePct = totalRevenue > 0 ? (rev / totalRevenue) * 100 : 0;
    return {
      id: p.id,
      name: p.name,
      unitCost: p.unitCost,
      sellingPrice: p.sellingPrice,
      monthlyUnits: p.monthlyUnits,
      unitProfit,
      grossMarginPct: marginPct,
      markupPct,
      monthlyRevenue: rev,
      monthlyCogs: cogs,
      allocatedOverhead: Math.max(0, p.allocatedOverhead),
      monthlyNetProfit: netProfit,
      revenueSharePct: sharePct,
    };
  });

  const sortedByProfit = [...productPerformance].sort(
    (a, b) => b.monthlyNetProfit - a.monthlyNetProfit
  );
  const sortedByMargin = [...productPerformance].sort(
    (a, b) => a.grossMarginPct - b.grossMarginPct
  );

  const evalScenario = (
    id: string,
    name: string,
    isBaseline: boolean,
    deltas: {
      priceChangePct: number;
      costChangePct: number;
      volumeChangePct: number;
      overheadChangePct: number;
    }
  ): ScenarioComparisonMetric => {
    const rev = safeProducts.reduce((sum, p) => {
      const adjPrice = Math.max(0, p.sellingPrice * (1 + deltas.priceChangePct / 100));
      const adjUnits = Math.max(0, p.monthlyUnits * (1 + deltas.volumeChangePct / 100));
      return sum + adjPrice * adjUnits;
    }, 0);
    const cogs = safeProducts.reduce((sum, p) => {
      const adjCost = Math.max(0, p.unitCost * (1 + deltas.costChangePct / 100));
      const adjUnits = Math.max(0, p.monthlyUnits * (1 + deltas.volumeChangePct / 100));
      return sum + adjCost * adjUnits;
    }, 0);
    const overhead = totalMonthlyOverhead * (1 + deltas.overheadChangePct / 100);
    const expenses = cogs + overhead;
    const preTax = rev - expenses;
    const tax = preTax > 0 ? preTax * taxRate : 0;
    const afterTax = preTax - tax;
    const margin = rev > 0 ? (afterTax / rev) * 100 : 0;
    const cmRatio = rev > 0 ? (rev - cogs) / rev : 0;
    const breakEvenRevenue = cmRatio > 0 ? overhead / cmRatio : null;
    const profitDelta = afterTax - netProfitAfterTax;
    const profitDeltaPct =
      Math.abs(netProfitAfterTax) > 0.01
        ? (profitDelta / Math.abs(netProfitAfterTax)) * 100
        : 0;

    return {
      id,
      name,
      isBaseline,
      monthlyRevenue: rev,
      monthlyExpenses: expenses,
      netProfitBeforeTax: preTax,
      netProfitAfterTax: afterTax,
      netMarginPct: margin,
      profitDelta,
      profitDeltaPct,
      breakEvenRevenue,
    };
  };

  const baselineScenario = evalScenario('baseline', 'Current Baseline', true, {
    priceChangePct: 0,
    costChangePct: 0,
    volumeChangePct: 0,
    overheadChangePct: 0,
  });

  const extraScenarios = (Array.isArray(workspace.scenarios) ? workspace.scenarios : []).map(
    (s) =>
      evalScenario(s.id, s.name, false, {
        priceChangePct: s.priceChangePct,
        costChangePct: s.costChangePct,
        volumeChangePct: s.volumeChangePct,
        overheadChangePct: s.overheadChangePct,
      })
  );

  const safePriceOptions = Array.isArray(workspace.priceOptions)
    ? workspace.priceOptions
    : [];
  const priceOptionComparisons: PriceOptionComparisonMetric[] = safePriceOptions.map((opt) => {
    const sellingPrice = Math.max(0, opt.sellingPrice);
    const unitCost = Math.max(0, opt.unitCost);
    const expectedUnits = Math.max(0, opt.expectedUnits);
    const fixedOverhead = Math.max(0, opt.fixedOverhead);
    const revenue = sellingPrice * expectedUnits;
    const cogs = unitCost * expectedUnits;
    const totalExpenses = cogs + fixedOverhead;
    const gross = revenue - cogs;
    const preTax = revenue - totalExpenses;
    const tax = preTax > 0 ? preTax * taxRate : 0;
    const afterTax = preTax - tax;
    const gMarginPct = revenue > 0 ? (gross / revenue) * 100 : 0;
    const nMarginPct = revenue > 0 ? (afterTax / revenue) * 100 : 0;
    const profitPerUnit = sellingPrice - unitCost;

    return {
      id: opt.id,
      label: opt.label,
      sellingPrice,
      unitCost,
      expectedUnits,
      fixedOverhead,
      revenue,
      cogs,
      totalExpenses,
      grossProfit: gross,
      netProfitBeforeTax: preTax,
      estimatedTax: tax,
      netProfitAfterTax: afterTax,
      grossMarginPct: gMarginPct,
      netMarginPct: nMarginPct,
      profitPerUnit,
    };
  });

  const bestOption = [...priceOptionComparisons].sort(
    (a, b) => b.netProfitAfterTax - a.netProfitAfterTax
  )[0];

  const mult = periodMeta.multiplier;

  const activeProj =
    workspace.projects?.find((p) => p.id === workspace.activeProjectId) ?? workspace.projects?.[0];
  const analyticsCurrency: SupportedCurrency =
    activeProj?.currency === 'USD'
      ? 'USD'
      : workspace.currency === 'USD'
        ? 'USD'
        : 'NGN';

  return {
    currency: analyticsCurrency,
    reportingPeriod: periodMeta.id,
    reportingPeriodLabel: periodMeta.label,
    periodMultiplier: mult,
    summary: {
      totalMonthlyRevenue: totalRevenue,
      totalMonthlyCogs: totalCogs,
      totalMonthlyOverhead,
      totalMonthlyExpenses,
      grossProfit,
      grossMarginPct,
      netProfitBeforeTax,
      estimatedTax,
      netProfitAfterTax,
      netMarginPct,
      totalUnitsSold,
      periodRevenue: totalRevenue * mult,
      periodExpenses: totalMonthlyExpenses * mult,
      periodGrossProfit: grossProfit * mult,
      periodNetProfitAfterTax: netProfitAfterTax * mult,
    },
    productPerformance,
    topProfitProduct: sortedByProfit[0]?.name ?? null,
    lowestMarginProduct: sortedByMargin[0]?.name ?? null,
    scenarioComparisons: [baselineScenario, ...extraScenarios],
    priceOptionComparisons,
    bestPriceOption: bestOption?.label ?? null,
  };
}
