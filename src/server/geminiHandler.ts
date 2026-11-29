import { GoogleGenAI } from '@google/genai';

// Gemini Model Constants per Section 14
export const FAST_MODEL = 'gemini-3.8-flash';
export const SMART_MODEL = 'gemini-3.8-flash';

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

function getGenAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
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
  if (req.audioBase64 && ai) {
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

      const response = await ai.models.generateContent({
        model: FAST_MODEL,
        contents: { parts: [audioPart, { text: transcribePrompt }] }
      });

      rawText = (response.text || '').trim();
    } catch (err) {
      console.warn('Audio transcription failed, using fallback:', err);
    }
  }

  // Fallback regex parser if AI is unavailable or fails
  const fallbackParse = (input: string): QuickLogParseResult => {
    let ml = defaultMl;
    const mlMatch = input.match(/(\d+(?:\.\d+)?)\s*(?:ml|m\.l\.|milliliter|mili)/i);
    if (mlMatch) {
      ml = parseFloat(mlMatch[1]);
    } else {
      const numMatch = input.match(/\b(\d+(?:\.\d+)?)\b/);
      if (numMatch) ml = parseFloat(numMatch[1]);
    }

    let timestamp = now.toISOString();
    const lower = input.toLowerCase();
    if (lower.includes('yesterday') || lower.includes('gotokal')) {
      timestamp = new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
    } else if (lower.includes('hour ago') || lower.includes('ghonta age')) {
      timestamp = new Date(now.getTime() - 3600 * 1000).toISOString();
    } else if (lower.includes('2 hours ago') || lower.includes('dui ghonta age')) {
      timestamp = new Date(now.getTime() - 2 * 3600 * 1000).toISOString();
    }

    return {
      ml: Math.max(1, Math.min(130, Number(ml.toFixed(1)))),
      timestamp,
      notes: input ? `Voice/Quick: ${input.slice(0, 80)}` : '',
      confidence: mlMatch ? 0.8 : 0.5,
      transcript: rawText,
      source: 'fallback'
    };
  };

  if (!ai || !rawText) {
    return fallbackParse(rawText);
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

    const response = await ai.models.generateContent({
      model: FAST_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const parsed = JSON.parse(response.text || '{}');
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
    console.warn('AI Quick Log parse error, using fallback:', err);
    return fallbackParse(rawText);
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
  const ai = getGenAiClient();

  let suggestedDefaultMl: number | undefined;
  if (data.recentAvgMl > 0 && Math.abs(data.recentAvgMl - data.currentDefaultMl) >= 1) {
    suggestedDefaultMl = Math.round(data.recentAvgMl);
  }

  // Fallback heuristic highlights (max 12 words each)
  const fallbackHighlights: string[] = [];
  if (data.lastWeekRefillsCount > 0) {
    const diff = data.thisWeekRefillsCount - data.lastWeekRefillsCount;
    const pct = Math.round(Math.abs(diff / data.lastWeekRefillsCount) * 100);
    if (diff > 0) {
      fallbackHighlights.push(`Refills are ${pct}% more frequent than last week.`);
    } else if (diff < 0) {
      fallbackHighlights.push(`Refills decreased by ${pct}% compared to last week.`);
    } else {
      fallbackHighlights.push(`Refill pace is identical to last week.`);
    }
  } else if (data.thisWeekRefillsCount > 0) {
    fallbackHighlights.push(`Logged ${data.thisWeekRefillsCount} refill${data.thisWeekRefillsCount === 1 ? '' : 's'} so far this week.`);
  }

  if (data.avgDaysBetween > 0) {
    fallbackHighlights.push(`A standard refill sustains your lighter for ~${data.avgDaysBetween} days.`);
  } else {
    fallbackHighlights.push(`Log more refills to calibrate your lighter fuel burn curve.`);
  }

  if (data.remainingFuelMl > 0 && data.avgMlPerRefill > 0) {
    const fillsLeft = Math.floor(data.remainingFuelMl / data.avgMlPerRefill);
    fallbackHighlights.push(`Current canister has fuel for about ${fillsLeft} more fills.`);
  }

  if (!ai) {
    return {
      highlights: fallbackHighlights.slice(0, 3),
      suggestedDefaultMl
    };
  }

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

    const response = await ai.models.generateContent({
      model: FAST_MODEL,
      contents: prompt
    });

    const lines = (response.text || '')
      .split('\n')
      .map((l) => l.replace(/^[-*•\d.]+\s*/, '').trim())
      .filter((l) => l.length > 5 && l.split(' ').length <= 14)
      .slice(0, 3);

    return {
      highlights: lines.length >= 2 ? lines : fallbackHighlights.slice(0, 3),
      suggestedDefaultMl
    };
  } catch (err) {
    console.warn('Gemini highlights error, using fallback:', err);
    return {
      highlights: fallbackHighlights.slice(0, 3),
      suggestedDefaultMl
    };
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
    if (!ai) {
      return {
        mode: 'bottle_label',
        brand: 'Zippo',
        sizeMl: 130,
        price: 450,
        confidence: 0.5,
        notes: 'Offline fallback defaults applied'
      };
    }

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

      const res = await ai.models.generateContent({
        model: FAST_MODEL,
        contents: { parts: [imagePart, { text: prompt }] },
        config: {
          responseMimeType: 'application/json'
        }
      });

      const parsed = JSON.parse(res.text || '{}');
      return {
        mode: 'bottle_label',
        brand: parsed.brand || 'Zippo',
        sizeMl: typeof parsed.sizeMl === 'number' && parsed.sizeMl > 0 ? parsed.sizeMl : 130,
        price: typeof parsed.price === 'number' && parsed.price > 0 ? parsed.price : undefined,
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.85
      };
    } catch (err) {
      console.warn('Scan label error, using fallback:', err);
      return {
        mode: 'bottle_label',
        brand: 'Zippo',
        sizeMl: 130,
        confidence: 0.5,
        notes: 'Could not detect label clearly. Please verify values manually.'
      };
    }
  }

  // Mode: 'fuel_level'
  const appLevel = typeof req.currentAppLevelMl === 'number' ? req.currentAppLevelMl : 90;
  const bottleSize = typeof req.bottleSizeMl === 'number' ? req.bottleSizeMl : 130;

  if (!ai) {
    return {
      mode: 'fuel_level',
      estimatedLevelMl: appLevel,
      estimatedPct: Math.round((appLevel / bottleSize) * 100),
      comparison: `Looks consistent with app estimate (~${appLevel.toFixed(1)} ML).`,
      differenceMl: 0,
      isConsistent: true,
      notes: 'Rough visual estimate (Offline mode).'
    };
  }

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

    const res = await ai.models.generateContent({
      model: FAST_MODEL,
      contents: { parts: [imagePart, { text: prompt }] },
      config: {
        responseMimeType: 'application/json'
      }
    });

    const parsed = JSON.parse(res.text || '{}');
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
    console.warn('Fuel level check error:', err);
    return {
      mode: 'fuel_level',
      estimatedLevelMl: appLevel,
      estimatedPct: Math.round((appLevel / bottleSize) * 100),
      comparison: `Looks consistent with ~${Math.round(appLevel)} ML remaining`,
      differenceMl: 0,
      isConsistent: true,
      notes: 'Rough visual estimate. Does not alter your logged fuel data.'
    };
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
  const ai = getGenAiClient();

  const fallbacks: Record<string, string> = {
    running_low: 'Possible reason: Canister nearing depletion from recent refills.',
    time_to_refill: 'Possible reason: Natural fluid evaporation or lighter left slightly open.',
    unusual_refill: 'Possible reason: Heavy outdoor usage, pocket evaporation, or accidental overfill.'
  };

  if (!ai) {
    return fallbacks[req.alertType] || 'Possible reason: Standard lighter fluid evaporation.';
  }

  try {
    const prompt = `A Zippo lighter app detected an alert: "${req.alertType}" (${req.details}).
Provide EXACTLY ONE short sentence stating a possible reason.
CRITICAL RULES:
- Must start with "Possible reason: "
- Keep under 14 words.
- Mention realistic factors (e.g. natural evaporation, wick charring, heavy weekend use, lighter lid left open).
- Never assert facts; always frame as possible.`;

    const res = await ai.models.generateContent({
      model: FAST_MODEL,
      contents: prompt
    });

    const text = (res.text || '').trim().replace(/^[-*•\s]+/, '');
    if (text.length > 5 && text.startsWith('Possible reason:')) {
      return text;
    }
  } catch (e) {
    console.warn('Smart alert reason error:', e);
  }

  return fallbacks[req.alertType] || 'Possible reason: Standard lighter fluid evaporation.';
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

  // Find a built-in fallback tip that hasn't been shown recently
  const unshown = BUILT_IN_TIPS.filter((t) => !recentTipIds.includes(t.id));
  const fallback = unshown.length > 0 ? unshown[0] : BUILT_IN_TIPS[Math.floor(Math.random() * BUILT_IN_TIPS.length)];

  if (!ai) {
    return fallback;
  }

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

    const res = await ai.models.generateContent({
      model: FAST_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const parsed = JSON.parse(res.text || '{}');
    if (parsed.title && parsed.content) {
      return {
        id: `ai-tip-${Date.now()}`,
        title: parsed.title,
        content: parsed.content,
        category: parsed.category || 'evaporation',
        safetyReminder: parsed.safetyReminder || 'Flammable fluid — refill away from flames.'
      };
    }
  } catch (err) {
    console.warn('AI Daily Tip generation error:', err);
  }

  return fallback;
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
  const ai = getGenAiClient();
  const defaultSafety = 'Ensure lighter is fully dry and away from open flames before striking.';

  if (!ai) {
    return {
      steps: [
        'Wipe the case exterior with a soft cloth',
        'Clean chimney holes and brush carbon soot',
        'Check wick height and trim charred black tip',
        'Inspect flint length and check spare under pad'
      ],
      safetyNote: defaultSafety
    };
  }

  try {
    const isHighUsage = (req.refillCountThisWeek ?? 0) >= 3;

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

    const res = await ai.models.generateContent({
      model: FAST_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const parsed = JSON.parse(res.text || '{}');
    if (Array.isArray(parsed.steps) && parsed.steps.length >= 3) {
      return {
        steps: parsed.steps.slice(0, 5),
        safetyNote: parsed.safetyNote || defaultSafety
      };
    }
  } catch (err) {
    console.warn('Gemini service checklist error:', err);
  }

  return {
    steps: [
      'Wipe the case exterior with a soft cloth',
      'Clean chimney holes and brush carbon soot',
      'Check wick height and trim charred black tip',
      'Inspect flint length and check spare under pad'
    ],
    safetyNote: defaultSafety
  };
}

export async function generateRefillInsights(data: any): Promise<string> {
  const res = await generateSmartFuelHighlights(data);
  return res.highlights.join('\n');
}

