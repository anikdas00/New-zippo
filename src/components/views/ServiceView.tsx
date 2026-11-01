import React, { useState } from 'react';
import {
  Wrench,
  CheckSquare,
  Square,
  Calendar,
  Sparkles,
  History,
  CheckCircle2,
  Plus
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { TypedVerificationModal } from '../TypedVerificationModal';
import { formatDisplayDate } from '../../utils/formatters';

export function ServiceView() {
  const { services, logService } = useData();

  const [flintReplaced, setFlintReplaced] = useState(false);
  const [wickTrimmed, setWickTrimmed] = useState(false);
  const [rayonRepacked, setRayonRepacked] = useState(false);
  const [feltPadInspected, setFeltPadInspected] = useState(false);
  const [chimneyCleaned, setChimneyCleaned] = useState(false);
  const [notes, setNotes] = useState('');
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);

  const resetForm = () => {
    setFlintReplaced(false);
    setWickTrimmed(false);
    setRayonRepacked(false);
    setFeltPadInspected(false);
    setChimneyCleaned(false);
    setNotes('');
  };

  const handleConfirmLog = async () => {
    await logService({
      serviceDate: new Date().toISOString().split('T')[0],
      flintReplaced,
      wickTrimmed,
      rayonRepacked,
      feltPadInspected,
      chimneyCleaned,
      notes: notes.trim()
    });
    resetForm();
    setIsLogModalOpen(false);
  };

  const checklist = [
    {
      id: 'flint',
      label: 'Flint Replaced',
      desc: 'Replaced worn flint or loaded backup flint into spring tube',
      checked: flintReplaced,
      toggle: () => setFlintReplaced(!flintReplaced)
    },
    {
      id: 'wick',
      label: 'Wick Trimmed / Cleaned',
      desc: 'Pulled with tweezers and snipped charred black wick flush with chimney',
      checked: wickTrimmed,
      toggle: () => setWickTrimmed(!wickTrimmed)
    },
    {
      id: 'rayon',
      label: 'Rayon Repacked in S-Curve',
      desc: 'Fluffed cotton balls and snaked wick between them for max capillary draw',
      checked: rayonRepacked,
      toggle: () => setRayonRepacked(!rayonRepacked)
    },
    {
      id: 'felt',
      label: 'Felt Pad & Spare Flint Checked',
      desc: 'Inspected bottom seal and verified spare flint is stored under pad',
      checked: feltPadInspected,
      toggle: () => setFeltPadInspected(!feltPadInspected)
    },
    {
      id: 'chimney',
      label: 'Chimney & Flint Dust Cleaned',
      desc: 'Swabbed interior carbon soot and brushed flint wheel teeth clean',
      checked: chimneyCleaned,
      toggle: () => setChimneyCleaned(!chimneyCleaned)
    }
  ];

  const hasAnyChecked = flintReplaced || wickTrimmed || rayonRepacked || feltPadInspected || chimneyCleaned;

  return (
    <div className="space-y-4 pb-12 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
          <Wrench className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
            Zippo Service & Tune-Up
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Weekly lighter maintenance checklist & history
          </p>
        </div>
      </div>

      {/* Checklist Card */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Maintenance Checklist
          </h3>
          <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold font-mono">
            {checklist.filter((c) => c.checked).length} of 5 completed
          </span>
        </div>

        <div className="space-y-2.5">
          {checklist.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.toggle}
              className={`w-full p-3 rounded-2xl border text-left flex items-start gap-3 transition-colors ${
                item.checked
                  ? 'bg-amber-500/10 border-amber-500/40 text-slate-900 dark:text-white'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {item.checked ? (
                  <CheckSquare className="w-5 h-5 text-amber-500" />
                ) : (
                  <Square className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <div className="min-w-0">
                <p className={`text-sm font-bold leading-tight ${item.checked ? 'text-amber-600 dark:text-amber-400' : ''}`}>
                  {item.label}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                  {item.desc}
                </p>
              </div>
            </button>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Service Notes (Optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Swapped to new genuine Zippo gold flint"
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        <button
          type="button"
          disabled={!hasAnyChecked}
          onClick={() => setIsLogModalOpen(true)}
          className={`w-full py-3 px-4 rounded-xl font-bold text-sm transition-all shadow-sm flex items-center justify-center gap-2 ${
            hasAnyChecked
              ? 'bg-amber-500 hover:bg-amber-600 text-white active:scale-98'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Save Service Record</span>
        </button>
      </div>

      {/* Service History Log */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-amber-500" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Past Tune-Up History ({services.length})
          </h3>
        </div>

        {services.length === 0 ? (
          <p className="text-xs text-slate-400 py-3 text-center">
            No service records logged yet. Check items above and tap Save Service Record.
          </p>
        ) : (
          <div className="space-y-2.5">
            {services.map((svc) => (
              <div
                key={svc.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {formatDisplayDate(svc.serviceDate)}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium">
                    Tune-up Completed
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {svc.flintReplaced && (
                    <span className="text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md font-medium">
                      Flint replaced
                    </span>
                  )}
                  {svc.wickTrimmed && (
                    <span className="text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md font-medium">
                      Wick trimmed
                    </span>
                  )}
                  {svc.rayonRepacked && (
                    <span className="text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md font-medium">
                      Rayon repacked
                    </span>
                  )}
                  {svc.feltPadInspected && (
                    <span className="text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md font-medium">
                      Felt inspected
                    </span>
                  )}
                  {svc.chimneyCleaned && (
                    <span className="text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md font-medium">
                      Chimney cleaned
                    </span>
                  )}
                </div>

                {svc.notes && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                    &ldquo;{svc.notes}&rdquo;
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Typed Verification Modal */}
      <TypedVerificationModal
        isOpen={isLogModalOpen}
        onClose={() => setIsLogModalOpen(false)}
        onConfirm={handleConfirmLog}
        actionType="add"
        expectedWord="add"
        summaryLine={`Add service record on ${formatDisplayDate(new Date())}`}
        toastMessage="Service record added"
        confirmLabel="Save Record"
      />
    </div>
  );
}
