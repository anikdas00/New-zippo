import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import cors from 'cors';
import {
  FAST_MODEL,
  SMART_MODEL,
  GeminiApiError,
  checkAiRateLimit,
  checkAiUsageRateLimit,
  getAiUsageStatus,
  parseQuickLog,
  generateSmartFuelHighlights,
  scanPhotoFeature,
  generateSmartAlertReason,
  generateDailyTip,
  generateWeeklyServiceChecklist
} from './src/server/geminiHandler.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load Firebase Web API key from environment or firebase-applet-config.json (never hardcoded alone)
function resolveFirebaseWebApiKey(): string {
  const fromEnv = process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY;
  if (fromEnv) return fromEnv;
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { apiKey?: string };
      if (parsed.apiKey) return parsed.apiKey;
    }
  } catch {
    // Ignore file read errors and use fallback below
  }
  return 'AIzaSyBdh0cqUFa4UVP-OaISmVa7pqU-_ll5Jso';
}

const FIREBASE_WEB_API_KEY = resolveFirebaseWebApiKey();

const app = express();
const PORT = Number(process.env.PORT || 3000);
app.set('trust proxy', 1);

// Build explicit allowlist of Capacitor, localhost, and deployed app origins
const envDeployedOrigins = [
  process.env.DEPLOYED_APP_URL,
  process.env.APP_URL,
  process.env.SHARED_APP_URL,
  process.env.VITE_API_BASE_URL,
]
  .filter((u): u is string => Boolean(u && u !== 'MY_APP_URL' && /^https?:\/\//i.test(u)))
  .map((u) => {
    try {
      return new URL(u.trim()).origin;
    } catch {
      return u.trim().replace(/\/+$/, '');
    }
  });

const allowedOrigins = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'http://localhost:3000',
  'https://localhost:3000',
  'http://127.0.0.1:3000',
  'https://ais-pre-47osqfkrime6nk6wumkeb2-981367796718.asia-southeast1.run.app',
  'https://ais-dev-47osqfkrime6nk6wumkeb2-981367796718.asia-southeast1.run.app',
  ...envDeployedOrigins,
]);

function isAllowedOrigin(origin: string | undefined, req: express.Request): boolean {
  if (!origin) return true; // Native/curl/same-origin requests without Origin header
  const normalized = origin.trim().replace(/\/+$/, '');
  if (allowedOrigins.has(normalized)) return true;

  // Allow the app's own URL dynamically based on incoming Host / X-Forwarded-Host
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
  const host = forwardedHost || req.headers.host;
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const proto = forwardedProto || req.protocol || 'https';
  if (host) {
    const selfHttpOrigin = `http://${host}`.replace(/\/+$/, '');
    const selfHttpsOrigin = `https://${host}`.replace(/\/+$/, '');
    const selfProtoOrigin = `${proto}://${host}`.replace(/\/+$/, '');
    if (
      normalized === selfProtoOrigin ||
      normalized === selfHttpsOrigin ||
      normalized === selfHttpOrigin
    ) {
      return true;
    }
  }

  try {
    const parsed = new URL(normalized);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname.endsWith('.run.app') ||
        parsed.hostname.endsWith('.web.app') ||
        parsed.hostname.endsWith('.firebaseapp.com'))
    ) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

const corsMiddleware = cors((req, callback) => {
  const expressReq = req as express.Request;
  const origin = expressReq.headers.origin;
  const allowed = isAllowedOrigin(origin, expressReq);
  if (!allowed && origin) {
    console.warn(`[CORS] Rejected request origin="${origin}" path=${expressReq.originalUrl || expressReq.url || '/'}`);
  }
  callback(null, {
    origin: allowed ? origin || true : false,
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    maxAge: 86400,
    optionsSuccessStatus: 204,
    preflightContinue: false,
  });
});

// 1 & 2. Apply CORS middleware and answer OPTIONS preflight with 204 BEFORE any auth checks or body parsing
app.use(corsMiddleware);
app.options('*', corsMiddleware, (_req, res) => {
  res.sendStatus(204);
});

