import { useCallback, useEffect, useRef, useState } from 'react';
import { Globe, LineChart, Lock, Moon, Sun, X } from 'lucide-react';
import { AdBanner } from './components/AdBanner';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { BusinessSuitePanel } from './components/BusinessSuitePanel';
import { CalculatorPanel, type CalculatorLaunchPreset } from './components/CalculatorPanel';
import { DashboardView } from './components/DashboardView';
import { FinancialSuitePanel } from './components/FinancialSuitePanel';
import { Footer } from './components/Footer';
import { GraphPanel } from './components/GraphPanel';
import { Header, type ActiveTab } from './components/Header';
import { HistoryPanel } from './components/HistoryPanel';
import { HomeView, type CalculatorLaunchTarget } from './components/HomeView';
import { InfoModal } from './components/InfoModal';
import { LimitBanner } from './components/LimitBanner';
import { PlansView } from './components/PlansView';
import { ThemeToggle } from './components/ThemeToggle';
import { UpgradeModal } from './components/UpgradeModal';
import { useI18n } from './contexts/LanguageContext';
import type { InfoPageId } from './utils/i18n';
import { shouldDisplayAds, type EntitlementStatus } from './utils/adsterra';
import {
  buildCalculationExplanation,
  type CalculationExplanation,
} from './utils/explanations';
import type { BusinessToolId, FinancialToolId } from './utils/financialTools';
import { downloadCalculationPdfReport } from './utils/reportExport';
import {
  appendDigitOrDot,
  appendExponent,
  appendOperator,
  appendParenthesis,
  appendPercent,
  appendScientificConstant,
  appendScientificFunction,
  autoCloseParentheses,
  backspaceExpression,
  evaluateExpression,
  expressionUsesVariableX,
  toggleSign,
  tryEvaluatePreview,
  usesScientificFeatures,
  type AngleUnit,
} from './utils/calculator';
import {
  cancelPaystackSubscription,
  clearCloudHistory,
  deleteCloudHistoryItem,
  evaluateCalculationOnServer,
  exchangeAuthTokens,
  fetchAuthSession,
  fetchCloudHistory,
  fetchDashboardData,
  fetchRuntimeConfig,
  initializePaystackCheckout,
  logoutAccount,
  requestPaystackManageLink,
  updatePreferredCurrency,
  verifyPaystackTransaction,
  type AuthUser,
  type DashboardResponse,
  type PaystackSubscriptionRecord,
  type RuntimePublicConfig,
} from './utils/paystackClient';
import {
  FREE_HISTORY_LIMIT,
  PLANS,
  STORAGE_KEYS,
  capHistoryForPlan,
  getConfiguredPlanPriceLabel,
  getDisplaySubscriptionInfo,
  getPlanStatusSummary,
  isPlanLimitReached,
  type HistoryItem,
  type PaidPlanId,
  type PlanId,
  type SubscriptionState,
  type SupportedCurrency,
} from './utils/plans';

function readStoredTheme(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.theme);
    if (!raw) return false;
    return JSON.parse(raw) === 'dark';
  } catch {
    return false;
  }
}

function readStoredCurrencyOverride(): SupportedCurrency | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.currencyOverride);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed === 'NGN' || parsed === 'USD') {
      return parsed;
    }
  } catch {
    // ignore storage read error
  }
  return null;
}

function getFreeHistoryStorageKey(userId: string | null): string {
  return userId ? `${STORAGE_KEYS.guestHistory}_${userId}` : STORAGE_KEYS.guestHistory;
}

function readStoredFreeHistory(userId: string | null = null): HistoryItem[] {
  try {
    const raw = localStorage.getItem(getFreeHistoryStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return capHistoryForPlan(
        parsed.filter(
          (item): item is HistoryItem =>
            typeof item === 'object' &&
            item !== null &&
            typeof item.id === 'string' &&
            typeof item.expression === 'string' &&
            typeof item.result === 'string' &&
            typeof item.timestamp === 'string'
        ),
        'free'
      );
    }
  } catch {
    // ignore storage read error
  }
  return [];
}

function formatHistoryTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function App() {
  const { language, languageOption, t, fmt } = useI18n();
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [infoPage, setInfoPage] = useState<InfoPageId | null>(null);
  const [launchPreset, setLaunchPreset] = useState<CalculatorLaunchPreset | null>(null);
  const [isDark, setIsDark] = useState<boolean>(readStoredTheme);
  const [preferenceToast, setPreferenceToast] = useState<{
    id: number;
    icon: 'dark' | 'light' | 'language';
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef(0);
  const previousLanguageRef = useRef<string | null>(null);

  // Authoritative server-backed plan, usage, and auth state (never read plan/used from localStorage)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [plan, setPlan] = useState<PlanId>('free');
  const [used, setUsed] = useState<number>(0);
  const [history, setHistory] = useState<HistoryItem[]>(() => readStoredFreeHistory(null));
  const [totalSavedCount, setTotalSavedCount] = useState<number | null>(null);
  const [historySaveBlocked, setHistorySaveBlocked] = useState<boolean>(false);
  const [deletingHistoryId, setDeletingHistoryId] = useState<string | null>(null);
  const [workspaceSection, setWorkspaceSection] = useState<'calculator' | 'financial' | 'business'>('calculator');
  const [selectedFinancialTool, setSelectedFinancialTool] = useState<FinancialToolId | undefined>(undefined);
  const [selectedBusinessTool, setSelectedBusinessTool] = useState<BusinessToolId | undefined>(undefined);
  const [selectedBusinessSubView, setSelectedBusinessSubView] = useState<'calculators' | 'workspace' | undefined>(undefined);
  const [lastExplanation, setLastExplanation] = useState<CalculationExplanation | null>(null);

  const [currency, setCurrency] = useState<SupportedCurrency>(
    () => readStoredCurrencyOverride() ?? 'USD'
  );
  const [hasManualCurrency, setHasManualCurrency] = useState<boolean>(
    () => readStoredCurrencyOverride() !== null
  );
  const [detectedCountry, setDetectedCountry] = useState<string | null>(null);

  const [runtimeConfig, setRuntimeConfig] = useState<RuntimePublicConfig | null>(null);
  const [subscriptionRecord, setSubscriptionRecord] =
    useState<PaystackSubscriptionRecord | null>(null);
  const [serverSubscriptionState, setServerSubscriptionState] =
    useState<SubscriptionState | null>(null);
  const [serverExpiredAt, setServerExpiredAt] = useState<string | null>(null);
  const [dashboardData, setDashboardData] = useState<DashboardResponse | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState<boolean>(false);
  const [entitlementStatus, setEntitlementStatus] =
    useState<EntitlementStatus>('loading');
  const [adEligible, setAdEligible] = useState<boolean>(false);
  const [isVerifyingPaystack, setIsVerifyingPaystack] = useState<boolean>(() => {
    const sp = new URLSearchParams(window.location.search);
    return Boolean(sp.get('reference') || sp.get('trxref'));
  });

  const [expression, setExpression] = useState<string>('');
  const [resultDisplay, setResultDisplay] = useState<string>('0');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [scientificMode, setScientificMode] = useState<boolean>(false);
  const [angleUnit, setAngleUnit] = useState<AngleUnit>('deg');
  const [showGraph, setShowGraph] = useState<boolean>(false);
  const [graphExpression, setGraphExpression] = useState<string>('sin(x)');
  const [graphAngleUnit, setGraphAngleUnit] = useState<AngleUnit>('rad');
  const [graphSyncedFromCalculator, setGraphSyncedFromCalculator] =
    useState<boolean>(false);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalReason, setModalReason] = useState<
    | 'limit_reached'
    | 'history_limit_reached'
    | 'manual'
    | 'scientific_locked'
    | 'graphing_locked'
  >('manual');
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [authModalSubtitle, setAuthModalSubtitle] = useState<string | undefined>(undefined);

  const [pendingPaystackRef, setPendingPaystackRef] = useState<string | null>(null);
  const [pendingUpgradePlan, setPendingUpgradePlan] = useState<PaidPlanId | null>(null);
  const [submittingPlan, setSubmittingPlan] = useState<PaidPlanId | null>(null);
  const [isManagingBilling, setIsManagingBilling] = useState<boolean>(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const currencyOverrideRef = useRef<boolean>(hasManualCurrency);
  currencyOverrideRef.current = hasManualCurrency;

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

  const dismissPreferenceToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setPreferenceToast(null);
  }, []);

  const showPreferenceToast = useCallback(
    (icon: 'dark' | 'light' | 'language', message: string) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastSeqRef.current += 1;
      setPreferenceToast({
        id: toastSeqRef.current,
        icon,
        message,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setPreferenceToast(null);
        toastTimerRef.current = null;
      }, 3500);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleSetTheme = useCallback(
    (nextDark: boolean) => {
      if (nextDark === isDark) return;
      setIsDark(nextDark);
      showPreferenceToast(
        nextDark ? 'dark' : 'light',
        nextDark ? t.notices.themeSwitchedDark : t.notices.themeSwitchedLight
      );
    },
    [isDark, showPreferenceToast, t.notices.themeSwitchedDark, t.notices.themeSwitchedLight]
  );

  const handleToggleTheme = useCallback(() => {
    handleSetTheme(!isDark);
  }, [handleSetTheme, isDark]);

  useEffect(() => {
    if (previousLanguageRef.current === null) {
      previousLanguageRef.current = language;
      return;
    }
    if (previousLanguageRef.current !== language) {
      previousLanguageRef.current = language;
      const label =
        languageOption.nativeName === languageOption.name
          ? `${languageOption.name} (${languageOption.abbr})`
          : `${languageOption.nativeName} (${languageOption.abbr})`;
      showPreferenceToast(
        'language',
        fmt(t.notices.languageSwitched, { language: label })
      );
    }
  }, [language, languageOption, fmt, t.notices.languageSwitched, showPreferenceToast]);

  useEffect(() => {
    if (authUser) return;
    try {
      localStorage.setItem(
        getFreeHistoryStorageKey(null),
        JSON.stringify(capHistoryForPlan(history, 'free'))
      );
    } catch {
      // ignore storage write error
    }
  }, [history, authUser]);

  const syncSessionAndDashboard = useCallback(async (attempt = 0) => {
    try {
      const [cfg, sess] = await Promise.all([
        fetchRuntimeConfig(),
        fetchAuthSession(),
      ]);
      const verifiedFlag = sess.subscriptionVerified !== false;
      const serverAdEligible =
        typeof sess.adEligible === 'boolean'
          ? sess.adEligible
          : sess.effectivePlan === 'free';

      setRuntimeConfig(cfg);
      setDetectedCountry(sess.detectedCountry ?? cfg.detectedCountry);
      setAuthUser(sess.user);
      setPlan(sess.effectivePlan);
      setUsed(sess.usage.used);
      setSubscriptionRecord(sess.subscription);
      setServerSubscriptionState(sess.subscriptionState ?? null);
      setServerExpiredAt(sess.expiredAt ?? null);
      setEntitlementStatus(verifiedFlag ? 'verified' : 'error');
      setAdEligible(
        verifiedFlag && serverAdEligible && sess.effectivePlan === 'free'
      );

      if (sess.authenticated && sess.profile?.preferredCurrency) {
        setCurrency(sess.profile.preferredCurrency);
      } else if (!currencyOverrideRef.current) {
        setCurrency(sess.detectedCurrency ?? cfg.detectedCurrency);
      }

      if (sess.authenticated && sess.user) {
        try {
          const cloud = await fetchCloudHistory(
            sess.effectivePlan === 'free' ? FREE_HISTORY_LIMIT : null
          );
          setHistory(
            capHistoryForPlan(
              cloud.calculations.map((item) => ({
                id: item.id,
                expression: item.expression,
                result: item.result,
                timestamp: formatHistoryTime(item.createdAt),
              })),
              sess.effectivePlan
            )
          );
          setTotalSavedCount(
            typeof cloud.totalSaved === 'number'
              ? cloud.totalSaved
              : sess.history?.totalSaved ?? cloud.calculations.length
          );
          setHistorySaveBlocked(false);
        } catch {
          if (sess.effectivePlan === 'free') {
            const fallback = readStoredFreeHistory(sess.user.id);
            setHistory(fallback);
            setTotalSavedCount(sess.history?.totalSaved ?? fallback.length);
          }
        }
      } else {
        const guest = readStoredFreeHistory(null);
        setHistory(guest);
        setTotalSavedCount(guest.length);
        setHistorySaveBlocked(false);
      }

      setStatusNotice((prev) =>
        prev?.tone === 'error' && prev.message.includes('404') ? null : prev
      );

      return sess;
    } catch (err) {
      const apiErr = err as Error & { status?: number; requestUrl?: string };
      if (
        attempt < 2 &&
        (apiErr?.status === 404 ||
          apiErr?.status === 502 ||
          apiErr?.status === 503 ||
          apiErr?.status === undefined)
      ) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        return syncSessionAndDashboard(attempt + 1);
      }
      setEntitlementStatus('error');
      setAdEligible(false);
      if (apiErr?.status === 404) {
        const endpoint = apiErr.requestUrl || '/api/config';
        setStatusNotice({
          tone: 'error',
          message: `Backend API server could not be reached (${window.location.host}${endpoint} returned 404). Make sure you are viewing the live Development App preview rather than a static build.`,
        });
      }
      return null;
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const data = await fetchDashboardData();
      const verifiedFlag = data.subscriptionVerified !== false;
      const serverAdEligible =
        typeof data.adEligible === 'boolean'
          ? data.adEligible
          : data.effectivePlan === 'free';

      setDashboardData(data);
      setPlan(data.effectivePlan);
      setUsed(data.usage.used);
      setSubscriptionRecord(data.subscription);
      setServerSubscriptionState(data.subscriptionState ?? null);
      setServerExpiredAt(data.expiredAt ?? null);
      setCurrency(data.profile.preferredCurrency);
      setEntitlementStatus(verifiedFlag ? 'verified' : 'error');
      setAdEligible(
        verifiedFlag && serverAdEligible && data.effectivePlan === 'free'
      );
      setHistory(
        capHistoryForPlan(
          data.calculations.map((item) => ({
            id: item.id,
            expression: item.expression,
            result: item.result,
            timestamp: formatHistoryTime(item.createdAt),
          })),
          data.effectivePlan
        )
      );
      setTotalSavedCount(
        data.history?.totalSaved ?? data.calculations.length
      );
    } catch {
      setDashboardData(null);
      setAdEligible(false);
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  const verifyReferenceNow = useCallback(
    async (reference: string) => {
      setIsVerifyingPaystack(true);
      try {
        const res = await verifyPaystackTransaction(reference);
        setPlan(res.planId);
        setUsed(0);
        setSubscriptionRecord(res.subscription);
        setServerSubscriptionState(
          res.subscriptionState ??
            (res.planId === 'business' ? 'business_active' : 'pro_active')
        );
        setServerExpiredAt(null);
        setAdEligible(false);
        setStatusNotice({
          tone: 'success',
          message: `Paystack payment verified. ${PLANS[res.planId].name} (${res.currency}) is now active.`,
        });
        setActiveTab((prev) => (prev === 'home' ? 'dashboard' : prev));
        await syncSessionAndDashboard();
        await loadDashboard();
      } catch (err) {
        setStatusNotice({
          tone: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Could not verify Paystack payment.',
        });
      } finally {
        setIsVerifyingPaystack(false);
      }
    },
    [loadDashboard, syncSessionAndDashboard]
  );

  // Bootstrap runtime config, Supabase Auth callback links, and Paystack redirect references
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(
        window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
      );

      const hashAccess = hashParams.get('access_token');
      const hashRefresh = hashParams.get('refresh_token');
      const hashType = hashParams.get('type');
      const tokenHash = searchParams.get('token_hash');
      const queryType = searchParams.get('type');
      const authFlag = searchParams.get('auth');
      const paystackRef =
        searchParams.get('reference') || searchParams.get('trxref');

      if (hashAccess) {
        try {
          const exchanged = await exchangeAuthTokens({
            accessToken: hashAccess,
            refreshToken: hashRefresh ?? '',
            type: hashType === 'recovery' ? 'recovery' : 'signup',
          });
          if (!cancelled) {
            if (exchanged.recovery || authFlag === 'reset') {
              setAuthModalMode('reset');
              setAuthModalSubtitle('Enter a new password for your Numera account.');
              setAuthModalOpen(true);
            } else {
              setStatusNotice({
                tone: 'success',
                message: 'Signed in successfully.',
              });
            }
          }
        } catch (err) {
          if (!cancelled) {
            setStatusNotice({
              tone: 'error',
              message:
                err instanceof Error ? err.message : 'Unable to complete authentication link.',
            });
          }
        } finally {
          window.history.replaceState({}, '', window.location.pathname);
        }
      } else if (
        tokenHash &&
        (queryType === 'signup' || queryType === 'recovery' || queryType === 'email')
      ) {
        try {
          const exchanged = await exchangeAuthTokens({
            tokenHash,
            type: queryType,
          });
          if (!cancelled) {
            if (exchanged.recovery || authFlag === 'reset') {
              setAuthModalMode('reset');
              setAuthModalSubtitle('Enter a new password for your Numera account.');
              setAuthModalOpen(true);
            } else {
              setStatusNotice({
                tone: 'success',
                message: 'Signed in successfully.',
              });
            }
          }
        } catch (err) {
          if (!cancelled) {
            setStatusNotice({
              tone: 'error',
              message:
                err instanceof Error ? err.message : 'Authentication link is invalid or expired.',
            });
          }
        } finally {
          window.history.replaceState({}, '', window.location.pathname);
        }
      }

      const sess = await syncSessionAndDashboard();
      if (cancelled) return;

      if (paystackRef) {
        window.history.replaceState({}, '', window.location.pathname);
        if (sess?.authenticated) {
          await verifyReferenceNow(paystackRef);
        } else {
          setPendingPaystackRef(paystackRef);
          setIsVerifyingPaystack(false);
          setAuthModalMode('login');
          setAuthModalSubtitle('Sign in to finish verifying your Paystack payment.');
          setAuthModalOpen(true);
        }
      } else {
        setIsVerifyingPaystack(false);
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [syncSessionAndDashboard, verifyReferenceNow]);

  useEffect(() => {
    if (activeTab === 'dashboard' && authUser) {
      loadDashboard();
    }
  }, [activeTab, authUser, loadDashboard]);

  const hasPendingPaymentVerification =
    isVerifyingPaystack || Boolean(pendingPaystackRef);
  const canShowCalculatorAds = shouldDisplayAds({
    entitlementStatus,
    adEligible,
    plan,
    hasPendingPaymentVerification,
  });
  const canShowDashboardAds =
    Boolean(authUser) &&
    shouldDisplayAds({
      entitlementStatus,
      adEligible,
      plan,
      hasPendingPaymentVerification,
      requireDashboardVerification: true,
      dashboardLoading,
      dashboardLoaded: dashboardData !== null,
      dashboardPlan: dashboardData?.effectivePlan ?? null,
    });

  const subscriptionInfo = getDisplaySubscriptionInfo(
    subscriptionRecord,
    plan,
    serverSubscriptionState,
    serverExpiredAt
  );
  const canUseScientific = plan === 'pro' || plan === 'business';
  const effectiveScientificMode = canUseScientific && scientificMode;
  const effectiveGraphOpen = canUseScientific && showGraph;
  const isBlocked = isPlanLimitReached(plan, used);
  const calcHasVarX = canUseScientific && expressionUsesVariableX(expression);
  const preview =
    !isBlocked && !justEvaluated
      ? calcHasVarX
        ? 'Graphing: f(x) updated live'
        : tryEvaluatePreview(expression, {
            allowScientific: canUseScientific,
            angleUnit,
          })
      : null;

  useEffect(() => {
    if (!canUseScientific && (scientificMode || showGraph)) {
      setScientificMode(false);
      setShowGraph(false);
    }
  }, [canUseScientific, scientificMode, showGraph]);

  const openUpgradeModal = (
    reason:
      | 'limit_reached'
      | 'history_limit_reached'
      | 'manual'
      | 'scientific_locked'
      | 'graphing_locked' = 'manual'
  ) => {
    setCheckoutError(null);
    setModalReason(reason);
    setModalOpen(true);
  };

  const openAuthModal = (mode: AuthModalMode = 'login', subtitle?: string) => {
    setAuthModalMode(mode);
    setAuthModalSubtitle(subtitle);
    setAuthModalOpen(true);
  };

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleLaunchCalculator = (target?: CalculatorLaunchTarget) => {
    setActiveTab('calculator');
    window.scrollTo({ top: 0, behavior: 'auto' });

    if (target?.workspaceSection === 'financial') {
      setWorkspaceSection('financial');
      if (target.financialToolId) {
        setSelectedFinancialTool(target.financialToolId);
      }
      return;
    }

    if (target?.workspaceSection === 'business') {
      setWorkspaceSection('business');
      if (target.businessSubView) {
        setSelectedBusinessSubView(target.businessSubView);
      }
      if (target.businessToolId) {
        setSelectedBusinessTool(target.businessToolId);
      }
      return;
    }

    setWorkspaceSection('calculator');

    if (target?.panelMode === 'convert') {
      setLaunchPreset({
        id: Date.now(),
        panelMode: 'convert',
        convCategory: target.convCategory ?? 'length',
      });
      return;
    }

    setLaunchPreset({
      id: Date.now(),
      panelMode: 'calculator',
    });

    if (target?.expression) {
      setErrorMessage(null);
      setJustEvaluated(false);
      setLastExplanation(null);
      setExpression(target.expression);
    }

    if (target?.graphOpen) {
      if (!canUseScientific) {
        openUpgradeModal('graphing_locked');
        return;
      }
      setScientificMode(true);
      setShowGraph(true);
      if (target.graphExpression) {
        setGraphExpression(target.graphExpression);
      }
      return;
    }

    if (target?.scientific) {
      if (!canUseScientific) {
        openUpgradeModal('scientific_locked');
        return;
      }
      setScientificMode(true);
      setShowGraph(true);
    } else if (target?.scientific === false) {
      setScientificMode(false);
    }
  };

  const handleCurrencyChange = async (nextCurrency: SupportedCurrency) => {
    setCurrency(nextCurrency);
    setHasManualCurrency(true);
    try {
      localStorage.setItem(STORAGE_KEYS.currencyOverride, JSON.stringify(nextCurrency));
    } catch {
      // ignore storage write error
    }

    if (authUser) {
      try {
        await updatePreferredCurrency(nextCurrency);
        if (activeTab === 'dashboard') {
          await loadDashboard();
        }
      } catch {
        // non-fatal
      }
    }
  };

  const handleExpressionChange = (value: string) => {
    if (isBlocked) return;
    setErrorMessage(null);
    setJustEvaluated(false);
    setLastExplanation(null);
    setExpression(value);
    if (canUseScientific && expressionUsesVariableX(value)) {
      setGraphExpression(value);
      setGraphSyncedFromCalculator(true);
      setShowGraph(true);
    }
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

  const handleScientificFunction = (
    fnName: 'sin' | 'cos' | 'tan' | 'log' | 'ln' | 'sqrt'
  ) => {
    if (!canUseScientific) {
      openUpgradeModal('scientific_locked');
      return;
    }
    if (isBlocked) {
      openUpgradeModal('limit_reached');
      return;
    }
    setErrorMessage(null);
    setExpression((prev) => appendScientificFunction(prev, fnName, justEvaluated));
    setJustEvaluated(false);
  };

  const handleScientificConstant = (constantSymbol: 'π' | 'e') => {
    if (!canUseScientific) {
      openUpgradeModal('scientific_locked');
      return;
    }
    if (isBlocked) {
      openUpgradeModal('limit_reached');
      return;
    }
    setErrorMessage(null);
    setExpression((prev) =>
      appendScientificConstant(prev, constantSymbol, justEvaluated)
    );
    setJustEvaluated(false);
  };

  const handleExponent = (suffix: '^' | '^2') => {
    if (!canUseScientific) {
      openUpgradeModal('scientific_locked');
      return;
    }
    if (isBlocked) {
      openUpgradeModal('limit_reached');
      return;
    }
    setErrorMessage(null);
    setExpression((prev) =>
      appendExponent(prev, suffix, resultDisplay, justEvaluated)
    );
    setJustEvaluated(false);
  };

  const handleParenthesis = (paren: '(' | ')') => {
    if (!canUseScientific) {
      openUpgradeModal('scientific_locked');
      return;
    }
    if (isBlocked) {
      openUpgradeModal('limit_reached');
      return;
    }
    setErrorMessage(null);
    setExpression((prev) => appendParenthesis(prev, paren, justEvaluated));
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
    setLastExplanation(null);
  };

  const handleEvaluate = async () => {
    if (isEvaluating) return;
    if (isBlocked) {
      openUpgradeModal('limit_reached');
      return;
    }

    const trimmed = expression.trim();
    if (!trimmed) {
      return;
    }

    if (!canUseScientific && usesScientificFeatures(trimmed)) {
      setErrorMessage('Scientific functions require a Pro or Business plan.');
      openUpgradeModal('scientific_locked');
      return;
    }

    if (canUseScientific && expressionUsesVariableX(trimmed)) {
      setErrorMessage(null);
      setGraphExpression(trimmed);
      setGraphSyncedFromCalculator(true);
      setShowGraph(true);
      return;
    }

    const exprToEval = autoCloseParentheses(trimmed);

    const localCheck = evaluateExpression(exprToEval, {
      allowScientific: canUseScientific,
      angleUnit,
    });
    if (!localCheck.ok) {
      setErrorMessage(
        localCheck.error === 'Incomplete expression' && /[(\s]$/.test(trimmed)
          ? 'Enter a number to complete the calculation'
          : localCheck.error
      );
      return;
    }

    setIsEvaluating(true);
    try {
      const serverRes = await evaluateCalculationOnServer(exprToEval, angleUnit);
      setErrorMessage(null);
      setExpression(exprToEval);
      setResultDisplay(serverRes.formatted);
      setJustEvaluated(true);
      setPlan(serverRes.effectivePlan);
      setUsed(serverRes.usage.used);
      setLastExplanation(
        serverRes.explanation ??
          buildCalculationExplanation({
            expression: exprToEval,
            resultFormatted: serverRes.formatted,
            angleUnit,
            detailLevel:
              serverRes.effectivePlan === 'pro' || serverRes.effectivePlan === 'business'
                ? 'detailed'
                : 'standard',
          })
      );

      if (typeof serverRes.totalSaved === 'number') {
        setTotalSavedCount(serverRes.totalSaved);
      }

      if (authUser) {
        if (serverRes.savedCalculation) {
          const savedItem: HistoryItem = {
            id: serverRes.savedCalculation.id,
            expression: serverRes.savedCalculation.expression,
            result: serverRes.savedCalculation.result,
            timestamp: formatHistoryTime(serverRes.savedCalculation.createdAt),
          };
          setHistory((prev) =>
            capHistoryForPlan([savedItem, ...prev], serverRes.effectivePlan)
          );
          setHistorySaveBlocked(false);
        } else if (serverRes.historySaveBlocked || serverRes.historyLimitReached) {
          // Do NOT overwrite or drop any of the user's 10 saved records
          setHistorySaveBlocked(true);
        }
      } else {
        // Guest Free history: enforce 10-record cap without silently deleting/overwriting slot 10
        if (history.length < FREE_HISTORY_LIMIT) {
          const guestItem: HistoryItem = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            expression: exprToEval,
            result: serverRes.formatted,
            timestamp: new Date().toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
            }),
          };
          const next = [guestItem, ...history];
          setHistory(next);
          setTotalSavedCount(next.length);
          setHistorySaveBlocked(false);
        } else {
          setHistorySaveBlocked(true);
          setTotalSavedCount(history.length);
        }
      }

      if (isPlanLimitReached(serverRes.effectivePlan, serverRes.usage.used)) {
        openUpgradeModal('limit_reached');
      }
    } catch (err) {
      const apiErr = err as Error & {
        limitReached?: boolean;
        upgradeRequired?: boolean;
      };
      if (apiErr.limitReached) {
        await syncSessionAndDashboard();
        openUpgradeModal('limit_reached');
      } else if (apiErr.upgradeRequired) {
        await syncSessionAndDashboard();
        openUpgradeModal('scientific_locked');
      }
      setErrorMessage(apiErr.message || 'Calculation failed.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleRecallHistory = (item: HistoryItem) => {
    setExpression(item.expression);
    setResultDisplay(item.result);
    setErrorMessage(null);
    setJustEvaluated(false);
    setLastExplanation(
      buildCalculationExplanation({
        expression: item.expression,
        resultFormatted: item.result,
        angleUnit,
        detailLevel: canUseScientific ? 'detailed' : 'standard',
      })
    );
  };

  const handleDeleteHistoryItem = async (id: string) => {
    if (deletingHistoryId) return;
    if (authUser) {
      setDeletingHistoryId(id);
      try {
        const res = await deleteCloudHistoryItem(id);
        setTotalSavedCount(res.totalSaved);
        setHistorySaveBlocked(false);
        setHistory((prev) => prev.filter((item) => item.id !== id));
        if (
          res.historyLimit !== null &&
          res.totalSaved >= res.historyLimit
        ) {
          const cloud = await fetchCloudHistory(res.historyLimit);
          setHistory(
            capHistoryForPlan(
              cloud.calculations.map((item) => ({
                id: item.id,
                expression: item.expression,
                result: item.result,
                timestamp: formatHistoryTime(item.createdAt),
              })),
              plan
            )
          );
          if (typeof cloud.totalSaved === 'number') {
            setTotalSavedCount(cloud.totalSaved);
          }
        }
      } catch (err) {
        setStatusNotice({
          tone: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Unable to delete saved calculation.',
        });
      } finally {
        setDeletingHistoryId(null);
      }
      return;
    }

    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      setTotalSavedCount(next.length);
      return next;
    });
    setHistorySaveBlocked(false);
  };

  const handleClearHistory = async () => {
    setHistory([]);
    setTotalSavedCount(0);
    setHistorySaveBlocked(false);
    if (authUser) {
      try {
        await clearCloudHistory();
      } catch {
        // ignore clear error
      }
    }
  };

  const startPaystackCheckout = async (nextPlan: PaidPlanId) => {
    setCheckoutError(null);
    setStatusNotice(null);
    if (!authUser) {
      setPendingUpgradePlan(nextPlan);
      setModalOpen(false);
      openAuthModal(
        'login',
        `Sign in or register to subscribe to ${PLANS[nextPlan].name} (${getConfiguredPlanPriceLabel(
          nextPlan,
          currency,
          runtimeConfig?.plans
        )}/mo).`
      );
      return;
    }

    setSubmittingPlan(nextPlan);
    try {
      const callbackUrl = `${window.location.origin}${window.location.pathname}`;
      const { authorizationUrl } = await initializePaystackCheckout({
        planId: nextPlan,
        currency,
        callbackUrl,
      });
      window.location.assign(authorizationUrl);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to start Paystack checkout.';
      setCheckoutError(msg);
      if (activeTab !== 'plans' && !modalOpen) {
        setStatusNotice({
          tone: 'error',
          message: msg,
        });
      }
    } finally {
      setSubmittingPlan(null);
    }
  };

  const handleSelectPlan = (nextPlan: PlanId) => {
    if (nextPlan === 'free') return;
    startPaystackCheckout(nextPlan);
  };

  const handleManagePaystackBilling = async () => {
    setCheckoutError(null);
    setIsManagingBilling(true);
    try {
      const link = await requestPaystackManageLink();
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

  const handleCancelSubscription = async () => {
    const res = await cancelPaystackSubscription();
    setSubscriptionRecord(res.subscription);
    setPlan(res.effectivePlan);
    setServerSubscriptionState(res.subscriptionState ?? null);
    setServerExpiredAt(res.expiredAt ?? null);
    setStatusNotice({
      tone: 'success',
      message: res.isSubscriptionExpired
        ? 'Your paid subscription has been cancelled. Your saved data remains preserved.'
        : 'Auto-renewal has been cancelled. Your current period remains active until expiry.',
    });
    await loadDashboard();
  };

  const handleLogout = async () => {
    setEntitlementStatus('loading');
    setAdEligible(false);
    await logoutAccount();
    setAuthUser(null);
    setDashboardData(null);
    setSubscriptionRecord(null);
    setServerSubscriptionState(null);
    setServerExpiredAt(null);
    const guest = readStoredFreeHistory(null);
    setHistory(guest);
    setTotalSavedCount(guest.length);
    setHistorySaveBlocked(false);
    setActiveTab('home');
    await syncSessionAndDashboard();
    setStatusNotice({
      tone: 'success',
      message: t.notices.signedOut,
    });
  };

  const handleAuthenticated = async (
    user: AuthUser,
    options?: { isNewRegistration?: boolean }
  ) => {
    setAuthUser(user);
    await syncSessionAndDashboard();
    if (pendingPaystackRef) {
      const ref = pendingPaystackRef;
      setPendingPaystackRef(null);
      await verifyReferenceNow(ref);
      return;
    }
    if (pendingUpgradePlan) {
      const targetPlan = pendingUpgradePlan;
      setPendingUpgradePlan(null);
      await startPaystackCheckout(targetPlan);
      return;
    }
    setActiveTab('home');
    if (options?.isNewRegistration) {
      setStatusNotice({
        tone: 'success',
        message: t.notices.accountCreated,
      });
    } else {
      setStatusNotice({
        tone: 'success',
        message: t.notices.signedIn,
      });
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex flex-col bg-[#F6F7F9] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        plan={plan}
        subscriptionInfo={subscriptionInfo}
        authUser={authUser}
        currency={currency}
        runtimeConfig={runtimeConfig}
        isDark={isDark}
        onSetTheme={handleSetTheme}
        onCurrencyChange={handleCurrencyChange}
        onOpenAuth={(mode, subtitle) => openAuthModal(mode ?? 'login', subtitle)}
        onSelectPaidPlan={(planId) => startPaystackCheckout(planId)}
        onLogout={handleLogout}
      />

      <main
        className={
          activeTab === 'home'
            ? 'flex-1 w-full min-w-0'
            : 'flex-1 w-full max-w-[1160px] mx-auto px-3 sm:px-8 py-3 sm:py-5'
        }
      >
        {isVerifyingPaystack && (
          <div
            role="status"
            className={`${
              activeTab === 'home'
                ? 'max-w-[1160px] mx-auto px-4 sm:px-8 pt-4'
                : ''
            }`}
          >
            <div className="mb-4 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-white dark:bg-slate-900 px-4 py-3 text-xs font-medium text-blue-700 dark:text-blue-300">
              {t.notices.paymentVerifying}
            </div>
          </div>
        )}

        {statusNotice && (
          <div
            role="status"
            className={`${
              activeTab === 'home'
                ? 'max-w-[1160px] mx-auto px-4 sm:px-8 pt-4'
                : ''
            }`}
          >
            <div
              className={`mb-5 rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs ${
                statusNotice.tone === 'success'
                  ? 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
              }`}
            >
              <span>{statusNotice.message}</span>
              <div className="flex items-center gap-2 shrink-0">
                {statusNotice.tone === 'error' && statusNotice.message.includes('404') && (
                  <button
                    type="button"
                    onClick={() => syncSessionAndDashboard(0)}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    {t.notices.retry}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStatusNotice(null)}
                  aria-label={t.notices.dismiss}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'home' ? (
          <HomeView
            currency={currency}
            currentPlan={plan}
            subscriptionInfo={subscriptionInfo}
            isRenewing={submittingPlan !== null}
            authUser={authUser}
            runtimeConfig={runtimeConfig}
            showAdBanner={canShowCalculatorAds}
            savedCalculations={authUser ? history : []}
            totalSavedCount={authUser ? (totalSavedCount ?? history.length) : 0}
            onCurrencyChange={handleCurrencyChange}
            onLaunchCalculator={handleLaunchCalculator}
            onOpenPlans={() => handleSelectTab('plans')}
            onOpenDashboard={() => handleSelectTab('dashboard')}
            onOpenAuth={(mode) => openAuthModal(mode)}
            onSelectPaidPlan={(planId) => startPaystackCheckout(planId)}
          />
        ) : activeTab === 'calculator' ? (
          <section className="space-y-3 sm:space-y-4 min-w-0">
            <AdBanner placement="calculator" isEligible={canShowCalculatorAds} />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {t.calculator.title}
                </h1>
                <p
                  className={`text-xs tabular-nums mt-0.5 ${
                    subscriptionInfo.isPaidExpired
                      ? 'font-semibold text-amber-700 dark:text-amber-300'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {subscriptionInfo.isPaidExpired && subscriptionInfo.expiredPlan
                    ? `${fmt(t.dashboard.expiredPlanBadge, {
                        plan: t.plans[subscriptionInfo.expiredPlan].name,
                      })} · ${
                        subscriptionInfo.expiredPlan === 'business'
                          ? t.dashboard.businessExpiredNotice
                          : t.dashboard.proExpiredNotice
                      }`
                    : getPlanStatusSummary(
                        plan,
                        used,
                        currency,
                        getConfiguredPlanPriceLabel(plan, currency, runtimeConfig?.plans)
                      )}
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                {workspaceSection === 'calculator' && (
                  <button
                    type="button"
                    aria-pressed={effectiveGraphOpen}
                    onClick={() => {
                      if (!canUseScientific) {
                        openUpgradeModal('graphing_locked');
                        return;
                      }
                      setShowGraph((prev) => !prev);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      effectiveGraphOpen
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {!canUseScientific ? (
                      <Lock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    ) : (
                      <LineChart className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{t.calculator.graph}</span>
                  </button>
                )}
                <ThemeToggle
                  isDark={isDark}
                  onToggle={handleToggleTheme}
                />
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Workspace tools"
              className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={workspaceSection === 'calculator'}
                onClick={() => setWorkspaceSection('calculator')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  workspaceSection === 'calculator'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {t.calculator.tabCalculator}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceSection === 'financial'}
                onClick={() => setWorkspaceSection('financial')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  workspaceSection === 'financial'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {plan === 'free' && <Lock className="w-3 h-3 opacity-75" aria-hidden="true" />}
                <span>{t.calculator.tabFinancial}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceSection === 'business'}
                onClick={() => setWorkspaceSection('business')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  workspaceSection === 'business'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {plan !== 'business' && <Lock className="w-3 h-3 opacity-75" aria-hidden="true" />}
                <span>{t.calculator.tabBusiness}</span>
              </button>
            </div>

            {workspaceSection === 'calculator' && isBlocked && (
              <LimitBanner
                plan={plan}
                currency={currency}
                proPriceLabel={getConfiguredPlanPriceLabel('pro', currency, runtimeConfig?.plans)}
                onOpenUpgrade={() => openUpgradeModal('limit_reached')}
              />
            )}

            {workspaceSection === 'calculator' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <CalculatorPanel
                  expression={expression}
                  resultDisplay={resultDisplay}
                  preview={preview}
                  errorMessage={errorMessage}
                  isBlocked={isBlocked}
                  canUseScientific={canUseScientific}
                  isScientific={effectiveScientificMode}
                  angleUnit={angleUnit}
                  launchPreset={launchPreset}
                  explanation={lastExplanation}
                  canExportPdf={canUseScientific}
                  onDownloadPdf={() => {
                    if (!canUseScientific) {
                      openUpgradeModal('scientific_locked');
                      return;
                    }
                    const exprText = expression.trim() || resultDisplay;
                    downloadCalculationPdfReport({
                      title: 'Calculation Report',
                      expression: exprText,
                      result: resultDisplay,
                      explanation:
                        lastExplanation ??
                        buildCalculationExplanation({
                          expression: exprText,
                          resultFormatted: resultDisplay,
                          angleUnit,
                          detailLevel: 'detailed',
                        }),
                      accountEmail: authUser?.email,
                      planName: PLANS[plan].name,
                    });
                  }}
                  onToggleScientific={(enabled) => {
                    setScientificMode(enabled);
                    if (enabled && canUseScientific) {
                      setShowGraph(true);
                    }
                  }}
                  onToggleAngleUnit={() =>
                    setAngleUnit((prev) => (prev === 'deg' ? 'rad' : 'deg'))
                  }
                  onRequestScientificUpgrade={() =>
                    openUpgradeModal('scientific_locked')
                  }
                  onExpressionChange={handleExpressionChange}
                  onDigitOrDot={handleDigitOrDot}
                  onOperator={handleOperator}
                  onPercent={handlePercent}
                  onToggleSign={handleToggleSign}
                  onScientificFunction={handleScientificFunction}
                  onScientificConstant={handleScientificConstant}
                  onExponent={handleExponent}
                  onParenthesis={handleParenthesis}
                  onBackspace={handleBackspace}
                  onClear={handleClear}
                  onEvaluate={handleEvaluate}
                  onUseConvertedValue={(val) => {
                    setErrorMessage(null);
                    setJustEvaluated(false);
                    setLastExplanation(null);
                    setExpression(val);
                  }}
                />

                <div className="lg:col-span-5 min-w-0 space-y-6">
                  {effectiveGraphOpen && (
                    <GraphPanel
                      expression={graphExpression}
                      onExpressionChange={(nextExpr) => {
                        setGraphExpression(nextExpr);
                        setGraphSyncedFromCalculator(false);
                      }}
                      angleUnit={graphAngleUnit}
                      onAngleUnitChange={setGraphAngleUnit}
                      syncedFromCalculator={graphSyncedFromCalculator}
                      onClose={() => setShowGraph(false)}
                    />
                  )}

                  <HistoryPanel
                    items={history}
                    historyLimit={PLANS[plan].historyLimit}
                    totalSaved={totalSavedCount}
                    historyLimitReached={
                      PLANS[plan].historyLimit !== null &&
                      (totalSavedCount ?? history.length) >=
                        PLANS[plan].historyLimit
                    }
                    historySaveBlocked={historySaveBlocked}
                    deletingId={deletingHistoryId}
                    canDownloadPdf={canUseScientific}
                    onRecall={handleRecallHistory}
                    onDeleteItem={handleDeleteHistoryItem}
                    onDownloadItemPdf={(item) => {
                      if (!canUseScientific) {
                        openUpgradeModal('scientific_locked');
                        return;
                      }
                      downloadCalculationPdfReport({
                        title: 'Saved Calculation Report',
                        expression: item.expression,
                        result: item.result,
                        explanation: buildCalculationExplanation({
                          expression: item.expression,
                          resultFormatted: item.result,
                          angleUnit,
                          detailLevel: 'detailed',
                        }),
                        accountEmail: authUser?.email,
                        planName: PLANS[plan].name,
                      });
                    }}
                    onClear={handleClearHistory}
                    onUpgradeToPro={() => openUpgradeModal('history_limit_reached')}
                  />
                </div>
              </div>
            ) : workspaceSection === 'financial' ? (
              <FinancialSuitePanel
                plan={plan}
                currency={currency}
                authUser={authUser}
                initialToolId={selectedFinancialTool}
                onRequestUpgrade={() => openUpgradeModal('manual')}
                onOpenAuth={() => openAuthModal('login')}
                onSavedCalculation={(record) => {
                  setHistory((prev) =>
                    capHistoryForPlan(
                      [
                        {
                          id: record.id,
                          expression: record.expression,
                          result: record.result,
                          timestamp: formatHistoryTime(record.createdAt),
                        },
                        ...prev,
                      ],
                      plan
                    )
                  );
                }}
              />
            ) : (
              <BusinessSuitePanel
                plan={plan}
                currency={currency}
                authUser={authUser}
                initialSubView={selectedBusinessSubView}
                initialToolId={selectedBusinessTool}
                onRequestUpgrade={() => openUpgradeModal('manual')}
                onOpenAuth={() => openAuthModal('login')}
                onSavedCalculation={(record) => {
                  setHistory((prev) =>
                    capHistoryForPlan(
                      [
                        {
                          id: record.id,
                          expression: record.expression,
                          result: record.result,
                          timestamp: formatHistoryTime(record.createdAt),
                        },
                        ...prev,
                      ],
                      plan
                    )
                  );
                }}
              />
            )}
          </section>
        ) : activeTab === 'plans' ? (
          <PlansView
            currentPlan={plan}
            subscriptionInfo={subscriptionInfo}
            currency={currency}
            detectedCountry={detectedCountry}
            authUser={authUser}
            runtimeConfig={runtimeConfig}
            subscriptionRecord={subscriptionRecord}
            submittingPlan={submittingPlan}
            checkoutError={checkoutError}
            onCurrencyChange={handleCurrencyChange}
            onSelectPlan={handleSelectPlan}
            onOpenAuth={() => openAuthModal('login')}
            onManagePaystackBilling={handleManagePaystackBilling}
            isManagingBilling={isManagingBilling}
            isDark={isDark}
            onToggleTheme={handleToggleTheme}
          />
        ) : (
          <DashboardView
            authUser={authUser}
            dashboard={dashboardData}
            isLoading={dashboardLoading}
            showAdBanner={canShowDashboardAds}
            showGateAdBanner={canShowCalculatorAds}
            currency={currency}
            runtimeConfig={runtimeConfig}
            paystackConfigured={Boolean(runtimeConfig?.configured)}
            paystackMode={runtimeConfig?.mode ?? 'unconfigured'}
            isDark={isDark}
            isRenewing={submittingPlan !== null}
            onToggleTheme={handleToggleTheme}
            onCurrencyChange={handleCurrencyChange}
            onOpenAuth={(mode) => openAuthModal(mode)}
            onLogout={handleLogout}
            onRefresh={loadDashboard}
            onOpenPlans={() => setActiveTab('plans')}
            onRenewPlan={(planId) => startPaystackCheckout(planId)}
            onOpenFinancialSuite={() =>
              handleLaunchCalculator({ workspaceSection: 'financial' })
            }
            onOpenBusinessWorkspace={() =>
              handleLaunchCalculator({
                workspaceSection: 'business',
                businessSubView: 'workspace',
              })
            }
            onManagePaystackBilling={handleManagePaystackBilling}
            onCancelSubscription={handleCancelSubscription}
            isManagingBilling={isManagingBilling}
          />
        )}
      </main>

      <Footer
        currency={currency}
        proPriceLabel={getConfiguredPlanPriceLabel('pro', currency, runtimeConfig?.plans)}
        bizPriceLabel={getConfiguredPlanPriceLabel('business', currency, runtimeConfig?.plans)}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onSelectTab={handleSelectTab}
        onOpenPlans={() => handleSelectTab('plans')}
        onOpenInfoPage={(pageId) => setInfoPage(pageId)}
      />

      <InfoModal pageId={infoPage} onClose={() => setInfoPage(null)} />

      <UpgradeModal
        isOpen={modalOpen}
        reason={modalReason}
        currentPlan={plan}
        currency={currency}
        authUser={authUser}
        runtimeConfig={runtimeConfig}
        isSubmitting={submittingPlan !== null}
        checkoutError={checkoutError}
        onCurrencyChange={handleCurrencyChange}
        onClose={() => setModalOpen(false)}
        onRequireAuth={(intendedPlan) => {
          setPendingUpgradePlan(intendedPlan);
          setModalOpen(false);
          openAuthModal(
            'login',
            fmt(t.notices.signInForPlan, {
              plan: t.plans[intendedPlan].name,
              price: getConfiguredPlanPriceLabel(
                intendedPlan,
                currency,
                runtimeConfig?.plans
              ),
            })
          );
        }}
        onConfirmPlan={(selected) => startPaystackCheckout(selected)}
      />

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        subtitle={authModalSubtitle}
        onClose={() => {
          setPendingUpgradePlan(null);
          setAuthModalOpen(false);
        }}
        onAuthenticated={handleAuthenticated}
      />

      {preferenceToast && (
        <div
          key={preferenceToast.id}
          role="status"
          aria-live="polite"
          data-testid="preference-toast"
          className="fixed bottom-5 end-5 z-50 max-w-[calc(100vw-2rem)] flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-3.5 py-2.5 text-xs font-medium text-slate-900 dark:text-slate-100 shadow-lg shadow-slate-950/15 dark:shadow-black/40"
        >
          {preferenceToast.icon === 'dark' ? (
            <Moon className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400 shrink-0" aria-hidden="true" />
          ) : preferenceToast.icon === 'light' ? (
            <Sun className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" aria-hidden="true" />
          ) : (
            <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">{preferenceToast.message}</span>
          <button
            type="button"
            onClick={dismissPreferenceToast}
            aria-label={t.notices.dismiss}
            className="ms-1 p-0.5 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
