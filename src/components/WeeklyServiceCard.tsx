import React from 'react';
import { Wrench, Calendar, CheckCircle2, ChevronRight, AlertCircle } from 'lucide-react';
import { useData } from '../context/DataContext';

interface WeeklyServiceCardProps {
  onOpenService: () => void;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function WeeklyServiceCard({ onOpenService }: WeeklyServiceCardProps) {
  const { profile, services } = useData();

  const isEnabled = profile?.weeklyServiceEnabled ?? true;
  const serviceDayIndex = profile?.weeklyServiceDay ?? 0;
  const serviceDayName = DAYS[serviceDayIndex] || 'Sunday';
  const serviceTime = profile?.weeklyServiceTime || '20:00';

  const lastService = services[0] || null;
  let daysSinceLastService = null;
  if (lastService) {
    const lastDate = new Date(lastService.serviceDate).getTime();
    const now = new Date().getTime();
    daysSinceLastService = Math.floor((now - lastDate) / (1000 * 60 * 60 * 24));
  }

  const isDue = daysSinceLastService === null || daysSinceLastService >= 7;

  return (
    <div
      onClick={onOpenService}
      className="cursor-pointer rounded-2xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs hover:border-amber-500/50 transition-all group"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center ${
              isDue
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                Weekly Zippo Service
              </h3>
              {isDue ? (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300">
                  Service Due
                </span>
              ) : (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center gap-0.5">
                  <CheckCircle2 className="w-2.5 h-2.5" /> Serviced
                </span>
              )}
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isEnabled
                ? `Routine: every ${serviceDayName} at ${serviceTime}`
                : 'Routine reminders paused'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200">
          <span className="text-xs font-semibold hidden sm:inline">Checklist</span>
          <ChevronRight className="w-4 h-4" />
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          {lastService
            ? `Last tuned ${daysSinceLastService} day${daysSinceLastService === 1 ? '' : 's'} ago (${lastService.serviceDate})`
            : 'No maintenance records yet'}
        </span>
        <span className="font-semibold text-amber-600 dark:text-amber-400 group-hover:underline">
          Open tune-up →
        </span>
      </div>
    </div>
  );
}
