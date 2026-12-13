import { useState } from 'react';
import { ExternalLink, Lock, LogOut, RefreshCw } from 'lucide-react';
import type {
  AuthUser,
  DashboardResponse,
  PaystackSubscriptionRecord,
} from '../utils/paystackClient';
import {
  PLANS,
  formatMoneyFromMinor,
  type PlanId,
  type SupportedCurrency,
} from '../utils/plans';
import { AdBanner } from './AdBanner';
import { CurrencySwitcher } from './CurrencySwitcher';
import { ThemeToggle } from './ThemeToggle';

interface DashboardViewProps {
  authUser: AuthUser | null;
  dashboard: DashboardResponse | null;
  isLoading: boolean;
  showAdBanner: boolean;
  showGateAdBanner: boolean;
  currency: SupportedCurrency;
  paystackConfigured: boolean;
  paystackMode: 'live' | 'test' | 'unconfigured';
  isDark: boolean;
  onToggleTheme: () => void;
  onCurrencyChange: (currency: SupportedCurrency) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onLogout: () => void;
  onRefresh: () => void;
  onOpenPlans: () => void;
  onOpenFinancialSuite?: () => void;
  onOpenBusinessWorkspace?: () => void;
  onManagePaystackBilling: () => void;
  onCancelSubscription: () => Promise<void>;
  isManagingBilling: boolean;
}

