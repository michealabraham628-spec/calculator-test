import crypto from 'node:crypto';
import type { Request, Response } from 'express';

export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  fullName: string | null;
  createdAt: string | null;
}

export interface AuthSessionTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthUser;
}

export interface SignupOutcome {
  user: AuthUser;
  session: AuthSessionTokens | null;
  requiresEmailVerification: boolean;
}

export function normalizeSupabaseBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  return trimmed.replace(/\/(rest|auth)\/v1$/i, '');
}

export function isAllowedSupabaseUrl(rawUrl: string): boolean {
  try {
    const normalized = normalizeSupabaseBaseUrl(rawUrl);
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isValidPassword(password: string): { ok: boolean; error?: string } {
  if (typeof password !== 'string' || password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }
  if (password.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer.' };
  }
  return { ok: true };
}

function mapSupabaseUser(raw: Record<string, unknown>): AuthUser {
  const metadata =
    typeof raw.user_metadata === 'object' && raw.user_metadata !== null
      ? (raw.user_metadata as Record<string, unknown>)
      : {};
  const email = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '';
  const confirmedAt =
    typeof raw.email_confirmed_at === 'string'
      ? raw.email_confirmed_at
      : typeof raw.confirmed_at === 'string'
        ? raw.confirmed_at
        : null;
  const fullName =
    typeof metadata.full_name === 'string' && metadata.full_name.trim()
      ? metadata.full_name.trim()
      : null;

  return {
    id: String(raw.id ?? ''),
    email,
    emailVerified: Boolean(confirmedAt),
    fullName,
    createdAt: typeof raw.created_at === 'string' ? raw.created_at : null,
  };
}

function extractAuthErrorMessage(payload: unknown, fallback: string): string {
  if (typeof payload !== 'object' || payload === null) return fallback;
  const obj = payload as Record<string, unknown>;
  const raw =
    typeof obj.msg === 'string'
      ? obj.msg
      : typeof obj.error_description === 'string'
        ? obj.error_description
        : typeof obj.message === 'string'
          ? obj.message
          : typeof obj.error === 'string'
            ? obj.error
            : '';
  return raw.trim() || fallback;
}

export class SupabaseAuthError extends Error {
  readonly statusCode: number;
  readonly code: string | null;

  constructor(message: string, statusCode = 400, code: string | null = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class SupabaseAuthClient {
  readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(params: {
    supabaseUrl: string;
    apiKey: string;
    fetchImpl?: typeof fetch;
  }) {
    this.baseUrl = normalizeSupabaseBaseUrl(params.supabaseUrl);
    this.apiKey = params.apiKey.trim();
    this.fetchImpl = params.fetchImpl ?? fetch;
  }

  private async request(
    path: string,
    options: {
      method?: string;
      body?: Record<string, unknown>;
      userAccessToken?: string;
    } = {}
  ): Promise<Record<string, unknown>> {
    const headers: Record<string, string> = {
      apikey: this.apiKey,
      Accept: 'application/json',
    };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.userAccessToken) {
      headers.Authorization = `Bearer ${options.userAccessToken}`;
    } else if (!this.apiKey.startsWith('sb_secret_') && !this.apiKey.startsWith('sb_publishable_')) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }

    const res = await this.fetchImpl(`${this.baseUrl}/auth/v1${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    if (text) {
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        parsed = {};
      }
    }

    if (!res.ok) {
      const code = typeof parsed.error_code === 'string' ? parsed.error_code : null;
      const msg = extractAuthErrorMessage(parsed, 'Authentication request failed.');
      throw new SupabaseAuthError(msg, res.status, code);
    }

    return parsed;
  }

  async signUp(params: {
    email: string;
    password: string;
    fullName?: string;
    emailRedirectTo?: string;
  }): Promise<SignupOutcome> {
    const payload = await this.request('/signup', {
      method: 'POST',
      body: {
        email: params.email.trim().toLowerCase(),
        password: params.password,
        data: params.fullName ? { full_name: params.fullName.trim() } : {},
        ...(params.emailRedirectTo
          ? { gotrue_meta_security: {}, redirect_to: params.emailRedirectTo }
          : {}),
      },
    });

    const rawUser =
      typeof payload.user === 'object' && payload.user !== null
        ? (payload.user as Record<string, unknown>)
        : payload;
    const user = mapSupabaseUser(rawUser);

    if (
      typeof payload.access_token === 'string' &&
      typeof payload.refresh_token === 'string'
    ) {
      return {
        user,
        session: {
          accessToken: payload.access_token,
          refreshToken: payload.refresh_token,
          expiresIn: typeof payload.expires_in === 'number' ? payload.expires_in : 3600,
          user,
        },
        requiresEmailVerification: !user.emailVerified,
      };
    }

    return {
      user,
      session: null,
      requiresEmailVerification: true,
    };
  }

  async signInWithPassword(params: {
    email: string;
    password: string;
  }): Promise<AuthSessionTokens> {
    const payload = await this.request('/token?grant_type=password', {
      method: 'POST',
      body: {
        email: params.email.trim().toLowerCase(),
        password: params.password,
      },
    });

    const rawUser =
      typeof payload.user === 'object' && payload.user !== null
        ? (payload.user as Record<string, unknown>)
        : null;
    if (
      typeof payload.access_token !== 'string' ||
      typeof payload.refresh_token !== 'string' ||
      !rawUser
    ) {
      throw new SupabaseAuthError('Invalid login response from Supabase Auth.', 502);
    }

    return {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token,
      expiresIn: typeof payload.expires_in === 'number' ? payload.expires_in : 3600,
      user: mapSupabaseUser(rawUser),
    };
  }

  async refreshSession(refreshToken: string): Promise<AuthSessionTokens> {
    const payload = await this.request('/token?grant_type=refresh_token', {
      method: 'POST',
      body: {
        refresh_token: refreshToken,
      },
    });

    const rawUser =
      typeof payload.user === 'object' && payload.user !== null
        ? (payload.user as Record<string, unknown>)
        : null;
    if (
      typeof payload.access_token !== 'string' ||
      typeof payload.refresh_token !== 'string' ||
      !rawUser
    ) {
      throw new SupabaseAuthError('Session expired. Please sign in again.', 401);
    }

    return {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token,
      expiresIn: typeof payload.expires_in === 'number' ? payload.expires_in : 3600,
      user: mapSupabaseUser(rawUser),
    };
  }

  async getUser(accessToken: string): Promise<AuthUser> {
    const payload = await this.request('/user', {
      method: 'GET',
      userAccessToken: accessToken,
    });
    const user = mapSupabaseUser(payload);
    if (!user.id || !user.email) {
      throw new SupabaseAuthError('Invalid user session.', 401);
    }
    return user;
  }

  async resendVerification(params: {
    email: string;
    emailRedirectTo?: string;
  }): Promise<void> {
    await this.request('/resend', {
      method: 'POST',
      body: {
        type: 'signup',
        email: params.email.trim().toLowerCase(),
        ...(params.emailRedirectTo ? { redirect_to: params.emailRedirectTo } : {}),
      },
    });
  }

  async sendPasswordReset(params: {
    email: string;
    redirectTo?: string;
  }): Promise<void> {
    await this.request('/recover', {
      method: 'POST',
      body: {
        email: params.email.trim().toLowerCase(),
        ...(params.redirectTo ? { redirect_to: params.redirectTo } : {}),
      },
    });
  }

  async updatePassword(accessToken: string, newPassword: string): Promise<AuthUser> {
    const payload = await this.request('/user', {
      method: 'PUT',
      userAccessToken: accessToken,
      body: {
        password: newPassword,
      },
    });
    return mapSupabaseUser(payload);
  }

  async verifyOtp(params: {
    tokenHash: string;
    type: 'signup' | 'recovery' | 'email';
  }): Promise<AuthSessionTokens> {
    const payload = await this.request('/verify', {
      method: 'POST',
      body: {
        token_hash: params.tokenHash,
        type: params.type,
      },
    });

    const rawUser =
      typeof payload.user === 'object' && payload.user !== null
        ? (payload.user as Record<string, unknown>)
        : null;
    if (
      typeof payload.access_token !== 'string' ||
      typeof payload.refresh_token !== 'string' ||
      !rawUser
    ) {
      throw new SupabaseAuthError('Verification token is invalid or expired.', 400);
    }

    return {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token,
      expiresIn: typeof payload.expires_in === 'number' ? payload.expires_in : 3600,
      user: mapSupabaseUser(rawUser),
    };
  }

  async signOut(accessToken: string): Promise<void> {
    try {
      await this.request('/logout', {
        method: 'POST',
        userAccessToken: accessToken,
      });
    } catch {
      // Ignore upstream logout error; local cookie clear still logs user out cleanly
    }
  }
}

export function createSupabaseAuthClient(
  env: Record<string, string | undefined> = process.env
): SupabaseAuthClient | null {
  const supabaseUrl = (env.SUPABASE_URL ?? '').trim();
  const apiKey =
    (env.SUPABASE_ANON_KEY ?? '').trim() ||
    (env.SUPABASE_PUBLISHABLE_KEY ?? '').trim() ||
    (env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();

  if (!supabaseUrl || !apiKey || !isAllowedSupabaseUrl(supabaseUrl)) {
    return null;
  }

  return new SupabaseAuthClient({
    supabaseUrl,
    apiKey,
  });
}

// --- Cookie & Session Helpers ---

const FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

export function getSessionSigningSecret(
  env: Record<string, string | undefined> = process.env
): string {
  const configured = (env.SESSION_SECRET ?? '').trim();
  if (configured) return configured;

  const seed =
    (env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim() ||
    (env.PAYSTACK_SECRET_KEY ?? '').trim() ||
    (env.PAYSTACK_WEBHOOK_SECRET ?? '').trim();
  if (seed) {
    return crypto
      .createHmac('sha256', 'numera-session-signing-key-v1')
      .update(seed)
      .digest('hex');
  }

  return FALLBACK_SESSION_SECRET;
}

export function signHmacPayload(payload: string, secret: string): string {
  const encoded = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyHmacPayload(token: string, secret: string): string | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  if (sig.length !== expectedSig.length) return null;

  try {
    const match = crypto.timingSafeEqual(
      Buffer.from(sig, 'utf8'),
      Buffer.from(expectedSig, 'utf8')
    );
    if (!match) return null;
    return Buffer.from(encoded, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export const AUTH_COOKIE_NAMES = {
  accessToken: 'numera_at',
  refreshToken: 'numera_rt',
  guestQuota: 'numera_guest_quota',
} as const;

export function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return req.secure || req.protocol === 'https';
}

function buildCookieString(params: {
  name: string;
  value: string;
  maxAgeSeconds: number;
  https: boolean;
}): string {
  const base = `${params.name}=${encodeURIComponent(params.value)}; Path=/; Max-Age=${params.maxAgeSeconds}; HttpOnly`;
  if (params.https) {
    return `${base}; Secure; SameSite=None; Partitioned`;
  }
  return `${base}; SameSite=Lax`;
}

export function setAuthCookies(
  req: Request,
  res: Response,
  tokens: { accessToken: string; refreshToken: string; expiresIn?: number }
): void {
  const https = isHttpsRequest(req);
  const accessCookie = buildCookieString({
    name: AUTH_COOKIE_NAMES.accessToken,
    value: tokens.accessToken,
    maxAgeSeconds: Math.max(300, tokens.expiresIn ?? 3600),
    https,
  });
  const refreshCookie = buildCookieString({
    name: AUTH_COOKIE_NAMES.refreshToken,
    value: tokens.refreshToken,
    maxAgeSeconds: 60 * 60 * 24 * 30,
    https,
  });
  res.append('Set-Cookie', accessCookie);
  res.append('Set-Cookie', refreshCookie);
}

export function clearAuthCookies(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  res.append(
    'Set-Cookie',
    buildCookieString({
      name: AUTH_COOKIE_NAMES.accessToken,
      value: '',
      maxAgeSeconds: 0,
      https,
    })
  );
  res.append(
    'Set-Cookie',
    buildCookieString({
      name: AUTH_COOKIE_NAMES.refreshToken,
      value: '',
      maxAgeSeconds: 0,
      https,
    })
  );
}

export function setGuestQuotaCookie(
  req: Request,
  res: Response,
  usedCount: number,
  secret: string
): void {
  const https = isHttpsRequest(req);
  const signed = signHmacPayload(JSON.stringify({ used: usedCount }), secret);
  res.append(
    'Set-Cookie',
    buildCookieString({
      name: AUTH_COOKIE_NAMES.guestQuota,
      value: signed,
      maxAgeSeconds: 60 * 60 * 24 * 30,
      https,
    })
  );
}

export function readGuestQuotaFromCookies(
  cookies: Record<string, string>,
  secret: string
): number {
  const token = cookies[AUTH_COOKIE_NAMES.guestQuota];
  if (!token) return 0;
  const decoded = verifyHmacPayload(token, secret);
  if (!decoded) return 0;
  try {
    const obj = JSON.parse(decoded) as { used?: unknown };
    if (typeof obj.used === 'number' && Number.isInteger(obj.used) && obj.used >= 0) {
      return obj.used;
    }
  } catch {
    // ignore malformed guest quota
  }
  return 0;
}

export function hasTrustedMutationOrigin(req: Request): boolean {
  if (req.get('x-requested-with') === 'Numera') {
    return true;
  }
  const host = (req.get('x-forwarded-host') || req.get('host') || '').toLowerCase();
  if (!host) return false;

  const origin = req.get('origin');
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === host;
    } catch {
      return false;
    }
  }

  const referer = req.get('referer');
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase() === host;
    } catch {
      return false;
    }
  }

  // Non-browser curl/API calls without Origin or cookie
  return !req.get('cookie');
}
