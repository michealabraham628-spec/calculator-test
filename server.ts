import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  detectCountryAndCurrency,
  isSupportedCurrency,
  normalizeCurrency,
  type PaidPlanId,
  type SupportedCurrency,
} from './src/server/currency.ts';
import {
  addOneMonthIso,
  buildInitializePayload,
  buildWebhookEventKey,
  createDefaultFreeSubscriptionRecord,
  generatePaystackReference,
  getExpectedPlanConfig,
  getExpiredFeatureErrorMessage,
  getPublicPaystackConfig,
  isAdEligibleForPlan,
  isPaidPlanId,
  isSubscriptionExpired,
  isValidEmail,
  isValidPaystackReference,
  isValidSubscriptionCode,
  loadPaystackConfig,
  normalizeEmail,
  processPaystackWebhookEvent,
  resolveEffectivePlan,
  resolveSubscriptionState,
  sanitizeCallbackUrl,
  validateEnvironmentStartup,
  verifyPaystackCurrencySupport,
  verifyPaystackPlanWithApi,
  verifyPaystackTransactionData,
  verifyWebhookSignature,
  type PaystackSubscriptionRecord,
} from './src/server/paystack.ts';
import {
  createDataStore,
  getCurrentPeriodKey,
  type DataStore,
  type UserProfileRecord,
} from './src/server/storage.ts';
import {
  AUTH_COOKIE_NAMES,
  SupabaseAuthError,
  clearAuthCookies,
  createSupabaseAuthClient,
  getSessionSigningSecret,
  hasTrustedMutationOrigin,
  isValidPassword,
  parseCookieHeader,
  readGuestQuotaFromCookies,
  setAuthCookies,
  setGuestQuotaCookie,
  type AuthUser,
  type SupabaseAuthClient,
} from './src/server/supabaseAuth.ts';
import {
  evaluateExpression,
  usesScientificFeatures,
  type AngleUnit,
} from './src/utils/calculator.ts';
import { buildCalculationExplanation } from './src/utils/explanations.ts';
import {
  createDefaultPriceOptions,
  createDefaultWorkspace,
  evaluateBusinessTool,
  evaluateFinancialTool,
  getReportingPeriodMeta,
  isBusinessToolId,
  isFinancialToolId,
  normalizeWorkspaceData,
  syncWorkspaceWithProject,
  type ReportingPeriodId,
  type SmartWorkspaceData,
  type WorkspacePriceOption,
  type WorkspaceProduct,
  type WorkspaceProject,
  type WorkspaceSavedCalculation,
  type WorkspaceScenario,
} from './src/utils/financialTools.ts';

const currentModuleUrl = import.meta.url;
const __filename = currentModuleUrl
  ? fileURLToPath(currentModuleUrl)
  : path.resolve(process.cwd(), 'server.ts');
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const PAYSTACK_API_BASE = 'https://api.paystack.co';

const PLAN_LIMITS = {
  free: null,
  pro: null,
  business: null,
} as const;

const FREE_HISTORY_LIMIT = 10;

export interface ServerDependencies {
  env?: Record<string, string | undefined>;
  dataStore?: DataStore;
  authClient?: SupabaseAuthClient | null;
  fetchImpl?: typeof fetch;
}

interface RequestWithAuth extends Request {
  authUser?: AuthUser | null;
  authAccessToken?: string | null;
}

