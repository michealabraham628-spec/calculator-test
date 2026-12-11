import { useEffect, useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import type { AuthUser, RuntimePublicConfig } from '../utils/paystackClient';
import {
  PLANS,
  type PaidPlanId,
  type PlanId,
  type SupportedCurrency,
} from '../utils/plans';
import { CurrencySwitcher } from './CurrencySwitcher';

interface UpgradeModalProps {
  isOpen: boolean;
  reason: 'limit_reached' | 'manual' | 'scientific_locked' | 'graphing_locked';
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
  const [selectedPlan, setSelectedPlan] = useState<PaidPlanId>(
    currentPlan === 'pro' ? 'business' : 'pro'
  );

  useEffect(() => {
    if (!isOpen) return;
    setSelectedPlan(currentPlan === 'pro' ? 'business' : 'pro');
  }, [isOpen, currentPlan]);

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
  const isScientificLocked = reason === 'scientific_locked';
  const isGraphingLocked = reason === 'graphing_locked';
  const proPrice = PLANS.pro.prices[currency].label;
  const bizPrice = PLANS.business.prices[currency].label;
  const paystackConfigured = Boolean(runtimeConfig?.configured);
  const selectedPlanCodeMissing =
    paystackConfigured &&
    runtimeConfig &&
    !runtimeConfig.planCodesConfigured[currency][selectedPlan];

  const title = isLimitReached
    ? currentPlan === 'pro'
      ? 'Monthly calculation limit reached'
      : 'Free calculation limit reached'
    : isGraphingLocked
      ? 'Unlock Live Function Graphing'
      : isScientificLocked
        ? 'Unlock Scientific Calculator'
        : 'Choose a monthly plan';
  const subtitle = isLimitReached
    ? currentPlan === 'pro'
      ? 'You have used all 100 Pro calculations for this month.'
      : 'You have used all 5 free calculations.'
    : isGraphingLocked
      ? 'Visualize math functions alongside the scientific calculator on Pro and Business plans.'
      : isScientificLocked
        ? 'Scientific functions (sin, cos, tan, log, ln, exponents) are available on Pro and Business plans.'
        : `Select Pro (${proPrice}/mo) or Business (${bizPrice}/mo).`;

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
            aria-label="Close"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Currency
          </span>
          <CurrencySwitcher currency={currency} onChange={onCurrencyChange} />
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2.5">
            {options.map((planId) => {
              const plan = PLANS[planId];
              const isSelected = selectedPlan === planId;
              return (
                <button
                  key={planId}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setSelectedPlan(planId)}
                  aria-pressed={isSelected}
                  className={`w-full text-left p-4 rounded-xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {plan.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {plan.prices[currency].label} / mo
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
                    {plan.shortDescription}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs space-y-1">
            {authUser ? (
              <>
                <p className="font-medium text-slate-900 dark:text-white">
                  Billing account: {authUser.email}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {paystackConfigured
                    ? runtimeConfig?.mode === 'test'
                      ? 'Paystack Test Mode · Verified server-side before activating.'
                      : 'Recurring monthly billing via Paystack.'
                    : 'Paystack server keys are not configured yet.'}
                </p>
              </>
            ) : (
              <>
                <p className="font-medium text-slate-900 dark:text-white">
                  Sign in required before checkout
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Create or sign in to your Numera account so your subscription and usage
                  stay synced.
                </p>
              </>
            )}
          </div>

          {selectedPlanCodeMissing && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              {currency} recurring plan code is not configured yet. Switch to{' '}
              {currency === 'USD' ? 'NGN (₦)' : 'USD ($)'} to proceed.
            </p>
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
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || Boolean(selectedPlanCodeMissing)}
              className="px-4 py-2.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
            >
              {!authUser
                ? 'Sign In to Subscribe'
                : isSubmitting
                  ? 'Connecting to Paystack...'
                  : selectedPlan === 'pro'
                    ? `Start Pro (${proPrice}/mo)`
                    : `Start Business (${bizPrice}/mo)`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
