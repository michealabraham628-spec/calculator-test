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
  generatePaystackReference,
  getExpectedPlanConfig,
  getPublicPaystackConfig,
  isAdEligibleForPlan,
  isPaidPlanId,
  isValidEmail,
  isValidPaystackReference,
  isValidSubscriptionCode,
  loadPaystackConfig,
  normalizeEmail,
  processPaystackWebhookEvent,
  resolveEffectivePlan,
  sanitizeCallbackUrl,
  validateEnvironmentStartup,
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
  createDefaultWorkspace,
  evaluateBusinessTool,
  evaluateFinancialTool,
  isBusinessToolId,
  isFinancialToolId,
  type SmartWorkspaceData,
  type WorkspaceProduct,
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
  free: 5,
  pro: 100,
  business: null,
} as const;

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
    user: AuthUser
  ): Promise<PaystackSubscriptionRecord | null> => {
    const byUser = await dataStore.getSubscriptionByUserId(user.id);
    if (byUser) return byUser;

    const byEmail = await dataStore.getSubscriptionByEmail(user.email);
    if (byEmail && !byEmail.userId) {
      const linked: PaystackSubscriptionRecord = {
        ...byEmail,
        userId: user.id,
        updatedAt: new Date().toISOString(),
      };
      await dataStore.upsertSubscription(linked);
      return linked;
    }
    return byEmail;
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

      try {
        if (outcome.transactionUpdate) {
          const txUpdate = outcome.transactionUpdate;
          const existingTx = await dataStore.getTransactionByReference(txUpdate.reference);
          if (existingTx) {
            await dataStore.updateTransactionByReference(txUpdate.reference, {
              paidAmountMinor: txUpdate.paidAmountMinor,
              status: txUpdate.status,
              failureReason: txUpdate.failureReason,
              paidAt: txUpdate.paidAt,
              verifiedAt: new Date().toISOString(),
            });
          } else {
            await dataStore.createPendingTransaction({
              reference: txUpdate.reference,
              userId: existing?.userId ?? null,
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
          const savedSub = await dataStore.upsertSubscription(outcome.record);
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

  // Public runtime config + server-side country/currency detection
  const sendPublicConfig = (req: Request, res: Response) => {
    const config = loadPaystackConfig(env);
    const detected = detectCountryAndCurrency(req.headers);
    res.json({
      ...getPublicPaystackConfig(config),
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
      const subscription = await resolveSubscriptionForUser(session.user).catch(() => null);
      const effectivePlan = resolveEffectivePlan(subscription);

      res.json({
        authenticated: true,
        user: session.user,
        profile,
        effectivePlan,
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
        await ensureProfileForUser(session.user, req).catch(() => null);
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
        await ensureProfileForUser(user, req).catch(() => null);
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
          remaining: Math.max(0, PLAN_LIMITS.free - guestUsed),
          periodKey: getCurrentPeriodKey(),
        },
        detectedCountry: detected.countryCode,
        detectedCurrency: detected.currency,
      });
      return;
    }

    try {
      const profile = await ensureProfileForUser(user, req);
      const subscription = await resolveSubscriptionForUser(user);
      const effectivePlan = resolveEffectivePlan(subscription);
      const periodKey = getUsagePeriodKey(subscription);
      const used = await dataStore.getMonthlyUsage(user.id, periodKey);
      const limit = PLAN_LIMITS[effectivePlan];

      res.json({
        authenticated: true,
        user,
        profile,
        effectivePlan,
        adEligible: isAdEligibleForPlan(effectivePlan),
        subscriptionVerified: true,
        subscription,
        usage: {
          used,
          limit,
          remaining: limit === null ? null : Math.max(0, limit - used),
          periodKey,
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
        adEligible: false,
        subscriptionVerified: false,
        subscription: null,
        usage: {
          used: 0,
          limit: PLAN_LIMITS.free,
          remaining: PLAN_LIMITS.free,
          periodKey: getCurrentPeriodKey(),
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
      const updated = await dataStore.upsertProfile({
        ...current,
        preferredCurrency: normalized,
        updatedAt: new Date().toISOString(),
      });
      res.json({ profile: updated });
    } catch {
      res.status(500).json({ error: 'Unable to save currency preference.' });
    }
  });

  app.get('/api/dashboard', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    try {
      const profile = await ensureProfileForUser(user, req);
      const subscription = await resolveSubscriptionForUser(user);
      const effectivePlan = resolveEffectivePlan(subscription);
      const periodKey = getUsagePeriodKey(subscription);
      const used = await dataStore.getMonthlyUsage(user.id, periodKey);
      const limit = PLAN_LIMITS[effectivePlan];
      const transactions = await dataStore.listTransactionsByUser(user.id, user.email, 30);
      const calculations =
        effectivePlan === 'pro' || effectivePlan === 'business'
          ? await dataStore.listCalculations(user.id, user.email, 500)
          : [];

      res.json({
        user,
        profile,
        effectivePlan,
        adEligible: isAdEligibleForPlan(effectivePlan),
        subscriptionVerified: true,
        subscription,
        usage: {
          used,
          limit,
          remaining: limit === null ? null : Math.max(0, limit - used),
          periodKey,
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
      const limit = PLAN_LIMITS.free;

      if (used >= limit) {
        res.status(403).json({
          error: 'Free calculation limit reached. Create an account or upgrade to continue.',
          limitReached: true,
          effectivePlan: 'free',
          usage: {
            used,
            limit,
            remaining: 0,
            periodKey: getCurrentPeriodKey(),
          },
        });
        return;
      }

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
        usage: {
          used: nextUsed,
          limit,
          remaining: Math.max(0, limit - nextUsed),
          periodKey: getCurrentPeriodKey(),
        },
      });
      return;
    }

    try {
      const subscription = await resolveSubscriptionForUser(user);
      const effectivePlan = resolveEffectivePlan(subscription);
      const canUseScientific = effectivePlan === 'pro' || effectivePlan === 'business';

      if (isScientificExpr && !canUseScientific) {
        res.status(403).json({
          error:
            'Scientific calculator functions (sin, cos, tan, log, ln, exponents) require a Pro or Business plan.',
          upgradeRequired: true,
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
            effectivePlan === 'pro'
              ? 'Monthly Pro limit reached (100 of 100 calculations). Upgrade to Business for unlimited.'
              : 'Free limit reached (5 of 5 calculations). Upgrade to Pro or Business to continue.',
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
      if (canUseScientific) {
        savedRecord = await dataStore.insertCalculation({
          userId: user.id,
          email: user.email,
          expression: expression.trim(),
          result: evalResult.formatted,
        });
      }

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
      const effectivePlan = resolveEffectivePlan(subscription);
      if (effectivePlan === 'free') {
        res.status(403).json({
          error: 'Cloud calculation history is a Pro and Business plan feature.',
        });
        return;
      }
      const rawLimit = Number(req.query.limit);
      const limit =
        Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(2000, rawLimit) : 1000;
      const calculations = await dataStore.listCalculations(user.id, user.email, limit);
      res.json({ calculations });
    } catch {
      res.status(500).json({ error: 'Unable to load calculation history.' });
    }
  });

  app.delete('/api/calculations/history', requireAuth, async (req: RequestWithAuth, res: Response) => {
    const user = req.authUser!;
    try {
      await dataStore.clearCalculations(user.id, user.email);
      res.json({ ok: true });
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
      const effectivePlan = resolveEffectivePlan(subscription);
      if (effectivePlan !== 'pro' && effectivePlan !== 'business') {
        res.status(403).json({
          error: 'Advanced financial calculators require a Pro or Business subscription.',
          upgradeRequired: true,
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
        savedCalculation = await dataStore.insertCalculation({
          userId: user.id,
          email: user.email,
          expression: `${evaluated.title} (${primaryMetric?.label ?? 'Result'})`,
          result: primaryMetric?.value ?? evaluated.summary.slice(0, 60),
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
      const effectivePlan = resolveEffectivePlan(subscription);
      if (effectivePlan !== 'business') {
        res.status(403).json({
          error: 'Business calculators require a Business subscription.',
          upgradeRequired: true,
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
        savedCalculation = await dataStore.insertCalculation({
          userId: user.id,
          email: user.email,
          expression: `${evaluated.title} (${primaryMetric?.label ?? 'Result'})`,
          result: primaryMetric?.value ?? evaluated.summary.slice(0, 60),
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
      const effectivePlan = resolveEffectivePlan(subscription);
      if (effectivePlan !== 'business') {
        res.status(403).json({
          error: 'Smart Workspace requires a Business subscription.',
          upgradeRequired: true,
          effectivePlan,
        });
        return;
      }

      const existing = await dataStore.getBusinessWorkspace(user.id);
      const workspace = existing?.workspace ?? createDefaultWorkspace();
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
      const effectivePlan = resolveEffectivePlan(subscription);
      if (effectivePlan !== 'business') {
        res.status(403).json({
          error: 'Smart Workspace requires a Business subscription.',
          upgradeRequired: true,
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
      const businessName =
        typeof wsObj.businessName === 'string' && wsObj.businessName.trim()
          ? wsObj.businessName.trim().slice(0, 80)
          : 'My Business Workspace';
      const monthlyFixedOverhead = Number(wsObj.monthlyFixedOverhead ?? 0);
      const taxRatePct = Number(wsObj.taxRatePct ?? 0);
      if (
        !Number.isFinite(monthlyFixedOverhead) ||
        monthlyFixedOverhead < 0 ||
        monthlyFixedOverhead > 1e12 ||
        !Number.isFinite(taxRatePct) ||
        taxRatePct < 0 ||
        taxRatePct > 100
      ) {
        res.status(400).json({ error: 'Overhead and tax rate must be valid non-negative numbers.' });
        return;
      }

      const rawProducts = Array.isArray(wsObj.products) ? wsObj.products.slice(0, 50) : [];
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
          res.status(400).json({ error: `Product "${name}" has invalid numeric values.` });
          return;
        }
        products.push({
          id:
            typeof p.id === 'string' && p.id.trim()
              ? p.id.trim().slice(0, 40)
              : `prod_${i + 1}`,
          name,
          unitCost,
          sellingPrice,
          monthlyUnits,
          allocatedOverhead,
        });
      }

      const rawScenarios = Array.isArray(wsObj.scenarios) ? wsObj.scenarios.slice(0, 20) : [];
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
          res.status(400).json({ error: `Scenario "${name}" has out-of-range percentage values.` });
          return;
        }
        scenarios.push({
          id:
            typeof s.id === 'string' && s.id.trim()
              ? s.id.trim().slice(0, 40)
              : `scen_${i + 1}`,
          name,
          priceChangePct,
          costChangePct,
          volumeChangePct,
          overheadChangePct,
        });
      }

      const nowIso = new Date().toISOString();
      const sanitizedWorkspace: SmartWorkspaceData = {
        businessName,
        monthlyFixedOverhead,
        taxRatePct,
        products,
        scenarios,
        updatedAt: nowIso,
      };

      const saved = await dataStore.upsertBusinessWorkspace({
        userId: user.id,
        email: user.email,
        workspace: sanitizedWorkspace,
        updatedAt: nowIso,
      });

      res.json({
        workspace: saved.workspace,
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
      const effectivePlan = resolveEffectivePlan(subscription);
      if (effectivePlan !== 'business') {
        res.status(403).json({
          error: 'Smart Workspace requires a Business subscription.',
          upgradeRequired: true,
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
    const { planId, currency, callbackUrl } = body as {
      planId?: unknown;
      currency?: unknown;
      callbackUrl?: unknown;
    };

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
        error: `${chosenCurrency} Paystack subscription plan code for ${planId} is not configured yet. Switch to ${
          chosenCurrency === 'USD' ? 'NGN' : 'USD'
        } or configure the plan code in server environment variables.`,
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
        await dataStore.updateTransactionByReference(reference, {
          status: 'failed',
          failureReason: result.message || 'Paystack initialization failed.',
        });
        res.status(502).json({
          error: result.message || 'Unable to initialize Paystack transaction.',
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
          existingTx.userId &&
          existingTx.userId !== user.id &&
          existingTx.email !== user.email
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
        const failureStatus = outcome.reason === 'mismatch' ? 'mismatch' : 'failed';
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

      const subscriptionRecord: PaystackSubscriptionRecord = {
        email: user.email,
        userId: user.id,
        planId: outcome.planId,
        currency: outcome.currency,
        status: 'active',
        subscriptionCode,
        customerCode: outcome.customerCode,
        planCode: outcome.planCode,
        lastReference: cleanRef,
        currentPeriodStart: paidAtIso,
        currentPeriodEnd: periodEndIso,
        nextPaymentDate: periodEndIso,
        cancelledAt: null,
        updatedAt: nowIso,
      };

      const savedSubscription = await dataStore.upsertSubscription(subscriptionRecord);
      await dataStore.resetMonthlyUsage(user.id, getUsagePeriodKey(savedSubscription));

      res.json({
        verified: true,
        planId: outcome.planId,
        currency: outcome.currency,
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
      const effectivePlan = resolveEffectivePlan(subscription);
      res.json({ subscription, effectivePlan });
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
      const updated = await dataStore.upsertSubscription({
        ...record,
        status: 'non-renewing',
        cancelledAt: nowIso,
        updatedAt: nowIso,
      });

      res.json({
        cancelled: true,
        subscription: updated,
        effectivePlan: resolveEffectivePlan(updated),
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
