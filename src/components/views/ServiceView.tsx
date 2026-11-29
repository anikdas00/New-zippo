import React, { useEffect, useState } from 'react';
import {
  Wrench,
  CheckSquare,
  Square,
  Calendar,
  Sparkles,
  History,
  CheckCircle2,
  Clock,
  FastForward,
  AlertTriangle,
  RotateCcw,
  ShieldAlert,
  Flame,
  ChevronDown,
  Layers,
  Settings2,
  Check
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { formatDisplayDate } from '../../utils/formatters';
import { ZippoPart } from '../../types';
import {
  checkExactAlarmSetting,
  changeExactAlarmSetting,
  scheduleWeeklyServiceReminders
} from '../../utils/notifications';

export function ServiceView() {
  const {
    currentWeeklyTask,
    pastWeeklyTasks,
    services,
    serviceStreak,
    parts,
    toggleStepChecked,
    markWeeklyTaskDone,
    snoozeWeeklyTask,
    skipWeeklyTask,
    updatePartReplaced,
    updatePartInterval,
    updateLighterPartReplaced,
    updateLighterPartInterval,
    lighters,
    activeLighter,
    profile
  } = useData();

  const { showToast } = useToast();

  const [selectedLighterId, setSelectedLighterId] = useState<string>(activeLighter?.id || '');
  const [serviceNotes, setServiceNotes] = useState('');
  const [snoozeMenuOpen, setSnoozeMenuOpen] = useState(false);
  const [editingPartId, setEditingPartId] = useState<string | null>(null);
  const [customInterval, setCustomInterval] = useState<number>(30);
  const [exactAlarmAllowed, setExactAlarmAllowed] = useState<boolean>(true);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    checkExactAlarmSetting().then(setExactAlarmAllowed).catch(() => {});
  }, []);

  const handleOpenAlarmSettings = async () => {
    const allowed = await changeExactAlarmSetting();
    setExactAlarmAllowed(allowed);
    if (allowed && profile) {
      await scheduleWeeklyServiceReminders(profile);
    }
    setTimeout(() => {
      checkExactAlarmSetting().then(setExactAlarmAllowed).catch(() => {});
    }, 1500);
  };

  // Active lighter for parts tracking (Section 15a: parts tracker is per lighter)
  const currentLighter = lighters.find((l) => l.id === selectedLighterId) || activeLighter;
  const currentParts = currentLighter?.parts?.length ? currentLighter.parts : parts;

  // Calculate parts due
  const dueParts = currentParts.filter((part) => {
    if (!part.lastReplacedDate) return false;
    const daysSince = Math.floor(
      (Date.now() - new Date(part.lastReplacedDate).getTime()) / 86400000
    );
    return daysSince >= part.reminderIntervalDays;
  });

  const task = currentWeeklyTask;
  const isDone = task?.status === 'done';
  const isSkipped = task?.status === 'skipped';
  const allStepsChecked = task?.steps.every((s) => s.checked) ?? false;
  const checkedStepsCount = task?.steps.filter((s) => s.checked).length ?? 0;
  const totalStepsCount = task?.steps.length ?? 0;

  const handleMarkDone = async () => {
    if (!task) return;
    await markWeeklyTaskDone(task.id, undefined, serviceNotes);
    showToast('Weekly service completed! Reminders cleared.', 'success');
  };

  const handleSnooze = async (duration: '3h' | 'tomorrow') => {
    if (!task) return;
    await snoozeWeeklyTask(task.id, duration);
    setSnoozeMenuOpen(false);
    showToast(`Service snoozed for ${duration === '3h' ? '3 hours' : 'until tomorrow'}.`, 'info');
  };

  const handleSkip = async () => {
    if (!task) return;
    await skipWeeklyTask(task.id);
    showToast("This week's routine skipped; reminders cancelled.", 'info');
  };

  const handlePartReplace = async (partId: 'flint' | 'wick' | 'cotton' | 'felt') => {
    if (currentLighter) {
      await updateLighterPartReplaced(currentLighter.id, partId);
    } else {
      await updatePartReplaced(partId);
    }
    showToast(`Reset maintenance interval for ${partId}.`, 'success');
  };

  const handleSaveInterval = async (partId: 'flint' | 'wick' | 'cotton' | 'felt') => {
    if (currentLighter) {
      await updateLighterPartInterval(currentLighter.id, partId, customInterval);
    } else {
      await updatePartInterval(partId, customInterval);
    }
    setEditingPartId(null);
    showToast('Updated replacement interval.', 'success');
  };

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-tight">
              Service & Parts
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Weekly lighter tune-up, parts life & service log
            </p>
          </div>
        </div>

        {serviceStreak > 0 && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-100 dark:bg-orange-950/80 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-xs font-bold shadow-xs">
            <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" />
            <span>{serviceStreak} wk streak</span>
          </div>
        )}
      </div>

      {/* Exact Alarm Fallback Notice on Android 12+ */}
      {Capacitor.isNativePlatform() && (profile?.weeklyServiceEnabled ?? true) && !exactAlarmAllowed && (
        <div className="rounded-2xl p-3.5 bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-amber-900 dark:text-amber-200">
          <div className="min-w-0 space-y-0.5">
            <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300">
              Reminders Using Inexact Timing
            </h4>
            <p className="text-[11px] text-amber-700 dark:text-amber-300 leading-snug">
              Exact alarm permission is off, so reminders fall back to battery-saving delivery. Allow Alarms &amp; reminders for exact timing.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAlarmSettings}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold transition-colors cursor-pointer"
          >
            Open alarm settings
          </button>
        </div>
      )}

      {/* In-app Alert Banner when any part is due */}
      {dueParts.length > 0 && (
        <div className="rounded-2xl p-4 bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              Maintenance Alert: {dueParts.length} Part{dueParts.length === 1 ? '' : 's'} Due
            </h4>
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
              {dueParts.map((p) => p.name).join(', ')} exceeded recommended service interval. Inspect and replace if worn.
            </p>
          </div>
        </div>
      )}

      {/* SECTION 1: Current Weekly Service Task */}
      {task && (
        <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
          {/* Card Header & Status */}
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400">
                  Focus: {task.focus}
                </span>

                {isDone ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Completed
                  </span>
                ) : isSkipped ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                    Skipped this week
                  </span>
                ) : task.status === 'due' ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 flex items-center gap-1">
                    Due for Tune-up
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Upcoming
                  </span>
                )}
              </div>

              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1.5 leading-snug">
                {task.title}
              </h3>
            </div>

            <div className="text-right shrink-0">
              <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400">
                {checkedStepsCount} / {totalStepsCount}
              </span>
              <p className="text-[10px] text-slate-400">tasks</p>
            </div>
          </div>

          {/* Safety Note Banner */}
          {task.safetyNote && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                <strong className="font-semibold text-slate-800 dark:text-slate-200">Safety Note:</strong> {task.safetyNote}
              </span>
            </div>
          )}

          {/* Checklist */}
          <div className="space-y-2">
            {task.steps.map((step) => (
              <button
                key={step.id}
                type="button"
                disabled={isDone}
                onClick={() => toggleStepChecked(step.id)}
                className={`w-full p-3 rounded-2xl border text-left flex items-start gap-3 transition-colors ${
                  step.checked
                    ? 'bg-amber-500/10 border-amber-500/40 text-slate-900 dark:text-white'
                    : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                } ${isDone ? 'opacity-85 cursor-default' : 'cursor-pointer'}`}
              >
                <div className="mt-0.5 shrink-0">
                  {step.checked ? (
                    <CheckSquare className="w-5 h-5 text-amber-500" />
                  ) : (
                    <Square className="w-5 h-5 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className={`text-xs sm:text-sm font-semibold leading-snug ${step.checked ? 'text-amber-600 dark:text-amber-400' : ''}`}>
                    {step.text}
                  </p>
                </div>
              </button>
            ))}
          </div>

          <div className="flex justify-end pt-1">
            <span className="text-[10px] text-slate-400 italic">AI-generated, may be wrong</span>
          </div>

          {/* Optional notes */}
          {!isDone && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tune-up Notes (Optional)
              </label>
              <input
                type="text"
                value={serviceNotes}
                onChange={(e) => setServiceNotes(e.target.value)}
                placeholder="e.g. Cleaned chimney carbon soot and trimmed 2mm charred wick"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            {!isDone && (
              <button
                type="button"
                onClick={handleMarkDone}
                className="flex-1 py-3 px-4 rounded-xl font-bold text-sm bg-amber-500 hover:bg-amber-600 text-white active:scale-98 transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mark as Done</span>
              </button>
            )}

            {!isDone && !isSkipped && (
              <div className="relative flex gap-2">
                <button
                  type="button"
                  onClick={() => setSnoozeMenuOpen(!snoozeMenuOpen)}
                  className="py-3 px-4 rounded-xl font-semibold text-xs border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Clock className="w-4 h-4 text-slate-400" />
                  <span>Snooze</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {snoozeMenuOpen && (
                  <div className="absolute right-0 bottom-full mb-2 w-44 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1 z-30 animate-in fade-in zoom-in-95">
                    <button
                      type="button"
                      onClick={() => handleSnooze('3h')}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                    >
                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                      <span>Snooze 3 hours</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSnooze('tomorrow')}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                    >
                      <Calendar className="w-3.5 h-3.5 text-blue-500" />
                      <span>Snooze until tomorrow</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSkip}
                  className="py-3 px-3 rounded-xl font-semibold text-xs border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                  title="Skip this week"
                >
                  <FastForward className="w-3.5 h-3.5 text-slate-400" />
                  <span>Skip</span>
                </button>
              </div>
            )}

            {isDone && (
              <div className="w-full p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Service logged for this week ({task.completedAt ? formatDisplayDate(task.completedAt) : 'Done'})
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: Parts Tracker */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Parts Replacement Tracker
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            {currentLighter ? currentLighter.name : 'Intervals & Dates'}
          </span>
        </div>

        {/* Section 15a: Parts tracker is per lighter */}
        {lighters.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
              Lighter:
            </span>
            {lighters.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setSelectedLighterId(l.id)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                  (currentLighter?.id || activeLighter?.id) === l.id
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Flame className="w-3 h-3" />
                <span>{l.name}</span>
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {currentParts.map((part) => {
            const daysElapsed = part.lastReplacedDate
              ? Math.floor((Date.now() - new Date(part.lastReplacedDate).getTime()) / 86400000)
              : 0;
            const isDue = daysElapsed >= part.reminderIntervalDays;
            const pct = Math.min(100, Math.round((daysElapsed / part.reminderIntervalDays) * 100));

            return (
              <div
                key={part.id}
                className={`p-4 rounded-2xl border transition-all ${
                  isDue
                    ? 'bg-amber-500/10 border-amber-500/40'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {part.name}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Last replaced: {formatDisplayDate(part.lastReplacedDate)} ({daysElapsed}d ago)
                    </p>
                  </div>

                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                      isDue
                        ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 animate-pulse'
                        : 'bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {isDue ? 'Replace Due' : `${daysElapsed}/${part.reminderIntervalDays}d`}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden mt-3">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isDue ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {/* Editing interval inline or Action */}
                {editingPartId === part.id ? (
                  <div className="flex items-center gap-2 mt-3 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={customInterval}
                      onChange={(e) => setCustomInterval(parseInt(e.target.value, 10) || 30)}
                      className="w-16 px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                    <span className="text-xs text-slate-400">days</span>
                    <button
                      type="button"
                      onClick={() => handleSaveInterval(part.id)}
                      className="px-2.5 py-1 text-xs font-bold rounded-lg bg-emerald-500 text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3 h-3" /> Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPartId(null)}
                      className="text-xs text-slate-400 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/50">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPartId(part.id);
                        setCustomInterval(part.reminderIntervalDays);
                      }}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Settings2 className="w-3 h-3" />
                      <span>{part.reminderIntervalDays}d interval</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePartReplace(part.id)}
                      className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Mark Replaced</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: Service History Log */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Service History ({pastWeeklyTasks.length + services.length})
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">Past weeks & tune-ups</span>
        </div>

        {pastWeeklyTasks.length === 0 && services.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            No service history yet. Your completed weekly tasks will appear here.
          </p>
        ) : (
          <div className="space-y-2.5">
            {/* Show past tasks */}
            {pastWeeklyTasks.map((t) => (
              <div
                key={t.id}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {t.title}
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      t.status === 'done'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : t.status === 'skipped'
                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                        : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {t.status === 'done' ? 'Completed ✓' : t.status === 'skipped' ? 'Skipped' : 'Missed'}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-[11px]">
                  <span>Focus: {t.focus}</span>
                  {t.completedAt && (
                    <>
                      <span>•</span>
                      <span>Finished: {formatDisplayDate(t.completedAt)}</span>
                    </>
                  )}
                </div>

                {t.steps && t.steps.length > 0 && (
                  <div className="pt-1 flex flex-wrap gap-1">
                    {t.steps.map((s) => (
                      <span
                        key={s.id}
                        className={`text-[10px] px-2 py-0.5 rounded-md ${
                          s.checked
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 font-medium'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400 line-through'
                        }`}
                      >
                        {s.text}
                      </span>
                    ))}
                  </div>
                )}

                {t.notes && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 italic pt-0.5">
                    &ldquo;{t.notes}&rdquo;
                  </p>
                )}
              </div>
            ))}

            {/* Also show any earlier legacy ServiceRecords */}
            {services
              .filter((s) => !pastWeeklyTasks.some((t) => t.completedAt?.startsWith(s.serviceDate)))
              .map((svc) => (
                <div
                  key={svc.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 text-xs space-y-1.5"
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
    </div>
  );
}
