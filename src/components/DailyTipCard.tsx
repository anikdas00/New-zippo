import React, { useState, useEffect } from 'react';
import { Lightbulb, RefreshCw, ShieldAlert, Loader2 } from 'lucide-react';
import { useData } from '../context/DataContext';
import { fetchWithAuth, isApiConfigured, useAiOfflineStatus } from '../utils/api';

interface TipData {
  id: string;
  category: string;
  title: string;
  content: string;
  safetyReminder?: string;
  isAi?: boolean;
}

const FALLBACK_TIPS: TipData[] = [
  {
    id: 'tip-1',
    category: 'cotton',
    title: 'The S-Curve Wick Weave',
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
    title: 'Store a Spare Flint Under the Felt',
    content: 'The bottom felt pad has an extra small hole designed specifically to store a backup flint securely.',
    safetyReminder: 'Flammable fluid — refill away from open flames.'
  },
  {
    id: 'tip-5',
    category: 'evaporation',
    title: 'Upright Pocket Orientation',
    content: 'Lighter fluid naturally evaporates within 7–10 days. Storing your lighter upright in a cooler pocket reduces fuel loss by up to 35%.',
    safetyReminder: 'Never expose fuel canister to direct heat or sunlight.'
  },
  {
    id: 'tip-6',
    category: 'safety',
    title: 'Clean Chimney Soot Regularly',
    content: 'Carbon residue inside the wind chimney absorbs heat and hinders airflow. Swab monthly with a drop of lighter fluid.',
    safetyReminder: 'Ensure lighter is cold before swabbing.'
  }
];

export function DailyTipCard() {
  const { profile } = useData();
  const isAiEnabled = profile?.aiEnabled !== false;
  const aiOffline = useAiOfflineStatus();

  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
  );

  const [currentTip, setCurrentTip] = useState<TipData>(() => {
    // Check localStorage cache for today
    const todayKey = new Date().toISOString().split('T')[0];
    try {
      const cached = localStorage.getItem(`zippo_daily_tip_${todayKey}`);
      if (cached) return JSON.parse(cached);
    } catch {}
    return FALLBACK_TIPS[dayOfYear % FALLBACK_TIPS.length];
  });

  const [isLoadingNext, setIsLoadingNext] = useState<boolean>(false);

  // Fetch fresh tip from Gemini if AI is enabled and reachable
  useEffect(() => {
    if (!isAiEnabled || aiOffline || !isApiConfigured()) return;

    const todayKey = new Date().toISOString().split('T')[0];
    const cached = localStorage.getItem(`zippo_daily_tip_${todayKey}`);
    if (cached) return;

    const fetchTip = async () => {
      try {
        let recentIds: string[] = [];
        try {
          const rec = localStorage.getItem('zippo_recent_tip_ids');
          if (rec) recentIds = JSON.parse(rec);
        } catch {}

        const res = await fetchWithAuth('/api/ai/tip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recentTips: recentIds })
        });

        if (res.ok) {
          const data = await res.json();
          if (data.title && data.content) {
            const newTip: TipData = {
              id: data.id || `tip-${Date.now()}`,
              category: data.category || 'evaporation',
              title: data.title,
              content: data.content,
              safetyReminder: data.safetyReminder,
              isAi: true
            };
            setCurrentTip(newTip);
            localStorage.setItem(`zippo_daily_tip_${todayKey}`, JSON.stringify(newTip));

            // Record recent tip IDs
            const updatedRecent = [newTip.id, ...recentIds.slice(0, 10)];
            localStorage.setItem('zippo_recent_tip_ids', JSON.stringify(updatedRecent));
          }
        }
      } catch (err) {
        // Offline / server unreachable handled cleanly via aiOffline state
      }
    };

    fetchTip();
  }, [isAiEnabled, aiOffline]);

  const handleNextTip = async () => {
    setIsLoadingNext(true);

    if (isAiEnabled && !aiOffline && isApiConfigured()) {
      try {
        let recentIds: string[] = [];
        try {
          const rec = localStorage.getItem('zippo_recent_tip_ids');
          if (rec) recentIds = JSON.parse(rec);
        } catch {}

        const res = await fetchWithAuth('/api/ai/tip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recentTips: [currentTip.id, ...recentIds] })
        });

        if (res.ok) {
          const data = await res.json();
          if (data.title && data.content) {
            const nextTip: TipData = {
              id: data.id || `tip-${Date.now()}`,
              category: data.category || 'evaporation',
              title: data.title,
              content: data.content,
              safetyReminder: data.safetyReminder,
              isAi: true
            };
            setCurrentTip(nextTip);
            const updatedRecent = [nextTip.id, ...recentIds.slice(0, 10)];
            localStorage.setItem('zippo_recent_tip_ids', JSON.stringify(updatedRecent));
            setIsLoadingNext(false);
            return;
          }
        }
      } catch (e) {}
    }

    // Fallback rotation through local tips
    const nextIdx = (FALLBACK_TIPS.findIndex((t) => t.id === currentTip.id) + 1) % FALLBACK_TIPS.length;
    setCurrentTip(FALLBACK_TIPS[nextIdx]);
    setIsLoadingNext(false);
  };

  if (!isAiEnabled || aiOffline) {
    return null;
  }

  return (
    <div className="rounded-[24px] p-4 bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]/30 shadow-xs relative overflow-hidden space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)] flex items-center justify-center shrink-0">
            <Lightbulb className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Daily Zippo Tip
              </span>
              <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono font-semibold uppercase">
                {currentTip.category}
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
          disabled={isLoadingNext}
          title="Get next tip"
          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-100/50 dark:hover:bg-slate-800 transition-colors"
        >
          {isLoadingNext ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        {currentTip.content}
      </p>

      {/* Safety Reminder badge when relevant */}
      {currentTip.safetyReminder && (
        <div className="p-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-300 font-medium">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span>{currentTip.safetyReminder}</span>
        </div>
      )}

      {/* Small disclaimer label */}
      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-200/50 dark:border-slate-800/60">
        <span>Curated lighter maintenance wisdom</span>
        <span className="italic">AI-generated, may be wrong</span>
      </div>
    </div>
  );
}
