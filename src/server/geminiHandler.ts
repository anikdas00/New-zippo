import { GoogleGenAI, ThinkingLevel } from '@google/genai';

// Gemini Model Constants per gemini-api skill
export const FAST_MODEL = 'gemini-4-hydrogen';
export const SMART_MODEL = 'gemini-4-hydrogen';

// Custom error class (using erasable TypeScript syntax for Node 22 strip-types compatibility)
export class GeminiApiError extends Error {
  statusCode: number;
  code: string;
  retryAfterSeconds?: number;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'GeminiApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

// Upstream Gemini API 429 cooldown latch & short-lived server-side response caches
let upstreamRateLimitUntilMs = 0;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const alertReasonCache = new Map<string, CacheEntry<string>>();
const highlightsCache = new Map<string, CacheEntry<SmartHighlightsResult>>();
const checklistCache = new Map<string, CacheEntry<ServiceChecklistResult>>();

const ALERT_CACHE_TTL_MS = 15 * 60_000;
const HIGHLIGHTS_CACHE_TTL_MS = 10 * 60_000;
const CHECKLIST_CACHE_TTL_MS = 60 * 60_000;

const MODEL_FALLBACK_CHAIN = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash'
] as const;

function safeParseJson<T = Record<string, any>>(rawText?: string | null): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return {} as T;
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(unfenced) as T;
  } catch {
    const objStart = unfenced.indexOf('{');
    const objEnd = unfenced.lastIndexOf('}');
    if (objStart !== -1 && objEnd > objStart) {
      return JSON.parse(unfenced.slice(objStart, objEnd + 1)) as T;
    }
    throw new SyntaxError('Gemini returned malformed JSON.');
  }
}

