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
  ExternalLink
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { NativeBiometric } from '@capgo/capacitor-native-biometric';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { getApiBaseUrl, apiUrl } from '../../utils/api';
import { getLastSignInError, clearLastSignInError, SavedSignInError } from '../../utils/authErrorHints';
import { saveAndShareFile } from '../../lib/exportFile';
import {
  checkNotificationPermission,
  requestNotificationPermission,
  changeExactAlarmSetting,
  scheduleWeeklyServiceReminders
} from '../../utils/notifications';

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
  const [testNotificationSent, setTestNotificationSent] = useState<boolean>(false);

  // Hardware / Permissions
  const [biometricAvailable, setBiometricAvailable] = useState<string>('checking...');
  const [micPermState, setMicPermState] = useState<string>('checking...');
  const [motionSupported, setMotionSupported] = useState<boolean>(false);

  // Server health test state
  const [serverTesting, setServerTesting] = useState<boolean>(false);
  const [serverTestResult, setServerTestResult] = useState<{
    status: 'idle' | 'ok' | 'error';
    message: string;
    durationMs?: number;
  }>({ status: 'idle', message: 'Not tested yet' });

  // Copy report state
  const [copiedReport, setCopiedReport] = useState<boolean>(false);

  useEffect(() => {
    loadDiagnostics();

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
      window.removeEventListener('focus', handleFocus);
      if (cleanupAppListener) cleanupAppListener();
    };
  }, []);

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
        const pending = await LocalNotifications.getPending();
        setPendingRemindersCount(pending.notifications?.length || 0);

        if (typeof (LocalNotifications as any).checkExactNotificationSetting === 'function') {
          const exact = await (LocalNotifications as any).checkExactNotificationSetting().catch(() => null);
          setExactAlarmStatus(exact?.exact_alarm || 'granted');
        } else {
          setExactAlarmStatus('granted');
        }
      } else {
        setPendingRemindersCount(0);
        setExactAlarmStatus('not applicable');
      }
    } catch {
      setNotificationPerm(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
      setExactAlarmStatus('not applicable');
      setPendingRemindersCount(0);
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
  };

  const handleClearLastError = () => {
    clearLastSignInError();
    setLastError(null);
    showToast('Last sign-in error cleared.', 'info');
  };

  const handleAllowNotifications = async () => {
    const { granted, status } = await requestNotificationPermission();
    setNotificationPerm(status);
    if (granted) {
      showToast('Notification permission granted!', 'success');
      if (profile) {
        await scheduleWeeklyServiceReminders(profile);
      }
    } else {
      showToast('Notification permission was not granted.', 'error');
    }
    loadDiagnostics();
  };

  const handleOpenAlarmSettings = async () => {
    if (Capacitor.isNativePlatform() && typeof (LocalNotifications as any).changeExactNotificationSetting === 'function') {
      try {
        await (LocalNotifications as any).changeExactNotificationSetting();
      } catch {
        await changeExactAlarmSetting();
      }
    } else {
      await changeExactAlarmSetting();
    }
    setTimeout(() => {
      loadDiagnostics();
    }, 1500);
  };

  const handleSendTestNotification = async () => {
    try {
      const { granted } = await requestNotificationPermission();
      if (!granted) {
        showToast('Notification permission is required to send reminders.', 'error');
        return;
      }

      if (Capacitor.isNativePlatform()) {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: 99999,
              title: 'Zippo Tracker Diagnostic Test',
              body: 'Local notifications and alarm timers are active and functioning properly!',
              schedule: { at: new Date(Date.now() + 1500) },
              sound: 'default'
            }
          ]
        });
      } else if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Zippo Tracker Diagnostic Test', {
          body: 'Local notifications are active and functioning properly!'
        });
      }

      setTestNotificationSent(true);
      setTimeout(() => setTestNotificationSent(false), 3000);
      loadDiagnostics();
    } catch (err: any) {
      console.warn('Test notification fallback:', err);
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Zippo Tracker Diagnostic Test', {
          body: 'Local notifications are active and functioning properly!'
        });
        setTestNotificationSent(true);
        setTimeout(() => setTestNotificationSent(false), 3000);
      } else {
        showToast('Unable to schedule notification: ' + (err.message || 'Permission denied'), 'error');
      }
    }
  };

  const handleTestServer = async () => {
    setServerTesting(true);
    setServerTestResult({ status: 'idle', message: 'Testing server connection...' });

    const start = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
      const targetUrl = apiUrl('/api/health');
      const response = await fetch(targetUrl, {
        method: 'GET',
        signal: controller.signal
      });

      clearTimeout(timer);
      const durationMs = Math.round(performance.now() - start);

      if (response.ok) {
        const data = await response.json().catch(() => ({}));
        setServerTestResult({
          status: 'ok',
          message: `OK (${durationMs}ms) — Server verified at ${data.time ? new Date(data.time).toLocaleTimeString() : 'OK'}`,
          durationMs
        });
      } else {
        setServerTestResult({
          status: 'error',
          message: `HTTP ${response.status} ${response.statusText} (${durationMs}ms)`,
          durationMs
        });
      }
    } catch (err: any) {
      clearTimeout(timer);
      const durationMs = Math.round(performance.now() - start);
      const isTimeout = err.name === 'AbortError';
      setServerTestResult({
        status: 'error',
        message: isTimeout ? `Request timed out (5s limit reached)` : `Connection failed: ${err.message || 'Network error'} (${durationMs}ms)`,
        durationMs
      });
    } finally {
      setServerTesting(false);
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

  const generateReportText = () => {
    return [
      '========================================',
      'ZIPPO REFILL TRACKER - SYSTEM DIAGNOSTICS',
      '========================================',
      `Report Generated: ${new Date().toISOString()}`,
      `App Version: ${appInfo.version} (Build ${appInfo.build})`,
      `Build Time: ${buildTime}`,
      `Platform: ${Capacitor.isNativePlatform() ? 'Android (Native Capacitor)' : 'Web (Browser / PWA)'}`,
      `User State: ${user ? `Signed in (UID: ${user.uid.slice(0, 8)}..., Email: ${maskedEmail})` : 'Signed Out'}`,
      '',
      '[LAST SIGN-IN ERROR]',
      lastError
        ? `Status: ${isLastErrorResolved ? 'Resolved' : 'Active'}\nCode: ${lastError.code}\nHint: ${lastError.hint}\nRaw: ${lastError.message}\nTime: ${lastError.time}`
        : 'None recorded (clean session)',
      '',
      '[NOTIFICATIONS & REMINDERS]',
      `Display Permission: ${notificationPerm}`,
      `Exact Alarm Setting: ${exactAlarmStatus}`,
      `Weekly Service: ${weeklyServiceOn ? 'on' : 'off'}`,
      `Pending Scheduled Reminders: ${pendingRemindersCount}`,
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
      `Server URL in Use: ${getApiBaseUrl() || (Capacitor.isNativePlatform() ? 'Not configured' : 'Same-origin relative (/api)')}`,
      `Server Health Test: ${serverTestResult.message}`,
      '========================================'
    ].join('\n');
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(generateReportText());
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      alert('Failed to copy report to clipboard.');
    }
  };

  const platformName = Capacitor.isNativePlatform() ? 'Android' : 'Web';
  const serverUrlDisplay = getApiBaseUrl() || (Capacitor.isNativePlatform() ? 'Not configured' : 'Same-origin relative (/api)');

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
                  {lastError.hint}
                </p>
                <p
                  className={`font-mono text-[10px] mt-0.5 ${
                    isLastErrorResolved
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  Code: {lastError.code}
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
                Allow Alarms &amp; reminders so weekly reminders arrive on time.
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

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">Pending Reminders</span>
            <span className="font-bold text-amber-500">
              {pendingRemindersCount} scheduled
            </span>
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
        </div>

        <div className="space-y-2 text-xs">
          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-1">
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase">Server URL in Use</p>
            <p className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 break-all">
              {serverUrlDisplay}
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Health Check Status (GET /api/health)</span>
              {serverTestResult.status === 'ok' && (
                <span className="text-emerald-500 font-bold flex items-center gap-1">
                  <Check className="w-3 h-3" /> OK
                </span>
              )}
              {serverTestResult.status === 'error' && (
                <span className="text-rose-500 font-bold flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> Error
                </span>
              )}
            </div>
            <p className="font-mono text-[11px] text-slate-600 dark:text-slate-300 pt-0.5">
              {serverTestResult.message}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleTestServer}
          disabled={serverTesting}
          className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-white dark:text-slate-900 flex items-center justify-center gap-2 transition-all shadow-2xs active:scale-98 disabled:opacity-50 cursor-pointer"
        >
          {serverTesting ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Testing GET /api/health (5s timeout)...</span>
            </>
          ) : (
            <>
              <Server className="w-3.5 h-3.5" />
              <span>Test server</span>
            </>
          )}
        </button>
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
    </div>
  );
}