// Log EVERY failed /api/ai request (including body parse / 413 / auth / 429 / 500 errors)
app.use('/api/ai', (req, res, next) => {
  let capturedReason: string | undefined;
  const originalJson = res.json.bind(res);

  res.json = ((body: unknown) => {
    if (body && typeof body === 'object') {
      const record = body as Record<string, unknown>;
      if (typeof record.error === 'string' && record.error) {
        capturedReason = record.error;
      } else if (typeof record.message === 'string' && record.message) {
        capturedReason = record.message;
      } else if (typeof record.code === 'string' && record.code) {
        capturedReason = record.code;
      }
    }
    return originalJson(body);
  }) as typeof res.json;

  res.on('finish', () => {
    if (res.statusCode >= 400) {
      const uid = (req as any).user?.uid || 'unauthenticated';
      const origin = req.headers.origin || 'none';
      const reason = capturedReason || res.statusMessage || 'Request failed';
      console.error(
        `[/api/ai FAILED] ${req.method} ${req.originalUrl} status=${res.statusCode} reason="${reason}" user=${uid} origin=${origin}`
      );
    }
  });

  next();
});

// Allow up to 15MB payloads for compressed base64 photos and audio memos
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

/**
 * Verify Firebase ID Token passed in Authorization header: Bearer <idToken>
 */
async function verifyFirebaseToken(
  authHeader?: string
): Promise<{ ok: true; uid: string; email?: string } | { ok: false; authFailureReason: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, authFailureReason: 'Missing Bearer Authorization header.' };
  }
  const token = authHeader.replace(/^Bearer\s+/, '').trim();
  if (!token) {
    return { ok: false, authFailureReason: 'Empty Bearer Authorization token.' };
  }

  try {
    // Verify token using Firebase Authentication REST API
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_WEB_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!response.ok) {
      let firebaseReason = `HTTP ${response.status}`;
      try {
        const errPayload = (await response.json()) as { error?: { message?: string } };
        if (errPayload?.error?.message) {
          firebaseReason = errPayload.error.message;
        }
      } catch {
        // Ignore parse error
      }
      console.warn('Firebase token lookup rejected:', firebaseReason);
      return {
        ok: false,
        authFailureReason: `Firebase ID token rejected (${firebaseReason}).`
      };
    }

    const data = (await response.json()) as { users?: Array<{ localId: string; email?: string }> };
    if (data.users && data.users.length > 0) {
      return {
        ok: true,
        uid: data.users[0].localId,
        email: data.users[0].email,
      };
    }

    return { ok: false, authFailureReason: 'Firebase ID token did not match any active user.' };
  } catch (err: any) {
    console.warn('Firebase token verification error:', err);
    return {
      ok: false,
      authFailureReason: `Firebase token verification request failed (${err?.message || 'network error'}).`
    };
  }
}

// Middleware: Authenticate & burst-limit read-only usage endpoint per user
async function requireAuthAndUsageRateLimit(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  try {
    const authHeader = req.headers.authorization;
    const authResult = await verifyFirebaseToken(authHeader);

    if (!authResult.ok) {
      return res.status(401).json({
        error: `Unauthorized: ${authResult.authFailureReason}`,
        code: 'UNAUTHORIZED'
      });
    }

    const user = { uid: authResult.uid, email: authResult.email };

    const burstStatus = checkAiUsageRateLimit(user.uid);
    res.setHeader('X-RateLimit-Burst-Limit', String(burstStatus.burstLimit));
    res.setHeader('X-RateLimit-Burst-Remaining', String(burstStatus.burstRemaining));

    if (!burstStatus.allowed) {
      res.setHeader('Retry-After', String(burstStatus.retryAfterSeconds));
      return res.status(429).json({
        error:
          burstStatus.message ||
          'Too many AI usage requests. Please wait a moment before trying again.',
        code: 'RATE_LIMITED',
        reason: 'burst',
        retryAfterSeconds: burstStatus.retryAfterSeconds
      });
    }

    (req as any).user = user;
    next();
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Authentication error', code: 'SERVER_ERROR' });
  }
}

