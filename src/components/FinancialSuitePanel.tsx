import { useEffect, useState, type FormEvent } from 'react';
import {
  Calculator,
  CheckCircle2,
  FileDown,
  Lock,
  Sparkles,
} from 'lucide-react';
import {
  FINANCIAL_TOOL_META,
  type FinancialToolId,
  type ToolEvaluationResult,
} from '../utils/financialTools';
import {
  evaluateFinancialToolOnServer,
  type AuthUser,
  type CloudCalculationItem,
} from '../utils/paystackClient';
import { PLANS, type PlanId, type SupportedCurrency } from '../utils/plans';
import { downloadToolPdfReport } from '../utils/reportExport';

interface FinancialSuitePanelProps {
  plan: PlanId;
  currency: SupportedCurrency;
  authUser: AuthUser | null;
  initialToolId?: FinancialToolId;
  onRequestUpgrade: () => void;
  onOpenAuth: () => void;
  onSavedCalculation?: (record: CloudCalculationItem) => void;
}

interface FieldSpec {
  key: string;
  label: string;
  defaultValue: string;
  unit?: 'currency' | 'percent' | 'years' | 'months' | 'units';
  options?: Array<{ value: string; label: string }>;
}

const TOOL_FIELDS: Record<FinancialToolId, FieldSpec[]> = {
  compound_interest: [
    { key: 'principal', label: 'Initial Principal', defaultValue: '100000', unit: 'currency' },
    { key: 'monthlyContribution', label: 'Monthly Deposit', defaultValue: '5000', unit: 'currency' },
    { key: 'annualRate', label: 'Annual Interest Rate', defaultValue: '12', unit: 'percent' },
    { key: 'years', label: 'Time Period', defaultValue: '5', unit: 'years' },
    {
      key: 'compounding',
      label: 'Compounding Frequency',
      defaultValue: 'monthly',
      options: [
        { value: 'monthly', label: 'Monthly (12/yr)' },
        { value: 'quarterly', label: 'Quarterly (4/yr)' },
        { value: 'semiannually', label: 'Semi-annually (2/yr)' },
        { value: 'annually', label: 'Annually (1/yr)' },
        { value: 'daily', label: 'Daily (365/yr)' },
      ],
    },
  ],
  investment_return: [
    { key: 'initialInvestment', label: 'Initial Investment', defaultValue: '250000', unit: 'currency' },
    { key: 'monthlyContribution', label: 'Monthly Addition', defaultValue: '15000', unit: 'currency' },
    { key: 'annualReturnPct', label: 'Expected Annual Return', defaultValue: '14', unit: 'percent' },
    { key: 'years', label: 'Investment Duration', defaultValue: '5', unit: 'years' },
    { key: 'inflationPct', label: 'Expected Inflation', defaultValue: '3', unit: 'percent' },
  ],
  advanced_loan: [
    { key: 'loanAmount', label: 'Loan Principal', defaultValue: '1000000', unit: 'currency' },
    { key: 'annualRate', label: 'Annual Interest Rate', defaultValue: '18', unit: 'percent' },
    { key: 'termMonths', label: 'Loan Term', defaultValue: '24', unit: 'months' },
    { key: 'extraMonthly', label: 'Extra Monthly Payment', defaultValue: '10000', unit: 'currency' },
  ],
  savings_goal: [
    { key: 'targetAmount', label: 'Target Savings Goal', defaultValue: '500000', unit: 'currency' },
    { key: 'currentSavings', label: 'Current Savings', defaultValue: '50000', unit: 'currency' },
    { key: 'months', label: 'Target Timeframe', defaultValue: '12', unit: 'months' },
    { key: 'annualRate', label: 'Annual Interest Rate', defaultValue: '8', unit: 'percent' },
  ],
  profit_margin: [
    { key: 'sellingPrice', label: 'Revenue / Selling Price', defaultValue: '6000', unit: 'currency' },
    { key: 'costPrice', label: 'Cost of Goods / Cost Price', defaultValue: '4000', unit: 'currency' },
    { key: 'operatingExpenses', label: 'Operating Expenses (Optional)', defaultValue: '0', unit: 'currency' },
  ],
  markup: [
    { key: 'costPrice', label: 'Cost Price', defaultValue: '4000', unit: 'currency' },
    { key: 'markupPct', label: 'Markup Percentage', defaultValue: '50', unit: 'percent' },
  ],
  profit_margin_markup: [
    { key: 'costPrice', label: 'Cost Price', defaultValue: '4000', unit: 'currency' },
    { key: 'sellingPrice', label: 'Selling Price', defaultValue: '6000', unit: 'currency' },
  ],
  break_even: [
    { key: 'fixedCosts', label: 'Total Fixed Costs', defaultValue: '150000', unit: 'currency' },
    { key: 'variableCostPerUnit', label: 'Variable Cost / Unit', defaultValue: '2500', unit: 'currency' },
    { key: 'sellingPricePerUnit', label: 'Selling Price / Unit', defaultValue: '5000', unit: 'currency' },
  ],
};

