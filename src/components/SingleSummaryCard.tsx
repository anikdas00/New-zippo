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
import { CountUp } from './ui/CountUp';
import { formatShortDate, formatDisplayTime, safeNumber } from '../utils/formatters';

interface SingleSummaryCardProps {
  id: string;
  width?: 'half' | 'full';
}

export function SingleSummaryCard({ id, width = 'half' }: SingleSummaryCardProps) {
  const { bottles, refills, profile, activeBottle } = useData();
  const currency = profile?.currencySymbol || '৳';
  const defaultAmount = profile?.defaultRefillAmount || 9;

  // 1. Total fuel across unarchived bottles
  const totalFuelAllBottles = safeNumber(
    bottles
      .filter((b) => !b.isArchived)
      .reduce((sum, b) => sum + Math.max(0, b.currentLevelMl), 0)
  );

  // 2. Total refills count
  const totalRefillsCount = safeNumber(refills.length);

  // 3. Last refill
  const lastRefill = refills[0] || null;
  let lastRefillFormatted = 'None';
  let lastRefillTimeAgo = 'No records yet';

  if (lastRefill) {
    const refillDate = new Date(lastRefill.timestamp);
    const timeStr = formatDisplayTime(refillDate);
    const dateStr = formatShortDate(refillDate);
    lastRefillFormatted = `${lastRefill.amountMl} ML · ${dateStr}, ${timeStr}`;

    const now = Date.now();
    const diffMs = now - refillDate.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) {
      lastRefillTimeAgo = 'Just now';
    } else if (diffMins < 60) {
      lastRefillTimeAgo = `${diffMins}m ago`;
    } else if (diffHours < 24) {
      lastRefillTimeAgo = `${diffHours}h ago`;
    } else {
      lastRefillTimeAgo = `${diffDays}d ago`;
    }
  }

  // 4. Averages
  let avgMlPerRefill = defaultAmount;
  let avgDaysBetween = 0;

  if (refills.length > 0) {
    const totalMlUsed = refills.reduce((acc, r) => acc + r.amountMl, 0);
    avgMlPerRefill = safeNumber(Number((totalMlUsed / refills.length).toFixed(1)));

    if (refills.length > 1) {
      const sorted = [...refills].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      const firstTime = new Date(sorted[0].timestamp).getTime();
      const lastTime = new Date(sorted[sorted.length - 1].timestamp).getTime();
      const totalDays = Math.max(1, (lastTime - firstTime) / (1000 * 60 * 60 * 24));
      avgDaysBetween = safeNumber(Number((totalDays / (refills.length - 1)).toFixed(1)));
    }
  }

  // 5. Estimated Refills Left
  const fuelLeftForEstimate = totalFuelAllBottles > 0
    ? totalFuelAllBottles
    : (activeBottle ? Math.max(0, activeBottle.currentLevelMl) : 0);
  const effectiveRefillMl = avgMlPerRefill > 0 ? avgMlPerRefill : defaultAmount;
  const estimatedRefillsLeft = safeNumber(Math.floor(fuelLeftForEstimate / effectiveRefillMl));

  // 6. Total Spent & Cost Tracking (Cost / ML, Cost / Refill, Cost / Month)
  const totalBottleMl = safeNumber(
    bottles.reduce((sum, b) => sum + (b.sizeMl || b.totalCapacityMl || 130), 0)
  );
  const totalSpent = safeNumber(
    bottles.reduce((sum, b) => sum + (Number(b.price || b.pricePaid) || 0), 0)
  );
  const costPerMl =
    totalBottleMl > 0 && totalSpent > 0 ? Number((totalSpent / totalBottleMl).toFixed(2)) : 0;

  const bottleUnitCostMap = new Map<string, number>();
  bottles.forEach((b) => {
    const cap = b.sizeMl || b.totalCapacityMl || 130;
    const price = Number(b.price || b.pricePaid) || 0;
    if (cap > 0 && price > 0) {
      bottleUnitCostMap.set(b.id, price / cap);
    }
  });

  const costPerRefill =
    refills.length > 0
      ? Number(
          (
            refills.reduce((sum, r) => {
              const unit = bottleUnitCostMap.get(r.bottleId) ?? costPerMl;
              return sum + r.amountMl * unit;
            }, 0) / refills.length
          ).toFixed(2)
        )
      : Number((costPerMl * effectiveRefillMl).toFixed(2));

  let fuelPerDay = 0;
  if (refills.length >= 2) {
    const sorted = [...refills].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
    const firstTime = new Date(sorted[0].timestamp).getTime();
    const lastTime = new Date(sorted[sorted.length - 1].timestamp).getTime();
    const spanDays = Math.max(1, (lastTime - firstTime) / (1000 * 60 * 60 * 24));
    const totalMlUsed = refills.reduce((acc, r) => acc + r.amountMl, 0);
    fuelPerDay = totalMlUsed / spanDays;
  } else if (refills.length === 1) {
    fuelPerDay = refills[0].amountMl / 7;
  }

  const currentMonthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const thisMonthSpent = Number(
    refills
      .filter((r) => new Date(r.timestamp).getTime() >= currentMonthStart)
      .reduce((sum, r) => {
        const unit = bottleUnitCostMap.get(r.bottleId) ?? costPerMl;
        return sum + r.amountMl * unit;
      }, 0)
      .toFixed(2)
  );
  const projectedMonthCost = Number((costPerMl * fuelPerDay * 30.4).toFixed(2));
  const costPerMonth = projectedMonthCost > 0 ? projectedMonthCost : thisMonthSpent;

  const containerClasses = `rounded-[24px] p-4 bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]/30 shadow-xs hover:shadow-sm transition-all duration-200 h-full flex flex-col justify-between ${
    width === 'full' ? 'col-span-2' : 'col-span-1'
  }`;

  switch (id) {
    case 'summary-total-fuel':
      return (
        <div className={containerClasses}>
          <div className="flex items-center justify-between text-[var(--md-sys-color-on-surface-variant)] mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Fuel</span>
            <div className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center">
              <Layers className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <p className="text-xl font-extrabold font-mono text-slate-900 dark:text-white flex items-baseline gap-1">
              <CountUp value={totalFuelAllBottles} decimals={1} />
              <span className="text-xs font-bold text-slate-400">ML</span>
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              Across {bottles.filter((b) => !b.isArchived).length} canister{bottles.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>
      );

    case 'summary-total-refills':
      return (
        <div className={containerClasses}>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Total Refills</span>
            <div className="w-6 h-6 rounded-lg bg-orange-500/10 text-orange-500 flex items-center justify-center">
              <Repeat className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <p className="text-xl font-extrabold font-mono text-slate-900 dark:text-white flex items-baseline gap-1">
              <CountUp value={totalRefillsCount} decimals={0} />
              <span className="text-xs font-bold text-slate-400">times</span>
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">Recorded logs</p>
          </div>
        </div>
      );

    case 'summary-last-refill':
      return (
        <div className={containerClasses}>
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
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {lastRefillFormatted}
            </p>
            {lastRefill?.notes ? (
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {lastRefill.notes}
              </p>
            ) : (
              <p className="text-[10px] text-slate-400 mt-0.5">Lighter topped off</p>
            )}
          </div>
        </div>
      );

    case 'summary-burn-rate':
      return (
        <div className={containerClasses}>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Averages</span>
            <div className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <p className="text-base font-extrabold font-mono text-slate-900 dark:text-white leading-tight flex items-baseline gap-1">
              <CountUp value={avgMlPerRefill} decimals={1} />
              <span className="text-xs font-bold text-slate-400">ML</span>
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
              {avgDaysBetween > 0 ? `Every ~${avgDaysBetween} days` : 'Need 2+ refills'}
            </p>
          </div>
        </div>
      );

    case 'summary-refills-left':
      return (
        <div className={containerClasses}>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Refills Left</span>
            <div className="w-6 h-6 rounded-lg bg-purple-500/10 text-purple-500 flex items-center justify-center">
              <Flame className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <p className="text-xl font-extrabold font-mono text-slate-900 dark:text-white flex items-baseline gap-1">
              <span>~</span>
              <CountUp value={estimatedRefillsLeft} decimals={0} />
              <span className="text-xs font-bold text-slate-400">left</span>
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">At ~{effectiveRefillMl} ML/fill</p>
          </div>
        </div>
      );

    case 'summary-total-spent':
      return (
        <div className={containerClasses}>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Fuel Costs</span>
            <div className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Wallet className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <p className="text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white flex items-baseline">
              <span>{currency}</span>
              <CountUp value={totalSpent} decimals={2} />
            </p>
            <div
              className={`mt-1.5 pt-1.5 border-t border-slate-200/60 dark:border-slate-800/70 text-[10px] font-mono tabular-nums ${
                width === 'full' ? 'grid grid-cols-3 gap-2' : 'space-y-0.5'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Per ML</span>
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  {currency}{costPerMl.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Per fill</span>
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  {currency}{costPerRefill.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Per mo</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {currency}{costPerMonth.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>
      );

    default:
      return null;
  }
}