// Middleware: Authenticate & Rate-limit per user (burst per-minute + daily quota)
async function requireAuthAndRateLimit(req: express.Request, res: express.Response, next: express.NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    const authResult = await verifyFirebaseToken(authHeader);

    if (!authResult.ok) {
      return res.status(401).json({
        error: `Unauthorized: ${authResult.authFailureReason}`,
        code: 'UNAUTHORIZED'
      });
    }

    const user = { uid: authResult.uid, email: authResult.email };

    const rateStatus = checkAiRateLimit(user.uid);
    res.setHeader('X-RateLimit-Limit', String(rateStatus.limit));
    res.setHeader('X-RateLimit-Remaining', String(rateStatus.remaining));
    res.setHeader('X-RateLimit-Burst-Limit', String(rateStatus.burstLimit));
    res.setHeader('X-RateLimit-Burst-Remaining', String(rateStatus.burstRemaining));

    if (!rateStatus.allowed) {
      res.setHeader('Retry-After', String(rateStatus.retryAfterSeconds));
      return res.status(429).json({
        error: rateStatus.message || 'AI request rate limit exceeded. Please try again later.',
        code: 'RATE_LIMITED',
        reason: rateStatus.reason || 'daily',
        retryAfterSeconds: rateStatus.retryAfterSeconds,
        limit: rateStatus.limit,
        used: rateStatus.used,
        remaining: rateStatus.remaining
      });
    }

    // Attach user to request
    (req as any).user = user;
    (req as any).rateStatus = rateStatus;
    next();
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Authentication error', code: 'SERVER_ERROR' });
  }
}

/**
 * Calculates raw byte size of a base64 string
 */
function getBase64ByteSize(base64Str: unknown): number {
  if (typeof base64Str !== 'string') return 0;
  const clean = base64Str.replace(/^data:[^;]+;base64,/, '').trim();
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_AUDIO_BYTES = 2 * 1024 * 1024; // 2 MB

// ==========================================
// 3. PUBLIC HEALTH CHECK ROUTE (No auth, with CORS headers)
// ==========================================
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    ok: true,
    time: new Date().toISOString()
  });
});

// ==========================================
// GEMINI AI ROUTES (All under /api/ai/...)
// ==========================================

// 1. /api/ai/usage: Check user's current daily AI usage
app.get('/api/ai/usage', requireAuthAndUsageRateLimit, async (req, res) => {
  try {
    const user = (req as any).user;
    const status = getAiUsageStatus(user.uid);
    res.json(status);
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'SERVER_ERROR' });
  }
});

function sendAiRouteError(
  res: express.Response,
  err: unknown,
  fallbackCode: string,
  fallbackMessage: string
) {
  if (err instanceof GeminiApiError) {
    if (err.retryAfterSeconds) {
      res.setHeader('Retry-After', String(err.retryAfterSeconds));
    }
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.retryAfterSeconds ? { retryAfterSeconds: err.retryAfterSeconds } : {})
    });
  }
  const message = err instanceof Error && err.message ? err.message : fallbackMessage;
  return res.status(500).json({ error: message, code: fallbackCode });
}

// 2. /api/ai/parse: Quick Log text/voice parser
app.post('/api/ai/parse', requireAuthAndRateLimit, async (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Invalid request body.', code: 'INVALID_BODY' });
    }

    if (body.audioBase64) {
      const audioSize = getBase64ByteSize(body.audioBase64);
      if (audioSize > MAX_AUDIO_BYTES) {
        return res.status(413).json({
          error: `Audio upload exceeds maximum allowed size of 2 MB (${(audioSize / (1024 * 1024)).toFixed(1)} MB).`,
          code: 'PAYLOAD_TOO_LARGE'
        });
      }
    }

    if (!body.text && !body.audioBase64) {
      return res.status(400).json({
        error: 'Either text prompt or audioBase64 recording is required.',
        code: 'MISSING_REQUIRED_FIELD'
      });
    }

    const result = await parseQuickLog(body);
    res.json(result);
  } catch (err: any) {
    sendAiRouteError(res, err, 'PARSE_ERROR', 'Failed to parse quick log');
  }
});

// 3. /api/ai/highlights: Smart fuel highlights for Insights page
app.post('/api/ai/highlights', requireAuthAndRateLimit, async (req, res) => {
  try {
    const data = req.body;
    if (!data || typeof data !== 'object') {
      return res.status(400).json({ error: 'Invalid request body.', code: 'INVALID_BODY' });
    }

    const result = await generateSmartFuelHighlights(data);
    res.json({
      highlights: result.highlights,
      suggestedDefaultMl: result.suggestedDefaultMl,
      insight: result.highlights.join('\n'),
      status: 'ok',
    });
  } catch (err: any) {
    sendAiRouteError(res, err, 'AI_ERROR', 'Failed to generate highlights');
  }
});