function buildDefaults(toolId: FinancialToolId): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of TOOL_FIELDS[toolId]) {
    out[field.key] = field.defaultValue;
  }
  return out;
}

function normalizeFinancialToolId(id?: FinancialToolId): FinancialToolId {
  if (!id) return 'compound_interest';
  return id === 'profit_margin_markup' ? 'profit_margin' : id;
}

export function FinancialSuitePanel({
  plan,
  currency,
  authUser,
  initialToolId,
  onRequestUpgrade,
  onOpenAuth,
  onSavedCalculation,
}: FinancialSuitePanelProps) {
  const [activeTool, setActiveTool] = useState<FinancialToolId>(() =>
    normalizeFinancialToolId(initialToolId)
  );
  const [inputsByTool, setInputsByTool] = useState<
    Record<FinancialToolId, Record<string, string>>
  >(() => ({
    compound_interest: buildDefaults('compound_interest'),
    investment_return: buildDefaults('investment_return'),
    advanced_loan: buildDefaults('advanced_loan'),
    savings_goal: buildDefaults('savings_goal'),
    profit_margin: buildDefaults('profit_margin'),
    markup: buildDefaults('markup'),
    profit_margin_markup: buildDefaults('profit_margin_markup'),
    break_even: buildDefaults('break_even'),
  }));
  const [saveToHistory, setSaveToHistory] = useState(true);
  const [calcCurrency, setCalcCurrency] = useState<SupportedCurrency>(currency);
  const [isCalculating, setIsCalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Extract<ToolEvaluationResult, { ok: true }> | null>(
    null
  );

  useEffect(() => {
    setCalcCurrency(currency);
    setResult(null);
    setError(null);
  }, [currency]);

  useEffect(() => {
    if (initialToolId) {
      setActiveTool(normalizeFinancialToolId(initialToolId));
      setResult(null);
      setError(null);
    }
  }, [initialToolId]);

  const canAccess = plan === 'pro' || plan === 'business';
  const currentMeta =
    FINANCIAL_TOOL_META.find((m) => m.id === activeTool) ?? FINANCIAL_TOOL_META[0];
  const fields = TOOL_FIELDS[activeTool];
  const activeInputs = inputsByTool[activeTool];
  const currencySymbol = calcCurrency === 'NGN' ? '₦' : '$';

  const handleFieldChange = (key: string, value: string) => {
    setInputsByTool((prev) => ({
      ...prev,
      [activeTool]: {
        ...prev[activeTool],
        [key]: value,
      },
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!authUser) {
      onOpenAuth();
      return;
    }
    if (!canAccess) {
      onRequestUpgrade();
      return;
    }

    setError(null);
    setIsCalculating(true);
    try {
      const payload = await evaluateFinancialToolOnServer({
        toolId: activeTool,
        inputs: activeInputs,
        currency: calcCurrency,
        saveToHistory,
      });
      setResult(payload);
      if (payload.savedCalculation && onSavedCalculation) {
        onSavedCalculation(payload.savedCalculation);
      }
    } catch (err) {
      const apiErr = err as Error & { upgradeRequired?: boolean };
      if (apiErr.upgradeRequired) {
        onRequestUpgrade();
      }
      setError(apiErr.message || 'Unable to evaluate financial calculation.');
    } finally {
      setIsCalculating(false);
    }
  };

  return (
    <section
      data-testid="financial-suite-panel"
      className="space-y-5 min-w-0"
    >
      {/* Tool Selector Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Pro Financial Calculators
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Select a financial calculator to run verified server-side projections, detailed formula breakdowns, and PDF reports.
            </p>
          </div>
          {!canAccess && (
            <button
              type="button"
              onClick={onRequestUpgrade}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap shrink-0"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unlock with Pro</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {FINANCIAL_TOOL_META.map((tool) => {
            const isSelected = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setActiveTool(tool.id);
                  setError(null);
                  setResult(null);
                }}
                className={`text-left px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isSelected
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-blue-500/50'
                }`}
              >
                <span className="block truncate font-semibold">{tool.shortTitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split View: Inputs + Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 min-w-0"
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {currentMeta.title}
              </h3>
              {!canAccess && (
                <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                  Pro &amp; Business
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {currentMeta.description}
            </p>
          </div>

          <div className="space-y-1.5 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="fin-calc-currency"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Calculation Currency
              </label>
              <select
                id="fin-calc-currency"
                value={calcCurrency}
                onChange={(e) => {
                  const next = e.target.value === 'USD' ? 'USD' : 'NGN';
                  setCalcCurrency(next);
                  setResult(null);
                  setError(null);
                }}
                className="h-8 px-2.5 text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="NGN">NGN (₦)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              No automatic NGN ↔ USD conversion.
            </p>
          </div>

          <div className="space-y-3">
            {fields.map((field) => {
              const inputId = `fin-${activeTool}-${field.key}`;
              const unitSuffix =
                field.unit === 'percent'
                  ? '%'
                  : field.unit === 'years'
                    ? 'yrs'
                    : field.unit === 'months'
                      ? 'mos'
                      : null;

              return (
                <div key={field.key} className="space-y-1">
                  <label
                    htmlFor={inputId}
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {field.label}
                  </label>
                  {field.options ? (
                    <select
                      id={inputId}
                      value={activeInputs[field.key] ?? field.defaultValue}
                      onChange={(e) => handleFieldChange(field.key, e.target.value)}
                      className="w-full h-10 px-3 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      {field.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="relative flex items-center">
                      {field.unit === 'currency' && (
                        <span className="absolute left-3 text-xs font-mono text-slate-500 dark:text-slate-400">
                          {currencySymbol}
                        </span>
                      )}
                      <input
                        id={inputId}
                        type="number"
                        step="any"
                        value={activeInputs[field.key] ?? field.defaultValue}
                        onChange={(e) => handleFieldChange(field.key, e.target.value)}
                        className={`w-full h-10 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                          field.unit === 'currency' ? 'pl-7 pr-3' : unitSuffix ? 'pl-3 pr-10' : 'px-3'
                        }`}
                      />
                      {unitSuffix && (
                        <span className="absolute right-3 text-xs font-mono text-slate-400">
                          {unitSuffix}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {canAccess && (
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={saveToHistory}
                onChange={(e) => setSaveToHistory(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Save summary result to unlimited cloud history</span>
            </label>
          )}

          {error && (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isCalculating}
            className="w-full h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
          >
            {!authUser ? (
              <span>Sign In to Calculate</span>
            ) : !canAccess ? (
              <>
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Upgrade to Pro to Calculate</span>
              </>
            ) : (
              <>
                <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isCalculating ? 'Calculating...' : `Calculate ${currentMeta.shortTitle}`}</span>
              </>
            )}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5 min-w-0">
          {!canAccess ? (
            <div className="py-10 text-center space-y-3 max-w-md mx-auto">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              </div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                Pro Financial Suite &amp; PDF Reports
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Upgrade to Pro ({PLANS.pro.prices[currency].label}/month) or Business ({PLANS.business.prices[currency].label}/month) to evaluate all 7 advanced financial calculators, inspect input-by-input formula breakdowns, and download formatted PDF calculation reports.
              </p>
              <button
                type="button"
                onClick={onRequestUpgrade}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
              >
                Choose Pro Plan
              </button>
            </div>
          ) : !result ? (
            <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg space-y-1.5 px-4">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Ready to compute {currentMeta.title}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adjust the inputs on the left and click Calculate to view metrics, formula explanations, and export your PDF report.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Verified Calculation</span>
                    <span className="ml-1 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      · {result.currency} ({result.currency === 'NGN' ? '₦' : '$'})
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">
                    {result.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {result.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    downloadToolPdfReport({
                      result,
                      accountEmail: authUser?.email,
                      planName: PLANS[plan].name,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download PDF Report</span>
                </button>
              </div>

              {result.warning && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                  {result.warning}
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Final Result &amp; Key Metrics
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {result.metrics.map((metric) => (
                    <div
                      key={metric.label}
                      className={`rounded-xl border p-3.5 ${
                        metric.highlight
                          ? 'border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50'
                      }`}
                    >
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {metric.label}
                      </p>
                      <p className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                        {metric.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {result.enteredValues.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Input Values
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {result.enteredValues.map((item) => (
                      <div
                        key={item.label}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 px-3 py-2"
                      >
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.label}
                        </p>
                        <p className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                          {item.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.breakdown.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Calculation Breakdown
                  </p>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {result.breakdown.map((row) => (
                      <div
                        key={row.label}
                        className="py-2 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <span className="text-slate-700 dark:text-slate-300">
                            {row.label}
                          </span>
                          {row.note && (
                            <span className="ml-2 text-[11px] text-slate-500 dark:text-slate-400">
                              · {row.note}
                            </span>
                          )}
                        </div>
                        <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white shrink-0">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Formula Used &amp; Explanation
                </p>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 font-mono text-xs text-blue-700 dark:text-blue-400 overflow-x-auto">
                  {result.formula}
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {result.explanationSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