function formatDateLabel(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getSubscriptionStatusLabel(sub: PaystackSubscriptionRecord | null, effectivePlan: PlanId): string {
  if (!sub || effectivePlan === 'free' && sub.planId === 'free') return 'Free Tier';
  if (sub.status === 'active') return 'Active · Auto-renew on';
  if (sub.status === 'non-renewing') return 'Active · Auto-renew cancelled';
  if (sub.status === 'attention') return 'Payment attention required';
  if (sub.status === 'cancelled') return 'Cancelled';
  return 'Expired';
}

export function DashboardView({
  authUser,
  dashboard,
  isLoading,
  showAdBanner,
  showGateAdBanner,
  currency,
  paystackConfigured,
  paystackMode,
  isDark,
  onToggleTheme,
  onCurrencyChange,
  onOpenAuth,
  onLogout,
  onRefresh,
  onOpenPlans,
  onOpenFinancialSuite,
  onOpenBusinessWorkspace,
  onManagePaystackBilling,
  onCancelSubscription,
  isManagingBilling,
}: DashboardViewProps) {
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!authUser) {
    return (
      <section className="space-y-6 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Customer Dashboard
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Sign in to manage your subscription, calculation usage, and payment history.
            </p>
          </div>
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-10 text-center max-w-lg mx-auto space-y-4">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-700 dark:text-slate-300">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Protected Customer Area
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Your subscription status, billing currency, and Paystack receipts are tied
              to your authenticated Numera account.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-4 py-2 text-xs font-medium text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Create Account
            </button>
          </div>
        </div>

        <AdBanner placement="dashboard" isEligible={showGateAdBanner} />
      </section>
    );
  }

  const effectivePlan = dashboard?.effectivePlan ?? 'free';
  const planDef = PLANS[effectivePlan];
  const sub = dashboard?.subscription ?? null;
  const usage = dashboard?.usage ?? {
    used: 0,
    limit: planDef.limit,
    remaining: planDef.limit,
    periodKey: '',
  };
  const transactions = dashboard?.transactions ?? [];
  const usagePercent =
    usage.limit && usage.limit > 0
      ? Math.min(100, Math.round((usage.used / usage.limit) * 100))
      : 0;

  const handleCancelClick = async () => {
    setActionError(null);
    setCancelling(true);
    try {
      await onCancelSubscription();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to cancel auto-renew.'
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <section className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Customer Dashboard
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {authUser.fullName ? `${authUser.fullName} · ` : ''}
            {authUser.email}
            {paystackMode === 'test' ? ' · Paystack Test Mode' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <CurrencySwitcher currency={currency} onChange={onCurrencyChange} />
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Refresh dashboard"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 px-4 py-3 text-xs text-rose-700 dark:text-rose-300"
        >
          {actionError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Current Subscription
                </p>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {planDef.name}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {getSubscriptionStatusLabel(sub, effectivePlan)}
                </p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <span className="text-2xl font-bold text-slate-900 dark:text-white">
                  {planDef.prices[sub?.currency ?? currency].label}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400"> / mo</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Selected currency</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                  {currency} ({currency === 'NGN' ? '₦' : '$'})
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Renewal / Cycle end</p>
                <p className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {formatDateLabel(sub?.nextPaymentDate || sub?.currentPeriodEnd || null)}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Region detected</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                  {dashboard?.profile?.detectedCountry || 'Default'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onOpenPlans}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
            >
              {effectivePlan === 'business' ? 'Change Plan' : 'Upgrade Plan'}
            </button>

            {(effectivePlan === 'pro' || effectivePlan === 'business') && onOpenFinancialSuite && (
              <button
                type="button"
                onClick={onOpenFinancialSuite}
                className="px-3.5 py-2 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white rounded-lg whitespace-nowrap"
              >
                Financial Calculators
              </button>
            )}

            {effectivePlan === 'business' && onOpenBusinessWorkspace && (
              <button
                type="button"
                onClick={onOpenBusinessWorkspace}
                className="px-3.5 py-2 text-xs font-medium bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 rounded-lg whitespace-nowrap"
              >
                Smart Workspace
              </button>
            )}

            {paystackConfigured && sub?.subscriptionCode && (
              <button
                type="button"
                disabled={isManagingBilling}
                onClick={onManagePaystackBilling}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white rounded-lg whitespace-nowrap disabled:opacity-60"
              >
                <span>{isManagingBilling ? 'Opening...' : 'Manage on Paystack'}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </button>
            )}

            {effectivePlan !== 'free' && sub?.status === 'active' && (
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelClick}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg whitespace-nowrap disabled:opacity-60"
              >
                {cancelling ? 'Cancelling...' : 'Cancel Auto-Renew'}
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Calculation Usage
              </p>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {usage.used}
                  <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                    {' '}
                    / {usage.limit === null ? 'Unlimited' : usage.limit}
                  </span>
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {usage.remaining === null
                    ? 'Unlimited remaining'
                    : `${usage.remaining} left`}
                </span>
              </div>
            </div>

            {usage.limit !== null ? (
              <div className="space-y-1.5">
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      usagePercent >= 100
                        ? 'bg-rose-600'
                        : usagePercent >= 80
                          ? 'bg-amber-500'
                          : 'bg-blue-600'
                    }`}
                    style={{ width: `${usagePercent}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Billing period {usage.periodKey || 'current'} · Enforced server-side
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Your Business plan includes unlimited monthly calculations and full
                cloud calculation history.
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
            <span>Account ID</span>
            <span className="font-mono truncate max-w-[200px]">{authUser.id}</span>
          </div>
        </div>
      </div>

      <AdBanner placement="dashboard" isEligible={showAdBanner} />

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Payment History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verified Paystack transactions and subscription renewals
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {transactions.length} {transactions.length === 1 ? 'record' : 'records'}
          </span>
        </div>

        {transactions.length === 0 ? (
          <div className="py-10 px-6 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No Paystack payments yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Once you subscribe to Pro or Business, your verified payment receipts will
              appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium">Date</th>
                  <th className="py-3 px-5 font-medium">Reference</th>
                  <th className="py-3 px-5 font-medium">Plan</th>
                  <th className="py-3 px-5 font-medium text-right">Amount</th>
                  <th className="py-3 px-5 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((tx) => {
                  const amountMinor = tx.paidAmountMinor ?? tx.expectedAmountMinor;
                  const statusColor =
                    tx.status === 'success'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : tx.status === 'failed' || tx.status === 'mismatch'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400';

                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 px-5 tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDateLabel(tx.paidAt || tx.createdAt)}
                      </td>
                      <td className="py-3 px-5 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {tx.reference}
                      </td>
                      <td className="py-3 px-5 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {PLANS[tx.planId].name} ({tx.currency})
                      </td>
                      <td className="py-3 px-5 font-mono font-semibold tabular-nums text-right text-slate-900 dark:text-white whitespace-nowrap">
                        {formatMoneyFromMinor(amountMinor, tx.currency)}
                      </td>
                      <td
                        className={`py-3 px-5 font-medium text-right capitalize whitespace-nowrap ${statusColor}`}
                      >
                        {tx.status}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
