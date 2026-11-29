import { useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { PLANS, isValidBillingEmail, type PlanId } from '../utils/plans';
import type { PaystackSubscriptionRecord } from '../utils/paystackClient';
import { ThemeToggle } from './ThemeToggle';

interface PlansViewProps {
  currentPlan: PlanId;
  billingEmail: string;
  onBillingEmailChange: (email: string) => void;
  paystackConfigured: boolean;
  subscriptionRecord: PaystackSubscriptionRecord | null;
  submittingPlan: 'pro' | 'business' | null;
  checkoutError: string | null;
  onSelectPlan: (plan: PlanId, email: string) => void;
  onManagePaystackBilling: () => void;
  isManagingBilling: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function PlansView({
  currentPlan,
  billingEmail,
  onBillingEmailChange,
  paystackConfigured,
  subscriptionRecord,
  submittingPlan,
  checkoutError,
  onSelectPlan,
  onManagePaystackBilling,
  isManagingBilling,
  isDark,
  onToggleTheme,
}: PlansViewProps) {
  const [emailError, setEmailError] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const orderedPlans: PlanId[] = ['free', 'pro', 'business'];

  const handlePlanClick = (planId: PlanId) => {
    if (planId === 'free') {
      setEmailError(null);
      onSelectPlan('free', billingEmail.trim());
      return;
    }

    const trimmedEmail = billingEmail.trim();
    if (paystackConfigured && !isValidBillingEmail(trimmedEmail)) {
      setEmailError('Enter a valid billing email to continue to Paystack.');
      emailInputRef.current?.focus();
      return;
    }

    if (trimmedEmail && !isValidBillingEmail(trimmedEmail)) {
      setEmailError('Enter a valid email address or leave blank for preview.');
      emailInputRef.current?.focus();
      return;
    }

    setEmailError(null);
    onSelectPlan(planId, trimmedEmail);
  };

  return (
    <section className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Monthly Subscription Plans
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl">
            Free includes 5 calculations, Pro ($1/month) includes 100 calculations,
            and Business ($2/month) includes unlimited calculations.
          </p>
        </div>
        <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <label
            htmlFor="plans-billing-email"
            className="block text-xs font-semibold text-slate-900 dark:text-white"
          >
            Paystack billing email
          </label>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {paystackConfigured
              ? 'Used for Paystack monthly subscription checkout and receipts.'
              : 'Paystack integration ready · Preview mode active until server keys are connected.'}
          </p>
          {(emailError || checkoutError) && (
            <p className="text-xs text-rose-600 dark:text-rose-400 pt-0.5">
              {emailError || checkoutError}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <input
            ref={emailInputRef}
            id="plans-billing-email"
            type="email"
            value={billingEmail}
            onChange={(e) => {
              onBillingEmailChange(e.target.value);
              if (emailError) setEmailError(null);
            }}
            placeholder="you@example.com"
            className="w-full sm:w-64 px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          {paystackConfigured && subscriptionRecord?.subscriptionCode && (
            <button
              type="button"
              disabled={isManagingBilling}
              onClick={onManagePaystackBilling}
              className="px-3.5 py-2 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
            >
              {isManagingBilling ? 'Opening...' : 'Manage Billing'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {orderedPlans.map((planId) => {
          const plan = PLANS[planId];
          const isActive = currentPlan === planId;
          const isFeaturedPro = planId === 'pro';
          const isSubmittingThis = submittingPlan === planId;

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
            buttonLabel = `Active on ${plan.id === 'free' ? 'Free' : plan.id === 'pro' ? 'Pro' : 'Business'}`;
            buttonClass =
              'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default';
          } else if (planId === 'pro') {
            buttonLabel = isSubmittingThis ? 'Connecting...' : 'Subscribe ($1/mo)';
            buttonClass = 'bg-blue-600 hover:bg-blue-700 text-white';
          } else if (planId === 'business') {
            buttonLabel = isSubmittingThis ? 'Connecting...' : 'Subscribe ($2/mo)';
            buttonClass =
              'bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900';
          } else {
            buttonLabel = 'Switch to Free';
            buttonClass =
              'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white';
          }

          return (
            <div
              key={planId}
              className={`min-w-0 bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-6 border transition-colors ${cardBorderClass}`}
            >
              <div className="space-y-5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{plan.kicker}</span>
                    {isActive && (
                      <span className="font-medium text-slate-900 dark:text-white">
                        Active
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {plan.name}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {plan.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-baseline gap-1">
                  <span className="font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {plan.priceLabel}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    / month
                  </span>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isActive || submittingPlan !== null}
                onClick={() => handlePlanClick(planId)}
                className={`w-full px-4 py-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 ${buttonClass}`}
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
