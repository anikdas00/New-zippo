import React from 'react';
import {
  Layers,
  Repeat,
  Clock,
  TrendingUp,
  Flame,
  Wallet
} from 'lucide-react';
import { useData } from '../context/DataContext';

export function SummaryCards() {
  const { bottles, refills, profile, activeBottle } = useData();
  const currency = profile?.currencySymbol || '৳';
  const defaultAmount = profile?.defaultRefillAmount || 9;

  // 1. Total fuel in ML for all unarchived bottles
  const totalFuelAllBottles = bottles
    .filter((b) => !b.isArchived)
    .reduce((sum, b) => sum + Math.max(0, b.currentLevelMl), 0);

  // 2. Total refills count
  const totalRefillsCount = refills.length;

  // 3. Last refill with date, time, ML and how long ago
  const lastRefill = refills[0] || null;
  let lastRefillFormatted = 'None';
  let lastRefillTimeAgo = 'No records yet';

  if (lastRefill) {
    const refillDate = new Date(lastRefill.timestamp);
    const timeStr = refillDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
    const dateStr = refillDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
    lastRefillFormatted = `${lastRefill.amountMl} ML · ${dateStr}, ${timeStr}`;

    // Calculate time ago
    const now = new Date().getTime();
    const diffMs = now - refillDate.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) {
      lastRefillTimeAgo = 'Just now';
    } else if (diffMins < 60) {
      lastRefillTimeAgo = `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
    } else if (diffHours < 24) {
      lastRefillTimeAgo = `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    } else {
      lastRefillTimeAgo = `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    }
  }

  // 4. Average ML per refill and average days between refills
  let avgMlPerRefill = defaultAmount;
  let avgDaysBetween = 0;

  if (refills.length > 0) {
    const totalMlUsed = refills.reduce((acc, r) => acc + r.amountMl, 0);
    avgMlPerRefill = Number((totalMlUsed / refills.length).toFixed(1));

    if (refills.length > 1) {
      // Sort oldest to newest for span calculation
      const sorted = [...refills].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      const firstTime = new Date(sorted[0].timestamp).getTime();
      const lastTime = new Date(sorted[sorted.length - 1].timestamp).getTime();
      const totalDays = Math.max(1, (lastTime - firstTime) / (1000 * 60 * 60 * 24));
      avgDaysBetween = Number((totalDays / (refills.length - 1)).toFixed(1));
    }
  }

  // 5. Estimated refills left = fuel left / average refill amount
  const fuelLeftForEstimate = totalFuelAllBottles > 0
    ? totalFuelAllBottles
    : (activeBottle ? Math.max(0, activeBottle.currentLevelMl) : 0);
  const effectiveRefillMl = avgMlPerRefill > 0 ? avgMlPerRefill : defaultAmount;
  const estimatedRefillsLeft = Math.floor(fuelLeftForEstimate / effectiveRefillMl);

  // 6. Total spent on fuel (sum of bottle price)
  const totalSpent = bottles.reduce((sum, b) => sum + (Number(b.price || b.pricePaid) || 0), 0);

  return (
    <div className="grid grid-cols-2 gap-3">
      {/* 1. Total Fuel Across All Bottles */}
      <div className="rounded-2xl p-3.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider">Total Fuel</span>
          <div className="w-6 h-6 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center">
            <Layers className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-xl font-extrabold font-mono text-slate-900 dark:text-white">
          {totalFuelAllBottles.toFixed(1)} <span className="text-xs font-bold text-slate-400">ML</span>
        </p>
        <p className="text-[10px] text-slate-400 mt-0.5">Across {bottles.filter(b => !b.isArchived).length} bottles</p>
      </div>

      {/* 2. Total Refills */}
      <div className="rounded-2xl p-3.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider">Total Refills</span>
          <div className="w-6 h-6 rounded-lg bg-orange-500/10 text-orange-500 flex items-center justify-center">
            <Repeat className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-xl font-extrabold font-mono text-slate-900 dark:text-white">
          {totalRefillsCount} <span className="text-xs font-bold text-slate-400">times</span>
        </p>
        <p className="text-[10px] text-slate-400 mt-0.5">Recorded logs</p>
      </div>

      {/* 3. Last Refill (span 2 on small screens) */}
      <div className="col-span-2 rounded-2xl p-3.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider">Last Refill</span>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400 font-mono">
              {lastRefillTimeAgo}
            </span>
            <div className="w-6 h-6 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
        <p className="text-sm font-bold text-slate-900 dark:text-white">
          {lastRefillFormatted}
        </p>
        {lastRefill?.notes && (
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
            Note: {lastRefill.notes}
          </p>
        )}
      </div>

      {/* 4. Average ML & Days Between */}
      <div className="rounded-2xl p-3.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider">Averages</span>
          <div className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
            <TrendingUp className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-base font-extrabold font-mono text-slate-900 dark:text-white leading-tight">
          {avgMlPerRefill} <span className="text-xs font-bold text-slate-400">ML</span>
        </p>
        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
          {avgDaysBetween > 0 ? `Every ~${avgDaysBetween} days` : 'Need 2+ refills'}
        </p>
      </div>

      {/* 5. Estimated Refills Left */}
      <div className="rounded-2xl p-3.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider">Refills Left</span>
          <div className="w-6 h-6 rounded-lg bg-purple-500/10 text-purple-500 flex items-center justify-center">
            <Flame className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-xl font-extrabold font-mono text-slate-900 dark:text-white">
          ~{estimatedRefillsLeft} <span className="text-xs font-bold text-slate-400">left</span>
        </p>
        <p className="text-[10px] text-slate-400 mt-0.5">Based on {effectiveRefillMl} ML avg</p>
      </div>

      {/* 6. Total Spent on Fuel */}
      <div className="col-span-2 rounded-2xl p-3.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Wallet className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Spent on Fuel
            </p>
            <p className="text-lg font-extrabold font-mono text-slate-900 dark:text-white">
              {currency}{totalSpent.toFixed(2)}
            </p>
          </div>
        </div>
        {profile?.monthlyBudget && (
          <div className="text-right">
            <span className="text-[10px] text-slate-400">Budget: {currency}{profile.monthlyBudget}</span>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {totalSpent > profile.monthlyBudget ? (
                <span className="text-rose-500 font-bold">Over budget</span>
              ) : (
                <span className="text-emerald-500 font-bold">Within budget</span>
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
