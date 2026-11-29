import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, CheckCircle2, Clock, ShieldCheck, X, Settings } from 'lucide-react';
import { requestNotificationPermission } from '../utils/notifications';
import { openPhoneAppSettings } from '../utils/calendarSync';

interface NotificationPermissionModalProps {
  isOpen: boolean;
  permissionStatus: string;
  onResult: (granted: boolean, status: string) => void;
  onClose: () => void;
}

export function NotificationPermissionModal({
  isOpen,
  permissionStatus,
  onResult,
  onClose
}: NotificationPermissionModalProps) {
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !requesting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, requesting, onClose]);

  if (!isOpen) return null;

  const isPermanentlyDenied = permissionStatus === 'denied';

  const handleAllow = async () => {
    if (isPermanentlyDenied) {
      await openPhoneAppSettings();
      onClose();
      return;
    }
    setRequesting(true);
    try {
      const res = await requestNotificationPermission();
      onResult(res.granted, res.status);
    } finally {
      setRequesting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:px-4 safe-pt safe-pb bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="absolute inset-0"
        onClick={() => {
          if (!requesting) onClose();
        }}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="notif-permission-title"
        className="relative z-10 w-full max-sm:rounded-t-[28px] sm:max-w-md sm:rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col safe-dialog-max-h animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-150"
      >
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="notif-permission-title"
                className="text-base font-bold text-slate-900 dark:text-white leading-tight"
              >
                Allow Service Reminders?
              </h3>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                Notification permission required on Android
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={requesting}
            onClick={onClose}
            aria-label="Close notification explanation"
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3.5 overflow-y-auto text-xs">
          <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
            {isPermanentlyDenied
              ? 'Notifications are currently blocked for Zippo Refill Tracker in Android settings. Enable notifications in App Settings so your weekly tune-up alerts can arrive.'
              : 'Zippo Refill Tracker uses Android notifications only to remind you about your scheduled lighter tune-ups:'}
          </p>

          <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60">
            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-snug">
                <strong>On-schedule tune-up alerts:</strong> 1-day heads-up, service-day reminder, and optional evening follow-up.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-snug">
                <strong>Instant Done &amp; Snooze buttons:</strong> Mark maintenance complete or snooze for 3 hours straight from the notification shade, even when the app is closed.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
              <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-snug">
                <strong>No spam, ever:</strong> Only local reminders you configure—no marketing pushes. Turn off anytime in Settings.
              </p>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 safe-pb border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            disabled={requesting}
            onClick={onClose}
            className="sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Not now
          </button>

          <button
            type="button"
            disabled={requesting}
            onClick={handleAllow}
            className="sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
          >
            {requesting ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : isPermanentlyDenied ? (
              <>
                <Settings className="w-3.5 h-3.5" />
                <span>Open App Settings</span>
              </>
            ) : (
              <>
                <Bell className="w-3.5 h-3.5" />
                <span>Allow Notifications</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
