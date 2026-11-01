import React, { useState } from 'react';
import { Lightbulb, RefreshCw, Sparkles } from 'lucide-react';
import { DailyTip } from '../types';

const TIPS: DailyTip[] = [
  {
    id: 'tip-1',
    category: 'cotton',
    title: 'The S-Curve Wick Weave',
    content: 'When repacking rayon balls, snake the wick through the cotton in an "S" curve. This maximizes fuel contact surface and eliminates dry-wick ignition failures.'
  },
  {
    id: 'tip-2',
    category: 'evaporation',
    title: 'Stop Overfilling Before It Drips',
    content: 'Lift the felt pad slowly and squeeze fuel for 4–5 seconds. Stop as soon as fuel glistens on top of the cotton. Overfilling causes pocket skin irritation!'
  },
  {
    id: 'tip-3',
    category: 'wick',
    title: 'Wick Carbon Buildup',
    content: 'If your flame flickers or requires multiple strikes, pull the wick up with tweezers by ~1cm and snip off the charred black portion flush with the chimney holes.'
  },
  {
    id: 'tip-4',
    category: 'flint',
    title: 'Store a Spare Flint Under the Felt',
    content: 'Never get stuck without a spark! The bottom felt pad has an extra small hole designed specifically to store a backup flint securely.'
  },
  {
    id: 'tip-5',
    category: 'evaporation',
    title: 'Vapor Lock & Pocket Orientation',
    content: 'Lighter fluid naturally evaporates within 7–10 days even unused. Storing your lighter upright in a cooler pocket reduces fuel loss by up to 35%.'
  },
  {
    id: 'tip-6',
    category: 'safety',
    title: 'Clean Chimney Soot Regularly',
    content: 'Carbon residue inside the wind chimney absorbs heat and hinders airflow. Wipe with a cotton swab dipped in a drop of lighter fluid once a month.'
  }
];

export function DailyTipCard() {
  // Determine tip based on day of year, with manual rotate
  const dayOfYear = Math.floor((new Date().getTime() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24);
  const [tipIndex, setTipIndex] = useState(dayOfYear % TIPS.length);

  const currentTip = TIPS[tipIndex];

  const handleNextTip = () => {
    setTipIndex((prev) => (prev + 1) % TIPS.length);
  };

  return (
    <div className="rounded-2xl p-4 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent border border-amber-200/60 dark:border-amber-900/40 shadow-xs relative overflow-hidden">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Lightbulb className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Daily Zippo Tip
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                #{tipIndex + 1}/{TIPS.length}
              </span>
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-tight mt-0.5">
              {currentTip.title}
            </h4>
          </div>
        </div>

        <button
          type="button"
          onClick={handleNextTip}
          title="Next tip"
          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-100/50 dark:hover:bg-slate-800 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-300 mt-2.5 leading-relaxed">
        {currentTip.content}
      </p>
    </div>
  );
}
