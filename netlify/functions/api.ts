import serverless from 'serverless-http';
import { createNumeraApp, type ServerDependencies } from '../../server.ts';

export interface NetlifyFunctionEvent {
  httpMethod?: string;
  path?: string;
  rawUrl?: string;
  rawQuery?: string;
  headers?: Record<string, string | undefined> | null;
  multiValueHeaders?: Record<string, string[] | undefined> | null;
  queryStringParameters?: Record<string, string | undefined> | null;
  multiValueQueryStringParameters?: Record<string, string[] | undefined> | null;
  body?: string | Buffer | null;
  isBase64Encoded?: boolean;
  requestContext?: {
    requestId?: string;
    identity?: {
      sourceIp?: string;
    };
  };
}

export interface NetlifyFunctionContext {
  awsRequestId?: string;
  functionName?: string;
  callbackWaitsForEmptyEventLoop?: boolean;
}

export interface NetlifyFunctionResponse {
  statusCode: number;
  headers?: Record<string, string>;
  multiValueHeaders?: Record<string, string[]>;
  body: string;
  isBase64Encoded?: boolean;
}

const NETLIFY_FUNCTION_PREFIX = '/.netlify/functions/api';

function extractPathnameFromRawUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).pathname;
  } catch {
    return null;
  }
}

export function normalizeApiPath(rawPath?: string, rawUrl?: string): string {
  let candidate = (rawPath ?? '').trim();
  if (!candidate || candidate === '/') {
    const urlPath = extractPathnameFromRawUrl(rawUrl);
    if (urlPath) {
      candidate = urlPath;
    }
  }

  if (candidate.startsWith(NETLIFY_FUNCTION_PREFIX)) {
    const suffix = candidate.slice(NETLIFY_FUNCTION_PREFIX.length);
    if (!suffix || suffix === '/') return '/api';
    return suffix.startsWith('/') ? `/api${suffix}` : `/api/${suffix}`;
  }

  if (candidate === '/api' || candidate.startsWith('/api/')) {
    return candidate;
  }

  if (!candidate || candidate === '/') {
    return '/api';
  }

  return candidate.startsWith('/') ? `/api${candidate}` : `/api/${candidate}`;
}

function getHeaderCaseInsensitive(
  headers: Record<string, string | undefined>,
  name: string
): string | undefined {
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target && typeof value === 'string') {
      return value;
    }
  }
  return undefined;
}

export function normalizeNetlifyEvent(
  event: NetlifyFunctionEvent,
  context: NetlifyFunctionContext = {}
): Record<string, unknown> {
  const headers: Record<string, string> = {};
  if (event.headers) {
    for (const [key, value] of Object.entries(event.headers)) {
      if (typeof value === 'string') {
        headers[key] = value;
      }
    }
  }

  const forwardedFor = getHeaderCaseInsensitive(headers, 'x-forwarded-for');
  const clientIp =
    event.requestContext?.identity?.sourceIp ||
    getHeaderCaseInsensitive(headers, 'x-nf-client-connection-ip') ||
    (forwardedFor ? forwardedFor.split(',')[0].trim() : '') ||
    getHeaderCaseInsensitive(headers, 'client-ip') ||
    '127.0.0.1';

  let multiValueQueryStringParameters = event.multiValueQueryStringParameters ?? undefined;
  if (
    !multiValueQueryStringParameters &&
    !event.queryStringParameters &&
    typeof event.rawQuery === 'string' &&
    event.rawQuery.length > 0
  ) {
    const parsed: Record<string, string[]> = {};
    const params = new URLSearchParams(event.rawQuery);
    for (const [key, value] of params.entries()) {
      if (!parsed[key]) {
        parsed[key] = [];
      }
      parsed[key].push(value);
    }
    multiValueQueryStringParameters = parsed;
  }

  const normalizedBody =
    typeof event.body === 'string' || Buffer.isBuffer(event.body) ? event.body : '';

  return {
    httpMethod: (event.httpMethod || 'GET').toUpperCase(),
    path: normalizeApiPath(event.path, event.rawUrl),
    headers,
    multiValueHeaders: event.multiValueHeaders ?? undefined,
    queryStringParameters: event.queryStringParameters ?? undefined,
    multiValueQueryStringParameters,
    body: normalizedBody,
    isBase64Encoded: Boolean(event.isBase64Encoded),
    requestContext: {
      requestId: event.requestContext?.requestId || context.awsRequestId || 'netlify-request',
      identity: {
        sourceIp: clientIp,
      },
    },
  };
}

export function createNetlifyApiHandler(
  deps: ServerDependencies = {}
): (
  event: NetlifyFunctionEvent,
  context?: NetlifyFunctionContext
) => Promise<NetlifyFunctionResponse> {
  const { app } = createNumeraApp(deps);
  const serverlessHandler = serverless(app, {
    requestId: 'x-request-id',
  });

  return async (
    event: NetlifyFunctionEvent,
    context: NetlifyFunctionContext = {}
  ): Promise<NetlifyFunctionResponse> => {
    const normalizedEvent = normalizeNetlifyEvent(event, context);
    const result = (await serverlessHandler(
      normalizedEvent,
      context
    )) as NetlifyFunctionResponse;
    return result;
  };
}

let cachedDefaultHandler:
  | ((
      event: NetlifyFunctionEvent,
      context?: NetlifyFunctionContext
    ) => Promise<NetlifyFunctionResponse>)
  | null = null;

export const handler = async (
  event: NetlifyFunctionEvent,
  context: NetlifyFunctionContext = {}
): Promise<NetlifyFunctionResponse> => {
  if (!cachedDefaultHandler) {
    cachedDefaultHandler = createNetlifyApiHandler();
  }
  return cachedDefaultHandler(event, context);
};
