import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CalculatorPanel } from './components/CalculatorPanel';
import { Footer } from './components/Footer';
import { Header, type ActiveTab } from './components/Header';
import { HistoryPanel } from './components/HistoryPanel';
import { LimitBanner } from './components/LimitBanner';
import { PlansView } from './components/PlansView';
import { ThemeToggle } from './components/ThemeToggle';
import { UpgradeModal } from './components/UpgradeModal';
import {
  appendDigitOrDot,
  appendOperator,
  appendPercent,
  backspaceExpression,
  evaluateExpression,
  toggleSign,
  tryEvaluatePreview,
} from './utils/calculator';
import {
  fetchPaystackConfig,
  fetchPaystackSubscription,
  initializePaystackCheckout,
  requestPaystackManageLink,
  verifyPaystackTransaction,
  type PaystackPublicConfig,
  type PaystackSubscriptionRecord,
} from './utils/paystackClient';
import {
  PLANS,
  STORAGE_KEYS,
  getPlanStatusSummary,
  isPlanLimitReached,
  isValidBillingEmail,
  type HistoryItem,
  type PlanId,
} from './utils/plans';

function readStoredPlan(): PlanId {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.plan);
    if (!raw) return 'free';
    const parsed = JSON.parse(raw);
    if (parsed === 'free' || parsed === 'pro' || parsed === 'business') {
      return parsed;
    }
  } catch {
    // ignore storage read error
  }
  return 'free';
}

function readStoredUsed(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.used);
    if (!raw) return 0;
    const parsed = Number(JSON.parse(raw));
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.floor(parsed);
    }
  } catch {
    // ignore storage read error
  }
  return 0;
}

function readStoredHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is HistoryItem =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.id === 'string' &&
          typeof item.expression === 'string' &&
          typeof item.result === 'string' &&
          typeof item.timestamp === 'string'
      );
    }
  } catch {
    // ignore storage read error
  }
  return [];
}

function readStoredTheme(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.theme);
    if (!raw) return false;
    return JSON.parse(raw) === 'dark';
  } catch {
    return false;
  }
}