function isModelOrConfigUnsupportedError(err: unknown): boolean {
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const statusProp =
    typeof err === 'object' && err !== null
      ? (err as { status?: number; statusCode?: number }).status ||
        (err as { statusCode?: number }).statusCode
      : undefined;

  if (statusProp === 404 || /NOT_FOUND|is not found|not supported for generateContent/i.test(rawMessage)) {
    return true;
  }
  if (
    statusProp === 400 &&
    /thinking|thinkingLevel|thinkingConfig|unsupported|invalid argument|model/i.test(rawMessage)
  ) {
    return true;
  }
  return false;
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: any;
    responseMimeType?: string;
    preferLowThinking?: boolean;
  }
) {
  let lastError: unknown;

  for (let i = 0; i < MODEL_FALLBACK_CHAIN.length; i++) {
    const model = MODEL_FALLBACK_CHAIN[i];
    const config: Record<string, any> = {};
    if (params.responseMimeType) {
      config.responseMimeType = params.responseMimeType;
    }
    if (params.preferLowThinking && model === 'gemini-4-hydrogen') {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    } else if (params.preferLowThinking && model === 'gemini-3.1-flash-lite') {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
    }

    try {
      return await ai.models.generateContent({
        model,
        contents: params.contents,
        ...(Object.keys(config).length > 0 ? { config } : {})
      });
    } catch (err) {
      lastError = err;
      if (isModelOrConfigUnsupportedError(err)) {
        // Retry same model once without thinkingConfig if thinkingConfig caused 400
        if (config.thinkingConfig) {
          const retryConfig = { ...config };
          delete retryConfig.thinkingConfig;
          try {
            return await ai.models.generateContent({
              model,
              contents: params.contents,
              ...(Object.keys(retryConfig).length > 0 ? { config: retryConfig } : {})
            });
          } catch (retryErr) {
            lastError = retryErr;
            if (!isModelOrConfigUnsupportedError(retryErr)) {
              throw retryErr;
            }
          }
        }
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.value;
}

function setCached<T>(map: Map<string, CacheEntry<T>>, key: string, value: T, ttlMs: number, maxSize = 200) {
  if (map.size >= maxSize) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function parseUpstreamGeminiError(err: unknown, contextLabel: string): GeminiApiError {
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const statusProp =
    typeof err === 'object' && err !== null
      ? (err as { status?: number; statusCode?: number }).status ||
        (err as { statusCode?: number }).statusCode
      : undefined;

  const isRateLimit =
    statusProp === 429 ||
    /"code"\s*:\s*429\b/.test(rawMessage) ||
    /RESOURCE_EXHAUSTED|rate limit|quota exceeded/i.test(rawMessage);

  if (isRateLimit) {
    let retryAfterSeconds = 30;
    const retryMatch =
      rawMessage.match(/retry in\s+(\d+(?:\.\d+)?)\s*s/i) ||
      rawMessage.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
    if (retryMatch) {
      retryAfterSeconds = Math.max(5, Math.min(120, Math.ceil(Number(retryMatch[1]))));
    }
    upstreamRateLimitUntilMs = Math.max(
      upstreamRateLimitUntilMs,
      Date.now() + retryAfterSeconds * 1000
    );
    return new GeminiApiError(
      429,
      'GEMINI_RATE_LIMITED',
      `Gemini AI request quota reached. Please wait ${retryAfterSeconds} seconds before retrying, or upgrade your Gemini API plan in Google AI Studio.`,
      retryAfterSeconds
    );
  }

  const isAuthOrKeyError =
    statusProp === 400 ||
    statusProp === 403 ||
    /PERMISSION_DENIED|API_KEY_INVALID|API key not valid/i.test(rawMessage);

  if (isAuthOrKeyError) {
    const sanitized = rawMessage.replace(/AIza[0-9A-Za-z_-]+/g, '[REDACTED]').slice(0, 140);
    console.warn(`[Gemini Auth/Request Error] ${contextLabel}: ${sanitized}`);
    return new GeminiApiError(
      502,
      'GEMINI_KEY_INVALID',
      'Gemini API key or request rejected. Please check GEMINI_API_KEY in Settings > Secrets.'
    );
  }

  const sanitizedDetail = rawMessage
    .replace(/AIza[0-9A-Za-z_-]+/g, '[REDACTED]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
  console.warn(`[Gemini Upstream Error] ${contextLabel} (status=${statusProp ?? 'unknown'}): ${sanitizedDetail}`);

  return new GeminiApiError(
    502,
    'GEMINI_UPSTREAM_ERROR',
    `${contextLabel} failed (${statusProp ? `HTTP ${statusProp}` : 'upstream error'}: ${sanitizedDetail || 'temporarily unavailable'}).`
  );
}

function assertUpstreamNotCoolingDown(): void {
  const remainingMs = upstreamRateLimitUntilMs - Date.now();
  if (remainingMs > 0) {
    const retryAfterSeconds = Math.max(1, Math.ceil(remainingMs / 1000));
    throw new GeminiApiError(
      429,
      'GEMINI_RATE_LIMITED',
      `Gemini AI is cooling down after a rate limit. Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'} and try again.`,
      retryAfterSeconds
    );
  }
}

// Rate Limiting:
// - Generation endpoints: max 12 requests per 60s burst AND 50 requests per UTC calendar day per user
// - Usage endpoint: max 30 requests per 60s burst per user (does not consume daily quota)
interface UserRateLimitEntry {
  date: string; // YYYY-MM-DD
  count: number;
  recentTimestamps: number[];
}

const userRateLimits = new Map<string, UserRateLimitEntry>();
const userUsageTimestamps = new Map<string, number[]>();

export const DAILY_LIMIT = 50;
export const BURST_LIMIT = 12;
export const BURST_WINDOW_MS = 60_000;
export const USAGE_BURST_LIMIT = 30;

export interface AiRateLimitResult {
  allowed: boolean;
  reason?: 'burst' | 'daily';
  used: number;
  limit: number;
  remaining: number;
  burstUsed: number;
  burstLimit: number;
  burstRemaining: number;
  retryAfterSeconds: number;
  message?: string;
}

function secondsUntilUtcMidnight(nowMs: number): number {
  const now = new Date(nowMs);
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(1, Math.ceil((nextMidnight - nowMs) / 1000));
}

export function checkAiRateLimit(userId: string): AiRateLimitResult {
  const nowMs = Date.now();
  const today = new Date(nowMs).toISOString().split('T')[0];
  let entry = userRateLimits.get(userId);

  if (!entry || entry.date !== today) {
    entry = {
      date: today,
      count: 0,
      recentTimestamps: entry ? entry.recentTimestamps.filter((ts) => nowMs - ts < BURST_WINDOW_MS) : []
    };
    userRateLimits.set(userId, entry);
  } else {
    entry.recentTimestamps = entry.recentTimestamps.filter((ts) => nowMs - ts < BURST_WINDOW_MS);
  }

  // 1. Per-minute sliding-window burst check
  if (entry.recentTimestamps.length >= BURST_LIMIT) {
    const oldestTs = entry.recentTimestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldestTs + BURST_WINDOW_MS - nowMs) / 1000));
    return {
      allowed: false,
      reason: 'burst',
      used: entry.count,
      limit: DAILY_LIMIT,
      remaining: Math.max(0, DAILY_LIMIT - entry.count),
      burstUsed: entry.recentTimestamps.length,
      burstLimit: BURST_LIMIT,
      burstRemaining: 0,
      retryAfterSeconds,
      message: `Too many AI requests too quickly (${BURST_LIMIT} per minute). Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'} and try again.`
    };
  }

  // 2. Daily quota check
  if (entry.count >= DAILY_LIMIT) {
    const retryAfterSeconds = secondsUntilUtcMidnight(nowMs);
    return {
      allowed: false,
      reason: 'daily',
      used: entry.count,
      limit: DAILY_LIMIT,
      remaining: 0,
      burstUsed: entry.recentTimestamps.length,
      burstLimit: BURST_LIMIT,
      burstRemaining: Math.max(0, BURST_LIMIT - entry.recentTimestamps.length),
      retryAfterSeconds,
      message: `Daily AI request limit reached (${DAILY_LIMIT}/${DAILY_LIMIT}). Your quota resets tomorrow (UTC).`
    };
  }

  entry.count += 1;
  entry.recentTimestamps.push(nowMs);
  return {
    allowed: true,
    used: entry.count,
    limit: DAILY_LIMIT,
    remaining: Math.max(0, DAILY_LIMIT - entry.count),
    burstUsed: entry.recentTimestamps.length,
    burstLimit: BURST_LIMIT,
    burstRemaining: Math.max(0, BURST_LIMIT - entry.recentTimestamps.length),
    retryAfterSeconds: 0
  };
}

export function checkAiUsageRateLimit(userId: string): {
  allowed: boolean;
  burstUsed: number;
  burstLimit: number;
  burstRemaining: number;
  retryAfterSeconds: number;
  message?: string;
} {
  const nowMs = Date.now();
  const timestamps = (userUsageTimestamps.get(userId) || []).filter(
    (ts) => nowMs - ts < BURST_WINDOW_MS
  );

  if (timestamps.length >= USAGE_BURST_LIMIT) {
    userUsageTimestamps.set(userId, timestamps);
    const retryAfterSeconds = Math.max(1, Math.ceil((timestamps[0] + BURST_WINDOW_MS - nowMs) / 1000));
    return {
      allowed: false,
      burstUsed: timestamps.length,
      burstLimit: USAGE_BURST_LIMIT,
      burstRemaining: 0,
      retryAfterSeconds,
      message: `Too many AI usage checks (${USAGE_BURST_LIMIT} per minute). Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'} and try again.`
    };
  }

  timestamps.push(nowMs);
  userUsageTimestamps.set(userId, timestamps);
  return {
    allowed: true,
    burstUsed: timestamps.length,
    burstLimit: USAGE_BURST_LIMIT,
    burstRemaining: Math.max(0, USAGE_BURST_LIMIT - timestamps.length),
    retryAfterSeconds: 0
  };
}

export function getAiUsageStatus(userId: string): {
  used: number;
  limit: number;
  remaining: number;
} {
  const today = new Date().toISOString().split('T')[0];
  const entry = userRateLimits.get(userId);
  const used = entry && entry.date === today ? entry.count : 0;
  return {
    used,
    limit: DAILY_LIMIT,
    remaining: Math.max(0, DAILY_LIMIT - used)
  };
}

function getGenAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiApiError(
      503,
      'AI_NOT_CONFIGURED',
      'Gemini API key is not configured on the server.'
    );
  }
  assertUpstreamNotCoolingDown();
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

// ==========================================
// 1. QUICK LOG PARSER (Text & Voice)
// ==========================================
export interface QuickLogParseRequest {
  text?: string;
  audioBase64?: string;
  mimeType?: string;
  defaultMl?: number;
}

export interface QuickLogParseResult {
  ml: number;
  timestamp: string;
  notes: string;
  confidence: number;
  transcript?: string;
  source: 'ai' | 'fallback';
}

export async function parseQuickLog(
  req: QuickLogParseRequest
): Promise<QuickLogParseResult> {
  const now = new Date();
  const defaultMl = req.defaultMl || 9;
  let rawText = (req.text || '').trim();
  const ai = getGenAiClient();

  // If audio is provided, transcribe first
  if (req.audioBase64) {
    try {
      const mime = req.mimeType || 'audio/webm';
      const audioPart = {
        inlineData: {
          mimeType: mime,
          data: req.audioBase64
        }
      };

      const transcribePrompt = `Listen to this short user voice memo about refilling a Zippo lighter.
The speaker may speak English, Bengali, or romanized Bengali (e.g., 'refilled 8 ml an hour ago', 'ami 9ml refill korlam', 'gotokal dupure 9ml refill korsi').
Transcribe exactly what was spoken. Return only the plain transcription text, nothing else.`;

      const response = await generateWithFallback(ai, {
        contents: { parts: [audioPart, { text: transcribePrompt }] },
        preferLowThinking: true
      });

      rawText = (response.text || '').trim();
    } catch (err) {
      throw parseUpstreamGeminiError(err, 'Voice quick log');
    }
  }

  if (!rawText) {
    throw new GeminiApiError(400, 'EMPTY_TRANSCRIPT', 'Could not extract any speech or text to parse.');
  }

  try {
    const prompt = `You are a precision fuel logger for a Zippo lighter.
Current reference time (ISO): ${now.toISOString()}
User input (in English, Bengali, or romanized Bengali like 'ami 9ml refill korlam', 'gotokal dupure 8ml'):
"${rawText}"

TASK:
Extract the fuel refill amount in ML, determine the timestamp (e.g. 'an hour ago' is 1h before current time, 'gotokal' means yesterday, etc.), and any short notes.
If no amount is mentioned, assume default ${defaultMl} ML.

OUTPUT FORMAT:
Return strictly a JSON object with this exact schema:
{
  "ml": number,
  "timestamp": "ISO-8601 string",
  "notes": "short clean English description",
  "confidence": number between 0.0 and 1.0
}`;

    const response = await generateWithFallback(ai, {
      contents: prompt,
      responseMimeType: 'application/json',
      preferLowThinking: true
    });

    const parsed = safeParseJson(response.text);
    const ml = typeof parsed.ml === 'number' && !isNaN(parsed.ml) ? parsed.ml : defaultMl;
    let timestamp = parsed.timestamp;
    if (!timestamp || isNaN(new Date(timestamp).getTime())) {
      timestamp = now.toISOString();
    }

    return {
      ml: Math.max(1, Math.min(130, Number(ml.toFixed(1)))),
      timestamp,
      notes: parsed.notes || (rawText ? `Log: ${rawText.slice(0, 60)}` : ''),
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.9,
      transcript: rawText,
      source: 'ai'
    };
  } catch (err) {
    throw parseUpstreamGeminiError(err, 'Quick log parser');
  }
}

// ==========================================
// 2. SMART FUEL HIGHLIGHTS (Insights Page)
// ==========================================
export interface SmartHighlightsData {
  totalRefills: number;
  totalFuelMl: number;
  avgMlPerRefill: number;
  avgDaysBetween: number;
  remainingFuelMl: number;
  thisWeekRefillsCount: number;
  lastWeekRefillsCount: number;
  recentAvgMl: number;
  currentDefaultMl: number;
  period: string;
}

export interface SmartHighlightsResult {
  highlights: string[];
  suggestedDefaultMl?: number;
}

export async function generateSmartFuelHighlights(
  data: SmartHighlightsData
): Promise<SmartHighlightsResult> {
  let suggestedDefaultMl: number | undefined;
  if (data.recentAvgMl > 0 && Math.abs(data.recentAvgMl - data.currentDefaultMl) >= 1) {
    suggestedDefaultMl = Math.round(data.recentAvgMl);
  }

  const cacheKey = JSON.stringify({
    totalRefills: data.totalRefills,
    thisWeek: data.thisWeekRefillsCount,
    lastWeek: data.lastWeekRefillsCount,
    avgMl: data.avgMlPerRefill,
    avgDays: data.avgDaysBetween,
    remaining: Math.round(data.remainingFuelMl),
    period: data.period
  });
  const cached = getCached(highlightsCache, cacheKey);
  if (cached) {
    return { ...cached, suggestedDefaultMl };
  }

  const ai = getGenAiClient();

  try {
    const prompt = `You are a precision Zippo fuel tracking AI assistant.
Analyze these pre-computed metrics and output EXACTLY 2 or 3 short bullet highlights.
CRITICAL RULES:
- Maximum 12 words per line.
- Plain text only, one line per highlight, starting with a dash or bullet.
- No introductory text, no headers, no concluding text.
- Focus on weekly trends, burn pace, and canister longevity.
- Do NOT invent numbers; use only the provided data.

Metrics:
- Total Refills: ${data.totalRefills}
- This Week Refills: ${data.thisWeekRefillsCount} vs Last Week: ${data.lastWeekRefillsCount}
- Average Refill: ${data.avgMlPerRefill} ML
- Recent 5 Refills Avg: ${data.recentAvgMl} ML (Current Default: ${data.currentDefaultMl} ML)
- Average Interval: ${data.avgDaysBetween} days
- Canister Fuel Remaining: ${data.remainingFuelMl} ML
- Filter Period: ${data.period}`;

    const response = await generateWithFallback(ai, {
      contents: prompt,
      preferLowThinking: true
    });

    const lines = (response.text || '')
      .split('\n')
      .map((l) => l.replace(/^[-*•\d.]+\s*/, '').trim())
      .filter((l) => l.length > 5 && l.split(' ').length <= 14)
      .slice(0, 3);

    if (lines.length === 0) {
      throw new GeminiApiError(502, 'EMPTY_RESPONSE', 'Gemini returned empty fuel highlights.');
    }

    const result: SmartHighlightsResult = {
      highlights: lines,
      suggestedDefaultMl
    };
    setCached(highlightsCache, cacheKey, result, HIGHLIGHTS_CACHE_TTL_MS, 100);
    return result;
  } catch (err) {
    if (err instanceof GeminiApiError) throw err;
    throw parseUpstreamGeminiError(err, 'Smart fuel highlights');
  }
}

// ==========================================
// 3. PHOTO FEATURES (Label/Receipt & Fuel Level)
// ==========================================
export interface ScanRequest {
  imageBase64: string;
  mimeType?: string;
  mode: 'bottle_label' | 'fuel_level';
  currentAppLevelMl?: number;
  bottleSizeMl?: number;
}

export interface BottleLabelScanResult {
  mode: 'bottle_label';
  brand: string;
  sizeMl: number;
  price?: number;
  confidence: number;
  notes?: string;
}

export interface FuelLevelScanResult {
  mode: 'fuel_level';
  estimatedLevelMl: number;
  estimatedPct: number;
  comparison: string;
  differenceMl: number;
  isConsistent: boolean;
  notes: string;
}

export type ScanResponse = BottleLabelScanResult | FuelLevelScanResult;

export async function scanPhotoFeature(req: ScanRequest): Promise<ScanResponse> {
  const ai = getGenAiClient();
  const mime = req.mimeType || 'image/jpeg';
  const imagePart = {
    inlineData: {
      mimeType: mime,
      data: req.imageBase64
    }
  };

  if (req.mode === 'bottle_label') {
    try {
      const prompt = `Examine this photo of a lighter fluid bottle label, packaging, or store purchase receipt.
Extract:
1. Brand name (e.g. Zippo, Ronsonol, Clipper)
2. Bottle capacity/volume in ML (common sizes: 125, 130, 355 ML. Default to 130 if Zippo standard bottle)
3. Purchase price if visible on a receipt or price sticker (number only, or omit if not found)

OUTPUT FORMAT (strictly JSON):
{
  "brand": string,
  "sizeMl": number,
  "price": number or null,
  "confidence": number between 0 and 1
}`;

      const res = await generateWithFallback(ai, {
        contents: { parts: [imagePart, { text: prompt }] },
        responseMimeType: 'application/json',
        preferLowThinking: true
      });

      const parsed = safeParseJson(res.text);
      return {
        mode: 'bottle_label',
        brand: parsed.brand || 'Zippo',
        sizeMl: typeof parsed.sizeMl === 'number' && parsed.sizeMl > 0 ? parsed.sizeMl : 130,
        price: typeof parsed.price === 'number' && parsed.price > 0 ? parsed.price : undefined,
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.85
      };
    } catch (err) {
      throw parseUpstreamGeminiError(err, 'Label scanner');
    }
  }

  // Mode: 'fuel_level'
  const appLevel = typeof req.currentAppLevelMl === 'number' ? req.currentAppLevelMl : 90;
  const bottleSize = typeof req.bottleSizeMl === 'number' ? req.bottleSizeMl : 130;

  try {
    const prompt = `Look at this photo of a lighter fluid bottle.
Inspect the visible liquid level, meniscus, or fullness proportion.
The bottle total capacity is ${bottleSize} ML.
The user's app currently calculates ${appLevel} ML remaining.

Estimate the fill percentage (0 to 100) and remaining volume in ML.
Compare your visual estimation with the app's calculated ${appLevel} ML.

OUTPUT FORMAT (strictly JSON):
{
  "estimatedPct": number (0-100),
  "estimatedLevelMl": number,
  "isConsistent": boolean (true if within 15 ML of app calculation),
  "oneLineSummary": "e.g. Looks consistent with ~75 ML remaining OR Differs by about 20 ML."
}`;

    const res = await generateWithFallback(ai, {
      contents: { parts: [imagePart, { text: prompt }] },
      responseMimeType: 'application/json',
      preferLowThinking: true
    });

    const parsed = safeParseJson(res.text);
    const estLevel = typeof parsed.estimatedLevelMl === 'number' ? parsed.estimatedLevelMl : appLevel;
    const estPct = typeof parsed.estimatedPct === 'number' ? parsed.estimatedPct : Math.round((estLevel / bottleSize) * 100);
    const diff = Math.abs(estLevel - appLevel);
    const isConsistent = diff <= 15;

    let comparison = parsed.oneLineSummary;
    if (!comparison) {
      comparison = isConsistent
        ? `Looks consistent with ~${Math.round(estLevel)} ML remaining`
        : `Differs by about ${Math.round(diff)} ML (${appLevel} ML tracked vs ~${Math.round(estLevel)} ML estimated)`;
    }

    return {
      mode: 'fuel_level',
      estimatedLevelMl: Number(estLevel.toFixed(1)),
      estimatedPct: estPct,
      comparison,
      differenceMl: Number(diff.toFixed(1)),
      isConsistent,
      notes: 'Rough visual estimate. Does not alter your logged fuel data.'
    };
  } catch (err) {
    throw parseUpstreamGeminiError(err, 'Fuel level check');
  }
}

// ==========================================
// 4. SMART ALERTS REASON GENERATOR
// ==========================================
export interface SmartAlertReasonRequest {
  alertType: 'running_low' | 'time_to_refill' | 'unusual_refill';
  details: string;
}

export async function generateSmartAlertReason(
  req: SmartAlertReasonRequest
): Promise<string> {
  const cacheKey = `${req.alertType}::${req.details || ''}`;
  const cached = getCached(alertReasonCache, cacheKey);
  if (cached) return cached;

  const ai = getGenAiClient();

  try {
    const prompt = `A Zippo lighter app detected an alert: "${req.alertType}" (${req.details}).
Provide EXACTLY ONE short sentence stating a possible reason.
CRITICAL RULES:
- Must start with "Possible reason: "
- Keep under 14 words.
- Mention realistic factors (e.g. natural evaporation, wick charring, heavy weekend use, lighter lid left open).
- Never assert facts; always frame as possible.`;

    const res = await generateWithFallback(ai, {
      contents: prompt,
      preferLowThinking: true
    });

    const text = (res.text || '').trim().replace(/^[-*•\s]+/, '');
    if (text.length > 5 && text.startsWith('Possible reason:')) {
      setCached(alertReasonCache, cacheKey, text, ALERT_CACHE_TTL_MS, 200);
      return text;
    }
    throw new GeminiApiError(502, 'INVALID_RESPONSE', 'Gemini returned an unexpected alert format.');
  } catch (err) {
    if (err instanceof GeminiApiError) throw err;
    throw parseUpstreamGeminiError(err, 'Smart alert reason');
  }
}

// ==========================================
// 5. DAILY TIP GENERATOR
// ==========================================
export interface DailyTipResult {
  id: string;
  title: string;
  content: string;
  category: 'evaporation' | 'wick' | 'flint' | 'cotton' | 'safety';
  safetyReminder?: string;
}

export const BUILT_IN_TIPS: DailyTipResult[] = [
  {
    id: 'tip-1',
    category: 'cotton',
    title: 'The S-Curve Rayon Weave',
    content: 'When repacking rayon balls, snake the wick through the cotton in an "S" curve for maximum capillary draw.',
    safetyReminder: 'Keep fluid away from hot metal.'
  },
  {
    id: 'tip-2',
    category: 'evaporation',
    title: 'Stop Before Overfilling',
    content: 'Lift the felt pad slowly and squeeze fuel until cotton glistens. Overfilling causes pocket skin irritation.',
    safetyReminder: 'Wipe hands and case completely dry before striking.'
  },
  {
    id: 'tip-3',
    category: 'wick',
    title: 'Trim Charred Black Wick',
    content: 'If flame flickers, pull wick up ~1cm with tweezers and snip charred black fibers flush with chimney holes.',
    safetyReminder: 'Never trim wick near an open flame.'
  },
  {
    id: 'tip-4',
    category: 'flint',
    title: 'Backup Flint Under Felt',
    content: 'The bottom felt pad has an extra small hole designed specifically to store a spare flint securely.',
    safetyReminder: 'Flammable fluid — refill away from open flames.'
  },
  {
    id: 'tip-5',
    category: 'evaporation',
    title: 'Upright Pocket Carry',
    content: 'Lighter fluid naturally evaporates within 7–10 days. Storing your lighter upright in a cooler pocket reduces evaporation.',
    safetyReminder: 'Never expose fuel canister to direct heat or sunlight.'
  },
  {
    id: 'tip-6',
    category: 'safety',
    title: 'Clean Chimney Soot Regularly',
    content: 'Carbon residue inside the wind chimney absorbs heat and hinders airflow. Swab monthly with a drop of lighter fluid.',
    safetyReminder: 'Ensure lighter is completely cold before swabbing.'
  }
];

export async function generateDailyTip(
  recentTipIds: string[] = []
): Promise<DailyTipResult> {
  const ai = getGenAiClient();

  try {
    const prompt = `Generate a fresh, professional one-line Zippo lighter fuel or maintenance tip.
Do NOT duplicate these topics: ${recentTipIds.join(', ')}.
Focus on: fuel conservation, preventing dry wicks, flint care, or proper refilling technique.
Include a mandatory brief safety reminder (e.g. flammable fluid, refill away from flames).

OUTPUT FORMAT (strictly JSON):
{
  "title": "Short title (under 5 words)",
  "content": "One clear, actionable sentence (under 20 words)",
  "category": "evaporation" | "wick" | "flint" | "cotton" | "safety",
  "safetyReminder": "Short safety note (under 10 words)"
}`;

    const res = await generateWithFallback(ai, {
      contents: prompt,
      responseMimeType: 'application/json',
      preferLowThinking: true
    });

    const parsed = safeParseJson(res.text);
    if (parsed.title && parsed.content) {
      return {
        id: `ai-tip-${Date.now()}`,
        title: parsed.title,
        content: parsed.content,
        category: parsed.category || 'evaporation',
        safetyReminder: parsed.safetyReminder || 'Flammable fluid — refill away from flames.'
      };
    }
    throw new GeminiApiError(502, 'INVALID_RESPONSE', 'Gemini returned an incomplete tip.');
  } catch (err) {
    if (err instanceof GeminiApiError) throw err;
    throw parseUpstreamGeminiError(err, 'Daily tip');
  }
}

// ==========================================
// 6. WEEKLY SERVICE CHECKLIST
// ==========================================
export interface ServiceChecklistRequest {
  weekNumber: number;
  focus: string;
  refillCountThisWeek?: number;
  avgDaysBetweenRefills?: number;
}

export interface ServiceChecklistResult {
  steps: string[];
  safetyNote: string;
}

export async function generateWeeklyServiceChecklist(
  req: ServiceChecklistRequest
): Promise<ServiceChecklistResult> {
  const isHighUsage = (req.refillCountThisWeek ?? 0) >= 3;
  const cacheKey = `${req.weekNumber}::${req.focus}::${isHighUsage ? 'high' : 'std'}`;
  const cached = getCached(checklistCache, cacheKey);
  if (cached) return cached;

  const ai = getGenAiClient();
  const defaultSafety = 'Ensure lighter is fully dry and away from open flames before striking.';

  try {
    const prompt = `You are a Zippo lighter maintenance expert.
Generate a tailored 4 to 5 step weekly maintenance checklist for Week ${req.weekNumber}.
The weekly focus is: "${req.focus}".
User usage context: ${isHighUsage ? 'User refills frequently (check for fluid leaks or evaporation around insert).' : 'Standard weekly usage.'}

OUTPUT FORMAT (strictly JSON):
{
  "steps": [
    "Step 1 description",
    "Step 2 description",
    "Step 3 description",
    "Step 4 description"
  ],
  "safetyNote": "Short safety note (under 15 words)"
}`;

    const res = await generateWithFallback(ai, {
      contents: prompt,
      responseMimeType: 'application/json',
      preferLowThinking: true
    });

    const parsed = safeParseJson(res.text);
    if (Array.isArray(parsed.steps) && parsed.steps.length >= 3) {
      const result: ServiceChecklistResult = {
        steps: parsed.steps.slice(0, 5),
        safetyNote: parsed.safetyNote || defaultSafety
      };
      setCached(checklistCache, cacheKey, result, CHECKLIST_CACHE_TTL_MS, 100);
      return result;
    }
    throw new GeminiApiError(502, 'INVALID_RESPONSE', 'Gemini returned an incomplete service checklist.');
  } catch (err) {
    if (err instanceof GeminiApiError) throw err;
    throw parseUpstreamGeminiError(err, 'Service checklist');
  }
}

export async function generateRefillInsights(data: any): Promise<string> {
  const res = await generateSmartFuelHighlights(data);
  return res.highlights.join('\n');
}

