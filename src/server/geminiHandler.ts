import { GoogleGenAI } from '@google/genai';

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
  const apiKey = process.env.GEMINI_API_KEY;

  // Compute heuristic suggestion if recent average differs by at least 1 ML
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

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      highlights: fallbackHighlights.slice(0, 3),
      suggestedDefaultMl,
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    const prompt = `You are a precision Zippo fuel tracking AI assistant.
Analyze these metrics and output EXACTLY 2 or 3 short bullet highlights.
CRITICAL RULES:
- Maximum 12 words per line.
- Plain text only, one line per highlight, starting with a dash or bullet.
- No introductory text, no headers, no concluding text.
- Focus on weekly trends, burn pace, and canister longevity.

Metrics:
- Total Refills: ${data.totalRefills}
- This Week Refills: ${data.thisWeekRefillsCount} vs Last Week: ${data.lastWeekRefillsCount}
- Average Refill: ${data.avgMlPerRefill} ML
- Recent 5 Refills Avg: ${data.recentAvgMl} ML (Current Default: ${data.currentDefaultMl} ML)
- Average Interval: ${data.avgDaysBetween} days
- Canister Fuel Remaining: ${data.remainingFuelMl} ML
- Filter Period: ${data.period}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
    });

    const lines = (response.text || '')
      .split('\n')
      .map((l) => l.replace(/^[-*•\d.]+\s*/, '').trim())
      .filter((l) => l.length > 5 && l.split(' ').length <= 14)
      .slice(0, 3);

    return {
      highlights: lines.length >= 2 ? lines : fallbackHighlights.slice(0, 3),
      suggestedDefaultMl,
    };
  } catch (err) {
    console.warn('Gemini highlights error, using fallback:', err);
    return {
      highlights: fallbackHighlights.slice(0, 3),
      suggestedDefaultMl,
    };
  }
}

export async function generateRefillInsights(data: any): Promise<string> {
  const res = await generateSmartFuelHighlights(data);
  return res.highlights.join('\n');
}
