import { AlertTriangle } from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';
import type { PaidPlanId } from '../utils/plans';

interface ExpiredSubscriptionBannerProps {
  expiredPlan: PaidPlanId;
  expiredAt: string | null;
  statusLabelOverride?: string;
  onRenew: (planId: PaidPlanId) => void;
  onChooseAnotherPlan: () => void;
  isRenewing?: boolean;
  compact?: boolean;
}

function formatExpirationDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function ExpiredSubscriptionBanner({
  expiredPlan,
  expiredAt,
  statusLabelOverride,
  onRenew,
  onChooseAnotherPlan,
  isRenewing = false,
  compact = false,
}: ExpiredSubscriptionBannerProps) {
  const { t, fmt } = useI18n();
  const planName = t.plans[expiredPlan].name;
  const noticeMessage =
    expiredPlan === 'business'
      ? t.dashboard.businessExpiredNotice
      : t.dashboard.proExpiredNotice;
  const statusValue = statusLabelOverride ?? t.dashboard.expired;

  return (
    <div
      role="alert"
      data-testid="expired-subscription-banner"
      className={`rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/30 text-start ${
        compact ? 'p-4 space-y-3' : 'p-5 space-y-4'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
              {noticeMessage}
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {t.dashboard.dataPreservedNote}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isRenewing}
            onClick={() => onRenew(expiredPlan)}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
          >
            {isRenewing
              ? t.plans.connecting
              : fmt(t.dashboard.renewPlanCta, { plan: planName })}
          </button>
          <button
            type="button"
            onClick={onChooseAnotherPlan}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {t.dashboard.chooseAnotherPlanCta}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-amber-200/80 dark:border-amber-900/60 text-xs">
        <div>
          <p className="text-slate-600 dark:text-slate-400">
            {t.dashboard.previousPlanLabel}
          </p>
          <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
            {planName}
          </p>
        </div>
        <div>
          <p className="text-slate-600 dark:text-slate-400">
            {t.dashboard.statusLabel}
          </p>
          <p className="font-semibold text-amber-800 dark:text-amber-300 mt-0.5">
            {statusValue}
          </p>
        </div>
        <div>
          <p className="text-slate-600 dark:text-slate-400">
            {t.dashboard.expirationDateLabel}
          </p>
          <p className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
            {formatExpirationDate(expiredAt)}
          </p>
        </div>
      </div>
    </div>
  );
}