function getRequestOrigin(req: Request): string {
  const forwardedProto = req.get('x-forwarded-proto');
  const proto = forwardedProto ? forwardedProto.split(',')[0].trim() : req.protocol;
  const host = req.get('x-forwarded-host') || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function getUsagePeriodKey(sub: PaystackSubscriptionRecord | null): string {
  if (sub?.currentPeriodStart && sub.planId !== 'free') {
    const parsed = new Date(sub.currentPeriodStart);
    if (!Number.isNaN(parsed.getTime())) {
      return `cycle_${parsed.toISOString().slice(0, 10)}`;
    }
  }
  return getCurrentPeriodKey();
}

export function createNumeraApp(deps: ServerDependencies = {}): {
  app: Express;
  dataStore: DataStore;
  authClient: SupabaseAuthClient | null;
} {
  const env = deps.env ?? process.env;
  const dataStore = deps.dataStore ?? createDataStore(env);
  const authClient =
    deps.authClient !== undefined ? deps.authClient : createSupabaseAuthClient(env);
  const fetchImpl = deps.fetchImpl ?? fetch;
  const sessionSecret = getSessionSigningSecret(env);

  const app = express();
  app.set('trust proxy', 1);

  const resolveSubscriptionForUser = async (
    user: AuthUser,
    fallbackCurrency: SupportedCurrency = 'USD'
  ): Promise<PaystackSubscriptionRecord> => {
    let record = await dataStore.getSubscriptionByUserId(user.id);
    if (!record) {
      const byEmail = await dataStore.getSubscriptionByEmail(user.email);
      if (byEmail) {
        if (!byEmail.userId) {
          record = await dataStore.upsertSubscription({
            ...byEmail,
            userId: user.id,
            updatedAt: new Date().toISOString(),
          });
        } else {
          record = byEmail;
        }
      }
    }

    if (!record) {
      record = await dataStore.upsertSubscription(
        createDefaultFreeSubscriptionRecord({
          email: user.email,
          userId: user.id,
          currency: fallbackCurrency,
        })
      );
      return record;
    }

    // Retain plan identity (Pro or Business) when a paid subscription expires or is cancelled.
    // Never convert planId to 'free' or delete any calculations, projects, or workspace data.
    if (record.planId !== 'free' && isSubscriptionExpired(record)) {
      const targetStatus = record.status === 'cancelled' ? 'cancelled' : 'expired';
      if (record.status !== targetStatus || record.nextPaymentDate !== null) {
        record = await dataStore.upsertSubscription({
          ...record,
          status: targetStatus,
          nextPaymentDate: null,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    return record;
  };

  const ensureProfileForUser = async (
    user: AuthUser,
    req: Request
  ): Promise<UserProfileRecord> => {
    const existing = await dataStore.getProfileById(user.id);
    if (existing) return existing;

    const detected = detectCountryAndCurrency(req.headers);
    const nowIso = new Date().toISOString();
    const created: UserProfileRecord = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      preferredCurrency: detected.currency,
      detectedCountry: detected.countryCode,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    return dataStore.upsertProfile(created);
  };

  const attachAuth = async (
    req: RequestWithAuth,
    res: Response
  ): Promise<AuthUser | null> => {
    if (!authClient) {
      req.authUser = null;
      req.authAccessToken = null;
      return null;
    }

    const authHeader = req.get('authorization');
    const bearerToken =
      authHeader && authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : '';
    const cookies = parseCookieHeader(req.get('cookie'));
    const accessToken = bearerToken || cookies[AUTH_COOKIE_NAMES.accessToken] || '';
    const refreshToken = cookies[AUTH_COOKIE_NAMES.refreshToken] || '';

    if (accessToken) {
      try {
        const user = await authClient.getUser(accessToken);
        req.authUser = user;
        req.authAccessToken = accessToken;
        return user;
      } catch {
        // Fall through to refresh token if present
      }
    }

    if (refreshToken && !bearerToken) {
      try {
        const refreshed = await authClient.refreshSession(refreshToken);
        setAuthCookies(req, res, refreshed);
        req.authUser = refreshed.user;
        req.authAccessToken = refreshed.accessToken;
        return refreshed.user;
      } catch {
        clearAuthCookies(req, res);
      }
    }

    req.authUser = null;
    req.authAccessToken = null;
    return null;
  };

  const requireAuth = async (
    req: RequestWithAuth,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const method = req.method.toUpperCase();
    if (
      (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') &&
      req.get('cookie') &&
      !req.get('authorization') &&
      !hasTrustedMutationOrigin(req)
    ) {
      res.status(403).json({ error: 'Cross-site request blocked.' });
      return;
    }

    const user = await attachAuth(req, res);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    next();
  };

  // --- Paystack Webhook (MUST run BEFORE express.json to preserve raw Buffer body) ---
  app.post(
    '/api/paystack/webhook',
    express.raw({ type: 'application/json', limit: '1mb' }),
    async (req: Request, res: Response) => {
      const config = loadPaystackConfig(env);
      if (!config.webhookSecret) {
        res.status(503).json({ error: 'Paystack webhook secret is not configured.' });
        return;
      }

      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const signature = req.get('x-paystack-signature');

      if (!verifyWebhookSignature(rawBody, signature, config.webhookSecret)) {
        res.status(401).json({ error: 'Invalid Paystack webhook signature.' });
        return;
      }

      let parsedEvent: unknown;
      try {
        parsedEvent = JSON.parse(rawBody.toString('utf8'));
      } catch {
        res.status(400).json({ error: 'Invalid JSON payload.' });
        return;
      }

      const eventObj =
        typeof parsedEvent === 'object' && parsedEvent !== null
          ? (parsedEvent as Record<string, unknown>)
          : {};
      const eventName = typeof eventObj.event === 'string' ? eventObj.event : 'unknown';
      const dataObj =
        typeof eventObj.data === 'object' && eventObj.data !== null
          ? (eventObj.data as Record<string, unknown>)
          : {};

      const eventKey = buildWebhookEventKey(eventName, dataObj, rawBody);
      const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');

      try {
        if (await dataStore.hasWebhookEvent(eventKey)) {
          res.status(200).json({ received: true, duplicate: true });
          return;
        }
      } catch {
        res.status(500).json({ error: 'Unable to check webhook idempotency.' });
        return;
      }

      const customer =
        typeof dataObj.customer === 'object' && dataObj.customer !== null
          ? (dataObj.customer as Record<string, unknown>)
          : null;
      const customerEmail =
        typeof customer?.email === 'string' && isValidEmail(customer.email)
          ? normalizeEmail(customer.email)
          : null;

      let existing: PaystackSubscriptionRecord | null = null;
      if (customerEmail) {
        try {
          existing = await dataStore.getSubscriptionByEmail(customerEmail);
        } catch {
          res.status(500).json({ error: 'Unable to load subscriber record.' });
          return;
        }
      }

      const outcome = processPaystackWebhookEvent(parsedEvent, config, existing);

      let resolvedTxUserId: string | null = existing?.userId ?? null;
      const metaObj =
        typeof dataObj.metadata === 'object' && dataObj.metadata !== null
          ? (dataObj.metadata as Record<string, unknown>)
          : null;
      if (!resolvedTxUserId && typeof metaObj?.userId === 'string' && metaObj.userId.trim()) {
        resolvedTxUserId = metaObj.userId.trim();
      }

      try {
        const txUpdate = outcome.transactionUpdate;
        const existingTx = txUpdate
          ? await dataStore.getTransactionByReference(txUpdate.reference)
          : null;

        if (!resolvedTxUserId && existingTx?.userId) {
          resolvedTxUserId = existingTx.userId;
        }
        if (!resolvedTxUserId && customerEmail) {
          const matchedProfile = await dataStore.getProfileByEmail(customerEmail);
          if (matchedProfile?.id) {
            resolvedTxUserId = matchedProfile.id;
          }
        }

        const alreadyVerifiedSuccess =
          eventName === 'charge.success' && existingTx?.status === 'success';

        if (alreadyVerifiedSuccess) {
          if (
            existing &&
            outcome.record &&
            ((!existing.subscriptionCode && outcome.record.subscriptionCode) ||
              (!existing.customerCode && outcome.record.customerCode) ||
              (!existing.userId && resolvedTxUserId))
          ) {
            await dataStore.upsertSubscription({
              ...existing,
              userId: existing.userId ?? resolvedTxUserId ?? null,
              subscriptionCode: existing.subscriptionCode ?? outcome.record.subscriptionCode,
              customerCode: existing.customerCode ?? outcome.record.customerCode,
              updatedAt: new Date().toISOString(),
            });
          }

          await dataStore.recordWebhookEvent({
            eventKey,
            eventType: eventName,
            reference:
              typeof dataObj.reference === 'string' ? dataObj.reference.trim() : null,
            email: customerEmail,
            payloadHash,
            status: 'ignored',
            processedAt: new Date().toISOString(),
          });

          res.status(200).json({ received: true, duplicate: true });
          return;
        }

        if (txUpdate) {
          if (existingTx) {
            await dataStore.updateTransactionByReference(txUpdate.reference, {
              userId: existingTx.userId ?? resolvedTxUserId ?? null,
              paidAmountMinor: txUpdate.paidAmountMinor,
              status: txUpdate.status,
              failureReason: txUpdate.failureReason,
              paidAt: txUpdate.paidAt,
              verifiedAt: new Date().toISOString(),
            });
          } else {
            await dataStore.createPendingTransaction({
              reference: txUpdate.reference,
              userId: resolvedTxUserId,
              email: txUpdate.email,
              planId: txUpdate.planId,
              currency: txUpdate.currency,
              expectedAmountMinor: txUpdate.expectedAmountMinor,
              paidAmountMinor: txUpdate.paidAmountMinor,
              status: txUpdate.status,
              paystackTransactionId:
                dataObj.id !== undefined && dataObj.id !== null ? String(dataObj.id) : null,
              paystackPlanCode: null,
              channel: typeof dataObj.channel === 'string' ? dataObj.channel : null,
              failureReason: txUpdate.failureReason,
              paidAt: txUpdate.paidAt,
              verifiedAt: new Date().toISOString(),
            });
          }
        }

        if (outcome.action === 'upsert_subscription' && outcome.record) {
          const recordToSave: PaystackSubscriptionRecord =
            !outcome.record.userId && resolvedTxUserId
              ? { ...outcome.record, userId: resolvedTxUserId }
              : outcome.record;
          const savedSub = await dataStore.upsertSubscription(recordToSave);
          if (outcome.resetMonthlyUsage && savedSub.userId) {
            await dataStore.resetMonthlyUsage(
              savedSub.userId,
              getUsagePeriodKey(savedSub)
            );
          }
        }

        await dataStore.recordWebhookEvent({
          eventKey,
          eventType: eventName,
          reference:
            typeof dataObj.reference === 'string' ? dataObj.reference.trim() : null,
          email: customerEmail,
          payloadHash,
          status:
            outcome.action === 'upsert_subscription'
              ? 'processed'
              : outcome.action === 'rejected_mismatch'
                ? 'failed'
                : 'ignored',
          processedAt: new Date().toISOString(),
        });
      } catch {
        res.status(500).json({ error: 'Unable to persist webhook update.' });
        return;
      }

      res.status(200).json({ received: true });
    }
  );

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      storage: dataStore.mode,
      authConfigured: Boolean(authClient),
    });
  });

  // Public runtime config + server-side country/currency detection + live Paystack plan verification
  const sendPublicConfig = async (req: Request, res: Response) => {
    const config = loadPaystackConfig(env);
    const detected = detectCountryAndCurrency(req.headers);
    const forceRefresh = req.query.refresh === '1';
    const currencyVerification = await verifyPaystackCurrencySupport(config, fetchImpl, {
      useCache: !forceRefresh && fetchImpl === fetch,
    });
    res.json({
      ...getPublicPaystackConfig(config, currencyVerification),
      authConfigured: Boolean(authClient),
      detectedCountry: detected.countryCode,
      detectedCurrency: detected.currency,
      detectionSource: detected.source,
    });
  };

  app.get('/api/config', sendPublicConfig);
  app.get('/api/paystack/config', sendPublicConfig);

  // --- Supabase Auth Routes ---
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    if (!authClient) {
      res.status(503).json({ error: 'Authentication service is not configured.' });
      return;
    }

    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { email, password, fullName } = body as {
      email?: unknown;
      password?: unknown;
      fullName?: unknown;
    };

    if (typeof email !== 'string' || !isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    const pwdCheck = isValidPassword(typeof password === 'string' ? password : '');
    if (!pwdCheck.ok) {
      res.status(400).json({ error: pwdCheck.error });
      return;
    }

    const cleanName =
      typeof fullName === 'string' ? fullName.trim().slice(0, 80) : undefined;
    const normalizedEmail = normalizeEmail(email);

    try {
      const outcome = await authClient.signUp({
        email: normalizedEmail,
        password: password as string,
        fullName: cleanName,
      });

      const session =
        outcome.session ??
        (await authClient.signInWithPassword({
          email: normalizedEmail,
          password: password as string,
        }));

      const detected = detectCountryAndCurrency(req.headers);
      const nowIso = new Date().toISOString();
      const activeUser = session.user.id ? session.user : outcome.user;
      if (activeUser.id) {
        await dataStore
          .upsertProfile({
            id: activeUser.id,
            email: activeUser.email,
            fullName: cleanName || activeUser.fullName,
            preferredCurrency: detected.currency,
            detectedCountry: detected.countryCode,
            createdAt: nowIso,
            updatedAt: nowIso,
          })
          .catch(() => {
            // Non-fatal if profile table migration pending
          });
        await resolveSubscriptionForUser(activeUser, detected.currency).catch(() => {
          // Non-fatal if subscription table migration pending
        });
      }

      setAuthCookies(req, res, session);
      res.status(201).json({
        authenticated: true,
        user: activeUser,
      });
    } catch (err) {
      if (err instanceof SupabaseAuthError) {
        res.status(err.statusCode >= 400 && err.statusCode < 500 ? err.statusCode : 400).json({
          error: err.message,
        });
        return;
      }
      res.status(502).json({ error: 'Unable to complete registration right now.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    if (!authClient) {
      res.status(503).json({ error: 'Authentication service is not configured.' });
      return;
    }

    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { email, password } = body as { email?: unknown; password?: unknown };

    if (typeof email !== 'string' || !isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length === 0) {
      res.status(400).json({ error: 'Enter your password.' });
      return;
    }

    try {
      const session = await authClient.signInWithPassword({
        email: normalizeEmail(email),
        password,
      });

      setAuthCookies(req, res, session);
      const profile = await ensureProfileForUser(session.user, req).catch(() => null);
      const detected = detectCountryAndCurrency(req.headers);
      const subscription = await resolveSubscriptionForUser(
        session.user,
        profile?.preferredCurrency ?? detected.currency
      ).catch(() => null);
      const subState = resolveSubscriptionState(subscription);

      res.json({
        authenticated: true,
        user: session.user,
        profile,
        effectivePlan: subState.effectivePlan,
        planIdentity: subState.planIdentity,
        subscriptionState: subState.state,
        isSubscriptionExpired: subState.isExpired,
        expiredAt: subState.expiredAt,
      });
    } catch (err) {
      if (err instanceof SupabaseAuthError) {
        res.status(401).json({
          error: err.message,
        });
        return;
      }
      res.status(502).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
    if (!authClient) {
      res.status(503).json({ error: 'Authentication service is not configured.' });
      return;
    }

    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { email } = body as { email?: unknown };
    if (typeof email !== 'string' || !isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    try {
      await authClient.sendPasswordReset({
        email: normalizeEmail(email),
        redirectTo: `${getRequestOrigin(req)}/?auth=reset`,
      });
    } catch {
      // Do not leak whether an email exists
    }

    res.json({
      sent: true,
      message:
        'If an account exists for that email, a password reset link has been sent.',
    });
  });

  app.post('/api/auth/exchange', async (req: Request, res: Response) => {
    if (!authClient) {
      res.status(503).json({ error: 'Authentication service is not configured.' });
      return;
    }

    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { accessToken, refreshToken, tokenHash, type } = body as {
      accessToken?: unknown;
      refreshToken?: unknown;
      tokenHash?: unknown;
      type?: unknown;
    };

    try {
      if (
        typeof tokenHash === 'string' &&
        tokenHash.trim() &&
        (type === 'signup' || type === 'recovery' || type === 'email')
      ) {
        const session = await authClient.verifyOtp({
          tokenHash: tokenHash.trim(),
          type,
        });
        setAuthCookies(req, res, session);
        const profile = await ensureProfileForUser(session.user, req).catch(() => null);
        await resolveSubscriptionForUser(
          session.user,
          profile?.preferredCurrency ?? 'USD'
        ).catch(() => null);
        res.json({
          authenticated: true,
          user: session.user,
          recovery: type === 'recovery',
        });
        return;
      }

      if (typeof accessToken === 'string' && accessToken.trim()) {
        const user = await authClient.getUser(accessToken.trim());
        const cleanRefresh =
          typeof refreshToken === 'string' ? refreshToken.trim() : '';
        setAuthCookies(req, res, {
          accessToken: accessToken.trim(),
          refreshToken: cleanRefresh,
          expiresIn: 3600,
        });
        const profile = await ensureProfileForUser(user, req).catch(() => null);
        await resolveSubscriptionForUser(
          user,
          profile?.preferredCurrency ?? 'USD'
        ).catch(() => null);
        res.json({
          authenticated: true,
          user,
          recovery: type === 'recovery',
        });
        return;
      }

      res.status(400).json({ error: 'Invalid recovery or authentication tokens.' });
    } catch (err) {
      if (err instanceof SupabaseAuthError) {
        res.status(400).json({ error: err.message });
        return;
      }
      res.status(502).json({ error: 'Unable to verify authentication link.' });
    }
  });

  app.post('/api/auth/reset-password', requireAuth, async (req: RequestWithAuth, res: Response) => {
    if (!authClient || !req.authAccessToken) {
      res.status(401).json({ error: 'Valid recovery session is required.' });
      return;
    }

    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { password } = body as { password?: unknown };
    const pwdCheck = isValidPassword(typeof password === 'string' ? password : '');
    if (!pwdCheck.ok) {
      res.status(400).json({ error: pwdCheck.error });
      return;
    }

    try {
      const updatedUser = await authClient.updatePassword(
        req.authAccessToken,
        password as string
      );
      res.json({
        updated: true,
        user: updatedUser,
        message: 'Your password has been updated.',
      });
    } catch (err) {
      if (err instanceof SupabaseAuthError) {
        res.status(400).json({ error: err.message });
        return;
      }
      res.status(502).json({ error: 'Unable to update password right now.' });
    }
  });

  app.post('/api/auth/logout', async (req: RequestWithAuth, res: Response) => {
    const cookies = parseCookieHeader(req.get('cookie'));
    const accessToken = cookies[AUTH_COOKIE_NAMES.accessToken];
    if (authClient && accessToken) {
      await authClient.signOut(accessToken);
    }
    clearAuthCookies(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/session', async (req: RequestWithAuth, res: Response) => {
    const detected = detectCountryAndCurrency(req.headers);
    const user = await attachAuth(req, res);

    if (!user) {
      const cookies = parseCookieHeader(req.get('cookie'));
      const guestUsed = readGuestQuotaFromCookies(cookies, sessionSecret);
      res.json({
        authenticated: false,
        user: null,
        profile: null,
        effectivePlan: 'free',
        adEligible: true,
        subscriptionVerified: true,
        subscription: null,
        usage: {
          used: guestUsed,
          limit: PLAN_LIMITS.free,
          remaining: null,
          periodKey: getCurrentPeriodKey(),
        },
        history: {
          totalSaved: 0,
          limit: FREE_HISTORY_LIMIT,
          remainingSlots: FREE_HISTORY_LIMIT,
          limitReached: false,
        },
        detectedCountry: detected.countryCode,
        detectedCurrency: detected.currency,
      });
      return;
    }

    try {
      const profile = await ensureProfileForUser(user, req);
      const subscription = await resolveSubscriptionForUser(user, profile.preferredCurrency);
      const subState = resolveSubscriptionState(subscription);
      const effectivePlan = subState.effectivePlan;
      const periodKey = getUsagePeriodKey(subscription);
      const used = await dataStore.getMonthlyUsage(user.id, periodKey);
      const limit = PLAN_LIMITS[effectivePlan];
      const totalSaved = await dataStore.countCalculations(user.id, user.email);
      const historyLimit = effectivePlan === 'free' ? FREE_HISTORY_LIMIT : null;

      res.json({
        authenticated: true,
        user,
        profile,
        effectivePlan,
        planIdentity: subState.planIdentity,
        subscriptionState: subState.state,
        isSubscriptionExpired: subState.isExpired,
        expiredAt: subState.expiredAt,
        adEligible: isAdEligibleForPlan(effectivePlan),
        subscriptionVerified: true,
        subscription,
        usage: {
          used,
          limit,
          remaining: limit === null ? null : Math.max(0, limit - used),
          periodKey,
        },
        history: {
          totalSaved,
          limit: historyLimit,
          remainingSlots:
            historyLimit === null ? null : Math.max(0, historyLimit - totalSaved),
          limitReached: historyLimit !== null && totalSaved >= historyLimit,
        },
        detectedCountry: detected.countryCode,
        detectedCurrency: profile.preferredCurrency ?? detected.currency,
      });
    } catch {
      res.json({
        authenticated: true,
        user,
        profile: null,
        effectivePlan: 'free',
        planIdentity: 'free',
        subscriptionState: 'free',
        isSubscriptionExpired: false,
        expiredAt: null,
        adEligible: false,
        subscriptionVerified: false,
        subscription: null,
        usage: {
          used: 0,
          limit: PLAN_LIMITS.free,
          remaining: null,
          periodKey: getCurrentPeriodKey(),
        },
        history: {
          totalSaved: 0,
          limit: FREE_HISTORY_LIMIT,
          remainingSlots: FREE_HISTORY_LIMIT,
          limitReached: false,
        },
        detectedCountry: detected.countryCode,
        detectedCurrency: detected.currency,
      });
    }
  });

  // --- Protected Account & Dashboard Routes ---
  app.patch('/api/account/currency', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { currency } = body as { currency?: unknown };
    const normalized = typeof currency === 'string' ? currency.trim().toUpperCase() : '';

    if (!isSupportedCurrency(normalized)) {
      res.status(400).json({ error: 'Currency must be NGN or USD.' });
      return;
    }

    try {
      const current = await ensureProfileForUser(user, req);
      const nowIso = new Date().toISOString();
      const updated = await dataStore.upsertProfile({
        ...current,
        preferredCurrency: normalized,
        updatedAt: nowIso,
      });

      // Keep Free default subscription currency aligned without touching paid subscriptions
      const sub = await resolveSubscriptionForUser(user, normalized);
      if (sub.planId === 'free' && sub.currency !== normalized) {
        await dataStore.upsertSubscription({
          ...sub,
          currency: normalized,
          updatedAt: nowIso,
        });
      }

      res.json({ profile: updated });
    } catch {
      res.status(500).json({ error: 'Unable to save currency preference.' });
    }
  });

  app.get('/api/dashboard', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    try {
      const profile = await ensureProfileForUser(user, req);
      const subscription = await resolveSubscriptionForUser(user, profile.preferredCurrency);
      const subState = resolveSubscriptionState(subscription);
      const effectivePlan = subState.effectivePlan;
      const periodKey = getUsagePeriodKey(subscription);
      const used = await dataStore.getMonthlyUsage(user.id, periodKey);
      const limit = PLAN_LIMITS[effectivePlan];
      const transactions = await dataStore.listTransactionsByUser(user.id, user.email, 30);
      const totalSaved = await dataStore.countCalculations(user.id, user.email);
      const historyLimit = effectivePlan === 'free' ? FREE_HISTORY_LIMIT : null;
      const calculations =
        effectivePlan === 'pro' || effectivePlan === 'business'
          ? await dataStore.listCalculations(user.id, user.email, null)
          : await dataStore.listCalculations(user.id, user.email, FREE_HISTORY_LIMIT);

      res.json({
        user,
        profile,
        effectivePlan,
        planIdentity: subState.planIdentity,
        subscriptionState: subState.state,
        isSubscriptionExpired: subState.isExpired,
        expiredAt: subState.expiredAt,
        adEligible: isAdEligibleForPlan(effectivePlan),
        subscriptionVerified: true,
        subscription,
        usage: {
          used,
          limit,
          remaining: limit === null ? null : Math.max(0, limit - used),
          periodKey,
        },
        history: {
          totalSaved,
          limit: historyLimit,
          remainingSlots:
            historyLimit === null ? null : Math.max(0, historyLimit - totalSaved),
          limitReached: historyLimit !== null && totalSaved >= historyLimit,
        },
        transactions,
        calculations,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load customer dashboard.' });
    }
  });

  // --- Server-Enforced Calculations & Quotas ---
  app.post('/api/calculations/evaluate', async (req: RequestWithAuth, res: Response) => {
    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { expression, angleUnit: rawAngleUnit } = body as {
      expression?: unknown;
      angleUnit?: unknown;
    };
    const angleUnit: AngleUnit = rawAngleUnit === 'rad' ? 'rad' : 'deg';

    if (typeof expression !== 'string' || !expression.trim()) {
      res.status(400).json({ error: 'Expression is required.' });
      return;
    }
    if (expression.length > 500) {
      res.status(400).json({ error: 'Expression is too long.' });
      return;
    }

    const isScientificExpr = usesScientificFeatures(expression);
    const user = await attachAuth(req, res);

    if (!user) {
      if (isScientificExpr) {
        res.status(403).json({
          error:
            'Scientific calculator functions (sin, cos, tan, log, ln, exponents) require a Pro or Business plan.',
          upgradeRequired: true,
          effectivePlan: 'free',
        });
        return;
      }

      const cookies = parseCookieHeader(req.get('cookie'));
      const used = readGuestQuotaFromCookies(cookies, sessionSecret);

      const evalResult = evaluateExpression(expression, {
        allowScientific: false,
        angleUnit,
      });
      if (!evalResult.ok) {
        res.status(400).json({ error: evalResult.error });
        return;
      }

      const nextUsed = used + 1;
      setGuestQuotaCookie(req, res, nextUsed, sessionSecret);
      res.json({
        ok: true,
        value: evalResult.value,
        formatted: evalResult.formatted,
        explanation: buildCalculationExplanation({
          expression,
          resultFormatted: evalResult.formatted,
          angleUnit,
          detailLevel: 'standard',
        }),
        effectivePlan: 'free',
        historyLimit: FREE_HISTORY_LIMIT,
        usage: {
          used: nextUsed,
          limit: PLAN_LIMITS.free,
          remaining: null,
          periodKey: getCurrentPeriodKey(),
        },
      });
      return;
    }

    try {
      const subscription = await resolveSubscriptionForUser(user);
      const subState = resolveSubscriptionState(subscription);
      const effectivePlan = subState.effectivePlan;
      const canUseScientific = effectivePlan === 'pro' || effectivePlan === 'business';

      if (isScientificExpr && !canUseScientific) {
        res.status(403).json({
          error: getExpiredFeatureErrorMessage(
            subState,
            'Scientific calculator functions (sin, cos, tan, log, ln, exponents) require a Pro or Business plan.'
          ),
          upgradeRequired: true,
          subscriptionExpired: subState.isExpired,
          planIdentity: subState.planIdentity,
          subscriptionState: subState.state,
          effectivePlan,
        });
        return;
      }

      const periodKey = getUsagePeriodKey(subscription);
      const used = await dataStore.getMonthlyUsage(user.id, periodKey);
      const limit = PLAN_LIMITS[effectivePlan];

      if (limit !== null && used >= limit) {
        res.status(403).json({
          error:
            `Monthly plan limit reached (${used} of ${limit} calculations). Upgrade for unlimited.`,
          limitReached: true,
          effectivePlan,
          usage: {
            used,
            limit,
            remaining: 0,
            periodKey,
          },
        });
        return;
      }

      const evalResult = evaluateExpression(expression, {
        allowScientific: canUseScientific,
        angleUnit,
      });
      if (!evalResult.ok) {
        res.status(400).json({ error: evalResult.error });
        return;
      }

      const nextUsed = await dataStore.incrementMonthlyUsage(user.id, periodKey);
      let savedRecord = null;
      let historySaveBlocked = false;
      let totalSaved = await dataStore.countCalculations(user.id, user.email);

      if (canUseScientific) {
        savedRecord = await dataStore.insertCalculation({
          userId: user.id,
          email: user.email,
          expression: expression.trim(),
          result: evalResult.formatted,
        });
        totalSaved += 1;
      } else if (totalSaved < FREE_HISTORY_LIMIT) {
        try {
          savedRecord = await dataStore.insertCalculation({
            userId: user.id,
            email: user.email,
            expression: expression.trim(),
            result: evalResult.formatted,
          });
          totalSaved += 1;
        } catch (insertErr) {
          const msg = insertErr instanceof Error ? insertErr.message : '';
          if (msg.includes('FREE_HISTORY_LIMIT_REACHED')) {
            historySaveBlocked = true;
            totalSaved = await dataStore.countCalculations(user.id, user.email);
          } else {
            throw insertErr;
          }
        }
      } else {
        historySaveBlocked = true;
      }

      const historyLimit = canUseScientific ? null : FREE_HISTORY_LIMIT;
      const historyLimitReached =
        historyLimit !== null && totalSaved >= historyLimit;

      res.json({
        ok: true,
        value: evalResult.value,
        formatted: evalResult.formatted,
        explanation: buildCalculationExplanation({
          expression,
          resultFormatted: evalResult.formatted,
          angleUnit,
          detailLevel: canUseScientific ? 'detailed' : 'standard',
        }),
        effectivePlan,
        savedCalculation: savedRecord,
        historyLimit,
        totalSaved,
        historyLimitReached,
        historySaveBlocked,
        usage: {
          used: nextUsed,
          limit,
          remaining: limit === null ? null : Math.max(0, limit - nextUsed),
          periodKey,
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to verify calculation quota.' });
    }
  });

  app.get('/api/calculations/history', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    try {
      const subscription = await resolveSubscriptionForUser(user);
      const subState = resolveSubscriptionState(subscription);
      const effectivePlan = subState.effectivePlan;
      const rawLimit = Number(req.query.limit);
      const totalSaved = await dataStore.countCalculations(user.id, user.email);

      if (effectivePlan === 'free') {
        const freeLimit =
          Number.isInteger(rawLimit) && rawLimit > 0
            ? Math.min(FREE_HISTORY_LIMIT, rawLimit)
            : FREE_HISTORY_LIMIT;
        const calculations = await dataStore.listCalculations(user.id, user.email, freeLimit);
        res.json({
          calculations,
          historyLimit: FREE_HISTORY_LIMIT,
          totalSaved,
          historyLimitReached: totalSaved >= FREE_HISTORY_LIMIT,
          effectivePlan,
          planIdentity: subState.planIdentity,
          subscriptionState: subState.state,
          isSubscriptionExpired: subState.isExpired,
        });
        return;
      }

      const paidLimit =
        Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(10000, rawLimit) : null;
      const calculations = await dataStore.listCalculations(user.id, user.email, paidLimit);
      res.json({
        calculations,
        historyLimit: null,
        totalSaved,
        historyLimitReached: false,
        effectivePlan,
        planIdentity: subState.planIdentity,
        subscriptionState: subState.state,
        isSubscriptionExpired: subState.isExpired,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load calculation history.' });
    }
  });

  app.post('/api/calculations/history', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { expression, result } = body as {
      expression?: unknown;
      result?: unknown;
    };

    if (typeof expression !== 'string' || !expression.trim() || expression.length > 500) {
      res.status(400).json({ error: 'Valid calculation expression is required.' });
      return;
    }
    if (typeof result !== 'string' || !result.trim() || result.length > 200) {
      res.status(400).json({ error: 'Valid calculation result is required.' });
      return;
    }

    try {
      const subscription = await resolveSubscriptionForUser(user);
      const subState = resolveSubscriptionState(subscription);
      const effectivePlan = subState.effectivePlan;

      if (effectivePlan === 'free' && usesScientificFeatures(expression)) {
        res.status(403).json({
          error: getExpiredFeatureErrorMessage(
            subState,
            'Scientific calculator functions require a Pro or Business plan.'
          ),
          upgradeRequired: true,
          subscriptionExpired: subState.isExpired,
          planIdentity: subState.planIdentity,
          subscriptionState: subState.state,
          effectivePlan,
        });
        return;
      }

      const totalSaved = await dataStore.countCalculations(user.id, user.email);
      if (effectivePlan === 'free' && totalSaved >= FREE_HISTORY_LIMIT) {
        res.status(403).json({
          error:
            'Free plan history limit reached (10 of 10 saved records). Delete an old saved record to create space or upgrade to Pro for unlimited history.',
          historyLimitReached: true,
          historyLimit: FREE_HISTORY_LIMIT,
          totalSaved,
          upgradeRequired: true,
          effectivePlan,
        });
        return;
      }

      let created;
      try {
        created = await dataStore.insertCalculation({
          userId: user.id,
          email: user.email,
          expression: expression.trim(),
          result: result.trim(),
        });
      } catch (insertErr) {
        const msg = insertErr instanceof Error ? insertErr.message : '';
        if (msg.includes('FREE_HISTORY_LIMIT_REACHED')) {
          const currentTotal = await dataStore.countCalculations(user.id, user.email);
          res.status(403).json({
            error:
              'Free plan history limit reached (10 of 10 saved records). Delete an old saved record to create space or upgrade to Pro for unlimited history.',
            historyLimitReached: true,
            historyLimit: FREE_HISTORY_LIMIT,
            totalSaved: currentTotal,
            upgradeRequired: true,
            effectivePlan: 'free',
          });
          return;
        }
        throw insertErr;
      }

      const nextTotal = totalSaved + 1;
      const historyLimit = effectivePlan === 'free' ? FREE_HISTORY_LIMIT : null;
      res.status(201).json({
        ok: true,
        calculation: created,
        totalSaved: nextTotal,
        historyLimit,
        historyLimitReached: historyLimit !== null && nextTotal >= historyLimit,
        effectivePlan,
      });
    } catch {
      res.status(500).json({ error: 'Unable to save calculation history record.' });
    }
  });

  app.delete('/api/calculations/history/:id', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!rawId || rawId.length > 128) {
      res.status(400).json({ error: 'Valid calculation record ID is required.' });
      return;
    }

    try {
      const deleted = await dataStore.deleteCalculationById(rawId, user.id, user.email);
      if (!deleted) {
        res.status(404).json({ error: 'Saved calculation record not found.' });
        return;
      }

      const subscription = await resolveSubscriptionForUser(user);
      const effectivePlan = resolveEffectivePlan(subscription);
      const totalSaved = await dataStore.countCalculations(user.id, user.email);
      const historyLimit = effectivePlan === 'free' ? FREE_HISTORY_LIMIT : null;

      res.json({
        ok: true,
        deletedId: rawId,
        totalSaved,
        historyLimit,
        historyLimitReached: historyLimit !== null && totalSaved >= historyLimit,
        effectivePlan,
      });
    } catch {
      res.status(500).json({ error: 'Unable to delete calculation record.' });
    }
  });

  app.delete('/api/calculations/history', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    try {
      await dataStore.clearCalculations(user.id, user.email);
      res.json({ ok: true, totalSaved: 0, historyLimitReached: false });
    } catch {
      res.status(500).json({ error: 'Unable to clear calculation history.' });
    }
  });

  // --- Pro Advanced Financial Calculators ---
  app.post('/api/tools/financial', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { toolId, inputs, currency: rawCurrency, saveToHistory } = body as {
      toolId?: unknown;
      inputs?: unknown;
      currency?: unknown;
      saveToHistory?: unknown;
    };

    if (!isFinancialToolId(toolId)) {
      res.status(400).json({ error: 'Select a valid Pro financial calculator.' });
      return;
    }

    try {
      const subscription = await resolveSubscriptionForUser(user);
      const subState = resolveSubscriptionState(subscription);
      const effectivePlan = subState.effectivePlan;
      if (effectivePlan !== 'pro' && effectivePlan !== 'business') {
        res.status(403).json({
          error: getExpiredFeatureErrorMessage(
            subState,
            'Advanced financial calculators require a Pro or Business subscription.'
          ),
          upgradeRequired: true,
          subscriptionExpired: subState.isExpired,
          planIdentity: subState.planIdentity,
          subscriptionState: subState.state,
          effectivePlan,
        });
        return;
      }

      const profile = await ensureProfileForUser(user, req);
      const currency: SupportedCurrency = isSupportedCurrency(rawCurrency)
        ? rawCurrency
        : profile.preferredCurrency;
      const safeInputs =
        typeof inputs === 'object' && inputs !== null && !Array.isArray(inputs)
          ? (inputs as Record<string, unknown>)
          : {};

      const evaluated = evaluateFinancialTool(toolId, safeInputs, currency);
      if (!evaluated.ok) {
        res.status(400).json({ error: evaluated.error });
        return;
      }

      let savedCalculation = null;
      if (saveToHistory === true) {
        const primaryMetric = evaluated.metrics[0];
        const rawResult = primaryMetric?.value ?? evaluated.summary.slice(0, 60);
        const resultWithCurrency =
          rawResult.includes('₦') || rawResult.includes('$')
            ? rawResult
            : `${rawResult} (${currency})`;
        savedCalculation = await dataStore.insertCalculation({
          userId: user.id,
          email: user.email,
          expression: `${evaluated.title} (${primaryMetric?.label ?? 'Result'} · ${currency})`,
          result: resultWithCurrency,
        });
      }

      res.json({
        ...evaluated,
        currency,
        effectivePlan,
        savedCalculation,
      });
    } catch {
      res.status(500).json({ error: 'Unable to evaluate financial calculation.' });
    }
  });

  // --- Business Calculators & Smart Workspace ---
  app.post('/api/tools/business', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { toolId, inputs, currency: rawCurrency, saveToHistory } = body as {
      toolId?: unknown;
      inputs?: unknown;
      currency?: unknown;
      saveToHistory?: unknown;
    };

    if (!isBusinessToolId(toolId)) {
      res.status(400).json({ error: 'Select a valid Business calculator.' });
      return;
    }

    try {
      const subscription = await resolveSubscriptionForUser(user);
      const subState = resolveSubscriptionState(subscription);
      const effectivePlan = subState.effectivePlan;
      if (effectivePlan !== 'business') {
        res.status(403).json({
          error: getExpiredFeatureErrorMessage(
            subState,
            'Business calculators require a Business subscription.'
          ),
          upgradeRequired: true,
          subscriptionExpired: subState.isExpired,
          planIdentity: subState.planIdentity,
          subscriptionState: subState.state,
          effectivePlan,
        });
        return;
      }

      const profile = await ensureProfileForUser(user, req);
      const currency: SupportedCurrency = isSupportedCurrency(rawCurrency)
        ? rawCurrency
        : profile.preferredCurrency;
      const safeInputs =
        typeof inputs === 'object' && inputs !== null && !Array.isArray(inputs)
          ? (inputs as Record<string, unknown>)
          : {};

      const evaluated = evaluateBusinessTool(toolId, safeInputs, currency);
      if (!evaluated.ok) {
        res.status(400).json({ error: evaluated.error });
        return;
      }

      let savedCalculation = null;
      if (saveToHistory === true) {
        const primaryMetric = evaluated.metrics[0];
        const rawResult = primaryMetric?.value ?? evaluated.summary.slice(0, 60);
        const resultWithCurrency =
          rawResult.includes('₦') || rawResult.includes('$')
            ? rawResult
            : `${rawResult} (${currency})`;
        savedCalculation = await dataStore.insertCalculation({
          userId: user.id,
          email: user.email,
          expression: `${evaluated.title} (${primaryMetric?.label ?? 'Result'} · ${currency})`,
          result: resultWithCurrency,
        });
      }

      res.json({
        ...evaluated,
        currency,
        effectivePlan,
        savedCalculation,
      });
    } catch {
      res.status(500).json({ error: 'Unable to evaluate business calculation.' });
    }
  });

  app.get('/api/business/workspace', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    try {
      const subscription = await resolveSubscriptionForUser(user);
      const subState = resolveSubscriptionState(subscription);
      const effectivePlan = subState.effectivePlan;
      if (effectivePlan !== 'business') {
        res.status(403).json({
          error: getExpiredFeatureErrorMessage(
            subState,
            'Smart Workspace requires a Business subscription.'
          ),
          upgradeRequired: true,
          subscriptionExpired: subState.isExpired,
          planIdentity: subState.planIdentity,
          subscriptionState: subState.state,
          effectivePlan,
        });
        return;
      }

      const existing = await dataStore.getBusinessWorkspace(user.id);
      const workspace = normalizeWorkspaceData(existing?.workspace ?? createDefaultWorkspace());
      res.json({
        workspace,
        persisted: Boolean(existing),
        effectivePlan,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load Smart Workspace.' });
    }
  });

  app.put('/api/business/workspace', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    try {
      const subscription = await resolveSubscriptionForUser(user);
      const subState = resolveSubscriptionState(subscription);
      const effectivePlan = subState.effectivePlan;
      if (effectivePlan !== 'business') {
        res.status(403).json({
          error: getExpiredFeatureErrorMessage(
            subState,
            'Smart Workspace requires a Business subscription.'
          ),
          upgradeRequired: true,
          subscriptionExpired: subState.isExpired,
          planIdentity: subState.planIdentity,
          subscriptionState: subState.state,
          effectivePlan,
        });
        return;
      }

      const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
      const rawWs = (body as { workspace?: unknown }).workspace;
      if (typeof rawWs !== 'object' || rawWs === null || Array.isArray(rawWs)) {
        res.status(400).json({ error: 'Valid workspace data is required.' });
        return;
      }
      const wsObj = rawWs as Record<string, unknown>;
      const nowIso = new Date().toISOString();

      const sanitizeProductsList = (rawList: unknown): { ok: true; items: WorkspaceProduct[] } | { ok: false; error: string } => {
        const rawProducts = Array.isArray(rawList) ? rawList.slice(0, 50) : [];
        const products: WorkspaceProduct[] = [];
        for (let i = 0; i < rawProducts.length; i += 1) {
          const item = rawProducts[i];
          if (typeof item !== 'object' || item === null) continue;
          const p = item as Record<string, unknown>;
          const name =
            typeof p.name === 'string' && p.name.trim()
              ? p.name.trim().slice(0, 60)
              : `Product ${i + 1}`;
          const unitCost = Number(p.unitCost ?? 0);
          const sellingPrice = Number(p.sellingPrice ?? 0);
          const monthlyUnits = Number(p.monthlyUnits ?? 0);
          const allocatedOverhead = Number(p.allocatedOverhead ?? 0);
          if (
            !Number.isFinite(unitCost) ||
            unitCost < 0 ||
            !Number.isFinite(sellingPrice) ||
            sellingPrice < 0 ||
            !Number.isFinite(monthlyUnits) ||
            monthlyUnits < 0 ||
            !Number.isFinite(allocatedOverhead) ||
            allocatedOverhead < 0
          ) {
            return { ok: false, error: `Product "${name}" has invalid numeric values.` };
          }
          products.push({
            id:
              typeof p.id === 'string' && p.id.trim()
                ? p.id.trim().slice(0, 48)
                : `prod_${i + 1}`,
            name,
            unitCost,
            sellingPrice,
            monthlyUnits,
            allocatedOverhead,
          });
        }
        return { ok: true, items: products };
      };

      const sanitizeScenariosList = (rawList: unknown): { ok: true; items: WorkspaceScenario[] } | { ok: false; error: string } => {
        const rawScenarios = Array.isArray(rawList) ? rawList.slice(0, 20) : [];
        const scenarios: WorkspaceScenario[] = [];
        for (let i = 0; i < rawScenarios.length; i += 1) {
          const item = rawScenarios[i];
          if (typeof item !== 'object' || item === null) continue;
          const s = item as Record<string, unknown>;
          const name =
            typeof s.name === 'string' && s.name.trim()
              ? s.name.trim().slice(0, 60)
              : `Scenario ${i + 1}`;
          const priceChangePct = Number(s.priceChangePct ?? 0);
          const costChangePct = Number(s.costChangePct ?? 0);
          const volumeChangePct = Number(s.volumeChangePct ?? 0);
          const overheadChangePct = Number(s.overheadChangePct ?? 0);
          if (
            !Number.isFinite(priceChangePct) ||
            priceChangePct < -100 ||
            priceChangePct > 1000 ||
            !Number.isFinite(costChangePct) ||
            costChangePct < -100 ||
            costChangePct > 1000 ||
            !Number.isFinite(volumeChangePct) ||
            volumeChangePct < -100 ||
            volumeChangePct > 1000 ||
            !Number.isFinite(overheadChangePct) ||
            overheadChangePct < -100 ||
            overheadChangePct > 1000
          ) {
            return { ok: false, error: `Scenario "${name}" has out-of-range percentage values.` };
          }
          scenarios.push({
            id:
              typeof s.id === 'string' && s.id.trim()
                ? s.id.trim().slice(0, 48)
                : `scen_${i + 1}`,
            name,
            priceChangePct,
            costChangePct,
            volumeChangePct,
            overheadChangePct,
          });
        }
        return { ok: true, items: scenarios };
      };

      const sanitizePriceOptionsList = (
        rawList: unknown
      ): { ok: true; items: WorkspacePriceOption[] } | { ok: false; error: string } => {
        if (!Array.isArray(rawList)) {
          return { ok: true, items: createDefaultPriceOptions() };
        }
        const rawOptions = rawList.slice(0, 12);
        const options: WorkspacePriceOption[] = [];
        for (let i = 0; i < rawOptions.length; i += 1) {
          const item = rawOptions[i];
          if (typeof item !== 'object' || item === null) continue;
          const o = item as Record<string, unknown>;
          const label =
            typeof o.label === 'string' && o.label.trim()
              ? o.label.trim().slice(0, 50)
              : `Option ${String.fromCharCode(65 + (i % 26))}`;
          const sellingPrice = Number(o.sellingPrice ?? 0);
          const unitCost = Number(o.unitCost ?? 0);
          const expectedUnits = Number(o.expectedUnits ?? 0);
          const fixedOverhead = Number(o.fixedOverhead ?? 0);
          if (
            !Number.isFinite(sellingPrice) ||
            sellingPrice < 0 ||
            !Number.isFinite(unitCost) ||
            unitCost < 0 ||
            !Number.isFinite(expectedUnits) ||
            expectedUnits < 0 ||
            !Number.isFinite(fixedOverhead) ||
            fixedOverhead < 0
          ) {
            return { ok: false, error: `Price option "${label}" has invalid numeric values.` };
          }
          options.push({
            id:
              typeof o.id === 'string' && o.id.trim()
                ? o.id.trim().slice(0, 48)
                : `opt_${i + 1}`,
            label,
            sellingPrice,
            unitCost,
            expectedUnits,
            fixedOverhead,
          });
        }
        return { ok: true, items: options };
      };

      const sanitizeSavedCalculationsList = (
        rawList: unknown
      ): { ok: true; items: WorkspaceSavedCalculation[] } | { ok: false; error: string } => {
        if (!Array.isArray(rawList)) {
          return { ok: true, items: [] };
        }
        const out: WorkspaceSavedCalculation[] = [];
        for (let i = 0; i < Math.min(rawList.length, 40); i += 1) {
          const item = rawList[i];
          if (typeof item !== 'object' || item === null) continue;
          const c = item as Record<string, unknown>;
          const toolId = c.toolId;
          if (!isBusinessToolId(toolId) && !isFinancialToolId(toolId)) {
            return { ok: false, error: 'Saved project calculation references an unsupported calculator.' };
          }
          const name =
            typeof c.name === 'string' && c.name.trim()
              ? c.name.trim().slice(0, 80)
              : `Calculation ${i + 1}`;
          const calcCurrency: SupportedCurrency = isSupportedCurrency(c.currency)
            ? c.currency
            : 'NGN';
          const rawInputs =
            typeof c.inputs === 'object' && c.inputs !== null && !Array.isArray(c.inputs)
              ? (c.inputs as Record<string, unknown>)
              : {};
          const cleanInputs: Record<string, string> = {};
          for (const [k, v] of Object.entries(rawInputs).slice(0, 20)) {
            if (typeof k === 'string' && k.trim() && (typeof v === 'string' || typeof v === 'number')) {
              cleanInputs[k.trim().slice(0, 40)] = String(v).slice(0, 60);
            }
          }
          const evaluated = isBusinessToolId(toolId)
            ? evaluateBusinessTool(toolId, cleanInputs, calcCurrency)
            : evaluateFinancialTool(toolId, cleanInputs, calcCurrency);
          if (!evaluated.ok) {
            return { ok: false, error: `${name}: ${evaluated.error}` };
          }
          const primaryMetric = evaluated.metrics[0];
          out.push({
            id:
              typeof c.id === 'string' && c.id.trim()
                ? c.id.trim().slice(0, 48)
                : `wscalc_${i + 1}`,
            name,
            toolId,
            inputs: cleanInputs,
            currency: calcCurrency,
            primaryMetricLabel: primaryMetric?.label ?? 'Result',
            primaryMetricValue: primaryMetric?.value ?? evaluated.summary.slice(0, 60),
            summary: evaluated.summary,
            note: typeof c.note === 'string' ? c.note.trim().slice(0, 200) : undefined,
            createdAt:
              typeof c.createdAt === 'string' && c.createdAt.trim()
                ? c.createdAt.trim().slice(0, 40)
                : nowIso,
            updatedAt: nowIso,
          });
        }
        return { ok: true, items: out };
      };

      const sanitizeProjectObj = (
        projObj: Record<string, unknown>,
        index: number
      ): { ok: true; project: WorkspaceProject } | { ok: false; error: string } => {
        const name =
          typeof projObj.name === 'string' && projObj.name.trim()
            ? projObj.name.trim().slice(0, 80)
            : `Project ${index + 1}`;
        const businessName =
          typeof projObj.businessName === 'string' && projObj.businessName.trim()
            ? projObj.businessName.trim().slice(0, 80)
            : 'My Business Workspace';
        const projectCurrency: SupportedCurrency = isSupportedCurrency(projObj.currency)
          ? projObj.currency
          : 'NGN';
        const rawPeriod = projObj.reportingPeriod;
        const reportingPeriod: ReportingPeriodId =
          rawPeriod === 'monthly' ||
          rawPeriod === 'quarterly' ||
          rawPeriod === 'annual' ||
          rawPeriod === 'custom'
            ? rawPeriod
            : 'monthly';
        const periodMeta = getReportingPeriodMeta(
          reportingPeriod,
          typeof projObj.reportingPeriodLabel === 'string'
            ? projObj.reportingPeriodLabel.slice(0, 60)
            : undefined
        );
        const monthlyFixedOverhead = Number(projObj.monthlyFixedOverhead ?? 0);
        const taxRatePct = Number(projObj.taxRatePct ?? 0);
        if (
          !Number.isFinite(monthlyFixedOverhead) ||
          monthlyFixedOverhead < 0 ||
          monthlyFixedOverhead > 1e12 ||
          !Number.isFinite(taxRatePct) ||
          taxRatePct < 0 ||
          taxRatePct > 100
        ) {
          return {
            ok: false,
            error: `Overhead and tax rate in "${name}" must be valid non-negative numbers.`,
          };
        }

        const prods = sanitizeProductsList(projObj.products);
        if (!prods.ok) return { ok: false, error: prods.error };
        const scens = sanitizeScenariosList(projObj.scenarios);
        if (!scens.ok) return { ok: false, error: scens.error };
        const opts = sanitizePriceOptionsList(projObj.priceOptions);
        if (!opts.ok) return { ok: false, error: opts.error };
        const calcs = sanitizeSavedCalculationsList(projObj.savedCalculations);
        if (!calcs.ok) return { ok: false, error: calcs.error };

        return {
          ok: true,
          project: {
            id:
              typeof projObj.id === 'string' && projObj.id.trim()
                ? projObj.id.trim().slice(0, 48)
                : `proj_${index + 1}`,
            name,
            businessName,
            currency: projectCurrency,
            reportingPeriod: periodMeta.id,
            reportingPeriodLabel: periodMeta.label,
            monthlyFixedOverhead,
            taxRatePct,
            products: prods.items,
            scenarios: scens.items,
            priceOptions: opts.items,
            savedCalculations: calcs.items,
            createdAt:
              typeof projObj.createdAt === 'string' && projObj.createdAt.trim()
                ? projObj.createdAt.trim().slice(0, 40)
                : nowIso,
            updatedAt: nowIso,
          },
        };
      };

      const rawProjects = Array.isArray(wsObj.projects) ? wsObj.projects.slice(0, 20) : null;
      const sanitizedProjects: WorkspaceProject[] = [];
      if (rawProjects && rawProjects.length > 0) {
        for (let i = 0; i < rawProjects.length; i += 1) {
          const item = rawProjects[i];
          if (typeof item !== 'object' || item === null || Array.isArray(item)) continue;
          const result = sanitizeProjectObj(item as Record<string, unknown>, i);
          if (!result.ok) {
            res.status(400).json({ error: result.error });
            return;
          }
          sanitizedProjects.push(result.project);
        }
      }

      if (sanitizedProjects.length === 0) {
        const singleResult = sanitizeProjectObj(
          {
            id: typeof wsObj.activeProjectId === 'string' ? wsObj.activeProjectId : 'proj_default',
            name:
              typeof wsObj.businessName === 'string' && wsObj.businessName.trim()
                ? wsObj.businessName
                : 'Primary Business Project',
            businessName: wsObj.businessName,
            currency: wsObj.currency,
            reportingPeriod: wsObj.reportingPeriod,
            reportingPeriodLabel: wsObj.reportingPeriodLabel,
            monthlyFixedOverhead: wsObj.monthlyFixedOverhead,
            taxRatePct: wsObj.taxRatePct,
            products: wsObj.products,
            scenarios: wsObj.scenarios,
            priceOptions: wsObj.priceOptions,
            savedCalculations: wsObj.savedCalculations,
          },
          0
        );
        if (!singleResult.ok) {
          res.status(400).json({ error: singleResult.error });
          return;
        }
        sanitizedProjects.push(singleResult.project);
      }

      const activeProjectId =
        typeof wsObj.activeProjectId === 'string' &&
        sanitizedProjects.some((p) => p.id === wsObj.activeProjectId)
          ? wsObj.activeProjectId
          : sanitizedProjects[0].id;

      const sanitizedWorkspace = syncWorkspaceWithProject(
        {
          businessName: sanitizedProjects[0].businessName,
          currency: sanitizedProjects[0].currency,
          monthlyFixedOverhead: sanitizedProjects[0].monthlyFixedOverhead,
          taxRatePct: sanitizedProjects[0].taxRatePct,
          products: sanitizedProjects[0].products,
          scenarios: sanitizedProjects[0].scenarios,
          projects: sanitizedProjects,
          activeProjectId,
          updatedAt: nowIso,
        },
        activeProjectId
      );

      const saved = await dataStore.upsertBusinessWorkspace({
        userId: user.id,
        email: user.email,
        workspace: sanitizedWorkspace,
        updatedAt: nowIso,
      });

      res.json({
        workspace: normalizeWorkspaceData(saved.workspace),
        persisted: true,
        effectivePlan,
      });
    } catch {
      res.status(500).json({ error: 'Unable to save Smart Workspace. Make sure Supabase schema updates are applied.' });
    }
  });

  app.delete('/api/business/workspace', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    try {
      const subscription = await resolveSubscriptionForUser(user);
      const subState = resolveSubscriptionState(subscription);
      const effectivePlan = subState.effectivePlan;
      if (effectivePlan !== 'business') {
        res.status(403).json({
          error: getExpiredFeatureErrorMessage(
            subState,
            'Smart Workspace requires a Business subscription.'
          ),
          upgradeRequired: true,
          subscriptionExpired: subState.isExpired,
          planIdentity: subState.planIdentity,
          subscriptionState: subState.state,
          effectivePlan,
        });
        return;
      }

      await dataStore.deleteBusinessWorkspace(user.id);
      res.json({ ok: true, workspace: createDefaultWorkspace() });
    } catch {
      res.status(500).json({ error: 'Unable to reset Smart Workspace.' });
    }
  });

  // --- Protected Paystack Payment Routes ---
  app.post('/api/paystack/initialize', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const config = loadPaystackConfig(env);
    if (!config.secretKey) {
      res.status(503).json({
        configured: false,
        error: 'Paystack is not configured on the server.',
      });
      return;
    }

    const user = req.authUser!;
    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { planId, currency, callbackUrl, billingInterval, interval } = body as {
      planId?: unknown;
      currency?: unknown;
      callbackUrl?: unknown;
      billingInterval?: unknown;
      interval?: unknown;
    };

    const requestedInterval = billingInterval ?? interval;
    if (requestedInterval !== undefined && requestedInterval !== 'monthly') {
      res.status(400).json({ error: 'Paid subscriptions are billed monthly only.' });
      return;
    }

    if (!isPaidPlanId(planId)) {
      res.status(400).json({ error: 'Select a valid paid plan (pro or business).' });
      return;
    }

    const detected = detectCountryAndCurrency(req.headers);
    const chosenCurrency: SupportedCurrency = isSupportedCurrency(currency)
      ? currency
      : normalizeCurrency(currency, detected.currency);

    const expected = getExpectedPlanConfig(planId, chosenCurrency, config);
    if (!expected.planCode) {
      res.status(400).json({
        error: `${chosenCurrency} subscriptions for ${planId} are not available on this Paystack account yet. Switch to ${
          chosenCurrency === 'USD' ? 'NGN' : 'USD'
        } to subscribe.`,
      });
      return;
    }

    const planCheck = await verifyPaystackPlanWithApi({
      secretKey: config.secretKey,
      planCode: expected.planCode,
      expectedPlanId: planId,
      expectedCurrency: chosenCurrency,
      expectedAmountMinor: expected.amountMinor,
      fetchImpl,
      useCache: fetchImpl === fetch,
    });
    if (planCheck.blocked) {
      const otherCurrency: SupportedCurrency = chosenCurrency === 'USD' ? 'NGN' : 'USD';
      res.status(400).json({
        error: `${planCheck.reason ?? `${chosenCurrency} monthly checkout is unavailable for ${planId}.`} Switch to ${otherCurrency} or update your Paystack plan configuration.`,
        planVerification: planCheck,
      });
      return;
    }

    const safeCallbackUrl = sanitizeCallbackUrl(
      typeof callbackUrl === 'string' ? callbackUrl : undefined,
      getRequestOrigin(req)
    );
    const reference = generatePaystackReference(planId);

    const payload = buildInitializePayload({
      planId,
      currency: chosenCurrency,
      email: user.email,
      userId: user.id,
      reference,
      callbackUrl: safeCallbackUrl,
      config,
    });

    try {
      await dataStore.createPendingTransaction({
        reference,
        userId: user.id,
        email: user.email,
        planId,
        currency: chosenCurrency,
        expectedAmountMinor: expected.amountMinor,
        paidAmountMinor: null,
        status: 'pending',
        paystackTransactionId: null,
        paystackPlanCode: expected.planCode,
        channel: null,
        failureReason: null,
        paidAt: null,
        verifiedAt: null,
      });

      const upstream = await fetchImpl(`${PAYSTACK_API_BASE}/transaction/initialize`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const result = (await upstream.json()) as {
        status?: boolean;
        message?: string;
        data?: {
          authorization_url?: string;
          access_code?: string;
          reference?: string;
        };
      };

      if (!upstream.ok || !result.status || !result.data?.authorization_url) {
        const msg = result.message || 'Paystack initialization failed.';
        const currencyUnsupported =
          /currency|not supported|unsupported|merchant/i.test(msg);
        await dataStore.updateTransactionByReference(reference, {
          status: 'failed',
          failureReason: msg,
        });
        res.status(currencyUnsupported ? 400 : 502).json({
          error: currencyUnsupported
            ? `${chosenCurrency} payments are not enabled on this Paystack account yet. Switch to ${
                chosenCurrency === 'USD' ? 'NGN' : 'USD'
              } to continue.`
            : result.message || 'Unable to initialize Paystack transaction.',
        });
        return;
      }

      res.json({
        authorizationUrl: result.data.authorization_url,
        accessCode: result.data.access_code ?? null,
        reference: result.data.reference ?? reference,
        currency: chosenCurrency,
        amountMinor: expected.amountMinor,
      });
    } catch {
      res.status(502).json({
        error: 'Unable to reach Paystack right now. Please try again.',
      });
    }
  });

  app.post('/api/paystack/verify', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const config = loadPaystackConfig(env);
    if (!config.secretKey) {
      res.status(503).json({
        configured: false,
        error: 'Paystack is not configured on the server.',
      });
      return;
    }

    const user = req.authUser!;
    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { reference } = body as { reference?: unknown };

    if (typeof reference !== 'string' || !isValidPaystackReference(reference)) {
      res.status(400).json({ error: 'Invalid Paystack transaction reference.' });
      return;
    }

    const cleanRef = reference.trim();

    try {
      const existingTx = await dataStore.getTransactionByReference(cleanRef);
      if (existingTx) {
        if (
          (existingTx.userId && existingTx.userId !== user.id) ||
          (existingTx.email && existingTx.email !== user.email)
        ) {
          res.status(403).json({ error: 'This payment reference belongs to another account.' });
          return;
        }
        if (existingTx.status === 'success') {
          const existingSub = await resolveSubscriptionForUser(user);
          res.json({
            verified: true,
            duplicate: true,
            planId: existingTx.planId,
            currency: existingTx.currency,
            subscription: existingSub,
            transaction: existingTx,
          });
          return;
        }
      }

      const upstream = await fetchImpl(
        `${PAYSTACK_API_BASE}/transaction/verify/${encodeURIComponent(cleanRef)}`,
        {
          headers: {
            Authorization: `Bearer ${config.secretKey}`,
          },
        }
      );

      const result = (await upstream.json()) as {
        status?: boolean;
        message?: string;
        data?: Record<string, unknown>;
      };

      if (!upstream.ok || !result.status || !result.data) {
        res.status(502).json({
          error: result.message || 'Unable to verify Paystack transaction.',
        });
        return;
      }

      const verifiedRef =
        typeof result.data.reference === 'string' ? result.data.reference.trim() : '';
      if (verifiedRef && verifiedRef !== cleanRef) {
        if (existingTx) {
          await dataStore.updateTransactionByReference(cleanRef, {
            status: 'mismatch',
            failureReason: 'Reference mismatch returned by Paystack.',
            verifiedAt: new Date().toISOString(),
          });
        }
        res.status(400).json({
          verified: false,
          error: 'Verified transaction reference mismatch.',
        });
        return;
      }

      const outcome = verifyPaystackTransactionData(
        result.data,
        config,
        existingTx
          ? {
              planId: existingTx.planId,
              currency: existingTx.currency,
              expectedAmountMinor: existingTx.expectedAmountMinor,
            }
          : undefined
      );

      if (!outcome.ok) {
        const failureStatus =
          outcome.reason === 'mismatch'
            ? 'mismatch'
            : outcome.reason === 'abandoned'
              ? 'abandoned'
              : 'failed';
        if (existingTx) {
          await dataStore.updateTransactionByReference(cleanRef, {
            paidAmountMinor: outcome.paidAmountMinor,
            status: failureStatus,
            failureReason: outcome.message,
            verifiedAt: new Date().toISOString(),
          });
        }
        res.status(outcome.reason === 'mismatch' ? 400 : 402).json({
          verified: false,
          status: failureStatus,
          cancelled: outcome.reason === 'abandoned',
          error: outcome.message,
        });
        return;
      }

      if (outcome.email !== user.email && (!existingTx || existingTx.userId !== user.id)) {
        res.status(403).json({
          verified: false,
          error: 'Transaction customer email does not match the signed-in account.',
        });
        return;
      }

      // Attempt to resolve subscription_code via Paystack /subscription if verify omitted it
      let subscriptionCode = outcome.subscriptionCode;
      let nextPaymentDate = outcome.nextPaymentDate;
      if (!subscriptionCode && outcome.customerCode) {
        try {
          const subLookup = await fetchImpl(
            `${PAYSTACK_API_BASE}/subscription?customer=${encodeURIComponent(
              outcome.customerCode
            )}`,
            {
              headers: {
                Authorization: `Bearer ${config.secretKey}`,
              },
            }
          );
          if (subLookup.ok) {
            const subPayload = (await subLookup.json()) as {
              status?: boolean;
              data?: Array<Record<string, unknown>>;
            };
            const matched = subPayload.data?.find((item) => {
              const planObj =
                typeof item.plan === 'object' && item.plan !== null
                  ? (item.plan as Record<string, unknown>)
                  : null;
              const code =
                typeof planObj?.plan_code === 'string' ? planObj.plan_code : '';
              return !outcome.planCode || code === outcome.planCode;
            });
            if (matched) {
              if (
                typeof matched.subscription_code === 'string' &&
                isValidSubscriptionCode(matched.subscription_code)
              ) {
                subscriptionCode = matched.subscription_code;
              }
              if (typeof matched.next_payment_date === 'string') {
                nextPaymentDate = matched.next_payment_date;
              }
            }
          }
        } catch {
          // Non-fatal; webhook also syncs subscription_code
        }
      }

      const nowIso = new Date().toISOString();
      const paidAtIso = outcome.paidAt ?? nowIso;
      const periodEndIso = nextPaymentDate ?? addOneMonthIso(paidAtIso);

      let updatedTx;
      if (existingTx) {
        updatedTx = await dataStore.updateTransactionByReference(cleanRef, {
          userId: user.id,
          paidAmountMinor: outcome.paidAmountMinor,
          status: 'success',
          paystackTransactionId: outcome.paystackTransactionId,
          paystackPlanCode: outcome.planCode,
          channel: outcome.channel,
          failureReason: null,
          paidAt: paidAtIso,
          verifiedAt: nowIso,
        });
      } else {
        updatedTx = await dataStore.createPendingTransaction({
          reference: cleanRef,
          userId: user.id,
          email: user.email,
          planId: outcome.planId,
          currency: outcome.currency,
          expectedAmountMinor: outcome.expectedAmountMinor,
          paidAmountMinor: outcome.paidAmountMinor,
          status: 'success',
          paystackTransactionId: outcome.paystackTransactionId,
          paystackPlanCode: outcome.planCode,
          channel: outcome.channel,
          failureReason: null,
          paidAt: paidAtIso,
          verifiedAt: nowIso,
        });
      }

      const existingSubscription =
        (await dataStore.getSubscriptionByUserId(user.id)) ??
        (await dataStore.getSubscriptionByEmail(user.email));

      const subscriptionRecord: PaystackSubscriptionRecord = {
        email: user.email,
        userId: user.id,
        planId: outcome.planId,
        currency: outcome.currency,
        status: 'active',
        billingInterval: 'monthly',
        paymentProvider: 'paystack',
        subscriptionCode,
        customerCode: outcome.customerCode,
        planCode: outcome.planCode,
        lastReference: cleanRef,
        lastPaymentDate: paidAtIso,
        currentPeriodStart: paidAtIso,
        currentPeriodEnd: periodEndIso,
        nextPaymentDate: periodEndIso,
        cancelledAt: null,
        createdAt: existingSubscription?.createdAt ?? paidAtIso,
        updatedAt: nowIso,
      };

      const savedSubscription = await dataStore.upsertSubscription(subscriptionRecord);
      const subState = resolveSubscriptionState(savedSubscription);
      await dataStore.resetMonthlyUsage(user.id, getUsagePeriodKey(savedSubscription));

      res.json({
        verified: true,
        planId: outcome.planId,
        currency: outcome.currency,
        effectivePlan: subState.effectivePlan,
        planIdentity: subState.planIdentity,
        subscriptionState: subState.state,
        isSubscriptionExpired: subState.isExpired,
        subscription: savedSubscription,
        transaction: updatedTx,
      });
    } catch {
      res.status(502).json({
        error: 'Unable to verify payment with Paystack right now.',
      });
    }
  });

  app.get('/api/paystack/subscription', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    try {
      const subscription = await resolveSubscriptionForUser(user);
      const subState = resolveSubscriptionState(subscription);
      res.json({
        subscription,
        effectivePlan: subState.effectivePlan,
        planIdentity: subState.planIdentity,
        subscriptionState: subState.state,
        isSubscriptionExpired: subState.isExpired,
        expiredAt: subState.expiredAt,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load subscription status.' });
    }
  });

  app.post('/api/paystack/manage-link', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const config = loadPaystackConfig(env);
    if (!config.secretKey) {
      res.status(503).json({ error: 'Paystack is not configured on the server.' });
      return;
    }

    const user = req.authUser!;
    try {
      const record = await resolveSubscriptionForUser(user);
      if (!record?.subscriptionCode || !isValidSubscriptionCode(record.subscriptionCode)) {
        res.status(404).json({
          error:
            'No recurring Paystack subscription code is linked yet. Refresh in a few seconds if you just subscribed.',
        });
        return;
      }

      const upstream = await fetchImpl(
        `${PAYSTACK_API_BASE}/subscription/${encodeURIComponent(
          record.subscriptionCode
        )}/manage/link`,
        {
          headers: {
            Authorization: `Bearer ${config.secretKey}`,
          },
        }
      );

      const result = (await upstream.json()) as {
        status?: boolean;
        message?: string;
        data?: { link?: string };
      };

      const link = result.data?.link;
      if (!upstream.ok || !result.status || typeof link !== 'string') {
        res.status(502).json({
          error: result.message || 'Unable to generate Paystack billing portal link.',
        });
        return;
      }

      const parsed = new URL(link);
      if (parsed.protocol !== 'https:') {
        res.status(502).json({ error: 'Invalid management link returned.' });
        return;
      }

      res.json({ link: parsed.toString() });
    } catch {
      res.status(502).json({ error: 'Unable to reach Paystack right now.' });
    }
  });

  app.post('/api/paystack/cancel', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const config = loadPaystackConfig(env);
    const user = req.authUser!;
    try {
      const record = await resolveSubscriptionForUser(user);
      if (!record || record.planId === 'free' || record.status === 'cancelled') {
        res.status(400).json({ error: 'No active paid subscription to cancel.' });
        return;
      }

      if (record.subscriptionCode && config.secretKey) {
        const subFetch = await fetchImpl(
          `${PAYSTACK_API_BASE}/subscription/${encodeURIComponent(
            record.subscriptionCode
          )}`,
          {
            headers: {
              Authorization: `Bearer ${config.secretKey}`,
            },
          }
        );
        if (subFetch.ok) {
          const subData = (await subFetch.json()) as {
            data?: { email_token?: string };
          };
          const emailToken = subData.data?.email_token;
          if (typeof emailToken === 'string' && emailToken) {
            await fetchImpl(`${PAYSTACK_API_BASE}/subscription/disable`, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${config.secretKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                code: record.subscriptionCode,
                token: emailToken,
              }),
            });
          }
        }
      }

      const nowIso = new Date().toISOString();
      const endMs = record.currentPeriodEnd ? Date.parse(record.currentPeriodEnd) : NaN;
      const alreadyExpired = Number.isNaN(endMs) || Date.now() >= endMs;
      const updated = await dataStore.upsertSubscription({
        ...record,
        status: alreadyExpired ? 'cancelled' : 'non-renewing',
        nextPaymentDate: null,
        cancelledAt: nowIso,
        updatedAt: nowIso,
      });

      const updatedState = resolveSubscriptionState(updated);
      res.json({
        cancelled: true,
        subscription: updated,
        effectivePlan: updatedState.effectivePlan,
        planIdentity: updatedState.planIdentity,
        subscriptionState: updatedState.state,
        isSubscriptionExpired: updatedState.isExpired,
        expiredAt: updatedState.expiredAt,
      });
    } catch {
      res.status(502).json({ error: 'Unable to cancel subscription right now.' });
    }
  });

  app.all('/api/*', (req: Request, res: Response) => {
    res.status(404).json({
      error: `API endpoint not found: ${req.method} ${req.path}`,
    });
  });

  return { app, dataStore, authClient };
}

async function startServer() {
  const diagnostics = validateEnvironmentStartup(process.env);
  console.log(
    `Numera startup check -> Supabase: ${
      diagnostics.supabaseConfigured ? 'configured' : 'memory-fallback'
    } | Paystack: ${diagnostics.paystackMode} | NGN plans: ${
      diagnostics.ngnPlanCodesConfigured ? 'ready' : 'missing'
    } | USD plans: ${diagnostics.usdPlanCodesConfigured ? 'ready' : 'not-set'}`
  );
  if (diagnostics.missingRequired.length > 0) {
    console.warn(
      `Numera missing env vars: ${diagnostics.missingRequired.join(', ')}`
    );
  }
  if (diagnostics.missingOptional.length > 0) {
    console.info(
      `Numera optional env vars not set: ${diagnostics.missingOptional.join(', ')}`
    );
  }

  const { app } = createNumeraApp();
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Numera server listening on http://localhost:${PORT}`);
  });
}

function isServerEntrypoint(): boolean {
  if (!import.meta.url || !process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename);
  } catch {
    return path.resolve(process.argv[1]) === __filename;
  }
}

if (isServerEntrypoint()) {
  startServer();
}
