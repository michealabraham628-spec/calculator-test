import { Check } from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';
import type {
  AuthUser,
  PaystackSubscriptionRecord,
  RuntimePublicConfig,
} from '../utils/paystackClient';
import {
  PLANS,
  getConfiguredPlanPriceLabel,
  getDisplaySubscriptionInfo,
  type DisplaySubscriptionInfo,
  type PaidPlanId,
  type PlanId,
  type SupportedCurrency,
} from '../utils/plans';
import { CurrencySwitcher } from './CurrencySwitcher';
import { ExpiredSubscriptionBanner } from './ExpiredSubscriptionBanner';
import { ThemeToggle } from './ThemeToggle';

interface PlansViewProps {
  currentPlan: PlanId;
  subscriptionInfo?: DisplaySubscriptionInfo;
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
  subscriptionInfo,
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
  const { t, fmt } = useI18n();
  const orderedPlans: PlanId[] = ['free', 'pro', 'business'];
  const subInfo =
    subscriptionInfo ??
    getDisplaySubscriptionInfo(subscriptionRecord, currentPlan);
  const isPaidExpired = Boolean(subInfo.isPaidExpired && subInfo.expiredPlan);
  const paystackConfigured = Boolean(runtimeConfig?.configured);
  const paystackMode = runtimeConfig?.mode ?? 'unconfigured';
  const freePrice = getConfiguredPlanPriceLabel('free', currency, runtimeConfig?.plans);
  const proPrice = getConfiguredPlanPriceLabel('pro', currency, runtimeConfig?.plans);
  const bizPrice = getConfiguredPlanPriceLabel('business', currency, runtimeConfig?.plans);
  const currencyVerification = runtimeConfig?.currencyVerification?.[currency];
  const alternateCurrency: SupportedCurrency = currency === 'USD' ? 'NGN' : 'USD';
  const alternateSymbol = alternateCurrency === 'NGN' ? '₦' : '$';
  const alternateVerification = runtimeConfig?.currencyVerification?.[alternateCurrency];
  const alternateHasCode = Boolean(
    runtimeConfig?.planCodesConfigured[alternateCurrency].pro ||
      runtimeConfig?.planCodesConfigured[alternateCurrency].business
  );

  const getPlanVerification = (planId: PaidPlanId) =>
    currencyVerification?.[planId] ?? null;

  const isPlanCodeReady = (planId: PaidPlanId): boolean => {
    if (!runtimeConfig) return false;
    return runtimeConfig.planCodesConfigured[currency][planId];
  };

  const isPlanBlocked = (planId: PaidPlanId): boolean => {
    if (!paystackConfigured) return false;
    if (!isPlanCodeReady(planId)) return true;
    const planCheck = getPlanVerification(planId);
    return Boolean(planCheck?.blocked);
  };

  const hasUnverifiedPlan = Boolean(
    currencyVerification &&
      (currencyVerification.pro.status === 'unverified' ||
        currencyVerification.business.status === 'unverified')
  );

  const showCurrencyBanner =
    !paystackConfigured ||
    !isPlanCodeReady('pro') ||
    !isPlanCodeReady('business') ||
    isPlanBlocked('pro') ||
    isPlanBlocked('business') ||
    Boolean(currencyVerification && !currencyVerification.providerVerified);

  const currencyBannerTone =
    paystackConfigured &&
    isPlanCodeReady('pro') &&
    isPlanCodeReady('business') &&
    !isPlanBlocked('pro') &&
    !isPlanBlocked('business') &&
    hasUnverifiedPlan
      ? 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
      : 'border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300';

  const currencyBannerText = !paystackConfigured
    ? `${currency} (${currency === 'NGN' ? '₦' : '$'}) monthly checkout cannot be verified yet because Paystack keys are not configured on the server.`
    : currencyVerification?.summary
      ? currencyVerification.summary
      : !isPlanCodeReady('pro') || !isPlanCodeReady('business')
        ? `${currency} recurring payments are not available for this Paystack account yet. Switch to ${alternateCurrency} (${alternateSymbol}) to subscribe monthly.`
        : `${currency} plan verification status is pending live confirmation from Paystack.`;

