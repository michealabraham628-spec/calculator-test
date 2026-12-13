import { Check } from 'lucide-react';
import type {
  AuthUser,
  PaystackSubscriptionRecord,
  RuntimePublicConfig,
} from '../utils/paystackClient';
import {
  PLANS,
  type PaidPlanId,
  type PlanId,
  type SupportedCurrency,
} from '../utils/plans';
import { CurrencySwitcher } from './CurrencySwitcher';
import { ThemeToggle } from './ThemeToggle';

interface PlansViewProps {
  currentPlan: PlanId;
  currency: SupportedCurrency;
  detectedCountry: string | null;
  authUser: AuthUser | null;
  runtimeConfig: RuntimePublicConfig | null;
  subscriptionRecord: PaystackSubscriptionRecord | null;
  submittingPlan: PaidPlanId | null;
  checkoutError: string | null;
  onCurrencyChange: (currency: SupportedCurrency) => void;
  onSelectPlan: (plan: PlanId) => void;
  onOpenAuth: () => void;
  onManagePaystackBilling: () => void;
  isManagingBilling: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function PlansView({
  currentPlan,
  currency,
  detectedCountry,
  authUser,
  runtimeConfig,
  subscriptionRecord,
  submittingPlan,
  checkoutError,
  onCurrencyChange,
  onSelectPlan,
  onOpenAuth,
  onManagePaystackBilling,
  isManagingBilling,
  isDark,
  onToggleTheme,
}: PlansViewProps) {
  const orderedPlans: PlanId[] = ['free', 'pro', 'business'];
  const paystackConfigured = Boolean(runtimeConfig?.configured);
  const paystackMode = runtimeConfig?.mode ?? 'unconfigured';
  const freePrice = PLANS.free.prices[currency].label;
  const proPrice = PLANS.pro.prices[currency].label;
  const bizPrice = PLANS.business.prices[currency].label;

  const isPlanCodeReady = (planId: PaidPlanId): boolean => {
    if (!runtimeConfig) return false;
    return runtimeConfig.planCodesConfigured[currency][planId];
  };

  return (
    <section className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Monthly Subscription Plans
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Compare Free ({freePrice}/month), Pro ({proPrice}/month), and Business ({bizPrice}/month).
            Monthly billing only in NGN (₦) or USD ($).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <CurrencySwitcher currency={currency} onChange={onCurrencyChange} />
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-semibold text-slate-900 dark:text-white">
            {authUser ? `Signed in as ${authUser.email}` : 'Sign in required for paid plans'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {detectedCountry === 'NG'
              ? 'Nigeria detected · Default currency NGN (₦)'
              : detectedCountry === 'US'
                ? 'United States detected · Default currency USD ($)'
                : `Billing currency: ${currency}`}
            {paystackConfigured
              ? paystackMode === 'test'
                ? ' · Paystack Test Mode'
                : ' · Paystack Live'
              : ' · Paystack keys not yet configured on server'}
          </p>
          {checkoutError && (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400 pt-0.5">
              {checkoutError}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!authUser ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3.5 py-2 text-xs font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 rounded-lg whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Sign In or Register
            </button>
          ) : (
            paystackConfigured &&
            subscriptionRecord?.subscriptionCode && (
              <button
                type="button"
                disabled={isManagingBilling}
                onClick={onManagePaystackBilling}
                className="px-3.5 py-2 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white rounded-lg whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
              >
                {isManagingBilling ? 'Opening...' : 'Manage Billing'}
              </button>
            )
          )}
        </div>
      </div>

      {paystackConfigured && (!isPlanCodeReady('pro') || !isPlanCodeReady('business')) && (
        <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 rounded-xl px-4 py-3 text-xs text-amber-800 dark:text-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            {currency} recurring Paystack plan codes are not configured yet. Switch to{' '}
            {currency === 'USD' ? 'NGN (₦)' : 'USD ($)'} to subscribe in Test Mode, or add
            the {currency} plan codes in environment secrets.
          </span>
          {currency === 'USD' && runtimeConfig?.planCodesConfigured.NGN.pro && (
            <button
              type="button"
              onClick={() => onCurrencyChange('NGN')}
              className="px-3 py-1.5 text-xs font-medium bg-amber-100 dark:bg-amber-900/50 hover:bg-amber-200 dark:hover:bg-amber-900 rounded-lg whitespace-nowrap shrink-0"
            >
              Switch to NGN (₦)
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {orderedPlans.map((planId) => {
          const plan = PLANS[planId];
          const isActive = currentPlan === planId;
          const isFeaturedPro = planId === 'pro';
          const isSubmittingThis = submittingPlan === planId;
          const priceLabel = plan.prices[currency].label;
          const planMissingCode =
            planId !== 'free' && paystackConfigured && !isPlanCodeReady(planId);
          const featureItems = plan.featureItems(currency, priceLabel);

          const cardBorderClass = isActive
            ? isFeaturedPro
              ? 'border-blue-600'
              : 'border-slate-900 dark:border-white'
            : isFeaturedPro
              ? 'border-blue-600'
              : 'border-slate-200 dark:border-slate-800';

          let buttonLabel = '';
          let buttonClass = '';
          if (isActive) {
            buttonLabel = `Active on ${plan.name}`;
            buttonClass =
              'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default';
          } else if (planId === 'pro') {
            buttonLabel = isSubmittingThis
              ? 'Connecting...'
              : planMissingCode
                ? `${currency} Plan Unavailable`
                : `Subscribe to Pro (${priceLabel}/mo)`;
            buttonClass = 'bg-blue-600 hover:bg-blue-700 text-white';
          } else if (planId === 'business') {
            buttonLabel = isSubmittingThis
              ? 'Connecting...'
              : planMissingCode
                ? `${currency} Plan Unavailable`
                : `Subscribe to Business (${priceLabel}/mo)`;
            buttonClass =
              'bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900';
          } else {
            buttonLabel = 'Current Free Tier';
            buttonClass =
              'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default';
          }

          const isButtonDisabled =
            isActive ||
            planId === 'free' ||
            submittingPlan !== null ||
            planMissingCode;

          return (
            <div
              key={planId}
              className={`min-w-0 bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-6 border ${cardBorderClass}`}
            >
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{plan.kicker}</span>
                    {isActive ? (
                      <span className="font-semibold text-slate-900 dark:text-white">
                        Active
                      </span>
                    ) : (
                      isFeaturedPro && (
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          Recommended
                        </span>
                      )
                    )}
                  </div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {plan.name}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {plan.descriptionByCurrency[currency]}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-baseline gap-1">
                  <span className="font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {priceLabel}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    / month
                  </span>
                </div>

                <ul className="space-y-3 text-xs text-slate-700 dark:text-slate-300">
                  {featureItems.map((item) => (
                    <li key={item.label} className="space-y-1.5">
                      <div className="flex items-start gap-2.5">
                        <Check
                          className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span
                          className={
                            item.subItems
                              ? 'font-semibold text-slate-900 dark:text-white'
                              : undefined
                          }
                        >
                          {item.label}
                        </span>
                      </div>
                      {item.subItems && item.subItems.length > 0 && (
                        <ul className="pl-6 space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                          {item.subItems.map((sub) => (
                            <li key={sub} className="flex items-start gap-2">
                              <span
                                aria-hidden="true"
                                className="mt-1.5 w-1 h-1 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0"
                              />
                              <span>{sub}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isButtonDisabled}
                onClick={() => onSelectPlan(planId)}
                className={`w-full px-4 py-2.5 text-xs font-medium rounded-lg whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 ${buttonClass}`}
              >
                {buttonLabel}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
