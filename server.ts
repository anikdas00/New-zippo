import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import cors from 'cors';
import {
  FAST_MODEL,
  SMART_MODEL,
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

const app = express();
const PORT = process.env.PORT || 3000;

// CORS configuration explicitly allowing Android Capacitor WebView origins, localhost dev, and deployed app URLs
const envDeployedOrigins = [
  process.env.DEPLOYED_APP_URL,
  process.env.APP_URL,
  process.env.SHARED_APP_URL,
]
  .filter((u): u is string => Boolean(u && u !== 'MY_APP_URL' && /^https?:\/\//i.test(u)))
  .map((u) => u.trim().replace(/\/+$/, ''));

const allowedOrigins = new Set([
  'https://localhost',
  'capacitor://localhost',
  'http://localhost',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://ais-pre-47osqfkrime6nk6wumkeb2-981367796718.asia-southeast1.run.app',
  'https://ais-dev-47osqfkrime6nk6wumkeb2-981367796718.asia-southeast1.run.app',
  ...envDeployedOrigins,
]);

function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true; // Native/curl/same-origin requests without Origin header
  const normalized = origin.trim().replace(/\/+$/, '');
  if (allowedOrigins.has(normalized)) return true;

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

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Allow up to 15MB payloads for compressed base64 photos and audio memos
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

/**
 * Verify Firebase ID Token passed in Authorization header: Bearer <idToken>
 */
async function verifyFirebaseToken(authHeader?: string): Promise<{ uid: string; email?: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.replace(/^Bearer\s+/, '').trim();
  if (!token) return null;

  try {
    const apiKey =
      process.env.VITE_FIREBASE_API_KEY ||
      process.env.FIREBASE_API_KEY ||
      'AIzaSyBdh0cqUFa4UVP-OaISmVa7pqU-_ll5Jso';

    // Verify token using Firebase Authentication REST API
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );

    if (!response.ok) {
      console.warn('Firebase token lookup returned status:', response.status);
      return null;
    }

    const data = (await response.json()) as { users?: Array<{ localId: string; email?: string }> };
    if (data.users && data.users.length > 0) {
      return {
        uid: data.users[0].localId,
        email: data.users[0].email,
      };
    }
  } catch (err) {
    console.warn('Firebase token verification error:', err);
  }

  return null;
}

// Middleware: Authenticate & burst-limit read-only usage endpoint per user
async function requireAuthAndUsageRateLimit(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  try {
    const authHeader = req.headers.authorization;
    const user = await verifyFirebaseToken(authHeader);

    if (!user) {
      return res.status(401).json({
        error: 'Unauthorized: A valid Firebase ID token is required in the Authorization header.',
        code: 'UNAUTHORIZED'
      });
    }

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
    const user = await verifyFirebaseToken(authHeader);

    if (!user) {
      return res.status(401).json({
        error: 'Unauthorized: A valid Firebase ID token is required in the Authorization header.',
        code: 'UNAUTHORIZED'
      });
    }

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
// HEALTH CHECK ROUTE (Public, no auth)
// ==========================================
app.get('/api/health', (_req, res) => {
  res.json({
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
    console.error('Express /api/ai/parse Error:', err);
    res.status(500).json({ error: err.message || 'Failed to parse quick log', code: 'PARSE_ERROR' });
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
    console.error('Express /api/ai/highlights Error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate highlights', code: 'AI_ERROR' });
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
    console.error('Express /api/ai/scan Error:', err);
    res.status(500).json({ error: err.message || 'Failed to scan image', code: 'SCAN_ERROR' });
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
    console.error('Express /api/ai/alerts Error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate alert reason', code: 'ALERT_ERROR' });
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
    console.error('Express /api/ai/tip Error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate tip', code: 'TIP_ERROR' });
  }
});

// 7. /api/ai/checklist: Weekly service checklist generator
app.post('/api/ai/checklist', requireAuthAndRateLimit, async (req, res) => {
  try {
    const body = req.body || {};
    const result = await generateWeeklyServiceChecklist(body);
    res.json(result);
  } catch (err: any) {
    console.error('Express /api/ai/checklist Error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate service checklist', code: 'CHECKLIST_ERROR' });
  }
});

// Fallback for any unmatched /api/ai/* route (authenticated & rate-limited)
app.use('/api/ai', requireAuthAndRateLimit, (_req, res) => {
  res.status(404).json({ error: 'Unknown AI endpoint.', code: 'NOT_FOUND' });
});

// Serve static frontend build from dist folder
const distPath = path.resolve(__dirname, 'dist');
app.use(express.static(distPath));

// Fallback to index.html for SPA routing
app.get('*', (req, res) => {
  res.sendFile(path.resolve(distPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Zippo Refill Tracker Express Server running on port ${PORT}`);
  console.log(`Fast model: ${FAST_MODEL}, Smart model: ${SMART_MODEL}`);
});
