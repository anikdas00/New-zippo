import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import cors from 'cors';
import {
  FAST_MODEL,
  SMART_MODEL,
  checkAiRateLimit,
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

// CORS configuration explicitly allowing Android Capacitor webview origins and localhost
const allowedOrigins = [
  'https://localhost',
  'capacitor://localhost',
  'http://localhost',
  'http://localhost:3000',
  'http://127.0.0.1:3000'
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (
      allowedOrigins.includes(origin) ||
      origin.endsWith('.run.app') ||
      origin.endsWith('.web.app') ||
      origin.endsWith('.firebaseapp.com')
    ) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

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

// Middleware: Authenticate & Rate-limit per user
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
    if (!rateStatus.allowed) {
      return res.status(429).json({
        error: rateStatus.message || 'Daily AI request limit reached (50/50). Try again tomorrow.',
        code: 'RATE_LIMITED',
        limit: rateStatus.limit,
        used: rateStatus.used,
        remaining: 0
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

// ==========================================
// GEMINI AI ROUTES (Section 14)
// ==========================================

// 1. Check user's current daily AI usage
app.get('/api/ai/usage', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const user = await verifyFirebaseToken(authHeader);
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized', code: 'UNAUTHORIZED' });
    }
    const status = getAiUsageStatus(user.uid);
    res.json(status);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 2. /api/ai/parse: Quick Log text/voice parser
app.post('/api/ai/parse', requireAuthAndRateLimit, async (req, res) => {
  try {
    const body = req.body || {};
    const result = await parseQuickLog(body);
    res.json(result);
  } catch (err: any) {
    console.error('Express /api/ai/parse Error:', err);
    res.status(500).json({ error: err.message || 'Failed to parse quick log' });
  }
});

// 3. /api/ai/highlights: Smart highlights for Insights page
app.post('/api/ai/highlights', requireAuthAndRateLimit, async (req, res) => {
  try {
    const data = req.body || {};
    const result = await generateSmartFuelHighlights(data);
    res.json({
      highlights: result.highlights,
      suggestedDefaultMl: result.suggestedDefaultMl,
      insight: result.highlights.join('\n'),
      status: 'ok',
    });
  } catch (err: any) {
    console.error('Express /api/ai/highlights Error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate highlights' });
  }
});

// 4. /api/ai/scan: Photo features (label/receipt scan or fuel level estimate)
app.post('/api/ai/scan', requireAuthAndRateLimit, async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.imageBase64) {
      return res.status(400).json({ error: 'imageBase64 is required.' });
    }
    const result = await scanPhotoFeature(body);
    res.json(result);
  } catch (err: any) {
    console.error('Express /api/ai/scan Error:', err);
    res.status(500).json({ error: err.message || 'Failed to scan image' });
  }
});

// 5. /api/ai/alerts: Smart alert possible reason generator
app.post('/api/ai/alerts', requireAuthAndRateLimit, async (req, res) => {
  try {
    const body = req.body || {};
    const reason = await generateSmartAlertReason(body);
    res.json({ reason });
  } catch (err: any) {
    console.error('Express /api/ai/alerts Error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate alert reason' });
  }
});

// 6. /api/ai/tip: Daily Tip generator
app.all(['/api/ai/tip', '/api/ai/tip/next'], async (req, res) => {
  try {
    const recentTips = req.body?.recentTips || [];
    const tip = await generateDailyTip(recentTips);
    res.json(tip);
  } catch (err: any) {
    console.error('Express /api/ai/tip Error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate tip' });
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
    res.status(500).json({ error: err.message || 'Failed to generate service checklist' });
  }
});

// Backwards-compatible aliases
app.post('/api/ai-insights', requireAuthAndRateLimit, async (req, res) => {
  try {
    const data = req.body || {};
    const result = await generateSmartFuelHighlights(data);
    res.json({
      highlights: result.highlights,
      suggestedDefaultMl: result.suggestedDefaultMl,
      insight: result.highlights.join('\n'),
      status: 'ok',
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

app.post('/api/service-checklist', requireAuthAndRateLimit, async (req, res) => {
  try {
    const result = await generateWeeklyServiceChecklist(req.body || {});
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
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
