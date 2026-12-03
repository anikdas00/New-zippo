import React, { useState, useEffect } from 'react';
import {
  Activity,
  ArrowLeft,
  Copy,
  Check,
  Server,
  Bell,
  Fingerprint,
  Mic,
  Smartphone,
  Database,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Clock,
  Send,
  Share2,
  Trash2,
  ExternalLink,
  Calendar
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { NativeBiometric } from '@capgo/capacitor-native-biometric';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import {
  getServerUrlInfo,
  testApiHealth,
  useAiOfflineStatus,
  useLastApiError,
  useLastHealthResult,
  type ApiErrorKind
} from '../../utils/api';
import {
  getLastSignInError,
  clearLastSignInError,
  getLoginErrorHint,
  APP_SIGNING_SHA1_HINT,
  SavedSignInError
} from '../../utils/authErrorHints';
import { saveAndShareFile } from '../../lib/exportFile';
import {
  checkNotificationPermission,
  checkExactAlarmSetting,
  changeExactAlarmSetting,
  scheduleWeeklyServiceReminders,
  sendTestNotification,
  getScheduledReminders,
  type ScheduledReminderPreview
} from '../../utils/notifications';
import { NotificationPermissionModal } from '../NotificationPermissionModal';
import {
  checkCalendarPermissionsStatus,
  getDeviceCalendarState,
  subscribeCalendarState,
  createDiagnosticTestCalendarEvent,
  openPhoneAppSettings,
  type DeviceCalendarState
} from '../../utils/calendarSync';

interface DiagnosticsViewProps {
  onBack: () => void;
  onNavigateSettings?: () => void;
}

export function DiagnosticsView({ onBack, onNavigateSettings }: DiagnosticsViewProps) {
  const { user } = useAuth();
  const { syncStatus, profile } = useData();
  const { showToast } = useToast();

  // App & Build info
  const [appInfo, setAppInfo] = useState<{ version: string; build: string }>({ version: '1.0.0', build: '1' });
  const buildTime = typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : new Date().toISOString();

  // Last sign-in error
  const [lastError, setLastError] = useState<SavedSignInError | null>(null);

  // Notification state
  const [notificationPerm, setNotificationPerm] = useState<string>('checking...');
  const [exactAlarmStatus, setExactAlarmStatus] = useState<string>('checking...');
  const [pendingRemindersCount, setPendingRemindersCount] = useState<number>(0);
  const [nextReminders, setNextReminders] = useState<ScheduledReminderPreview[]>([]);
  const [testNotificationSent, setTestNotificationSent] = useState<boolean>(false);
  const [notifModalOpen, setNotifModalOpen] = useState<boolean>(false);
  const [pendingNotifAction, setPendingNotifAction] = useState<'none' | 'test'>('none');

  // Hardware / Permissions
  const [biometricAvailable, setBiometricAvailable] = useState<string>('checking...');
  const [micPermState, setMicPermState] = useState<string>('checking...');
  const [motionSupported, setMotionSupported] = useState<boolean>(false);

  // Server health test & AI connection state
  const aiOffline = useAiOfflineStatus();
  const lastApiError = useLastApiError();
  const lastHealthResult = useLastHealthResult();
  const [serverTesting, setServerTesting] = useState<boolean>(false);
  const [serverTestResult, setServerTestResult] = useState<{
    status: 'idle' | 'ok' | 'error';
    httpStatus?: number;
    message: string;
    detail?: string;
    errorKind?: ApiErrorKind;
    durationMs?: number;
  }>({ status: 'idle', message: 'Testing server connection...' });

  // Copy report state
  const [copiedReport, setCopiedReport] = useState<boolean>(false);
  const [copiedSha1, setCopiedSha1] = useState<boolean>(false);

  // Google Calendar state
  const [calendarPerm, setCalendarPerm] = useState<string>('checking...');
  const [calendarState, setCalendarState] = useState<DeviceCalendarState>(() =>
    getDeviceCalendarState(user?.uid)
  );
  const [creatingTestCalEvent, setCreatingTestCalEvent] = useState<boolean>(false);

  useEffect(() => {
    loadDiagnostics();
    handleTestServer();
    const unsubCal = subscribeCalendarState(() => {
      setCalendarState(getDeviceCalendarState(user?.uid));
    });

    const handleFocus = () => {
      loadDiagnostics();
    };
    window.addEventListener('focus', handleFocus);

    let cleanupAppListener: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      const listener = App.addListener('appStateChange', (state) => {
        if (state.isActive) {
          loadDiagnostics();
        }
      });
      cleanupAppListener = () => {
        listener.then((l) => l.remove()).catch(() => {});
      };
    }

    return () => {
      unsubCal();
      window.removeEventListener('focus', handleFocus);
      if (cleanupAppListener) cleanupAppListener();
    };
  }, [user?.uid]);

  const loadDiagnostics = async () => {
    // 1. App Info
    try {
      const info = await App.getInfo();
      setAppInfo({ version: info.version || '1.0.0', build: info.build || '1' });
    } catch {
      setAppInfo({ version: '1.0.0', build: '1' });
    }

    // 2. Last Sign-in Error
    setLastError(getLastSignInError());

    // 3. Notifications & Reminders
    try {
      const perm = await checkNotificationPermission();
      setNotificationPerm(perm.status || 'unknown');

      if (Capacitor.isNativePlatform()) {
        const scheduled = await getScheduledReminders();
        setPendingRemindersCount(scheduled.length);
        setNextReminders(scheduled.slice(0, 3));

        const exactAllowed = await checkExactAlarmSetting();
        setExactAlarmStatus(exactAllowed ? 'granted' : 'denied');
      } else {
        setPendingRemindersCount(0);
        setNextReminders([]);
        setExactAlarmStatus('not applicable');
      }
    } catch {
      setNotificationPerm(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
      setExactAlarmStatus('not applicable');
      setPendingRemindersCount(0);
      setNextReminders([]);
    }

    // 4. Biometrics
    try {
      const bio = await NativeBiometric.isAvailable();
      setBiometricAvailable(bio.isAvailable ? 'Available (Biometrics/PIN)' : 'Not available on device');
    } catch {
      setBiometricAvailable(Capacitor.isNativePlatform() ? 'Hardware unavailable' : 'Web environment (unavailable)');
    }

    // 5. Microphone
    try {
      if (navigator.permissions && navigator.permissions.query) {
        const p = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        setMicPermState(p.state);
        p.onchange = () => setMicPermState(p.state);
      } else {
        setMicPermState('supported (query unavailable)');
      }
    } catch {
      setMicPermState('supported');
    }

    // 6. Motion sensor
    setMotionSupported(typeof window !== 'undefined' && 'DeviceMotionEvent' in window);

    // 7. Google Calendar permission & device state
    setCalendarState(getDeviceCalendarState(user?.uid));
    if (Capacitor.isNativePlatform()) {
      const calPerm = await checkCalendarPermissionsStatus();
      setCalendarPerm(
        calPerm.granted
          ? 'granted'
          : calPerm.readCalendar === 'denied' || calPerm.writeCalendar === 'denied'
            ? 'denied'
            : `${calPerm.readCalendar} / ${calPerm.writeCalendar}`
      );
    } else {
      setCalendarPerm('not applicable (Web)');
    }
  };

  const handleClearLastError = () => {
    clearLastSignInError();
    setLastError(null);
    showToast('Last sign-in error cleared.', 'info');
  };

  const handleAllowNotifications = () => {
    setPendingNotifAction('none');
    setNotifModalOpen(true);
  };

  const handleNotifModalResult = async (granted: boolean, status: string) => {
    setNotificationPerm(status);
    setNotifModalOpen(false);
    const followUp = pendingNotifAction;
    setPendingNotifAction('none');

    if (granted) {
      showToast('Notification permission granted!', 'success');
      if (profile) {
        await scheduleWeeklyServiceReminders(profile);
      }
      if (followUp === 'test') {
        await runDiagnosticTestNotification();
      }
    } else {
      showToast('Notification permission was not granted.', 'error');
    }
    loadDiagnostics();
  };

  const handleOpenAlarmSettings = async () => {
    const allowed = await changeExactAlarmSetting();
    setExactAlarmStatus(allowed ? 'granted' : 'denied');
    if (allowed && profile) {
      await scheduleWeeklyServiceReminders(profile);
    }
    setTimeout(() => {
      loadDiagnostics();
    }, 1500);
  };

  const runDiagnosticTestNotification = async () => {
    try {
      const res = await sendTestNotification();
      setTestNotificationSent(true);
      showToast(
        res.usedInexactFallback
          ? 'Test notification scheduled (inexact fallback).'
          : 'Test notification scheduled for 3 seconds!',
        'success'
      );
      setTimeout(() => setTestNotificationSent(false), 3000);
      loadDiagnostics();
    } catch (err: any) {
      showToast('Unable to schedule notification: ' + (err?.message || 'Permission denied'), 'error');
    }
  };

  const handleSendTestNotification = async () => {
    const { granted, status } = await checkNotificationPermission();
    setNotificationPerm(status);
    if (!granted) {
      setPendingNotifAction('test');
      setNotifModalOpen(true);
      return;
    }
    await runDiagnosticTestNotification();
  };

  const handleTestServer = async () => {
    setServerTesting(true);
    setServerTestResult({ status: 'idle', message: 'Testing server connection...' });

    const res = await testApiHealth();
    if (res.ok) {
      setServerTestResult({
        status: 'ok',
        httpStatus: res.status ?? 200,
        message: `HTTP ${res.status ?? 200} OK (${res.durationMs}ms)`,
        durationMs: res.durationMs
      });
    } else {
      setServerTestResult({
        status: 'error',
        httpStatus: res.status,
        message: res.status
          ? `HTTP ${res.status} (${res.errorKind?.toUpperCase() || 'HTTP'}, ${res.durationMs}ms)`
          : `${res.errorKind?.toUpperCase() || 'ERROR'}: ${res.error || 'Connection failed'} (${res.durationMs}ms)`,
        detail: res.detail,
        errorKind: res.errorKind,
        durationMs: res.durationMs
      });
    }
    setServerTesting(false);
  };

  const handleCreateTestCalendarEvent = async () => {
    if (!Capacitor.isNativePlatform()) {
      showToast('Device calendar test runs in the Android app. Use Settings > Download .ics on Web.', 'info');
      return;
    }
    setCreatingTestCalEvent(true);
    try {
      const res = await createDiagnosticTestCalendarEvent(user?.uid);
      showToast(
        `Test event created 5 minutes from now in ${res.calendarName || 'calendar'}!`,
        'success'
      );
      await loadDiagnostics();
    } catch (err: any) {
      showToast(err?.message || 'Failed to create calendar test event.', 'error');
      await loadDiagnostics();
    } finally {
      setCreatingTestCalEvent(false);
    }
  };

  // Test export handler using saveAndShareFile helper
  const [exportTesting, setExportTesting] = useState<boolean>(false);
  const handleTestExport = async () => {
    setExportTesting(true);
    try {
      const now = new Date();
      const testContent = [
        '========================================',
        'ZIPPO REFILL TRACKER - EXPORT TEST FILE',
        '========================================',
        `Generated: ${now.toISOString()}`,
        `Platform: ${Capacitor.isNativePlatform() ? 'Native Android (Capacitor WebView)' : 'Web Browser'}`,
        `App Version: v${appInfo.version} (Build ${appInfo.build})`,
        'Subsystem: Filesystem & Native Share Sheet',
        'Status: Success! File export and sharing are working inside this environment.',
        '========================================'
      ].join('\n');

      await saveAndShareFile({
        filename: `zippo-test-export-${Date.now()}.txt`,
        mimeType: 'text/plain;charset=utf-8',
        data: testContent,
        title: 'Zippo Export Diagnostic Test',
        dialogTitle: 'Test Export File',
        successMessage: 'Test export ready to save or share!'
      });
    } finally {
      setExportTesting(false);
    }
  };

  // Mask user email safely
  const maskedEmail = user?.email
    ? user.email.replace(/^(.{2})(.*)(@.*)$/, (_, a, b, c) => a + '*'.repeat(Math.min(b.length, 4)) + c)
    : 'None';

  const isLastErrorResolved = Boolean(
    user &&
      lastError &&
      (!user.metadata?.lastSignInTime ||
        new Date(lastError.time).getTime() <= new Date(user.metadata.lastSignInTime).getTime())
  );
  const weeklyServiceOn = profile?.weeklyServiceEnabled ?? true;

  const decodedLastError = lastError
    ? getLoginErrorHint(lastError.code, lastError.message)
    : null;

  const serverUrlInfo = getServerUrlInfo();
  const serverUrlDisplay = serverUrlInfo.url;
  const serverSourceLabel = serverUrlInfo.source === 'custom' ? 'Custom' : 'Default';

  const lastHealthDisplay = lastHealthResult
    ? lastHealthResult.ok
      ? `HTTP ${lastHealthResult.status ?? 200} OK (${lastHealthResult.durationMs}ms)`
      : lastHealthResult.status
        ? `HTTP ${lastHealthResult.status} (${lastHealthResult.errorKind?.toUpperCase() || 'HTTP'}, ${lastHealthResult.durationMs}ms)`
        : `${lastHealthResult.errorKind?.toUpperCase() || 'ERROR'} — ${lastHealthResult.error || 'Connection failed'} (${lastHealthResult.durationMs}ms)`
    : serverTestResult.message;

  const generateReportText = () => {
    return [
      '========================================',
      'ZIPPO REFILL TRACKER - SYSTEM DIAGNOSTICS',
      '========================================',
      `Report Generated: ${new Date().toISOString()}`,
      `App Version: ${appInfo.version} (Build ${appInfo.build})`,
      `Build Time: ${buildTime}`,
      `Platform: ${Capacitor.isNativePlatform() ? 'Android (Native Capacitor)' : 'Web (Browser / PWA)'}`,
      `Signing SHA-1 Hint: ${APP_SIGNING_SHA1_HINT}`,
      `User State: ${user ? `Signed in (UID: ${user.uid.slice(0, 8)}..., Email: ${maskedEmail})` : 'Signed Out'}`,
      '',
      '[LAST SIGN-IN ERROR]',
      lastError
        ? `Status: ${isLastErrorResolved ? 'Resolved' : 'Active'}\nCode: ${decodedLastError?.rawCode || lastError.code}\nDecoded: ${decodedLastError?.hint || lastError.hint}\nRaw: ${lastError.message}\nTime: ${lastError.time}`
        : 'None recorded (clean session)',
      '',
      '[NOTIFICATIONS & REMINDERS]',
      `Permission Status: ${notificationPerm}`,
      `Exact Alarm Setting: ${exactAlarmStatus}`,
      `Weekly Service: ${weeklyServiceOn ? 'on' : 'off'}`,
      `Pending Scheduled Reminders: ${pendingRemindersCount}`,
      ...(nextReminders.length > 0
        ? [
            'Next 3 Scheduled Reminders:',
            ...nextReminders.map(
              (r, idx) =>
                `  ${idx + 1}. ${new Date(r.triggerAtMillis).toLocaleString()} — ${r.body}${
                  r.isExact === false ? ' (inexact fallback)' : ''
                }`
            )
          ]
        : ['Next 3 Scheduled Reminders: None scheduled']),
      '',
      '[HARDWARE & PERMISSIONS]',
      `Biometrics Hardware: ${biometricAvailable}`,
      `Microphone Permission: ${micPermState}`,
      `Motion Sensor (DeviceMotion): ${motionSupported ? 'Supported' : 'Not supported'}`,
      '',
      '[DATA & CLOUD FIRESTORE]',
      `Firestore Sync Status: ${syncStatus.toUpperCase()}`,
      '',
      '[API SERVER]',
      `Server URL: ${serverUrlDisplay} (${serverSourceLabel})`,
      `Health Endpoint: ${serverUrlInfo.healthUrl}`,
      `Last /api/health Call: ${lastHealthDisplay}${
        lastHealthResult && !lastHealthResult.ok && lastHealthResult.detail
          ? ` — ${lastHealthResult.detail}`
          : ''
      }${lastHealthResult ? ` (checked at ${lastHealthResult.checkedAt})` : ''}`,
      `AI Connection Status: ${aiOffline ? (lastApiError ? `Offline (${lastApiError.summary})` : 'Offline') : lastApiError ? `Degraded (${lastApiError.summary})` : 'Online'}`,
      `Last API Error: ${lastApiError ? `[${lastApiError.kind.toUpperCase()}] ${lastApiError.summary} — ${lastApiError.detail} (${lastApiError.url} at ${lastApiError.time})` : 'None'}`,
      '',
      '[GOOGLE CALENDAR SYNC]',
      `Calendar Permission: ${calendarPerm}`,
      `Chosen Calendar: ${calendarState.calendarName || 'None'}`,
      `Events Created: ${calendarState.lastSyncCount}`,
      `Last Sync Time: ${calendarState.lastSyncedAt || 'Never'}`,
      `Last Error: ${calendarState.lastError || 'None'}`,
      '========================================'
    ].join('\n');
  };

  const handleCopyReport = async () => {
    const text = generateReportText();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      setCopiedReport(true);
      showToast('Diagnostics report copied!', 'success');
      setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopiedReport(true);
        showToast('Diagnostics report copied!', 'success');
        setTimeout(() => setCopiedReport(false), 2000);
      } catch {
        showToast('Unable to copy diagnostics report to clipboard.', 'error');
      }
    }
  };

  const platformName = Capacitor.isNativePlatform() ? 'Android' : 'Web';

  return (
    <div className="max-w-md mx-auto p-4 space-y-6 pb-24 text-[var(--md-sys-color-on-surface)]">
      {/* Top Bar with Back Button */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="p-2 -ml-2 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] transition-colors cursor-pointer"
          aria-label="Back to Home"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-indigo-500" />
          <h2 className="text-lg font-bold">System Diagnostics</h2>
        </div>

        <button
          type="button"
          onClick={handleCopyReport}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] hover:opacity-90 active:scale-95 transition-all shadow-2xs cursor-pointer"
        >
          {copiedReport ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy report</span>
            </>
          )}
        </button>
      </div>

      {/* 1. App Build & Environment */}
      <div className="rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              App Version & Environment
            </h3>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold">
            {platformName}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-0.5">
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase">Version / Build</p>
            <p className="font-bold text-sm">v{appInfo.version} ({appInfo.build})</p>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-0.5">
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase">Platform</p>
            <p className="font-bold text-sm">{platformName}</p>
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 text-xs space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">Build Timestamp</span>
            <span className="font-mono text-[10px] font-semibold text-slate-700 dark:text-slate-300">
              {new Date(buildTime).toLocaleString()}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[var(--md-sys-color-outline-variant)]/10">
            <span className="text-slate-500 dark:text-slate-400">Authentication</span>
            <span className={`font-bold ${user ? 'text-emerald-500' : 'text-slate-400'}`}>
              {user ? `Signed in (${maskedEmail})` : 'Signed out'}
            </span>
          </div>

          <div className="pt-1.5 border-t border-[var(--md-sys-color-outline-variant)]/10 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Signing SHA-1 Hint (Firebase Android)
              </span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(APP_SIGNING_SHA1_HINT);
                    setCopiedSha1(true);
                    setTimeout(() => setCopiedSha1(false), 2000);
                  } catch {}
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] hover:opacity-90 cursor-pointer"
              >
                {copiedSha1 ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                <span>{copiedSha1 ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p className="font-mono text-[10px] text-slate-700 dark:text-slate-300 break-all select-text">
              {APP_SIGNING_SHA1_HINT}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
              Google Sign-In error code 10 means <span className="font-semibold text-slate-700 dark:text-slate-200">SHA-1 mismatch in Firebase</span>. Ensure this SHA-1 is added in Firebase Console.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Last Sign-In Error */}
      <div className="rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20">
          <div className="flex items-center gap-2">
            <AlertTriangle className={`w-4 h-4 ${isLastErrorResolved ? 'text-emerald-500' : 'text-rose-500'}`} />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Last Sign-In Error
            </h3>
            {isLastErrorResolved && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                Resolved
              </span>
            )}
          </div>
          {lastError && (
            <button
              type="button"
              onClick={handleClearLastError}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)]/40 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {lastError ? (
          <div
            className={`p-3.5 rounded-2xl border text-xs space-y-2 ${
              isLastErrorResolved
                ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-900/40'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p
                  className={`font-bold ${
                    isLastErrorResolved
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-rose-800 dark:text-rose-300'
                  }`}
                >
                  {decodedLastError?.hint || lastError.hint}
                </p>
                <p
                  className={`font-mono text-[10px] mt-0.5 ${
                    isLastErrorResolved
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  Code: {decodedLastError?.rawCode || lastError.code}
                </p>
              </div>
              {isLastErrorResolved && (
                <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  Resolved
                </span>
              )}
            </div>
            <p
              className={`text-[11px] italic break-words ${
                isLastErrorResolved
                  ? 'text-emerald-700/80 dark:text-emerald-400/80'
                  : 'text-rose-700/80 dark:text-rose-400/80'
              }`}
            >
              "{lastError.message}"
            </p>
            <p
              className={`text-[10px] text-slate-500 dark:text-slate-400 border-t pt-1 ${
                isLastErrorResolved
                  ? 'border-emerald-200/60 dark:border-emerald-900/30'
                  : 'border-rose-200/50 dark:border-rose-900/30'
              }`}
            >
              Recorded at: {new Date(lastError.time).toLocaleString()}
            </p>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>No sign-in error recorded on this device.</span>
          </div>
        )}
      </div>

      {/* 3. Notifications & Alarms */}
      <div className="rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Notifications & Alarms
            </h3>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between gap-2">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Permission: </span>
              <span className={`font-bold ${notificationPerm === 'granted' ? 'text-emerald-500' : 'text-amber-500'}`}>
                {notificationPerm}
              </span>
            </div>
            {notificationPerm !== 'granted' && (
              <button
                type="button"
                onClick={handleAllowNotifications}
                className="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white transition-all shadow-xs cursor-pointer"
              >
                Allow notifications
              </button>
            )}
          </div>

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Exact Alarm Setting: </span>
                <span
                  className={`font-semibold ${
                    exactAlarmStatus === 'denied'
                      ? 'text-amber-500 font-bold'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {exactAlarmStatus}
                </span>
              </div>
              {exactAlarmStatus === 'denied' && (
                <button
                  type="button"
                  onClick={handleOpenAlarmSettings}
                  className="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white transition-all shadow-xs cursor-pointer"
                >
                  Open alarm settings
                </button>
              )}
            </div>
            {exactAlarmStatus === 'denied' && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Using inexact fallback timing. Allow Alarms &amp; reminders so weekly reminders arrive on time.
              </p>
            )}
          </div>

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between gap-2">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Weekly service: </span>
              <span className={`font-bold ${weeklyServiceOn ? 'text-emerald-500' : 'text-slate-500 dark:text-slate-400'}`}>
                {weeklyServiceOn ? 'on' : 'off'}
              </span>
            </div>
            {onNavigateSettings && (
              <button
                type="button"
                onClick={onNavigateSettings}
                className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[var(--md-sys-color-surface-container-high)] hover:opacity-90 text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-outline-variant)]/30 transition-colors cursor-pointer"
              >
                <span>Open setting</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">
                Permission ({notificationPerm}) • Pending Reminders
              </span>
              <span className="font-bold text-amber-500">
                {pendingRemindersCount} scheduled
              </span>
            </div>

            <div className="pt-1.5 border-t border-[var(--md-sys-color-outline-variant)]/15 space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Next 3 scheduled reminders
              </p>
              {nextReminders.length === 0 ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                  {Capacitor.isNativePlatform()
                    ? 'None scheduled.'
                    : 'Scheduled alarms run in the Android app.'}
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {nextReminders.map((rem, idx) => (
                    <li
                      key={`${rem.id}-${idx}`}
                      className="flex items-start justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-200"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                          {new Date(rem.triggerAtMillis).toLocaleString([], {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400"> · </span>
                        <span className="break-words">{rem.body}</span>
                      </div>
                      {rem.isExact === false && (
                        <span className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300">
                          Inexact
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSendTestNotification}
          className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center gap-2 transition-all shadow-2xs active:scale-98 cursor-pointer"
        >
          {testNotificationSent ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Test Notification Scheduled!</span>
            </>
          ) : (
            <>
              <Send className="w-3.5 h-3.5" />
              <span>Send test notification</span>
            </>
          )}
        </button>
      </div>

      {/* 4. Hardware, Biometrics & Sensors */}
      <div className="rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20">
          <Fingerprint className="w-4 h-4 text-amber-500" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
            Hardware & Sensor Capabilities
          </h3>
        </div>

        <div className="space-y-2 text-xs">
          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
              <Fingerprint className="w-3.5 h-3.5" /> Biometrics Availability
            </span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {biometricAvailable}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
              <Mic className="w-3.5 h-3.5" /> Microphone Permission
            </span>
            <span className={`font-bold ${micPermState === 'granted' ? 'text-emerald-500' : 'text-slate-400'}`}>
              {micPermState}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
              <Activity className="w-3.5 h-3.5" /> Motion Sensor
            </span>
            <span className={`font-bold ${motionSupported ? 'text-emerald-500' : 'text-slate-400'}`}>
              {motionSupported ? 'Supported (DeviceMotion)' : 'Not available'}
            </span>
          </div>
        </div>
      </div>

      {/* 5. Firestore Sync State */}
      <div className="rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Cloud Firestore Sync State
            </h3>
          </div>
          <span
            className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
              syncStatus === 'synced'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : syncStatus === 'syncing'
                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                : 'bg-slate-500/10 text-slate-600 dark:text-slate-400'
            }`}
          >
            {syncStatus}
          </span>
        </div>

        <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 text-xs flex items-center justify-between">
          <span className="text-slate-500 dark:text-slate-400">Active Connection Mode</span>
          <span className="font-bold">
            {syncStatus === 'synced'
              ? 'Synced (Cloud Firestore connected)'
              : syncStatus === 'syncing'
              ? 'Syncing changes to cloud...'
              : 'Offline (Local persistent cache)'}
          </span>
        </div>
      </div>

      {/* 6. Server URL & Health Test */}
      <div className="rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              API Server & Health
            </h3>
          </div>
          <span
            className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
              !aiOffline && !lastApiError
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
            }`}
          >
            {!aiOffline && !lastApiError
              ? 'Online'
              : lastApiError
                ? lastApiError.kind.toUpperCase()
                : serverTestResult.errorKind
                  ? serverTestResult.errorKind.toUpperCase()
                  : 'OFFLINE'}
          </span>
        </div>

        <div className="space-y-2 text-xs">
          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase">
                Server URL
              </p>
              <span
                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                  serverUrlInfo.source === 'custom'
                    ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                    : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                }`}
              >
                {serverSourceLabel}
              </span>
            </div>
            <p className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 break-all">
              {serverUrlDisplay}
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">AI Connection Status</span>
              <span
                className={`font-bold ${
                  !aiOffline && !lastApiError
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {!aiOffline && !lastApiError
                  ? 'Online'
                  : lastApiError?.summary ||
                    (serverTestResult.status === 'error' ? serverTestResult.message : 'Checking...')}
              </span>
            </div>

            {lastApiError && (
              <div className="pt-1.5 border-t border-[var(--md-sys-color-outline-variant)]/15 space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Error Type</span>
                  <span className="font-mono font-bold uppercase text-rose-600 dark:text-rose-400">
                    {lastApiError.kind === 'http' && lastApiError.status
                      ? `HTTP ${lastApiError.status}`
                      : lastApiError.kind.toUpperCase()}
                  </span>
                </div>
                <p className="text-rose-700 dark:text-rose-300 font-medium break-words">
                  {lastApiError.detail}
                </p>
                <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 break-all">
                  Target: {lastApiError.url} • {new Date(lastApiError.time).toLocaleTimeString()}
                </p>
              </div>
            )}
          </div>

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Last /api/health Result</span>
              {lastHealthResult ? (
                lastHealthResult.ok ? (
                  <span className="text-emerald-500 font-bold flex items-center gap-1">
                    <Check className="w-3 h-3" /> HTTP {lastHealthResult.status ?? 200}
                  </span>
                ) : (
                  <span className="text-rose-500 font-bold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />{' '}
                    {lastHealthResult.status
                      ? `HTTP ${lastHealthResult.status}`
                      : lastHealthResult.errorKind?.toUpperCase() || 'Error'}
                  </span>
                )
              ) : (
                serverTestResult.status === 'idle' && (
                  <span className="text-slate-400 font-semibold">Checking...</span>
                )
              )}
            </div>
            <p className="font-mono text-[11px] text-slate-700 dark:text-slate-300 pt-0.5 break-words">
              {lastHealthDisplay}
            </p>
            {lastHealthResult && !lastHealthResult.ok && lastHealthResult.detail && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400 break-words">
                {lastHealthResult.detail}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleTestServer}
            disabled={serverTesting}
            className="py-2.5 px-3 rounded-xl text-xs font-bold bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-white dark:text-slate-900 flex items-center justify-center gap-1.5 transition-all shadow-2xs active:scale-98 disabled:opacity-50 cursor-pointer"
          >
            {serverTesting ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Testing...</span>
              </>
            ) : (
              <>
                <Server className="w-3.5 h-3.5" />
                <span>Test server</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyReport}
            className="py-2.5 px-3 rounded-xl text-xs font-bold bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] hover:opacity-90 flex items-center justify-center gap-1.5 transition-all shadow-2xs active:scale-98 cursor-pointer"
          >
            {copiedReport ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy report</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 7. File Export & Share Subsystem */}
      <div className="rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              File Export & Share Subsystem
            </h3>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold">
            {Capacitor.isNativePlatform() ? 'Filesystem + Share Plugin' : 'Web Share / Blob Download'}
          </span>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Tests cross-platform file saving and sharing. On Android, this writes to cache and displays the system share sheet (allowing you to save to Files, Google Drive, or send). On the web, it triggers download or Web Share.
        </p>

        <button
          type="button"
          onClick={handleTestExport}
          disabled={exportTesting}
          className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-98 text-white flex items-center justify-center gap-2 transition-all shadow-md shadow-orange-500/20 disabled:opacity-50 cursor-pointer"
        >
          {exportTesting ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Exporting test file...</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5" />
              <span>Test export</span>
            </>
          )}
        </button>
      </div>

      {/* 8. Google Calendar Sync Diagnostics */}
      <div className="rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Calendar Sync
            </h3>
          </div>
          <span
            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
              !Capacitor.isNativePlatform()
                ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                : calendarState.connected
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-slate-500/10 text-slate-600 dark:text-slate-400'
            }`}
          >
            {!Capacitor.isNativePlatform()
              ? 'Web Mode'
              : calendarState.connected
                ? 'Connected'
                : 'Not connected'}
          </span>
        </div>

        <div className="space-y-2 text-xs">
          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Calendar permission</span>
            <span
              className={`font-bold ${
                calendarPerm === 'granted'
                  ? 'text-emerald-500'
                  : !Capacitor.isNativePlatform()
                    ? 'text-slate-600 dark:text-slate-300 font-semibold'
                    : 'text-amber-500'
              }`}
            >
              {calendarPerm}
            </span>
          </div>

          {!Capacitor.isNativePlatform() && (
            <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                Direct phone calendar sync runs in the Android APK. On Web, use Google Calendar links &amp; <code className="font-mono">.ics</code> export in Settings.
              </span>
              {onNavigateSettings && (
                <button
                  type="button"
                  onClick={onNavigateSettings}
                  className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[var(--md-sys-color-surface-container-high)] hover:opacity-90 text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-outline-variant)]/30 transition-colors cursor-pointer"
                >
                  <span>Settings</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Chosen calendar</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[60%]">
              {calendarState.calendarName || 'None'}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Events created</span>
            <span className="font-bold text-amber-500">
              {calendarState.lastSyncCount}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Last sync time</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {calendarState.lastSyncedAt
                ? new Date(calendarState.lastSyncedAt).toLocaleString()
                : 'Never'}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-1">
            <span className="text-slate-500 dark:text-slate-400">Last error</span>
            <p className={`text-[11px] break-words ${calendarState.lastError ? 'text-rose-500 font-semibold' : 'text-slate-600 dark:text-slate-300'}`}>
              {calendarState.lastError || 'None'}
            </p>
            {Capacitor.isNativePlatform() && calendarPerm === 'denied' && (
              <button
                type="button"
                onClick={() => openPhoneAppSettings()}
                className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-white cursor-pointer"
              >
                Open app settings
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleCreateTestCalendarEvent}
          disabled={creatingTestCalEvent}
          className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center gap-2 transition-all shadow-2xs active:scale-98 disabled:opacity-50 cursor-pointer"
        >
          {creatingTestCalEvent ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Creating test event...</span>
            </>
          ) : (
            <>
              <Calendar className="w-3.5 h-3.5" />
              <span>Create test event</span>
            </>
          )}
        </button>
      </div>

      <NotificationPermissionModal
        isOpen={notifModalOpen}
        permissionStatus={notificationPerm}
        onResult={handleNotifModalResult}
        onClose={() => {
          setPendingNotifAction('none');
          setNotifModalOpen(false);
        }}
      />
    </div>
  );
}