  return (
    <section className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.plans.monthlyTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            {fmt(t.plans.monthlySubtitle, { free: freePrice, pro: proPrice, biz: bizPrice })}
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
            {authUser ? fmt(t.nav.signedInAs, { email: authUser.email }) : t.plans.signInRequiredForPaid}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {detectedCountry === 'NG'
              ? 'Nigeria detected · Default currency NGN (₦)'
              : detectedCountry === 'US'
                ? 'United States detected · Default currency USD ($)'
                : fmt(t.plans.billingCurrencyLabel, {
                    currency,
                    symbol: currency === 'NGN' ? '₦' : '$',
                  })}
            {paystackConfigured
              ? paystackMode === 'test'
                ? ` · ${t.plans.paystackTestMode}`
                : ` · ${t.plans.paystackLive}`
              : ` · ${t.plans.paystackNotConfigured}`}
            {paystackConfigured && currencyVerification?.providerVerified && (
              <span>{` · Verified with Paystack · ${currency} (${currency === 'NGN' ? '₦' : '$'})`}</span>
            )}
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
              {t.plans.signInOrRegister}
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
                {isManagingBilling ? t.plans.openingBilling : t.plans.manageBilling}
              </button>
            )
          )}
        </div>
      </div>

      {showCurrencyBanner && (
        <div
          className={`bg-white dark:bg-slate-900 border rounded-xl px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${currencyBannerTone}`}
        >
          <span>{currencyBannerText}</span>
          {paystackConfigured &&
            alternateHasCode &&
            (alternateVerification ? alternateVerification.checkoutReady : true) && (
              <button
                type="button"
                onClick={() => onCurrencyChange(alternateCurrency)}
                className="px-3 py-1.5 text-xs font-medium bg-amber-100 dark:bg-amber-900/50 hover:bg-amber-200 dark:hover:bg-amber-900 rounded-lg whitespace-nowrap shrink-0 text-amber-900 dark:text-amber-200"
              >
                Switch to {alternateCurrency} ({alternateSymbol})
              </button>
            )}
        </div>
      )}

      {authUser && isPaidExpired && subInfo.expiredPlan && (
        <ExpiredSubscriptionBanner
          expiredPlan={subInfo.expiredPlan}
          expiredAt={subInfo.expiredAt}
          statusLabelOverride={
            subInfo.status === 'cancelled'
              ? t.dashboard.cancelled
              : t.dashboard.expired
          }
          isRenewing={submittingPlan === subInfo.expiredPlan}
          onRenew={(planId) => onSelectPlan(planId)}
          onChooseAnotherPlan={() => {
            const el = document.getElementById('numera-plan-cards');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />
      )}

      <div id="numera-plan-cards" className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {orderedPlans.map((planId) => {
          const plan = PLANS[planId];
          const isActive = !isPaidExpired && currentPlan === planId;
          const isExpiredThis =
            Boolean(authUser) && isPaidExpired && subInfo.expiredPlan === planId;
          const isFeaturedPro = planId === 'pro';
          const isSubmittingThis = submittingPlan === planId;
          const priceLabel = getConfiguredPlanPriceLabel(planId, currency, runtimeConfig?.plans);
          const planUnavailable = planId !== 'free' && isPlanBlocked(planId);
          const planVerification = planId !== 'free' ? getPlanVerification(planId) : null;
          const featureItems = plan.featureItems(currency, priceLabel);

          const cardBorderClass = isExpiredThis
            ? 'border-amber-400 dark:border-amber-700'
            : isActive
              ? isFeaturedPro
                ? 'border-blue-600'
                : 'border-slate-900 dark:border-white'
              : isFeaturedPro
                ? 'border-blue-600'
                : 'border-slate-200 dark:border-slate-800';

          let buttonLabel = '';
          let buttonClass = '';
          if (isActive) {
            buttonLabel = `${t.plans.active} · ${t.plans[planId].name}`;
            buttonClass =
              'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default';
          } else if (planId === 'pro') {
            buttonLabel = isSubmittingThis
              ? t.plans.connecting
              : planUnavailable
                ? fmt(t.plans.planUnavailable, { currency })
                : isExpiredThis
                  ? `${fmt(t.dashboard.renewPlanCta, { plan: t.plans.pro.name })} (${priceLabel}/mo)`
                  : fmt(t.plans.subscribeToPro, { price: priceLabel });
            buttonClass = 'bg-blue-600 hover:bg-blue-700 text-white';
          } else if (planId === 'business') {
            buttonLabel = isSubmittingThis
              ? t.plans.connecting
              : planUnavailable
                ? fmt(t.plans.planUnavailable, { currency })
                : isExpiredThis
                  ? `${fmt(t.dashboard.renewPlanCta, { plan: t.plans.business.name })} (${priceLabel}/mo)`
                  : fmt(t.plans.subscribeToBusiness, { price: priceLabel });
            buttonClass = isExpiredThis
              ? 'bg-blue-600 hover:bg-blue-700 text-white'
              : 'bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900';
          } else {
            buttonLabel = isPaidExpired ? t.plans.free.name : t.plans.currentFreeTier;
            buttonClass =
              'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default';
          }

          const isButtonDisabled =
            isActive ||
            planId === 'free' ||
            submittingPlan !== null ||
            planUnavailable;

          return (
            <div
              key={planId}
              className={`min-w-0 bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-6 border text-start ${cardBorderClass}`}
            >
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{t.plans[planId].kicker}</span>
                    {isExpiredThis ? (
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        {t.dashboard.expired}
                      </span>
                    ) : isActive ? (
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {t.plans.active}
                      </span>
                    ) : (
                      isFeaturedPro && (
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {t.plans.recommended}
                        </span>
                      )
                    )}
                  </div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {t.plans[planId].name}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {t.plans[planId].desc}
                  </p>
                  {paystackConfigured && planId !== 'free' && planVerification?.blocked && planVerification.reason && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 leading-snug pt-0.5">
                      {planVerification.reason}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-baseline gap-1">
                  <span dir="ltr" className="font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {priceLabel}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {t.plans.perMonth}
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
