import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Share2,
  Sparkles,
  Flame,
  Calendar,
  Layers,
  TrendingUp,
  TrendingDown,
  DollarSign,
  PieChart,
  Clock,
  Gauge,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Info,
  WifiOff
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { TimePeriod, FuelBottle, RefillRecord } from '../../types';
import { formatDisplayDate, safeNumber, formatSafeNumber } from '../../utils/formatters';
import { fetchWithAuth, isApiConfigured, useAiOfflineStatus } from '../../utils/api';
import { MonthlyReportCardModal } from '../MonthlyReportCardModal';
import { shareText } from '../../lib/exportFile';

interface SmartInsightsViewProps {
  onBack?: () => void;
  onNavigateSettings?: () => void;
}

export function SmartInsightsView({ onBack, onNavigateSettings }: SmartInsightsViewProps) {
  const { profile, refills, bottles, activeBottle, updateProfileSettings, loading, lighters, activeLighter } = useData();
  const { showToast } = useToast();

  const [period, setPeriod] = useState<TimePeriod>('all');
  const [selectedLighterFilter, setSelectedLighterFilter] = useState<string>('all');
  const [isReportCardOpen, setIsReportCardOpen] = useState<boolean>(false);
  const [aiHighlights, setAiHighlights] = useState<string[]>([]);
  const [loadingAi, setLoadingAi] = useState<boolean>(false);
  const [suggestedRefillAmount, setSuggestedRefillAmount] = useState<number | null>(null);

  const currency = profile?.currencySymbol || '৳';
  const defaultAmount = profile?.defaultRefillAmount || 9;
  const isAiEnabled = profile?.aiEnabled !== false;
  const aiOffline = useAiOfflineStatus();

  // 1. Filter refills by lighter and active time period
  const now = Date.now();
  const filteredRefills = useMemo(() => {
    let list = refills;
    if (selectedLighterFilter !== 'all') {
      list = list.filter(
        (r) =>
          r.lighterId === selectedLighterFilter ||
          (!r.lighterId && selectedLighterFilter.includes('default'))
      );
    }
    if (period === 'all') return list;
    const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
    const cutoff = now - days * 24 * 60 * 60 * 1000;
    return list.filter((r) => new Date(r.timestamp).getTime() >= cutoff);
  }, [refills, period, now, selectedLighterFilter]);

  // Sort refills chronologically for interval calculations
  const sortedRefillsAsc = useMemo(() => {
    return [...filteredRefills].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
  }, [filteredRefills]);

  // 2. Calculations for Section A: Headline averages
  const refillIntervalsDays = useMemo(() => {
    if (sortedRefillsAsc.length < 2) return [];
    const intervals: number[] = [];
    for (let i = 1; i < sortedRefillsAsc.length; i++) {
      const diffMs =
        new Date(sortedRefillsAsc[i].timestamp).getTime() -
        new Date(sortedRefillsAsc[i - 1].timestamp).getTime();
      const days = diffMs / (1000 * 60 * 60 * 24);
      if (days >= 0.05) {
        intervals.push(days);
      }
    }
    return intervals;
  }, [sortedRefillsAsc]);

  const avgRefillInterval = useMemo(() => {
    if (!refillIntervalsDays.length) return 0;
    const sum = refillIntervalsDays.reduce((a, b) => a + b, 0);
    return Number((sum / refillIntervalsDays.length).toFixed(1));
  }, [refillIntervalsDays]);

  const shortestRefillInterval = useMemo(() => {
    if (!refillIntervalsDays.length) return 0;
    return Number(Math.min(...refillIntervalsDays).toFixed(1));
  }, [refillIntervalsDays]);

  const longestRefillInterval = useMemo(() => {
    if (!refillIntervalsDays.length) return 0;
    return Number(Math.max(...refillIntervalsDays).toFixed(1));
  }, [refillIntervalsDays]);

  const medianRefillInterval = useMemo(() => {
    if (!refillIntervalsDays.length) return 0;
    const sorted = [...refillIntervalsDays].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 0) {
      return Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(1));
    }
    return Number(sorted[mid].toFixed(1));
  }, [refillIntervalsDays]);

  // Chronologically sorted bottles for accurate duration calculation
  // RULE: Bottle duration = from its start to the start of the next bottle
  const sortedBottlesChronological = useMemo(() => {
    return [...bottles].sort(
      (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
    );
  }, [bottles]);

  const bottleDurationData = useMemo(() => {
    const map = new Map<string, { days: number; isOngoing: boolean }>();
    const finishedDurations: number[] = [];

    for (let i = 0; i < sortedBottlesChronological.length; i++) {
      const current = sortedBottlesChronological[i];
      const next = sortedBottlesChronological[i + 1];
      const startTime = new Date(current.startDate).getTime();

      if (next) {
        // Duration from its start to the start of the next bottle
        const nextStart = new Date(next.startDate).getTime();
        const days = Math.max(1, Math.round((nextStart - startTime) / 86400000));
        map.set(current.id, { days, isOngoing: false });
        finishedDurations.push(days);
      } else if (current.endDate && current.endDate !== 'In use') {
        const endTime = new Date(current.endDate).getTime();
        const days = Math.max(1, Math.round((endTime - startTime) / 86400000));
        map.set(current.id, { days, isOngoing: false });
        finishedDurations.push(days);
      } else {
        // Active ongoing bottle
        const days = Math.max(1, Math.floor((now - startTime) / 86400000));
        map.set(current.id, { days, isOngoing: true });
      }
    }

    return { map, finishedDurations };
  }, [sortedBottlesChronological, now]);

  const finishedBottles = useMemo(() => {
    return bottles.filter((b) => b.endDate && b.endDate !== 'In use');
  }, [bottles]);

  const hasFinishedBottleHistory = bottleDurationData.finishedDurations.length > 0;

  const avgBottleLastsDays = useMemo(() => {
    if (!hasFinishedBottleHistory) return 38; // Default estimation
    const sum = bottleDurationData.finishedDurations.reduce((a, b) => a + b, 0);
    return Math.round(sum / bottleDurationData.finishedDurations.length);
  }, [hasFinishedBottleHistory, bottleDurationData.finishedDurations]);

  const bestBottleDays = useMemo(() => {
    if (!hasFinishedBottleHistory) return avgBottleLastsDays;
    return Math.max(...bottleDurationData.finishedDurations);
  }, [hasFinishedBottleHistory, bottleDurationData.finishedDurations, avgBottleLastsDays]);

  const shortestBottleDays = useMemo(() => {
    if (!hasFinishedBottleHistory) return avgBottleLastsDays;
    return Math.min(...bottleDurationData.finishedDurations);
  }, [hasFinishedBottleHistory, bottleDurationData.finishedDurations, avgBottleLastsDays]);

  // Current bottle elapsed days
  const currentBottleElapsedDays = useMemo(() => {
    if (!activeBottle) return 1;
    const start = new Date(activeBottle.startDate).getTime();
    const days = Math.floor((now - start) / (1000 * 60 * 60 * 24));
    return Math.max(1, days);
  }, [activeBottle, now]);

  // Total fuel and ML metrics in period
  const totalFuelUsedPeriod = useMemo(() => {
    return filteredRefills.reduce((sum, r) => sum + r.amountMl, 0);
  }, [filteredRefills]);

  const refillAmounts = useMemo(() => {
    return filteredRefills.map((r) => r.amountMl);
  }, [filteredRefills]);

  const avgMlPerRefill = useMemo(() => {
    if (!refillAmounts.length) return defaultAmount;
    return Number((totalFuelUsedPeriod / refillAmounts.length).toFixed(1));
  }, [totalFuelUsedPeriod, refillAmounts, defaultAmount]);

  const minMlPerRefill = useMemo(() => {
    if (!refillAmounts.length) return defaultAmount;
    return Math.min(...refillAmounts);
  }, [refillAmounts, defaultAmount]);

  const maxMlPerRefill = useMemo(() => {
    if (!refillAmounts.length) return defaultAmount;
    return Math.max(...refillAmounts);
  }, [refillAmounts, defaultAmount]);

  // Span of days in selected period
  const periodDaysSpan = useMemo(() => {
    if (period === '7d') return 7;
    if (period === '30d') return 30;
    if (period === '90d') return 90;
    if (sortedRefillsAsc.length > 1) {
      const first = new Date(sortedRefillsAsc[0].timestamp).getTime();
      const last = new Date(sortedRefillsAsc[sortedRefillsAsc.length - 1].timestamp).getTime();
      return Math.max(1, Math.ceil((last - first) / (1000 * 60 * 60 * 24)));
    }
    return 30;
  }, [period, sortedRefillsAsc]);

  const fuelPerDay = useMemo(() => {
    if (periodDaysSpan <= 0) return 1.2;
    return Number((totalFuelUsedPeriod / periodDaysSpan).toFixed(2));
  }, [totalFuelUsedPeriod, periodDaysSpan]);

  const refillsPerDay = useMemo(() => {
    return Number((filteredRefills.length / periodDaysSpan).toFixed(2));
  }, [filteredRefills.length, periodDaysSpan]);

  const refillsPerWeek = useMemo(() => {
    return Number((refillsPerDay * 7).toFixed(1));
  }, [refillsPerDay]);

  const refillsPerMonth = useMemo(() => {
    return Number((refillsPerDay * 30.4).toFixed(1));
  }, [refillsPerDay]);

  const refillsPerBottle = useMemo(() => {
    if (finishedBottles.length > 0) {
      const totalRefillsFinished = finishedBottles.reduce((acc, b) => {
        const bottleRefills = refills.filter((r) => r.bottleId === b.id).length;
        return acc + bottleRefills;
      }, 0);
      return Number((totalRefillsFinished / finishedBottles.length).toFixed(1));
    }
    const standardCapacity = activeBottle?.sizeMl || 130;
    return Number((standardCapacity / (avgMlPerRefill || defaultAmount)).toFixed(1));
  }, [finishedBottles, refills, activeBottle, avgMlPerRefill, defaultAmount]);

  // 3. Section B: Cost calculations
  const totalBottleMlAllTime = useMemo(() => {
    return bottles.reduce((sum, b) => sum + (b.sizeMl || b.totalCapacityMl || 130), 0);
  }, [bottles]);

  const totalSpentAllTime = useMemo(() => {
    return bottles.reduce((sum, b) => sum + (Number(b.price || b.pricePaid) || 0), 0);
  }, [bottles]);

  const costPerMl = useMemo(() => {
    if (totalBottleMlAllTime <= 0 || totalSpentAllTime <= 0) return 0;
    return Number((totalSpentAllTime / totalBottleMlAllTime).toFixed(2));
  }, [totalBottleMlAllTime, totalSpentAllTime]);

  const bottleUnitCostMap = useMemo(() => {
    const map = new Map<string, number>();
    bottles.forEach((b) => {
      const cap = b.sizeMl || b.totalCapacityMl || 130;
      const price = Number(b.price || b.pricePaid) || 0;
      if (cap > 0 && price > 0) {
        map.set(b.id, price / cap);
      }
    });
    return map;
  }, [bottles]);

  const costPerRefill = useMemo(() => {
    if (filteredRefills.length > 0) {
      const totalCost = filteredRefills.reduce((sum, r) => {
        const unit = bottleUnitCostMap.get(r.bottleId) ?? costPerMl;
        return sum + r.amountMl * unit;
      }, 0);
      return Number((totalCost / filteredRefills.length).toFixed(2));
    }
    return Number((costPerMl * avgMlPerRefill).toFixed(2));
  }, [filteredRefills, bottleUnitCostMap, costPerMl, avgMlPerRefill]);

  const costPerDay = useMemo(() => {
    return Number((costPerMl * fuelPerDay).toFixed(2));
  }, [costPerMl, fuelPerDay]);

  const costPerMonth = useMemo(() => {
    return Number((costPerDay * 30.4).toFixed(2));
  }, [costPerDay]);

  // This month vs last month spending
  const currentMonthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const prevMonthStart = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).getTime();
  const prevMonthEnd = currentMonthStart - 1;

  const thisMonthSpent = useMemo(() => {
    return Number(
      refills
        .filter((r) => new Date(r.timestamp).getTime() >= currentMonthStart)
        .reduce((sum, r) => {
          const unit = bottleUnitCostMap.get(r.bottleId) ?? costPerMl;
          return sum + r.amountMl * unit;
        }, 0)
        .toFixed(2)
    );
  }, [refills, currentMonthStart, bottleUnitCostMap, costPerMl]);

  const lastMonthSpent = useMemo(() => {
    return Number(
      refills
        .filter((r) => {
          const t = new Date(r.timestamp).getTime();
          return t >= prevMonthStart && t <= prevMonthEnd;
        })
        .reduce((sum, r) => {
          const unit = bottleUnitCostMap.get(r.bottleId) ?? costPerMl;
          return sum + r.amountMl * unit;
        }, 0)
        .toFixed(2)
    );
  }, [refills, prevMonthStart, prevMonthEnd, bottleUnitCostMap, costPerMl]);

  const monthSpentDeltaPct = useMemo(() => {
    if (lastMonthSpent <= 0) return thisMonthSpent > 0 ? 100 : 0;
    return Math.round(((thisMonthSpent - lastMonthSpent) / lastMonthSpent) * 100);
  }, [thisMonthSpent, lastMonthSpent]);

  // 4. Section C: Current bottle forecast
  const activeRemainingMl = activeBottle ? Math.max(0, activeBottle.currentLevelMl) : 0;
  const estimatedDaysLeft = useMemo(() => {
    if (fuelPerDay <= 0) return 0;
    return Math.max(0, Math.floor(activeRemainingMl / fuelPerDay));
  }, [activeRemainingMl, fuelPerDay]);

  const runOutDateStr = useMemo(() => {
    if (estimatedDaysLeft <= 0) return 'Canister empty';
    const date = new Date(now + estimatedDaysLeft * 24 * 60 * 60 * 1000);
    return formatDisplayDate(date);
  }, [now, estimatedDaysLeft]);

  const nextRefillExpectedStr = useMemo(() => {
    if (refills.length === 0 || avgRefillInterval <= 0) return 'Log 2+ refills';
    const lastTime = new Date(refills[0].timestamp).getTime();
    const nextTime = lastTime + avgRefillInterval * 24 * 60 * 60 * 1000;
    const nextDate = new Date(nextTime);
    return formatDisplayDate(nextDate);
  }, [refills, avgRefillInterval]);

  const projected30DayUseMl = useMemo(() => {
    return Number((fuelPerDay * 30).toFixed(1));
  }, [fuelPerDay]);

  const projected30DaySpend = useMemo(() => {
    return Number((projected30DayUseMl * costPerMl).toFixed(2));
  }, [projected30DayUseMl, costPerMl]);

  const forecastConfidence = useMemo((): 'Low' | 'Medium' | 'High' => {
    if (filteredRefills.length >= 6) return 'High';
    if (filteredRefills.length >= 3) return 'Medium';
    return 'Low';
  }, [filteredRefills.length]);

  // 5. Section D: Patterns (Day of Week & Time of Day)
  const dayOfWeekCounts = useMemo(() => {
    // 0 = Sun, 1 = Mon, ..., 6 = Sat
    const counts = [0, 0, 0, 0, 0, 0, 0];
    for (const r of filteredRefills) {
      const day = new Date(r.timestamp).getDay();
      counts[day] += 1;
    }
    // Reorder Mon to Sun: 1, 2, 3, 4, 5, 6, 0
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const ordered = [counts[1], counts[2], counts[3], counts[4], counts[5], counts[6], counts[0]];
    const max = Math.max(...ordered, 1);
    const busiestIdx = ordered.indexOf(Math.max(...ordered));
    return { dayNames, ordered, max, busiestIdx };
  }, [filteredRefills]);

  const timeOfDayCounts = useMemo(() => {
    // 4 periods: Morning (06-12), Afternoon (12-18), Evening (18-22), Night (22-06)
    const counts = [0, 0, 0, 0];
    const labels = ['Morning (6a-12p)', 'Afternoon (12-6p)', 'Evening (6-10p)', 'Night (10p-6a)'];
    for (const r of filteredRefills) {
      const hour = new Date(r.timestamp).getHours();
      if (hour >= 6 && hour < 12) counts[0] += 1;
      else if (hour >= 12 && hour < 18) counts[1] += 1;
      else if (hour >= 18 && hour < 22) counts[2] += 1;
      else counts[3] += 1;
    }
    const max = Math.max(...counts, 1);
    const busiestIdx = counts.indexOf(Math.max(...counts));
    return { labels, counts, max, busiestIdx };
  }, [filteredRefills]);

  // 6. Section F: Trend (This week vs last week)
  const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
  const thisWeekRefills = useMemo(() => {
    const start = now - oneWeekMs;
    return refills.filter((r) => new Date(r.timestamp).getTime() >= start);
  }, [refills, now, oneWeekMs]);

  const lastWeekRefills = useMemo(() => {
    const start = now - 2 * oneWeekMs;
    const end = now - oneWeekMs;
    return refills.filter((r) => {
      const t = new Date(r.timestamp).getTime();
      return t >= start && t < end;
    });
  }, [refills, now, oneWeekMs]);

  const thisWeekMl = thisWeekRefills.reduce((s, r) => s + r.amountMl, 0);
  const lastWeekMl = lastWeekRefills.reduce((s, r) => s + r.amountMl, 0);
  const weekDiffCount = thisWeekRefills.length - lastWeekRefills.length;

  // 7. Section G: Monthly Budget
  const monthlyBudget = profile?.monthlyBudget || 0;
  const budgetPct = monthlyBudget > 0 ? Math.min(100, Math.round((thisMonthSpent / monthlyBudget) * 100)) : 0;
  const budgetExceeded = monthlyBudget > 0 && thisMonthSpent >= monthlyBudget;
  const budgetWarning = monthlyBudget > 0 && !budgetExceeded && budgetPct >= 80;

  // AI Highlights generation
  useEffect(() => {
    if (!isAiEnabled || aiOffline) return;
    let isCancelled = false;

    const fetchHighlights = async () => {
      // If server is not reachable or not configured in native app
      if (!isApiConfigured()) {
        setAiHighlights([]);
        return;
      }

      setLoadingAi(true);
      try {
        const recent5 = refills.slice(0, 5);
        const recent5Avg =
          recent5.length > 0
            ? Number((recent5.reduce((s, r) => s + r.amountMl, 0) / recent5.length).toFixed(1))
            : defaultAmount;

        const payload = {
          totalRefills: refills.length,
          totalFuelMl: totalFuelUsedPeriod,
          avgMlPerRefill,
          avgDaysBetween: avgRefillInterval,
          remainingFuelMl: activeRemainingMl,
          thisWeekRefillsCount: thisWeekRefills.length,
          lastWeekRefillsCount: lastWeekRefills.length,
          recentAvgMl: recent5Avg,
          currentDefaultMl: defaultAmount,
          period
        };

        const cacheKey = `zippo_insights_ai_${JSON.stringify({
          totalRefills: payload.totalRefills,
          remaining: Math.round(payload.remainingFuelMl),
          recentAvgMl: payload.recentAvgMl,
          period: payload.period
        })}`;

        try {
          const rawCached = sessionStorage.getItem(cacheKey);
          if (rawCached) {
            const parsed = JSON.parse(rawCached) as { highlights: string[]; suggestedDefaultMl?: number; ts: number };
            if (Array.isArray(parsed.highlights) && Date.now() - (parsed.ts || 0) < 10 * 60_000) {
              if (!isCancelled) {
                setAiHighlights(parsed.highlights.slice(0, 3));
                if (parsed.suggestedDefaultMl && Math.abs(parsed.suggestedDefaultMl - defaultAmount) >= 1) {
                  setSuggestedRefillAmount(parsed.suggestedDefaultMl);
                }
                setLoadingAi(false);
              }
              return;
            }
          }
          const cooldownUntil = Number(sessionStorage.getItem('zippo_insights_ai_cooldown') || 0);
          if (Date.now() < cooldownUntil) {
            if (!isCancelled) {
              setAiHighlights([]);
              setLoadingAi(false);
            }
            return;
          }
        } catch {
          // Ignore storage read errors
        }

        const res = await fetchWithAuth('/api/ai/highlights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          if (res.status === 429) {
            const errBody = await res.json().catch(() => ({}));
            const retrySec = Number(errBody?.retryAfterSeconds) || 45;
            try {
              sessionStorage.setItem('zippo_insights_ai_cooldown', String(Date.now() + retrySec * 1000));
            } catch {}
          }
          if (!isCancelled) {
            setAiHighlights([]);
          }
          return;
        }

        const data = await res.json();
        if (!isCancelled) {
          let nextHighlights: string[] = [];
          if (Array.isArray(data.highlights) && data.highlights.length > 0) {
            nextHighlights = data.highlights.slice(0, 3);
          } else if (data.insight) {
            nextHighlights = String(data.insight)
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
              .slice(0, 3);
          }
          setAiHighlights(nextHighlights);
          if (data.suggestedDefaultMl && Math.abs(data.suggestedDefaultMl - defaultAmount) >= 1) {
            setSuggestedRefillAmount(data.suggestedDefaultMl);
          }
          try {
            if (nextHighlights.length > 0) {
              sessionStorage.setItem(
                cacheKey,
                JSON.stringify({
                  highlights: nextHighlights,
                  suggestedDefaultMl: data.suggestedDefaultMl,
                  ts: Date.now()
                })
              );
            }
          } catch {}
        }
      } catch (err) {
        // Quietly catch network or server errors so insights page never breaks
        if (!isCancelled) {
          setAiHighlights([]);
        }
      } finally {
        if (!isCancelled) setLoadingAi(false);
      }
    };

    fetchHighlights();

    return () => {
      isCancelled = true;
    };
  }, [isAiEnabled, aiOffline, period, refills.length, activeRemainingMl, defaultAmount]);

  // Handle Share button (Cross-platform Share helper)
  const handleShare = async () => {
    const summaryText = [
      `🔥 Zippo Fuel Insights (${period.toUpperCase()}):`,
      `• 1 refill lasts ~${avgRefillInterval > 0 ? avgRefillInterval + ' days' : 'N/A'} (avg ${avgMlPerRefill} ML)`,
      `• Burn rate: ${fuelPerDay} ML / day (~${refillsPerWeek} refills/wk)`,
      `• Active canister: ${activeRemainingMl} ML left (~${estimatedDaysLeft} days remaining)`,
      `• Next refill expected: ${nextRefillExpectedStr}`,
      `• Cost rate: ${currency}${costPerMl}/ML (~${currency}${costPerRefill} per refill)`
    ].join('\n');

    await shareText({
      title: 'Zippo Fuel Tracker Insights',
      text: summaryText,
      dialogTitle: 'Share Fuel Insights'
    });
  };

  const handleApplySuggestedDefault = async () => {
    if (!suggestedRefillAmount) return;
    await updateProfileSettings({ defaultRefillAmount: suggestedRefillAmount });
    setSuggestedRefillAmount(null);
    showToast(`Default refill updated to ${suggestedRefillAmount} ML!`);
  };

  if (loading) {
    return (
      <div className="space-y-4 pb-16 animate-pulse">
        {/* Header Skeleton */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="space-y-1.5">
              <div className="w-36 h-5 rounded-md bg-slate-200 dark:bg-slate-800" />
              <div className="w-48 h-3 rounded-md bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
          <div className="w-16 h-8 rounded-xl bg-slate-200 dark:bg-slate-800" />
        </div>

        {/* Sticky Period bar skeleton */}
        <div className="h-10 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />

        {/* AI Highlight skeleton */}
        <div className="rounded-3xl p-4 bg-slate-200/40 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800/80 h-28" />

        {/* 2-col Grid Skeletons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-3xl p-4 bg-slate-200/40 dark:bg-slate-800/40 h-64 border border-slate-200/60 dark:border-slate-800/60" />
          <div className="rounded-3xl p-4 bg-slate-200/40 dark:bg-slate-800/40 h-64 border border-slate-200/60 dark:border-slate-800/60" />
          <div className="rounded-3xl p-4 bg-slate-200/40 dark:bg-slate-800/40 h-56 border border-slate-200/60 dark:border-slate-800/60" />
          <div className="rounded-3xl p-4 bg-slate-200/40 dark:bg-slate-800/40 h-56 border border-slate-200/60 dark:border-slate-800/60" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-16 animate-in fade-in duration-200">
      {/* 1. Header with back button, title, and Share button */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all shadow-xs"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
              Smart Fuel Insights
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Real-time analytics and lighter performance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsReportCardOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-95 text-white transition-all text-xs font-bold shadow-md shadow-orange-500/20 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Report Card</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 active:scale-95 transition-all text-xs font-bold border border-amber-500/20 shadow-xs cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
        </div>
      </div>

      {/* 2. Sticky Period & Lighter Filter Controls */}
      <div className="sticky safe-sticky-subbar z-30 py-2 -mx-4 px-4 bg-slate-100/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/60 dark:border-slate-800/60 space-y-2">
        {/* Period Selector */}
        <div className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-900/90 border border-slate-300/60 dark:border-slate-800/80">
          {(
            [
              { id: '7d', label: '7 days' },
              { id: '30d', label: '30 days' },
              { id: '90d', label: '90 days' },
              { id: 'all', label: 'All time' }
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all text-center ${
                period === item.id
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Section 15a: Lighter Filter Chips */}
        {lighters.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar text-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-0.5">
              Lighter:
            </span>
            <button
              type="button"
              onClick={() => setSelectedLighterFilter('all')}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
                selectedLighterFilter === 'all'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
              }`}
            >
              All Lighters ({refills.length})
            </button>
            {lighters.map((l) => {
              const count = refills.filter(
                (r) => r.lighterId === l.id || (!r.lighterId && l.id.includes('default'))
              ).length;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setSelectedLighterFilter(l.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                    selectedLighterFilter === l.id
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Flame className="w-3 h-3" />
                  <span>{l.name}</span>
                  <span className="opacity-70 text-[10px]">({count})</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. AI Highlights (hidden when AI is offline) */}
      {isAiEnabled && aiOffline && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-200/60 dark:bg-slate-800/70 border border-slate-300/60 dark:border-slate-700/60 text-[11px] text-slate-600 dark:text-slate-300">
          <WifiOff className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          <span>AI is offline — analytics charts and averages below remain up to date.</span>
        </div>
      )}

      {isAiEnabled && !aiOffline && (
        <div className="rounded-3xl p-4 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent border border-amber-500/30 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <Sparkles className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wider">
                ✨ AI Highlights
              </span>
            </div>
            {loadingAi && (
              <span className="text-[10px] text-amber-500/80 font-mono animate-pulse">
                Analyzing burn curve...
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            {aiHighlights.length > 0 ? (
              aiHighlights.map((line, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                  <span className="text-amber-500 font-bold">•</span>
                  <span>{line}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                {loadingAi
                  ? 'Calculating insights for selected timeframe...'
                  : refills.length < 2
                  ? 'Log 2+ refills to generate tailored fuel intelligence.'
                  : 'Calculating insights for selected timeframe...'}
              </p>
            )}
          </div>

          {/* Quiet suggestion to update default refill amount */}
          {suggestedRefillAmount && (
            <div className="mt-2.5 pt-2.5 border-t border-amber-500/20 flex items-center justify-between gap-2">
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                Your average refill is <strong className="font-bold">{avgMlPerRefill} ML</strong> (default is {defaultAmount} ML). Update default?
              </p>
              <button
                type="button"
                onClick={handleApplySuggestedDefault}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 active:scale-95 text-white text-[11px] font-bold shadow-xs cursor-pointer"
              >
                Update
              </button>
            </div>
          )}

          <div className="flex justify-end pt-1 border-t border-amber-500/10">
            <span className="text-[10px] text-slate-400 italic">AI-generated, may be wrong</span>
          </div>
        </div>
      )}

      {/* Main Grid: 1 column on phones, 2 columns on wide screens */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* SECTION A: Headline Averages */}
        <div className="rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <Flame className="w-4 h-4 text-amber-500" />
            <h2 className="text-xs font-bold uppercase tracking-wider">A. Headline Averages</h2>
          </div>

          <div className="space-y-2.5">
            {/* 1 refill lasts */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">1 Refill Lasts</span>
              <p className="text-lg font-black font-mono text-slate-900 dark:text-white">
                {avgRefillInterval > 0 ? `${avgRefillInterval} days` : 'Not enough data yet'}
              </p>
              {refillIntervalsDays.length > 0 ? (
                <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                  <span>Min: {shortestRefillInterval}d</span>
                  <span>•</span>
                  <span>Median: {medianRefillInterval}d</span>
                  <span>•</span>
                  <span>Max: {longestRefillInterval}d</span>
                </div>
              ) : (
                <p className="text-[10px] text-slate-400 mt-1">Requires 2+ refills in selected period</p>
              )}
            </div>

            {/* 1 bottle lasts */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">1 Bottle Lasts</span>
              <p className="text-lg font-black font-mono text-slate-900 dark:text-white">
                ~{avgBottleLastsDays} days {hasFinishedBottleHistory ? 'avg' : '(est.)'}
              </p>
              <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                <span>
                  Best: {hasFinishedBottleHistory ? `${bestBottleDays}d` : '—'} · Shortest: {hasFinishedBottleHistory ? `${shortestBottleDays}d` : '—'} {!hasFinishedBottleHistory && '(est.)'}
                </span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  Day {currentBottleElapsedDays} of ~{avgBottleLastsDays} (estimated)
                </span>
              </div>
            </div>

            {/* 4-stat metrics grid */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                <span className="text-[10px] text-slate-400 block font-semibold">Fuel per day</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  {fuelPerDay} ML / day
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                <span className="text-[10px] text-slate-400 block font-semibold">Fuel per refill</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  {avgMlPerRefill} ML <span className="text-[9px] font-normal text-slate-400">({minMlPerRefill}-{maxMlPerRefill})</span>
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                <span className="text-[10px] text-slate-400 block font-semibold">Refill frequency</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  {refillsPerWeek} / wk <span className="text-[9px] font-normal text-slate-400">({refillsPerMonth}/mo)</span>
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                <span className="text-[10px] text-slate-400 block font-semibold">Refills per bottle</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  ~{refillsPerBottle} refills
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION B: Cost Metrics */}
        <div className="rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <DollarSign className="w-4 h-4 text-emerald-500" />
              <h2 className="text-xs font-bold uppercase tracking-wider">B. Cost & Efficiency</h2>
            </div>
            <span className="text-[10px] font-mono font-semibold text-slate-400">
              {bottles.length} bottle{bottles.length === 1 ? '' : 's'} · {currency}{totalSpentAllTime.toFixed(0)} spent
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">Cost per ML</span>
              <p className="text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {currency}{costPerMl.toFixed(2)} <span className="text-xs font-normal text-slate-400">/ ML</span>
              </p>
              <p className="text-[10px] text-slate-400 mt-1">From bottle price</p>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">Cost per Refill</span>
              <p className="text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {currency}{costPerRefill.toFixed(2)}
              </p>
              <p className="text-[10px] text-slate-400 mt-1">~{avgMlPerRefill} ML avg fill</p>
            </div>

            <div className="col-span-2 sm:col-span-1 p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">Cost per Month</span>
              <p className="text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {currency}{costPerMonth.toFixed(2)} <span className="text-xs font-normal text-slate-400">/ mo</span>
              </p>
              <p className="text-[10px] text-slate-400 mt-1">{currency}{costPerDay.toFixed(2)} / day avg</p>
            </div>
          </div>

          {/* Month comparison */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                This Month vs Last Month
              </span>
              <p className="text-xs font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                {currency}{thisMonthSpent.toFixed(2)} <span className="text-[10px] font-normal text-slate-400">vs {currency}{lastMonthSpent.toFixed(2)}</span>
              </p>
            </div>
            <div className="flex items-center gap-1 text-xs font-bold">
              {monthSpentDeltaPct > 0 ? (
                <span className="flex items-center text-rose-500">
                  <TrendingUp className="w-3.5 h-3.5 mr-0.5" />+{monthSpentDeltaPct}%
                </span>
              ) : monthSpentDeltaPct < 0 ? (
                <span className="flex items-center text-emerald-500">
                  <TrendingDown className="w-3.5 h-3.5 mr-0.5" />{monthSpentDeltaPct}%
                </span>
              ) : (
                <span className="text-slate-400">0%</span>
              )}
            </div>
          </div>
        </div>

        {/* SECTION C: Current Bottle Forecast */}
        <div className="rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <Gauge className="w-4 h-4 text-blue-500" />
              <h2 className="text-xs font-bold uppercase tracking-wider">C. Canister Forecast</h2>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                forecastConfidence === 'High'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  : forecastConfidence === 'Medium'
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                  : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
              }`}
            >
              {forecastConfidence} Confidence
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-3 rounded-2xl bg-blue-500/5 border border-blue-500/15">
              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold block uppercase">Fuel Remaining</span>
              <span className="text-lg font-black font-mono text-slate-900 dark:text-white">
                {activeRemainingMl.toFixed(1)} ML
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                ~{estimatedDaysLeft} days left
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <span className="text-[10px] text-slate-400 font-semibold block uppercase">Run-Out Date</span>
              <span className="text-sm font-black font-mono text-slate-900 dark:text-white mt-1 block">
                {runOutDateStr}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">At current burn rate</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <span className="text-[10px] text-slate-400 font-semibold block uppercase">Next Refill Expected</span>
              <span className="text-sm font-black font-mono text-slate-900 dark:text-white mt-1 block">
                {nextRefillExpectedStr}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <span className="text-[10px] text-slate-400 font-semibold block uppercase">Projected 30-Day Use</span>
              <span className="text-sm font-black font-mono text-slate-900 dark:text-white mt-1 block">
                {projected30DayUseMl} ML ({currency}{projected30DaySpend})
              </span>
            </div>
          </div>
        </div>

        {/* SECTION D: Patterns (Day of Week & Time of Day) */}
        <div className="rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <Clock className="w-4 h-4 text-purple-500" />
            <h2 className="text-xs font-bold uppercase tracking-wider">D. Refill Patterns</h2>
          </div>

          {/* Day of Week Chart */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span>By Day of Week</span>
              <span className="text-purple-600 dark:text-purple-400 font-bold">
                Busiest: {dayOfWeekCounts.dayNames[dayOfWeekCounts.busiestIdx]}
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-2 px-1">
              {dayOfWeekCounts.ordered.map((cnt, i) => {
                const heightPct = Math.max(12, Math.round((cnt / dayOfWeekCounts.max) * 100));
                const isBusiest = i === dayOfWeekCounts.busiestIdx && cnt > 0;
                return (
                  <div key={i} className="flex flex-col items-center gap-1 h-full justify-end">
                    <span className="text-[9px] font-mono font-semibold text-slate-400">{cnt}</span>
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-md transition-all ${
                        isBusiest
                          ? 'bg-purple-500 dark:bg-purple-400 shadow-xs'
                          : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                    <span className={`text-[10px] font-bold ${isBusiest ? 'text-purple-600 dark:text-purple-400' : 'text-slate-400'}`}>
                      {dayOfWeekCounts.dayNames[i]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Time of Day Chart */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span>By Time of Day</span>
              <span className="text-purple-600 dark:text-purple-400 font-bold">
                Busiest: {timeOfDayCounts.labels[timeOfDayCounts.busiestIdx]?.split(' ')[0]}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2 items-end h-20 pt-2 px-1">
              {timeOfDayCounts.counts.map((cnt, i) => {
                const heightPct = Math.max(12, Math.round((cnt / timeOfDayCounts.max) * 100));
                const isBusiest = i === timeOfDayCounts.busiestIdx && cnt > 0;
                return (
                  <div key={i} className="flex flex-col items-center gap-1 h-full justify-end">
                    <span className="text-[9px] font-mono font-semibold text-slate-400">{cnt}</span>
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-md transition-all ${
                        isBusiest
                          ? 'bg-amber-500 shadow-xs'
                          : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                    <span className="text-[9px] text-center font-medium text-slate-500 dark:text-slate-400 leading-tight">
                      {timeOfDayCounts.labels[i].split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* SECTION E: Bottle Comparison Table */}
        <div className="rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <Layers className="w-4 h-4 text-orange-500" />
            <h2 className="text-xs font-bold uppercase tracking-wider">E. Canister History & Comparison</h2>
          </div>

          <div className="space-y-2 overflow-x-auto">
            {bottles.slice(0, 5).map((b) => {
              const bottleRefills = refills.filter((r) => r.bottleId === b.id);
              const mlUsed = bottleRefills.reduce((s, r) => s + r.amountMl, 0);
              const durationInfo = bottleDurationData.map.get(b.id);
              const daysLasted = durationInfo ? durationInfo.days : 1;
              const isOngoing = durationInfo ? durationInfo.isOngoing : b.id === activeBottle?.id;
              const price = Number(b.price || b.pricePaid) || 0;
              const costPerDayBottle = daysLasted > 0 ? Number((price / daysLasted).toFixed(2)) : 0;
              const isBetterThanAvg = !isOngoing && daysLasted >= avgBottleLastsDays;

              return (
                <div
                  key={b.id}
                  className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {b.name || `Bottle #${b.bottleNumber}`}
                      </span>
                      {b.id === activeBottle?.id && (
                        <span className="px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-amber-500 text-white">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {daysLasted} day{daysLasted === 1 ? '' : 's'} {isOngoing ? '(in use)' : ''} · {bottleRefills.length} refills · {mlUsed} ML drawn
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {currency}{costPerDayBottle}/day
                    </p>
                    <span
                      className={`text-[9px] font-bold ${
                        isBetterThanAvg ? 'text-emerald-500' : 'text-slate-400'
                      }`}
                    >
                      {isBetterThanAvg ? '★ Above avg' : 'Standard'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* SECTION F: Trend (This week vs last week) */}
        <div className="rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <TrendingUp className="w-4 h-4 text-blue-500" />
            <h2 className="text-xs font-bold uppercase tracking-wider">F. Weekly Trend</h2>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <span className="text-[10px] text-slate-400 font-semibold block uppercase">This Week</span>
              <p className="text-base font-black font-mono text-slate-900 dark:text-white mt-1">
                {thisWeekRefills.length} refills
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{thisWeekMl} ML consumed</p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <span className="text-[10px] text-slate-400 font-semibold block uppercase">Last Week</span>
              <p className="text-base font-black font-mono text-slate-900 dark:text-white mt-1">
                {lastWeekRefills.length} refills
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{lastWeekMl} ML consumed</p>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400 text-[11px]">Pace change</span>
            <span
              className={`font-bold font-mono ${
                weekDiffCount > 0 ? 'text-amber-500' : weekDiffCount < 0 ? 'text-emerald-500' : 'text-slate-400'
              }`}
            >
              {weekDiffCount > 0
                ? `+${weekDiffCount} more refill${weekDiffCount === 1 ? '' : 's'}`
                : weekDiffCount < 0
                ? `${weekDiffCount} fewer refills`
                : 'Identical pace'}
            </span>
          </div>
        </div>

        {/* SECTION G: Monthly Fuel Budget */}
        <div className="rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <DollarSign className="w-4 h-4 text-emerald-500" />
              <h2 className="text-xs font-bold uppercase tracking-wider">G. Monthly Fuel Budget</h2>
            </div>
            {monthlyBudget > 0 && (
              <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                {currency}{thisMonthSpent} / {currency}{monthlyBudget}
              </span>
            )}
          </div>

          {monthlyBudget > 0 ? (
            <div className="space-y-2">
              <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  style={{ width: `${budgetPct}%` }}
                  className={`h-full rounded-full transition-all duration-500 ${
                    budgetExceeded
                      ? 'bg-rose-500'
                      : budgetWarning
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                />
              </div>

              {budgetExceeded && (
                <div className="flex items-center gap-1.5 p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>100% Monthly fuel budget exceeded!</span>
                </div>
              )}

              {budgetWarning && (
                <div className="flex items-center gap-1.5 p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>80% of your monthly fuel budget reached ({budgetPct}%).</span>
                </div>
              )}

              {!budgetWarning && !budgetExceeded && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {100 - budgetPct}% of monthly fuel budget remaining.
                </p>
              )}
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-center space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No monthly spending budget configured yet.
              </p>
              {onNavigateSettings && (
                <button
                  type="button"
                  onClick={onNavigateSettings}
                  className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
                >
                  <span>Set budget in Settings</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Monthly Report Card Modal */}
      <MonthlyReportCardModal
        isOpen={isReportCardOpen}
        onClose={() => setIsReportCardOpen(false)}
      />
    </div>
  );
}
