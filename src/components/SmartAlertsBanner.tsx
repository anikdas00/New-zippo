import React, { useState, useEffect, useMemo } from 'react';
import { AlertTriangle, Clock, Flame, X, Sparkles } from 'lucide-react';
import { useData } from '../context/DataContext';
import { formatDisplayDate } from '../utils/formatters';
import { fetchWithAuth, isApiConfigured, useAiOfflineStatus } from '../utils/api';

interface AlertItem {
  id: string;
  type: 'running_low' | 'time_to_refill' | 'unusual_refill';
  title: string;
  message: string;
  possibleReason?: string;
  badge: string;
  severity: 'warning' | 'info';
}

const ALERT_REASONS_CACHE_KEY = 'zippo_alert_reasons_cache_v1';
const ALERT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const inFlightAlertKeys = new Set<string>();
let alertCooldownUntilMs = 0;

function readCachedAlertReasons(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ALERT_REASONS_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, { reason: string; ts: number }>;
    const now = Date.now();
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.reason === 'string' && now - (v.ts || 0) < ALERT_CACHE_TTL_MS) {
        out[k] = v.reason;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeCachedAlertReason(cacheKey: string, alertId: string, reason: string) {
  try {
    const raw = localStorage.getItem(ALERT_REASONS_CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, { reason: string; ts: number }>) : {};
    parsed[cacheKey] = { reason, ts: Date.now() };
    parsed[alertId] = { reason, ts: Date.now() };
    localStorage.setItem(ALERT_REASONS_CACHE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore quota errors
  }
}

export function SmartAlertsBanner() {
  const { profile, activeBottle, refills } = useData();
  const [reasonsMap, setReasonsMap] = useState<Record<string, string>>(() => readCachedAlertReasons());
  const [dismissedAlerts, setDismissedAlerts] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem('zippo_dismissed_alerts');
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  });

  const isAiEnabled = profile?.aiEnabled !== false;
  const aiOffline = useAiOfflineStatus();

  // Compute metrics in code
  const alerts = useMemo<AlertItem[]>(() => {
    const list: AlertItem[] = [];
    const now = Date.now();

    // 1. "Low fuel" detection (< 20 ML remaining)
    if (activeBottle) {
      const remainingMl = Math.max(0, activeBottle.currentLevelMl);

      if (remainingMl < 20) {
        if (remainingMl <= 0) {
          list.push({
            id: `running_low_empty_${activeBottle.id}`,
            type: 'running_low',
            title: 'Bottle Empty (0.0 ML Left)',
            message: `Bottle #${activeBottle.bottleNumber || 1} has less than 20 ML left and is now empty. Start a new bottle when ready.`,
            badge: 'Empty',
            severity: 'warning'
          });
        } else {
          // Estimate daily burn rate from past 30 days
          const thirtyDaysAgo = now - 30 * 86400000;
          const recentRefills = refills.filter((r) => new Date(r.timestamp).getTime() >= thirtyDaysAgo);
          const totalFuelUsed = recentRefills.reduce((s, r) => s + r.amountMl, 0);
          const dailyBurn = totalFuelUsed > 0 ? totalFuelUsed / 30 : 1.2;
          const daysLeft = Math.max(1, Math.round(remainingMl / dailyBurn));
          const runOutDate = formatDisplayDate(new Date(now + daysLeft * 86400000));

          list.push({
            id: `running_low_${activeBottle.id}`,
            type: 'running_low',
            title: 'Low Fuel Alert (< 20 ML)',
            message: `Only ${remainingMl.toFixed(1)} ML remaining in Bottle #${activeBottle.bottleNumber || 1}. Predicted run-out date: ${runOutDate}.`,
            badge: 'Under 20 ML',
            severity: 'warning'
          });
        }
      }
    }

    // 2. "Time to refill?" detection
    if (refills.length >= 2) {
      // Average interval between refills
      const sorted = [...refills].sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );
      let totalIntervalDays = 0;
      let intervalCount = 0;
      for (let i = 1; i < sorted.length; i++) {
        const diffDays =
          (new Date(sorted[i].timestamp).getTime() - new Date(sorted[i - 1].timestamp).getTime()) /
          86400000;
        if (diffDays > 0.05) {
          totalIntervalDays += diffDays;
          intervalCount += 1;
        }
      }

      const avgInterval = intervalCount > 0 ? totalIntervalDays / intervalCount : 5;
      const lastRefillTime = new Date(refills[0].timestamp).getTime();
      const daysSinceLast = (now - lastRefillTime) / 86400000;

      if (daysSinceLast >= Math.max(4, avgInterval * 1.35)) {
        list.push({
          id: `time_to_refill_${refills[0].id}`,
          type: 'time_to_refill',
          title: 'Time to Refill?',
          message: `It has been ${Math.floor(daysSinceLast)} days since your last refill (your average interval is ${avgInterval.toFixed(1)} days).`,
          badge: 'Due Soon',
          severity: 'info'
        });
      }
    }

    // 3. "Unusual refill" detection
    if (refills.length >= 2) {
      const latest = refills[0];
      const previous = refills[1];
      const diffMinutes =
        Math.abs(new Date(latest.timestamp).getTime() - new Date(previous.timestamp).getTime()) /
        (1000 * 60);

      const isQuickDouble = diffMinutes <= 20;
      const isUnusuallyLarge = latest.amountMl >= 16;
      const isUnusuallySmall = latest.amountMl <= 3;

      if (isQuickDouble || isUnusuallyLarge || isUnusuallySmall) {
        let text = '';
        if (isQuickDouble) {
          text = `Two refills were logged within ${Math.round(diffMinutes)} minutes (${latest.amountMl} ML and ${previous.amountMl} ML).`;
        } else if (isUnusuallyLarge) {
          text = `Latest refill of ${latest.amountMl} ML is significantly higher than usual.`;
        } else {
          text = `Latest refill of ${latest.amountMl} ML is much smaller than a standard fill.`;
        }

        list.push({
          id: `unusual_refill_${latest.id}`,
          type: 'unusual_refill',
          title: 'Unusual Refill Detected',
          message: text,
          badge: 'Unusual Pattern',
          severity: 'warning'
        });
      }
    }

    return list;
  }, [activeBottle, refills]);

  // Fetch Gemini one-line possible reasons sequentially with caching & 429 cooldown
  useEffect(() => {
    if (!isAiEnabled || aiOffline || !alerts.length || !isApiConfigured()) return;
    if (Date.now() < alertCooldownUntilMs) return;

    let cancelled = false;
    const cached = readCachedAlertReasons();

    const fetchMissingReasons = async () => {
      for (const alert of alerts) {
        if (cancelled || Date.now() < alertCooldownUntilMs) break;
        if (dismissedAlerts.has(alert.id)) continue;

        const cacheKey = `${alert.id}::${alert.message}`;
        if (reasonsMap[alert.id] || cached[cacheKey] || inFlightAlertKeys.has(cacheKey)) {
          continue;
        }

        inFlightAlertKeys.add(cacheKey);
        try {
          const res = await fetchWithAuth('/api/ai/alerts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              alertType: alert.type,
              details: alert.message
            })
          });

          if (res.status === 429) {
            const errBody = await res.json().catch(() => ({}));
            const retrySec = Number(errBody?.retryAfterSeconds) || 45;
            alertCooldownUntilMs = Date.now() + retrySec * 1000;
            break;
          }

          if (res.ok) {
            const data = await res.json();
            if (data.reason) {
              writeCachedAlertReason(cacheKey, alert.id, data.reason);
              if (!cancelled) {
                setReasonsMap((prev) => ({ ...prev, [alert.id]: data.reason }));
              }
            }
          }
        } catch {
          // Non-critical optional reason; keep math-computed alert visible
        } finally {
          inFlightAlertKeys.delete(cacheKey);
        }
      }
    };

    fetchMissingReasons();
    return () => {
      cancelled = true;
    };
  }, [alerts, isAiEnabled, aiOffline, dismissedAlerts]);

  const handleDismiss = (id: string) => {
    const updated = new Set(dismissedAlerts);
    updated.add(id);
    setDismissedAlerts(updated);
    try {
      localStorage.setItem('zippo_dismissed_alerts', JSON.stringify(Array.from(updated)));
    } catch {}
  };

  const visibleAlerts = alerts.filter((a) => !dismissedAlerts.has(a.id));

  if (!visibleAlerts.length) return null;

  return (
    <div className="space-y-2 mb-3 animate-in fade-in duration-200">
      {visibleAlerts.map((alert) => {
        const reason = reasonsMap[alert.id];

        return (
          <div
            key={alert.id}
            className={`rounded-2xl p-3.5 border transition-all ${
              alert.severity === 'warning'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-950 dark:text-amber-200'
                : 'bg-blue-500/10 border-blue-500/30 text-blue-950 dark:text-blue-200'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    alert.severity === 'warning'
                      ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                      : 'bg-blue-500/20 text-blue-600 dark:text-blue-400'
                  }`}
                >
                  {alert.type === 'running_low' ? (
                    <Flame className="w-4 h-4" />
                  ) : alert.type === 'time_to_refill' ? (
                    <Clock className="w-4 h-4" />
                  ) : (
                    <AlertTriangle className="w-4 h-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                      {alert.title}
                    </h4>
                    <span
                      className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-md ${
                        alert.severity === 'warning'
                          ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                          : 'bg-blue-500/20 text-blue-700 dark:text-blue-300'
                      }`}
                    >
                      {alert.badge}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                    {alert.message}
                  </p>

                  {/* Gemini one-line possible reason */}
                  {reason && (
                    <div className="mt-2 pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60 flex items-start justify-between gap-1 text-[11px]">
                      <span className="text-amber-700 dark:text-amber-300 font-medium italic">
                        {reason}
                      </span>
                      <span className="text-[9px] text-slate-400 shrink-0 self-end">
                        AI-generated, may be wrong
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDismiss(alert.id)}
                title="Dismiss alert"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
