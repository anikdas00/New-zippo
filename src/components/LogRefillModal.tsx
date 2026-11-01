import React, { useState, useEffect } from 'react';
import { Fuel, AlertTriangle } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useData } from '../context/DataContext';
import { TypedVerificationModal } from './TypedVerificationModal';

import { formatDisplayDate, formatDisplayTime } from '../utils/formatters';

interface LogRefillModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LogRefillModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { profile, activeBottle, addRefill } = useData();
  const defaultAmount = profile?.defaultRefillAmount ?? 9;
  const [amountInput, setAmountInput] = useState<string>(String(defaultAmount));
  const [notes, setNotes] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setAmountInput(String(profile?.defaultRefillAmount ?? 9));
      setNotes('');
    }
  }, [isOpen, profile?.defaultRefillAmount]);

  const parsedAmount = parseFloat(amountInput) || 0;
  const fuelLeft = activeBottle ? Math.max(0, activeBottle.currentLevelMl) : 0;
  const isOverRemaining = activeBottle && parsedAmount > fuelLeft;

  const now = new Date();
  const dateStr = formatDisplayDate(now);
  const timeStr = formatDisplayTime(now);
  const summaryLine = `Add refill: ${parsedAmount || 9} ML on ${dateStr}, ${timeStr}`;

  const handleConfirm = async () => {
    if (parsedAmount <= 0) return;
    await addRefill(parsedAmount, notes);

    if (profile?.motionEnabled !== false) {
      try {
        confetti({
          particleCount: 45,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#f97316', '#fbbf24', '#3b82f6', '#ea580c']
        });
      } catch {}
    }
  };

  return (
    <TypedVerificationModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      actionType="add"
      expectedWord="add"
      summaryLine={summaryLine}
      toastMessage="Refill added"
      confirmLabel="Add"
    >
      <div className="space-y-3">
        {/* ML Input */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Fuel className="w-4 h-4 text-amber-500" />
              Fuel Amount (ML)
            </label>
            <span className="text-[11px] text-slate-400 font-mono">
              In bottle: <span className="font-semibold text-slate-700 dark:text-slate-200">{fuelLeft.toFixed(1)} ML</span>
            </span>
          </div>

          <div className="relative">
            <input
              type="number"
              step="0.1"
              min="0.1"
              max="500"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="9"
              className="w-full px-4 py-3 text-lg font-bold font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              style={{ fontSize: '18px' }}
            />
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
              ML
            </div>
          </div>

          {/* Quick preset chips */}
          <div className="flex gap-1.5 mt-2">
            {[4.5, 9, 12, 15].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmountInput(String(preset))}
                className={`text-xs px-2.5 py-1 rounded-lg border font-mono transition-colors ${
                  parsedAmount === preset
                    ? 'bg-amber-500 text-white border-amber-600 font-semibold'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {preset} ml
              </button>
            ))}
          </div>
        </div>

        {/* Over-fuel warning */}
        {isOverRemaining && (
          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800 dark:text-amber-300 leading-tight">
              Only <span className="font-bold">{fuelLeft.toFixed(1)} ML</span> left in this bottle. You can still proceed.
            </p>
          </div>
        )}

        {/* Optional quick note */}
        <div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional note (e.g. full soak, flint checked)"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-amber-500"
            style={{ fontSize: '16px' }}
          />
        </div>
      </div>
    </TypedVerificationModal>
  );
}
