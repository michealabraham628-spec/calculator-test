import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildInitializePayload,
  getPublicPaystackConfig,
  isPaidPlanId,
  isValidEmail,
  isValidPaystackReference,
  isValidSubscriptionCode,
  loadPaystackConfig,
  normalizeEmail,
  processPaystackWebhookEvent,
  resolvePlanFromPaystackData,
  sanitizeCallbackUrl,
  verifyWebhookSignature,
  type PaystackSubscriptionRecord,
} from './src/server/paystack.ts';
import { createSubscriptionStore } from './src/server/storage.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const PAYSTACK_API_BASE = 'https://api.paystack.co';

const subscriptionStore = createSubscriptionStore();

function getRequestOrigin(req: Request): string {
  const forwardedProto = req.get('x-forwarded-proto');
  const proto = forwardedProto ? forwardedProto.split(',')[0].trim() : req.protocol;
  const host = req.get('x-forwarded-host') || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Paystack webhook route MUST receive raw request body for HMAC-SHA512 verification
  app.post(
    '/api/paystack/webhook',
    express.raw({ type: 'application/json', limit: '1mb' }),
    async (req: Request, res: Response) => {
      const config = loadPaystackConfig();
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

      const tempMap = new Map<string, PaystackSubscriptionRecord>();
      const eventData =
        typeof parsedEvent === 'object' && parsedEvent !== null
          ? (parsedEvent as { data?: { customer?: { email?: string } } })
          : null;
      const customerEmail = eventData?.data?.customer?.email;
      if (typeof customerEmail === 'string' && isValidEmail(customerEmail)) {
        try {
          const existing = await subscriptionStore.getByEmail(customerEmail);
          if (existing) {
            tempMap.set(existing.email, existing);
          }
        } catch {
          res.status(500).json({ error: 'Unable to process subscription lookup.' });
          return;
        }
      }

      const updated = processPaystackWebhookEvent(parsedEvent, config, tempMap);
      if (updated) {
        try {
          await subscriptionStore.upsert(updated);
        } catch {
          res.status(500).json({ error: 'Unable to persist subscription update.' });
          return;
        }
      }
      res.status(200).json({ received: true });
    }
  );

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, storage: subscriptionStore.mode });
  });

  app.get('/api/paystack/config', (_req: Request, res: Response) => {
    const config = loadPaystackConfig();
    res.json(getPublicPaystackConfig(config));
  });

  app.post('/api/paystack/initialize', async (req: Request, res: Response) => {
    const config = loadPaystackConfig();
    if (!config.secretKey) {
      res.status(503).json({
        configured: false,
        error:
          'Paystack is not connected yet. Add PAYSTACK_SECRET_KEY in environment secrets to enable live checkout.',
      });
      return;
    }

    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { planId, email, callbackUrl } = body as {
      planId?: unknown;
      email?: unknown;
      callbackUrl?: unknown;
    };

    if (!isPaidPlanId(planId)) {
      res.status(400).json({ error: 'Select a valid paid plan (pro or business).' });
      return;
    }

    if (typeof email !== 'string' || !isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid billing email address.' });
      return;
    }

    const safeCallbackUrl = sanitizeCallbackUrl(
      typeof callbackUrl === 'string' ? callbackUrl : undefined,
      getRequestOrigin(req)
    );

    const payload = buildInitializePayload({
      planId,
      email,
      callbackUrl: safeCallbackUrl,
      config,
    });

    try {
      const upstream = await fetch(`${PAYSTACK_API_BASE}/transaction/initialize`, {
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
        res.status(502).json({
          error: result.message || 'Unable to initialize Paystack transaction.',
        });
        return;
      }

      res.json({
        authorizationUrl: result.data.authorization_url,
        accessCode: result.data.access_code ?? null,
        reference: result.data.reference ?? null,
      });
    } catch {
      res.status(502).json({
        error: 'Unable to reach Paystack right now. Please try again.',
      });
    }
  });

  app.post('/api/paystack/verify', async (req: Request, res: Response) => {
    const config = loadPaystackConfig();
    if (!config.secretKey) {
      res.status(503).json({
        configured: false,
        error: 'Paystack is not connected yet.',
      });
      return;
    }

    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { reference } = body as { reference?: unknown };

    if (typeof reference !== 'string' || !isValidPaystackReference(reference)) {
      res.status(400).json({ error: 'Invalid Paystack transaction reference.' });
      return;
    }

    const cleanRef = reference.trim();

    try {
      const upstream = await fetch(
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

      const data = result.data;
      if (data.status !== 'success') {
        res.status(402).json({
          verified: false,
          error: 'Transaction has not been completed.',
        });
        return;
      }

      const planId = resolvePlanFromPaystackData(data, config);
      if (!planId) {
        res.status(400).json({
          verified: false,
          error: 'Could not match verified payment to a Numera plan.',
        });
        return;
      }

      const customer =
        typeof data.customer === 'object' && data.customer !== null
          ? (data.customer as Record<string, unknown>)
          : null;
      const rawEmail = typeof customer?.email === 'string' ? customer.email : '';
      const email = isValidEmail(rawEmail) ? normalizeEmail(rawEmail) : '';

      const subscriptionCode =
        typeof data.subscription_code === 'string' ? data.subscription_code : null;
      const customerCode =
        typeof customer?.customer_code === 'string' ? customer.customer_code : null;

      const record: PaystackSubscriptionRecord = {
        email,
        planId,
        status: 'active',
        subscriptionCode,
        customerCode,
        lastReference: cleanRef,
        nextPaymentDate: null,
        updatedAt: new Date().toISOString(),
      };

      if (email) {
        await subscriptionStore.upsert(record);
      }

      res.json({
        verified: true,
        planId,
        subscription: record,
      });
    } catch {
      res.status(502).json({
        error: 'Unable to verify payment with Paystack right now.',
      });
    }
  });

  app.get('/api/paystack/subscription', async (req: Request, res: Response) => {
    const rawEmail = typeof req.query.email === 'string' ? req.query.email : '';
    if (!isValidEmail(rawEmail)) {
      res.json({ subscription: null });
      return;
    }

    try {
      const record = await subscriptionStore.getByEmail(normalizeEmail(rawEmail));
      res.json({ subscription: record });
    } catch {
      res.status(500).json({ error: 'Unable to load subscription status.' });
    }
  });

  app.post('/api/paystack/manage-link', async (req: Request, res: Response) => {
    const config = loadPaystackConfig();
    if (!config.secretKey) {
      res.status(503).json({
        error: 'Paystack is not connected yet.',
      });
      return;
    }

    const body = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const { email } = body as { email?: unknown };
    if (typeof email !== 'string' || !isValidEmail(email)) {
      res.status(400).json({ error: 'Valid billing email is required.' });
      return;
    }

    let record: PaystackSubscriptionRecord | null = null;
    try {
      record = await subscriptionStore.getByEmail(normalizeEmail(email));
    } catch {
      res.status(500).json({ error: 'Unable to look up subscription.' });
      return;
    }
    if (!record?.subscriptionCode || !isValidSubscriptionCode(record.subscriptionCode)) {
      res.status(404).json({
        error: 'No active Paystack subscription code found for this email yet.',
      });
      return;
    }

    try {
      const upstream = await fetch(
        `${PAYSTACK_API_BASE}/subscription/${encodeURIComponent(record.subscriptionCode)}/manage/link`,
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
          error: result.message || 'Unable to generate Paystack management link.',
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
      res.status(502).json({
        error: 'Unable to reach Paystack right now.',
      });
    }
  });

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

createServer();
