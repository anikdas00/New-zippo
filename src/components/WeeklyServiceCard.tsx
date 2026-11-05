import React from 'react';
import { Wrench, Calendar, CheckCircle2, ChevronRight, AlertCircle, Flame, Clock, FastForward } from 'lucide-react';
import { useData } from '../context/DataContext';

interface WeeklyServiceCardProps {
  onOpenService: () => void;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function WeeklyServiceCard({ onOpenService }: WeeklyServiceCardProps) {
  const { profile, services, currentWeeklyTask, serviceStreak } = useData();

  const isEnabled = profile?.weeklyServiceEnabled ?? true;
  const serviceDayIndex = profile?.weeklyServiceDay ?? 6;
  const serviceDayName = DAYS[serviceDayIndex] || 'Saturday';
  const serviceTime = profile?.weeklyServiceTime || '10:00';

  const lastService = services[0] || null;
  let daysSinceLastService: number | null = null;
  if (lastService) {
    const lastDate = new Date(lastService.serviceDate).getTime();
    const now = Date.now();
    daysSinceLastService = Math.floor((now - lastDate) / (1000 * 60 * 60 * 24));
  }

  const status = currentWeeklyTask?.status || 'due';

  const completedStepsCount = currentWeeklyTask?.steps.filter((s) => s.checked).length || 0;
  const totalStepsCount = currentWeeklyTask?.steps.length || 0;

  return (
    <div
      onClick={onOpenService}
      className="cursor-pointer rounded-[24px] p-4 bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]/30 shadow-xs hover:shadow-sm hover:border-[var(--md-sys-color-primary)]/50 transition-all group"
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 mt-0.5 ${
              status === 'done'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : status === 'skipped'
                ? 'bg-slate-500/15 text-slate-500 dark:text-slate-400'
                : status === 'upcoming'
                ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 animate-pulse'
            }`}
          >
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                Weekly Zippo Service
              </h3>

              {/* Status Badge per Section 13 */}
              {status === 'done' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-2.5 h-2.5" /> Done ✓
                </span>
              )}
              {status === 'due' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 flex items-center gap-1">
                  <AlertCircle className="w-2.5 h-2.5" /> Due
                </span>
              )}
              {status === 'upcoming' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 flex items-center gap-1">
                  <Clock className="w-2.5 h-2.5" /> Upcoming
                </span>
              )}
              {status === 'skipped' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center gap-1">
                  <FastForward className="w-2.5 h-2.5" /> Skipped
                </span>
              )}

              {/* Streak badge per Section 13 */}
              {serviceStreak > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/80 text-orange-700 dark:text-orange-300 flex items-center gap-1">
                  <Flame className="w-2.5 h-2.5 text-orange-500 fill-orange-500" />
                  {serviceStreak} week{serviceStreak === 1 ? '' : 's'} in a row
                </span>
              )}
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-1">
              {currentWeeklyTask ? currentWeeklyTask.title : `Routine: every ${serviceDayName} at ${serviceTime}`}
            </p>

            {totalStepsCount > 0 && status !== 'done' && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {completedStepsCount} of {totalStepsCount} tasks completed
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 shrink-0">
          <span className="text-xs font-semibold hidden sm:inline">Tune-up</span>
          <ChevronRight className="w-4 h-4" />
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          {daysSinceLastService !== null
            ? `Last serviced ${daysSinceLastService} day${daysSinceLastService === 1 ? '' : 's'} ago`
            : 'No previous service recorded'}
        </span>
        <span className="font-semibold text-amber-600 dark:text-amber-400 group-hover:underline">
          Open service →
        </span>
      </div>
    </div>
  );
}