function readStoredBillingEmail(): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.billingEmail);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    return typeof parsed === 'string' ? parsed : '';
  } catch {
    return '';
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('calculator');
  const [plan, setPlan] = useState<PlanId>(readStoredPlan);
  const [used, setUsed] = useState<number>(readStoredUsed);
  const [history, setHistory] = useState<HistoryItem[]>(readStoredHistory);
  const [isDark, setIsDark] = useState<boolean>(readStoredTheme);
  const [billingEmail, setBillingEmail] = useState<string>(readStoredBillingEmail);

  const [expression, setExpression] = useState<string>('');
  const [resultDisplay, setResultDisplay] = useState<string>('0');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalReason, setModalReason] = useState<'limit_reached' | 'manual'>('manual');

  const [paystackConfig, setPaystackConfig] = useState<PaystackPublicConfig | null>(null);
  const [subscriptionRecord, setSubscriptionRecord] =
    useState<PaystackSubscriptionRecord | null>(null);
  const [submittingPlan, setSubmittingPlan] = useState<'pro' | 'business' | null>(null);
  const [isManagingBilling, setIsManagingBilling] = useState<boolean>(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(isDark ? 'dark' : 'light'));
    } catch {
      // ignore storage write error
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.plan, JSON.stringify(plan));
    } catch {
      // ignore storage write error
    }
  }, [plan]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.used, JSON.stringify(used));
    } catch {
      // ignore storage write error
    }
  }, [used]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    } catch {
      // ignore storage write error
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.billingEmail, JSON.stringify(billingEmail));
    } catch {
      // ignore storage write error
    }
  }, [billingEmail]);

  useEffect(() => {
    let cancelled = false;

    fetchPaystackConfig()
      .then((cfg) => {
        if (!cancelled) {
          setPaystackConfig(cfg);
        }
      })
      .catch(() => {
        // Fallback silently if server config is temporarily unavailable
      });

    const params = new URLSearchParams(window.location.search);
    const reference = params.get('reference') || params.get('trxref');
    if (reference) {
      verifyPaystackTransaction(reference)
        .then((res) => {
          if (cancelled) return;
          setPlan(res.planId);
          setUsed(0);
          setSubscriptionRecord(res.subscription);
          if (res.subscription.email) {
            setBillingEmail(res.subscription.email);
          }
          setStatusNotice({
            tone: 'success',
            message: `Paystack payment verified. ${PLANS[res.planId].name} is now active.`,
          });
        })
        .catch((err) => {
          if (cancelled) return;
          setStatusNotice({
            tone: 'error',
            message:
              err instanceof Error
                ? err.message
                : 'Could not verify Paystack payment.',
          });
        })
        .finally(() => {
          window.history.replaceState({}, '', window.location.pathname);
        });
    }

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!paystackConfig?.configured || !isValidBillingEmail(billingEmail)) {
      return;
    }

    let cancelled = false;
    fetchPaystackSubscription(billingEmail.trim())
      .then((record) => {
        if (cancelled || !record) return;
        setSubscriptionRecord(record);
        if (record.status === 'active' || record.status === 'non-renewing') {
          setPlan(record.planId);
        } else if (record.status === 'cancelled') {
          setPlan('free');
        }
      })
      .catch(() => {
        // ignore background sync failure
      });

    return () => {
      cancelled = true;
    };
  }, [paystackConfig?.configured, billingEmail]);

  const isBlocked = isPlanLimitReached(plan, used);
  const preview =
    !isBlocked && !justEvaluated ? tryEvaluatePreview(expression) : null;

  const openUpgradeModal = (reason: 'limit_reached' | 'manual' = 'manual') => {
    setCheckoutError(null);
    setModalReason(reason);
    setModalOpen(true);
  };

  const handleExpressionChange = (value: string) => {
    if (isBlocked) return;
    setErrorMessage(null);
    setJustEvaluated(false);
    setExpression(value);
  };

  const handleDigitOrDot = (char: string) => {
    if (isBlocked) {
      openUpgradeModal('limit_reached');
      return;
    }
    setErrorMessage(null);
    setExpression((prev) => appendDigitOrDot(prev, char, justEvaluated));
    setJustEvaluated(false);
  };

  const handleOperator = (op: '÷' | '×' | '−' | '+') => {
    if (isBlocked) {
      openUpgradeModal('limit_reached');
      return;
    }
    setErrorMessage(null);
    setExpression((prev) => appendOperator(prev, op, resultDisplay, justEvaluated));
    setJustEvaluated(false);
  };

  const handlePercent = () => {
    if (isBlocked) {
      openUpgradeModal('limit_reached');
      return;
    }
    setErrorMessage(null);
    setExpression((prev) => appendPercent(prev, resultDisplay, justEvaluated));
    setJustEvaluated(false);
  };

  const handleToggleSign = () => {
    if (isBlocked) {
      openUpgradeModal('limit_reached');
      return;
    }
    setErrorMessage(null);
    setExpression((prev) => toggleSign(prev, resultDisplay, justEvaluated));
    setJustEvaluated(false);
  };

  const handleBackspace = () => {
    if (isBlocked) return;
    setErrorMessage(null);
    setJustEvaluated(false);
    setExpression((prev) => backspaceExpression(prev));
  };

  const handleClear = () => {
    setExpression('');
    setResultDisplay('0');
    setErrorMessage(null);
    setJustEvaluated(false);
  };

  const handleEvaluate = () => {
    if (isBlocked) {
      openUpgradeModal('limit_reached');
      return;
    }

    const trimmed = expression.trim();
    if (!trimmed) {
      return;
    }

    const res = evaluateExpression(trimmed);
    if (!res.ok) {
      setErrorMessage(res.error);
      return;
    }

    setErrorMessage(null);
    setResultDisplay(res.formatted);
    setJustEvaluated(true);

    const timestamp = new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });

    const newItem: HistoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      expression: trimmed,
      result: res.formatted,
      timestamp,
    };

    setHistory((prev) => [newItem, ...prev]);

    const nextUsed = used + 1;
    setUsed(nextUsed);

    if (isPlanLimitReached(plan, nextUsed)) {
      openUpgradeModal('limit_reached');
    }
  };

  const handleRecallHistory = (item: HistoryItem) => {
    setExpression(item.expression);
    setResultDisplay(item.result);
    setErrorMessage(null);
    setJustEvaluated(false);
  };

  const handleClearHistory = () => {
    setHistory([]);
  };

  const handleSelectPlan = async (nextPlan: PlanId, emailFromAction: string) => {
    setCheckoutError(null);
    const trimmedEmail = emailFromAction.trim();
    if (trimmedEmail) {
      setBillingEmail(trimmedEmail);
    }

    if (nextPlan === 'free') {
      setPlan('free');
      setUsed(0);
      setErrorMessage(null);
      setModalOpen(false);
      return;
    }

    if (paystackConfig?.configured) {
      setSubmittingPlan(nextPlan);
      try {
        const callbackUrl = `${window.location.origin}${window.location.pathname}`;
        const { authorizationUrl } = await initializePaystackCheckout({
          planId: nextPlan,
          email: trimmedEmail,
          callbackUrl,
        });
        window.location.assign(authorizationUrl);
        return;
      } catch (err) {
        setCheckoutError(
          err instanceof Error
            ? err.message
            : 'Unable to start Paystack checkout.'
        );
      } finally {
        setSubmittingPlan(null);
      }
      return;
    }

    // Preview mode when Paystack keys are not yet connected
    setPlan(nextPlan);
    setUsed(0);
    setErrorMessage(null);
    setModalOpen(false);
  };

  const handleManagePaystackBilling = async () => {
    if (!isValidBillingEmail(billingEmail)) return;
    setCheckoutError(null);
    setIsManagingBilling(true);
    try {
      const link = await requestPaystackManageLink(billingEmail.trim());
      window.location.assign(link);
    } catch (err) {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : 'Unable to open Paystack billing portal.'
      );
    } finally {
      setIsManagingBilling(false);
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex flex-col bg-[#F6F7F9] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        plan={plan}
        onOpenUpgrade={() =>
          openUpgradeModal(isBlocked ? 'limit_reached' : 'manual')
        }
      />

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
        {statusNotice && (
          <div
            role="status"
            className={`mb-5 rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs ${
              statusNotice.tone === 'success'
                ? 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                : 'bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
            }`}
          >
            <span>{statusNotice.message}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {activeTab === 'calculator' ? (
          <section className="space-y-5 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Calculator
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums mt-0.5">
                  {getPlanStatusSummary(plan, used)}
                </p>
              </div>
              <ThemeToggle
                isDark={isDark}
                onToggle={() => setIsDark((prev) => !prev)}
              />
            </div>

            {isBlocked && (
              <LimitBanner
                plan={plan}
                onOpenUpgrade={() => openUpgradeModal('limit_reached')}
              />
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <CalculatorPanel
                expression={expression}
                resultDisplay={resultDisplay}
                preview={preview}
                errorMessage={errorMessage}
                isBlocked={isBlocked}
                onExpressionChange={handleExpressionChange}
                onDigitOrDot={handleDigitOrDot}
                onOperator={handleOperator}
                onPercent={handlePercent}
                onToggleSign={handleToggleSign}
                onBackspace={handleBackspace}
                onClear={handleClear}
                onEvaluate={handleEvaluate}
              />

              <HistoryPanel
                items={history}
                onRecall={handleRecallHistory}
                onClear={handleClearHistory}
              />
            </div>
          </section>
        ) : (
          <PlansView
            currentPlan={plan}
            billingEmail={billingEmail}
            onBillingEmailChange={setBillingEmail}
            paystackConfigured={Boolean(paystackConfig?.configured)}
            subscriptionRecord={subscriptionRecord}
            submittingPlan={submittingPlan}
            checkoutError={checkoutError}
            onSelectPlan={handleSelectPlan}
            onManagePaystackBilling={handleManagePaystackBilling}
            isManagingBilling={isManagingBilling}
            isDark={isDark}
            onToggleTheme={() => setIsDark((prev) => !prev)}
          />
        )}
      </main>

      <Footer onOpenPlans={() => setActiveTab('plans')} />

      <UpgradeModal
        isOpen={modalOpen}
        reason={modalReason}
        currentPlan={plan}
        billingEmail={billingEmail}
        paystackConfigured={Boolean(paystackConfig?.configured)}
        isSubmitting={submittingPlan !== null}
        checkoutError={checkoutError}
        onClose={() => setModalOpen(false)}
        onConfirmPlan={handleSelectPlan}
      />
    </div>
  );
}