// 4. /api/ai/scan: Photo features (label/receipt scan or fuel level estimate)
app.post('/api/ai/scan', requireAuthAndRateLimit, async (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || !body.imageBase64) {
      return res.status(400).json({ error: 'imageBase64 string is required.', code: 'INVALID_BODY' });
    }

    const imageSize = getBase64ByteSize(body.imageBase64);
    if (imageSize > MAX_IMAGE_BYTES) {
      return res.status(413).json({
        error: `Image upload exceeds maximum allowed size of 4 MB (${(imageSize / (1024 * 1024)).toFixed(1)} MB).`,
        code: 'PAYLOAD_TOO_LARGE'
      });
    }

    const result = await scanPhotoFeature(body);
    res.json(result);
  } catch (err: any) {
    sendAiRouteError(res, err, 'SCAN_ERROR', 'Failed to scan image');
  }
});

// 5. /api/ai/alerts: Smart alert possible reason generator
app.post('/api/ai/alerts', requireAuthAndRateLimit, async (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Invalid request body.', code: 'INVALID_BODY' });
    }

    const reason = await generateSmartAlertReason(body);
    res.json({ reason });
  } catch (err: any) {
    sendAiRouteError(res, err, 'ALERT_ERROR', 'Failed to generate alert reason');
  }
});

// 6. /api/ai/tip: Daily Tip generator
app.all(['/api/ai/tip', '/api/ai/tip/next'], requireAuthAndRateLimit, async (req, res) => {
  try {
    const body = req.body || {};
    const recentTips = Array.isArray(body.recentTips) ? body.recentTips : [];
    const tip = await generateDailyTip(recentTips);
    res.json(tip);
  } catch (err: any) {
    sendAiRouteError(res, err, 'TIP_ERROR', 'Failed to generate tip');
  }
});

// 7. /api/ai/checklist: Weekly service checklist generator
app.post('/api/ai/checklist', requireAuthAndRateLimit, async (req, res) => {
  try {
    const body = req.body || {};
    const result = await generateWeeklyServiceChecklist(body);
    res.json(result);
  } catch (err: any) {
    sendAiRouteError(res, err, 'CHECKLIST_ERROR', 'Failed to generate service checklist');
  }
});

// Fallback for any unmatched /api/ai/* route (authenticated & rate-limited)
app.use('/api/ai', requireAuthAndRateLimit, (_req, res) => {
  res.status(404).json({ error: 'Unknown AI endpoint.', code: 'NOT_FOUND' });
});

// Return JSON + CORS headers for body-parser / unexpected API errors (never HTML)
app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(err);
  const status = Number(err?.status || err?.statusCode) || 500;
  const message =
    err?.type === 'entity.too.large'
      ? 'Request payload too large (max 15 MB).'
      : err?.message || 'Internal server error';
  const code =
    err?.type === 'entity.too.large'
      ? 'PAYLOAD_TOO_LARGE'
      : status === 400
        ? 'INVALID_JSON'
        : 'SERVER_ERROR';
  res.status(status).json({ error: message, code });
});

async function startServer() {
  const distPath = path.resolve(__dirname, 'dist');
  const distIndexPath = path.resolve(distPath, 'index.html');
  const isDevLifecycle =
    process.env.NODE_ENV === 'development' ||
    process.env.npm_lifecycle_event === 'dev' ||
    (process.env.K_SERVICE || '').startsWith('ais-dev-');

  const isProduction =
    !isDevLifecycle &&
    (process.env.NODE_ENV === 'production' ||
      process.env.npm_lifecycle_event === 'start' ||
      (Boolean(process.env.K_SERVICE) && fs.existsSync(distIndexPath)));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.use('/api', (_req, res) => {
      res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
    });
    app.get('*', (_req, res) => {
      if (!fs.existsSync(distIndexPath)) {
        return res.status(503).send('Application build missing. Run "npm run build" before starting in production mode.');
      }
      res.sendFile(distIndexPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zippo Refill Tracker Express Server running on port ${PORT} (${isProduction ? 'production' : 'development'})`);
    console.log(`Fast model: ${FAST_MODEL}, Smart model: ${SMART_MODEL}`);
  });
}

startServer();
