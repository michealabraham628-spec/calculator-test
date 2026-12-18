import { useEffect, useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';
import type { AuthUser, RuntimePublicConfig } from '../utils/paystackClient';
import {
  getConfiguredPlanPriceLabel,
  type PaidPlanId,
  type PlanId,
  type SupportedCurrency,
} from '../utils/plans';
import { CurrencySwitcher } from './CurrencySwitcher';

interface UpgradeModalProps {
  isOpen: boolean;
  reason:
    | 'limit_reached'
    | 'history_limit_reached'
    | 'manual'
    | 'scientific_locked'
    | 'graphing_locked';
  currentPlan: PlanId;
  currency: SupportedCurrency;
  authUser: AuthUser | null;
  runtimeConfig: RuntimePublicConfig | null;
  isSubmitting: boolean;
  checkoutError: string | null;
  onCurrencyChange: (currency: SupportedCurrency) => void;
  onClose: () => void;
  onRequireAuth: (plan: PaidPlanId) => void;
  onConfirmPlan: (plan: PaidPlanId) => void;
}

export function UpgradeModal({
  isOpen,
  reason,
  currentPlan,
  currency,
  authUser,
  runtimeConfig,
  isSubmitting,
  checkoutError,
  onCurrencyChange,
  onClose,
  onRequireAuth,
  onConfirmPlan,
}: UpgradeModalProps) {
  const { t, fmt } = useI18n();
  const [selectedPlan, setSelectedPlan] = useState<PaidPlanId>(
    currentPlan === 'pro' ? 'business' : 'pro'
  );

  useEffect(() => {
    if (!isOpen) return;
    if (reason === 'history_limit_reached') {
      setSelectedPlan('pro');
      return;
    }
    setSelectedPlan(currentPlan === 'pro' ? 'business' : 'pro');
  }, [isOpen, currentPlan, reason]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const isLimitReached = reason === 'limit_reached';
  const isHistoryLimitReached = reason === 'history_limit_reached';
  const isScientificLocked = reason === 'scientific_locked';
  const isGraphingLocked = reason === 'graphing_locked';
  const proPrice = getConfiguredPlanPriceLabel('pro', currency, runtimeConfig?.plans);
  const bizPrice = getConfiguredPlanPriceLabel('business', currency, runtimeConfig?.plans);
  const paystackConfigured = Boolean(runtimeConfig?.configured);
  const selectedPlanCheck =
    runtimeConfig?.currencyVerification?.[currency]?.[selectedPlan] ?? null;
  const selectedPlanCodeMissing =
    paystackConfigured &&
    runtimeConfig &&
    !runtimeConfig.planCodesConfigured[currency][selectedPlan];
  const selectedPlanUnavailable = Boolean(
    paystackConfigured && (selectedPlanCodeMissing || selectedPlanCheck?.blocked)
  );
  const alternateCurrency: SupportedCurrency = currency === 'USD' ? 'NGN' : 'USD';
  const alternateCheck =
    runtimeConfig?.currencyVerification?.[alternateCurrency]?.[selectedPlan] ?? null;
  const alternatePlanReady = Boolean(
    runtimeConfig?.planCodesConfigured[alternateCurrency][selectedPlan] &&
      !alternateCheck?.blocked
  );

  const title = isHistoryLimitReached
    ? t.upgrade.titleHistory
    : isLimitReached
      ? t.upgrade.titleLimit
      : isGraphingLocked
        ? t.upgrade.titleGraph
        : isScientificLocked
          ? t.upgrade.titleScientific
          : t.upgrade.titleDefault;
  const subtitle = isHistoryLimitReached
    ? t.upgrade.subHistory
    : isLimitReached
      ? t.upgrade.subLimit
      : isGraphingLocked
        ? t.upgrade.subGraph
        : isScientificLocked
          ? t.upgrade.subScientific
          : fmt(t.upgrade.subDefault, { pro: proPrice, biz: bizPrice });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!authUser) {
      onRequireAuth(selectedPlan);
      return;
    }
    onConfirmPlan(selectedPlan);
  };

  const options: PaidPlanId[] = ['pro', 'business'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/70 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="upgrade-dialog-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              {title}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {subtitle}
            </p>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label={t.upgrade.close}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            {t.upgrade.currencyLabel}
          </span>
          <CurrencySwitcher currency={currency} onChange={onCurrencyChange} />
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2.5">
            {options.map((planId) => {
              const isSelected = selectedPlan === planId;
              return (
                <button
                  key={planId}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setSelectedPlan(planId)}
                  aria-pressed={isSelected}
                  className={`w-full text-start p-4 rounded-xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {t.plans[planId].name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span dir="ltr" className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {getConfiguredPlanPriceLabel(planId, currency, runtimeConfig?.plans)} / mo
                      </span>
                      {isSelected && (
                        <Check
                          className="w-4 h-4 text-blue-600 dark:text-blue-400"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {t.plans[planId].shortDesc}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs space-y-1">
            {authUser ? (
              <>
                <p className="font-medium text-slate-900 dark:text-white">
                  {fmt(t.upgrade.billingAccount, { email: authUser.email })}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {paystackConfigured
                    ? selectedPlanCheck?.providerVerified
                      ? `Verified with Paystack · ${currency} (${currency === 'NGN' ? '₦' : '$'}).`
                      : runtimeConfig?.mode === 'test'
                        ? t.plans.paystackTestMode
                        : t.plans.paystackLive
                    : t.plans.paystackNotConfigured}
                </p>
              </>
            ) : (
              <>
                <p className="font-medium text-slate-900 dark:text-white">
                  {t.upgrade.signInRequiredTitle}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.upgrade.signInRequiredDesc}
                </p>
              </>
            )}
          </div>

          {selectedPlanUnavailable && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              <span>
                {selectedPlanCheck?.reason ??
                  `${currency} payments are not enabled on this Paystack account yet. Switch to ${
                    alternateCurrency === 'NGN' ? 'NGN (₦)' : 'USD ($)'
                  } to proceed.`}
              </span>
              {alternatePlanReady && (
                <button
                  type="button"
                  onClick={() => onCurrencyChange(alternateCurrency)}
                  className="px-2.5 py-1 text-[11px] font-medium bg-amber-100 dark:bg-amber-900/50 hover:bg-amber-200 dark:hover:bg-amber-900 rounded-md whitespace-nowrap shrink-0"
                >
                  {fmt(t.upgrade.useCurrency, { currency: alternateCurrency })}
                </button>
              )}
            </div>
          )}

          {checkoutError && (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {checkoutError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
            >
              {t.upgrade.cancel}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || selectedPlanUnavailable}
              className="px-4 py-2.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
            >
              {!authUser
                ? t.upgrade.signInToSubscribe
                : isSubmitting
                  ? t.upgrade.connecting
                  : selectedPlan === 'pro'
                    ? fmt(t.upgrade.startPro, { price: proPrice })
                    : fmt(t.upgrade.startBusiness, { price: bizPrice })}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
