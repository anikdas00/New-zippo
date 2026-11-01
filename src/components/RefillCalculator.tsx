import React, { useState, useMemo } from 'react';
import {
  Calculator,
  Flame,
  Droplets,
  Calendar,
  Sparkles,
  Sliders,
  RotateCcw,
  AlertTriangle,
  Layers,
  ArrowRight
} from 'lucide-react';
import { useData } from '../context/DataContext';

interface RefillCalculatorProps {
  onLogRefillWithAmount?: (amount: number) => void;
}

export function RefillCalculator({ onLogRefillWithAmount }: RefillCalculatorProps) {
  const { activeBottle, refills, profile } = useData();

  // 1. Calculate historical average refill amount
  const historicalAvg = useMemo(() => {
    if (!refills || refills.length === 0) {
      return profile?.defaultRefillAmount || 9;
    }
    const totalMl = refills.reduce((acc, r) => acc + (Number(r.amountMl) || 0), 0);
    return Number((totalMl / refills.length).toFixed(1));
  }, [refills, profile?.defaultRefillAmount]);

  // 2. Calculate average days between refills
  const avgDaysBetween = useMemo(() => {
    if (!refills || refills.length < 2) return 0;
    const sorted = [...refills].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
    const firstTime = new Date(sorted[0].timestamp).getTime();
    const lastTime = new Date(sorted[sorted.length - 1].timestamp).getTime();
    const totalDays = Math.max(1, (lastTime - firstTime) / (1000 * 60 * 60 * 24));
    return Number((totalDays / (refills.length - 1)).toFixed(1));
  }, [refills]);

  // 3. Calculator State: user can adjust amount to simulate scenarios
  const [targetMl, setTargetMl] = useState<number>(historicalAvg);
  const [includeEvaporation, setIncludeEvaporation] = useState<boolean>(false);

  // Sync with historical average if changed and not touched
  React.useEffect(() => {
    setTargetMl(historicalAvg);
  }, [historicalAvg]);

  const fuelLeft = activeBottle ? Math.max(0, activeBottle.currentLevelMl) : 0;
  const capacity = activeBottle ? Math.max(1, activeBottle.sizeMl || activeBottle.totalCapacityMl || 130) : 130;

  // Evaporation factor: ~1.2 ML per week (~0.17 ML per day)
  const effectiveFuel = useMemo(() => {
    if (!includeEvaporation || avgDaysBetween <= 0 || fuelLeft <= 0) {
      return fuelLeft;
    }
    // Preliminary refills estimate without evap
    const rawRefills = fuelLeft / Math.max(0.5, targetMl);
    const estimatedSpanDays = rawRefills * avgDaysBetween;
    const estimatedEvapMl = (estimatedSpanDays / 7) * 1.2;
    // Cap evaporation so it doesn't drop below 0
    return Math.max(0, fuelLeft - estimatedEvapMl);
  }, [fuelLeft, targetMl, avgDaysBetween, includeEvaporation]);

  const effectiveRefillSize = Math.max(0.5, targetMl);
  const fullRefillsCount = Math.floor(effectiveFuel / effectiveRefillSize);
  const decimalRefills = Number((effectiveFuel / effectiveRefillSize).toFixed(1));
  const leftoverMl = Number((effectiveFuel % effectiveRefillSize).toFixed(1));

  // Estimated days of lighter runtime
  const daysRunway = avgDaysBetween > 0 ? Math.round(fullRefillsCount * avgDaysBetween) : null;

  return (
    <div className="rounded-3xl p-5 bg-gradient-to-br from-white via-slate-50 to-amber-50/20 dark:from-slate-900 dark:via-slate-900/90 dark:to-amber-950/20 border border-slate-200/90 dark:border-slate-800/90 shadow-sm relative overflow-hidden transition-all">
      {/* Decorative background glow */}
      <div className="absolute -top-10 -right-10 w-32 h-32 bg-amber-500/10 dark:bg-amber-500/15 rounded-full blur-2xl pointer-events-none" />

      {/* Card Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                Estimated Refills Left
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300">
                Predictor
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Based on {refills.length > 0 ? `historical ${historicalAvg} ML average` : 'standard 9 ML fill'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setTargetMl(historicalAvg)}
          title="Reset to your average"
          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main Results Hero Display */}
      <div className="rounded-2xl p-4 bg-amber-500/10 dark:bg-amber-500/15 border border-amber-200/70 dark:border-amber-900/60 mb-4">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Canister Capacity Runway
            </p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-4xl font-extrabold font-mono text-slate-900 dark:text-white tracking-tight">
                {fullRefillsCount}
              </span>
              <span className="text-sm font-bold text-slate-600 dark:text-slate-300">
                full refills
              </span>
              <span className="text-xs font-mono text-amber-600 dark:text-amber-400 font-semibold">
                ({decimalRefills} exact)
              </span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
              +{leftoverMl} ML
            </span>
            <p className="text-[10px] text-slate-400">partial reserve</p>
          </div>
        </div>

        {/* Visual Refill Pills Bar (capped at 24 pills for display) */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {Array.from({ length: Math.min(24, fullRefillsCount) }).map((_, i) => (
            <div
              key={i}
              className="h-3 w-3 rounded-md bg-amber-500 shadow-2xs"
              title={`Refill #${i + 1} (${targetMl} ML)`}
            />
          ))}
          {leftoverMl > 0 && (
            <div
              style={{ width: `${Math.max(6, Math.min(12, (leftoverMl / targetMl) * 12))}px` }}
              className="h-3 rounded-md bg-amber-300 dark:bg-amber-600/60 border border-dashed border-amber-500"
              title={`Leftover: ${leftoverMl} ML`}
            />
          )}
          {fullRefillsCount > 24 && (
            <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 font-bold self-center ml-1">
              +{fullRefillsCount - 24} more
            </span>
          )}
        </div>

        {/* Dynamic Days Runway Estimate */}
        {daysRunway !== null && daysRunway > 0 && (
          <div className="mt-2.5 pt-2 border-t border-amber-200/50 dark:border-amber-900/40 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                Estimated ~<strong>{daysRunway} days</strong> of fuel remaining
              </span>
            </span>
            <span className="text-[10px] text-amber-600/80 dark:text-amber-400/80 font-mono">
              (~{avgDaysBetween}d cadence)
            </span>
          </div>
        )}
      </div>

      {/* Interactive Controls & Calibration */}
      <div className="space-y-3">
        {/* ML Slider & Presets */}
        <div>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            <span className="flex items-center gap-1">
              <Sliders className="w-3.5 h-3.5 text-slate-400" />
              Refill Size Scenario
            </span>
            <span className="font-mono text-amber-600 dark:text-amber-400 font-bold">
              {targetMl} ML per refill
            </span>
          </div>

          <input
            type="range"
            min="4"
            max="18"
            step="0.5"
            value={targetMl}
            onChange={(e) => setTargetMl(parseFloat(e.target.value) || 9)}
            className="w-full accent-amber-500 cursor-pointer h-2 bg-slate-200 dark:bg-slate-700 rounded-lg"
          />

          {/* Preset Buttons */}
          <div className="grid grid-cols-4 gap-1.5 mt-2">
            {[
              { label: 'Light', ml: 6 },
              { label: 'Standard', ml: 9 },
              { label: 'Full Soak', ml: 12 },
              { label: `My Avg (${historicalAvg})`, ml: historicalAvg }
            ].map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setTargetMl(p.ml)}
                className={`py-1 text-[11px] rounded-lg border font-medium transition-all ${
                  targetMl === p.ml
                    ? 'bg-amber-500 text-white border-amber-600 font-bold shadow-2xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Real-world Evaporation Toggle */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <div>
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Factor natural evaporation (~1.2 ML/wk)
            </span>
            <p className="text-[10px] text-slate-400">
              Accounts for fluid loss while the lighter sits in your pocket
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIncludeEvaporation(!includeEvaporation)}
            className={`w-9 h-5 rounded-full transition-colors p-0.5 shrink-0 ${
              includeEvaporation ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white transition-transform ${
                includeEvaporation ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Bottle Status Info */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
          <span className="truncate">
            Active canister: <strong className="text-slate-700 dark:text-slate-200">{activeBottle?.name || 'Canister'}</strong>
          </span>
          <span className="font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0">
            {fuelLeft.toFixed(1)} / {capacity} ML
          </span>
        </div>
      </div>
    </div>
  );
}
