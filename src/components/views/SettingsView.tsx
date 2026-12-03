import React, { useState, useEffect } from 'react';
import {
  Settings,
  Sun,
  Moon,
  Laptop,
  Fuel,
  DollarSign,
  Wallet,
  Sparkles,
  Bell,
  Lock,
  LogOut,
  Check,
  Shield,
  HelpCircle,
  KeyRound,
  RefreshCw,
  AlertCircle,
  Server,
  Fingerprint,
  ChevronDown,
  WifiOff,
  Volume2
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useData } from '../../context/DataContext';
import { ThemeMode } from '../../types';
import { hashPassword, verifyPassword, checkLockout, recordFailedAttempt, resetFailedAttempts } from '../../utils/crypto';
import { useToast } from '../../context/ToastContext';
import {
  checkNotificationPermission,
  checkExactAlarmSetting,
  changeExactAlarmSetting,
  sendTestNotification,
  scheduleWeeklyServiceReminders
} from '../../utils/notifications';
import { NotificationPermissionModal } from '../NotificationPermissionModal';
import {
  API_BASE_URL,
  fetchWithAuth,
  getApiBaseUrl,
  getCustomServerUrl,
  isApiConfigured,
  saveCustomServerUrl,
  testApiHealth,
  useAiOfflineStatus,
  useLastApiError
} from '../../utils/api';
import { authenticateWithBiometrics } from '../../utils/appLock';
import { GoogleCalendarCard } from '../GoogleCalendarCard';
import { CalendarConfirmModal } from '../CalendarConfirmModal';
import { hasGoogleCalendarToken, markGoogleCalendarTokenExpired } from '../../utils/googleCalendarApi';
import { getDeviceCalendarState } from '../../utils/calendarSync';
import {
  isStartupSoundEnabled,
  setStartupSoundEnabled,
  isStartupAnimationEnabled,
  setStartupAnimationEnabled,
  prefersReducedMotion,
  getStartupSoundSource,
  subscribeStartupSoundSource,
  detectStartupSoundSource,
  testZippoStartupSound,
  type StartupSoundSource
} from '../../utils/launchIntro';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function SettingsView() {
  const { signOut, user, signInWithGoogle } = useAuth();
  const { theme, setTheme } = useTheme();
  const { profile, updateProfileSettings, syncCloudGoogleCalendar } = useData();
  const { showToast } = useToast();

  // Settings form states
  const [defaultAmount, setDefaultAmount] = useState<string>(
    String(profile?.defaultRefillAmount ?? 9)
  );
  const [currencySymbol, setCurrencySymbol] = useState<string>(
    profile?.currencySymbol ?? '৳'
  );
  const [monthlyBudget, setMonthlyBudget] = useState<string>(
    profile?.monthlyBudget ? String(profile.monthlyBudget) : ''
  );
  const [motionEnabled, setMotionEnabled] = useState<boolean>(
    profile?.motionEnabled ?? true
  );
  const [startupSound, setStartupSound] = useState<boolean>(() => isStartupSoundEnabled());
  const [startupAnimation, setStartupAnimation] = useState<boolean>(() =>
    isStartupAnimationEnabled()
  );
  const [soundSource, setSoundSource] = useState<StartupSoundSource>(() =>
    getStartupSoundSource()
  );
  const [testingStartupSound, setTestingStartupSound] = useState<boolean>(false);
  const reducedMotionActive = prefersReducedMotion();
  const [appVersionStr, setAppVersionStr] = useState<string>('1.0.0 (1)');

  useEffect(() => {
    const unsubscribe = subscribeStartupSoundSource(() => {
      setSoundSource(getStartupSoundSource());
    });
    void detectStartupSoundSource().then((detected) => {
      setSoundSource(detected);
    });
    return unsubscribe;
  }, []);

  const handleTestStartupSound = async () => {
    if (testingStartupSound) return;
    setTestingStartupSound(true);
    try {
      const source = await testZippoStartupSound();
      setSoundSource(source);
    } finally {
      setTestingStartupSound(false);
    }
  };

  useEffect(() => {
    App.getInfo()
      .then((info) => {
        setAppVersionStr(`${info.version || '1.0.0'} (Build ${info.build || '1'})`);
      })
      .catch(() => {
        setAppVersionStr('1.0.0 (1)');
      });
  }, []);

  // Weekly service
  const [serviceEnabled, setServiceEnabled] = useState<boolean>(
    profile?.weeklyServiceEnabled ?? true
  );
  const [serviceDay, setServiceDay] = useState<number>(
    profile?.weeklyServiceDay ?? 0
  );
  const [serviceTime, setServiceTime] = useState<string>(
    profile?.weeklyServiceTime ?? '20:00'
  );
  const [remindersCount, setRemindersCount] = useState<2 | 3>(
    profile?.remindersCount ?? 2
  );

  // Notification status
  const [notifPermission, setNotifPermission] = useState<string>('default');
  const [exactAlarmAllowed, setExactAlarmAllowed] = useState<boolean>(true);
  const [testNotificationSent, setTestNotificationSent] = useState(false);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [pendingNotifAction, setPendingNotifAction] = useState<'none' | 'test'>('none');
  const [appLockEnabled, setAppLockEnabled] = useState<boolean>(profile?.appLockEnabled ?? false);

  const handleToggleAppLock = async () => {
    const verified = await authenticateWithBiometrics(
      appLockEnabled ? 'Verify identity to disable App Lock' : 'Verify identity to enable App Lock'
    );
    if (verified) {
      const next = !appLockEnabled;
      setAppLockEnabled(next);
      await updateProfileSettings({ appLockEnabled: next });
      showToast(next ? 'App lock enabled with biometrics!' : 'App lock disabled.', 'success');
    } else {
      showToast('Biometric verification canceled.', 'info');
    }
  };

  // AI settings & advanced server override
  const aiOffline = useAiOfflineStatus();
  const lastApiError = useLastApiError();
  const [aiEnabled, setAiEnabled] = useState<boolean>(
    profile?.aiEnabled ?? true
  );
  const [aiUsage, setAiUsage] = useState<{ used: number; limit: number; remaining: number }>({
    used: 0,
    limit: 50,
    remaining: 50
  });

  const [customServerUrl, setCustomServerUrl] = useState<string>(() => getCustomServerUrl());
  const [isAdvancedServerOpen, setIsAdvancedServerOpen] = useState<boolean>(() => Boolean(getCustomServerUrl()));
  const [testingServerConnection, setTestingServerConnection] = useState<boolean>(false);
  const [serverTestFeedback, setServerTestFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (isApiConfigured()) {
      fetchWithAuth('/api/ai/usage')
        .then((res) => {
          if (res.ok) return res.json();
          return null;
        })
        .then((data) => {
          if (data && typeof data.used === 'number') {
            setAiUsage(data);
          }
        })
        .catch(() => {});
    }
  }, [customServerUrl]);

  const handleTestServerConnection = async () => {
    setTestingServerConnection(true);
    setServerTestFeedback(null);
    const trimmed = customServerUrl.trim();
    const res = await testApiHealth(trimmed || undefined);
    if (res.ok) {
      const msg = `Connected (${res.durationMs}ms)`;
      setServerTestFeedback({ ok: true, message: msg });
      showToast(`Server reachable (${res.durationMs}ms)`, 'success');
    } else {
      const msg = res.detail ? `${res.error || 'Error'}: ${res.detail}` : res.error || 'Connection failed';
      setServerTestFeedback({ ok: false, message: msg });
      showToast(`Server unreachable: ${res.error || msg}`, 'error');
    }
    setTestingServerConnection(false);
  };

  const handleApplyCustomServerUrl = () => {
    const trimmed = customServerUrl.trim().replace(/\/+$/, '');
    setCustomServerUrl(trimmed);
    saveCustomServerUrl(trimmed);
    setServerTestFeedback(null);
    showToast(trimmed ? 'Custom server URL applied.' : 'Reverted to default server URL.', 'success');
  };

  // Change Password Modal/State
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordChangeError, setPasswordChangeError] = useState('');
  const [changingPassLoading, setChangingPassLoading] = useState(false);

  // Reset Password via Google Re-auth
  const [resettingWithGoogle, setResettingWithGoogle] = useState(false);
  const [showGoogleResetForm, setShowGoogleResetForm] = useState(false);
  const [googleResetPassword, setGoogleResetPassword] = useState('');
  const [googleResetConfirmPassword, setGoogleResetConfirmPassword] = useState('');

  const [savedStatus, setSavedStatus] = useState(false);

  // Check initial permissions & exact alarm settings
  const refreshNotificationStatus = async () => {
    const { status } = await checkNotificationPermission();
    setNotifPermission(status);
    const exactAllowed = await checkExactAlarmSetting();
    setExactAlarmAllowed(exactAllowed);
  };

  useEffect(() => {
    refreshNotificationStatus();

    const handleFocus = () => {
      refreshNotificationStatus();
    };
    window.addEventListener('focus', handleFocus);

    let cleanupAppListener: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      const listener = App.addListener('appStateChange', (state) => {
        if (state.isActive) {
          refreshNotificationStatus();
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

  const handleRequestNotificationPermission = () => {
    setPendingNotifAction('none');
    setNotifModalOpen(true);
  };

  const handleToggleServiceEnabled = async () => {
    const next = !serviceEnabled;
    setServiceEnabled(next);
    if (next && Capacitor.isNativePlatform()) {
      const { granted, status } = await checkNotificationPermission();
      setNotifPermission(status);
      if (!granted) {
        setPendingNotifAction('none');
        setNotifModalOpen(true);
      }
    }
  };

  const handleFixExactAlarm = async () => {
    const allowedAfter = await changeExactAlarmSetting();
    setExactAlarmAllowed(allowedAfter);
    const recheck = async () => {
      const allowed = await checkExactAlarmSetting();
      setExactAlarmAllowed(allowed);
      if (allowed) {
        await scheduleWeeklyServiceReminders({
          ...profile,
          weeklyServiceEnabled: serviceEnabled,
          weeklyServiceDay: serviceDay,
          weeklyServiceTime: serviceTime,
          remindersCount
        });
      }
    };
    setTimeout(recheck, 1500);
  };

  const dispatchTestNotificationNow = async () => {
    setTestNotificationSent(true);
    const res = await sendTestNotification();
    setExactAlarmAllowed(res.exactAllowed);
    showToast(
      res.usedInexactFallback
        ? 'Test notification scheduled (using inexact fallback timer).'
        : 'Test notification scheduled for 3 seconds!',
      'success'
    );
    setTimeout(() => setTestNotificationSent(false), 3000);
  };

  const handleSendTestNotification = async () => {
    const { granted, status } = await checkNotificationPermission();
    setNotifPermission(status);
    if (!granted) {
      setPendingNotifAction('test');
      setNotifModalOpen(true);
      return;
    }
    await dispatchTestNotificationNow();
  };

  const handleNotifModalResult = async (granted: boolean, status: string) => {
    setNotifPermission(status);
    setNotifModalOpen(false);
    const followUp = pendingNotifAction;
    setPendingNotifAction('none');

    if (granted) {
      showToast('Notification permission granted!', 'success');
      await scheduleWeeklyServiceReminders({
        ...profile,
        weeklyServiceEnabled: serviceEnabled,
        weeklyServiceDay: serviceDay,
        weeklyServiceTime: serviceTime,
        remindersCount
      });
      if (followUp === 'test') {
        await dispatchTestNotificationNow();
      }
    } else {
      showToast('Notification permission was not granted.', 'error');
    }
  };

  const [pendingWeeklyCalendarSync, setPendingWeeklyCalendarSync] = useState<{
    enabled: boolean;
    day: number;
    time: string;
  } | null>(null);
  const [updatingWeeklyCalendar, setUpdatingWeeklyCalendar] = useState(false);

  const handleSaveAll = async () => {
    const prevWeeklyEnabled = profile?.weeklyServiceEnabled ?? true;
    const prevWeeklyDay = profile?.weeklyServiceDay ?? 6;
    const prevWeeklyTime = profile?.weeklyServiceTime ?? '10:00';

    const parsedAmount = Math.min(130, Math.max(1, parseFloat(defaultAmount) || 9));
    const parsedBudget = monthlyBudget ? parseFloat(monthlyBudget) : null;

    await updateProfileSettings({
      defaultRefillAmount: parsedAmount,
      currencySymbol: currencySymbol.trim() || '৳',
      ...(parsedBudget !== null && Number.isFinite(parsedBudget) ? { monthlyBudget: parsedBudget } : {}),
      motionEnabled,
      weeklyServiceEnabled: serviceEnabled,
      weeklyServiceDay: serviceDay,
      weeklyServiceTime: serviceTime,
      remindersCount,
      aiEnabled
    });

    await scheduleWeeklyServiceReminders({
      weeklyServiceEnabled: serviceEnabled,
      weeklyServiceDay: serviceDay,
      weeklyServiceTime: serviceTime,
      remindersCount
    });

    saveCustomServerUrl(customServerUrl);

    setSavedStatus(true);
    showToast('Settings saved to cloud!', 'success');
    setTimeout(() => setSavedStatus(false), 2000);

    const weeklyChanged =
      serviceEnabled !== prevWeeklyEnabled ||
      serviceDay !== prevWeeklyDay ||
      serviceTime !== prevWeeklyTime;

    const phoneCalendarActive =
      Capacitor.isNativePlatform() && getDeviceCalendarState(user?.uid).connected;

    if (
      weeklyChanged &&
      !phoneCalendarActive &&
      profile?.gcalCloudConnected &&
      (profile?.gcalCloudSyncWeekly ?? true)
    ) {
      if (hasGoogleCalendarToken()) {
        setPendingWeeklyCalendarSync({
          enabled: serviceEnabled,
          day: serviceDay,
          time: serviceTime
        });
      } else {
        markGoogleCalendarTokenExpired('Calendar sync paused. Tap to reconnect');
        showToast(
          'Settings saved. Calendar sync paused — tap to reconnect in Calendar Sync below.',
          'info'
        );
      }
    }
  };

  const handleConfirmWeeklyCalendarSync = async () => {
    if (!pendingWeeklyCalendarSync) return;
    setUpdatingWeeklyCalendar(true);
    try {
      await syncCloudGoogleCalendar({
        overrideWeeklyEnabled: pendingWeeklyCalendarSync.enabled,
        overrideWeeklyDay: pendingWeeklyCalendarSync.day,
        overrideWeeklyTime: pendingWeeklyCalendarSync.time
      });
      setPendingWeeklyCalendarSync(null);
      showToast(
        pendingWeeklyCalendarSync.enabled
          ? 'Updated weekly servicing event in Google Calendar!'
          : 'Removed weekly servicing event from Google Calendar.',
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to update Google Calendar event.', 'error');
      setPendingWeeklyCalendarSync(null);
    } finally {
      setUpdatingWeeklyCalendar(false);
    }
  };

  // Change password flow (verifies current password)
  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordChangeError('');

    const lockout = checkLockout();
    if (lockout.locked) {
      setPasswordChangeError(`Too many attempts. Please wait ${lockout.secondsRemaining} seconds.`);
      return;
    }

    if (!currentPassword) {
      setPasswordChangeError('Current password is required.');
      return;
    }
    if (newPassword.length < 4) {
      setPasswordChangeError('New password must be at least 4 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordChangeError('New passwords do not match.');
      return;
    }

    setChangingPassLoading(true);
    try {
      const storedHash = profile?.passwordHash;
      const storedSalt = profile?.passwordSalt;

      let isCurrentValid = false;
      if (storedHash && storedSalt) {
        isCurrentValid = await verifyPassword(currentPassword, storedHash, storedSalt);
      } else if (profile?.bottlePassword) {
        isCurrentValid = currentPassword === profile.bottlePassword;
      } else {
        isCurrentValid = true;
      }

      if (!isCurrentValid) {
        const attempt = recordFailedAttempt();
        if (attempt.locked) {
          setPasswordChangeError('Wrong password. Locked out for 1 minute.');
        } else {
          setPasswordChangeError(`Wrong current password (${attempt.attemptsLeft} attempts left)`);
        }
        return;
      }

      resetFailedAttempts();

      const { hashHex, saltHex } = await hashPassword(newPassword);
      await updateProfileSettings({
        passwordHash: hashHex,
        passwordSalt: saltHex
      });

      showToast('Password changed successfully!', 'success');
      setIsChangingPassword(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: any) {
      setPasswordChangeError(err?.message || 'Failed to update password');
    } finally {
      setChangingPassLoading(false);
    }
  };

  // Step 1: Re-authenticate with Google
  const handleStartGoogleReset = async () => {
    setPasswordChangeError('');
    setResettingWithGoogle(true);
    try {
      await signInWithGoogle();
      // Verified via Google Sign-In! Open in-app password entry form
      setShowGoogleResetForm(true);
      setIsChangingPassword(false);
      setGoogleResetPassword('');
      setGoogleResetConfirmPassword('');
      showToast('Google verified! Enter your new password below.');
    } catch (err: any) {
      setPasswordChangeError(err?.message || 'Google re-authentication failed');
    } finally {
      setResettingWithGoogle(false);
    }
  };

  // Step 2: Save new password after Google re-auth
  const handleSaveGoogleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordChangeError('');

    if (googleResetPassword.length < 4) {
      setPasswordChangeError('Password must be at least 4 characters.');
      return;
    }
    if (googleResetPassword !== googleResetConfirmPassword) {
      setPasswordChangeError('Passwords do not match.');
      return;
    }

    setChangingPassLoading(true);
    try {
      const { hashHex, saltHex } = await hashPassword(googleResetPassword);
      await updateProfileSettings({
        passwordHash: hashHex,
        passwordSalt: saltHex
      });
      resetFailedAttempts();
      setShowGoogleResetForm(false);
      setGoogleResetPassword('');
      setGoogleResetConfirmPassword('');
      showToast('Password successfully reset via Google authentication!', 'success');
    } catch (err: any) {
      setPasswordChangeError(err?.message || 'Failed to reset password');
    } finally {
      setChangingPassLoading(false);
    }
  };

  return (
    <div className="space-y-4 pb-16 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
          <Settings className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
            Preferences & Settings
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure fuel defaults, reminders, security and AI
          </p>
        </div>
      </div>

      {/* 1. Theme Setting */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Display Theme
        </h3>
        <div className="grid grid-cols-3 gap-2 bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl">
          {(
            [
              { mode: 'light', label: 'Light', icon: <Sun className="w-4 h-4" /> },
              { mode: 'dark', label: 'Dark', icon: <Moon className="w-4 h-4" /> },
              { mode: 'system', label: 'System', icon: <Laptop className="w-4 h-4" /> }
            ] as const
          ).map((item) => (
            <button
              key={item.mode}
              type="button"
              onClick={() => setTheme(item.mode as ThemeMode)}
              className={`flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-xl transition-all ${
                theme === item.mode
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-slate-400 italic">
          Default is System, automatically following your phone’s operating system dark/light mode.
        </p>
      </div>

      {/* 1b. Launch Intro Preferences */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Launch Intro
        </h3>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Startup sound
            </p>
            <p className="text-[11px] text-slate-400">
              Play a Zippo click-open &amp; flick when the app launches
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={startupSound}
            aria-label="Startup sound"
            onClick={() => {
              const next = !startupSound;
              setStartupSound(next);
              setStartupSoundEnabled(next);
            }}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
              startupSound ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                startupSound ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Startup animation
            </p>
            <p className="text-[11px] text-slate-400">
              Soft blur-to-clear sharpen with flame-glow logo on launch
            </p>
            {startupAnimation && reducedMotionActive && (
              <p className="text-[10px] text-amber-500 mt-0.5">
                Skipped automatically while system Reduce Motion is enabled.
              </p>
            )}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={startupAnimation}
            aria-label="Startup animation"
            onClick={() => {
              const next = !startupAnimation;
              setStartupAnimation(next);
              setStartupAnimationEnabled(next);
            }}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
              startupAnimation ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                startupAnimation ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
          <button
            type="button"
            onClick={handleTestStartupSound}
            disabled={testingStartupSound}
            className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Volume2 className="w-3.5 h-3.5 text-amber-500" />
            <span>{testingStartupSound ? 'Playing...' : 'Test startup sound'}</span>
          </button>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Sound source:{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {soundSource === 'file'
                ? 'file'
                : soundSource === 'fallback'
                ? 'built-in fallback'
                : 'checking...'}
            </span>
          </p>
        </div>
      </div>

      {/* 2. Fuel & Currency Defaults */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Refill Defaults & Currency
        </h3>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Default Refill Amount (ML)
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="1"
                max="50"
                value={defaultAmount}
                onChange={(e) => setDefaultAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                style={{ fontSize: '16px' }}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                ML
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Pre-filled when you tap &ldquo;Log Refill&rdquo; (default is 9 ML).</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Currency Symbol
              </label>
              <input
                type="text"
                value={currencySymbol}
                onChange={(e) => setCurrencySymbol(e.target.value)}
                placeholder="৳"
                className="w-full px-3 py-2 text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                style={{ fontSize: '16px' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Monthly Fuel Budget
              </label>
              <input
                type="number"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                style={{ fontSize: '16px' }}
              />
            </div>
          </div>

          {/* Motion Effects Switch */}
          <div className="pt-2 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Motion effect
              </p>
              <p className="text-[11px] text-slate-400">
                Liquid surface reacts to phone tilt and sloshes on movement
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMotionEnabled(!motionEnabled)}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                motionEnabled ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  motionEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Weekly Zippo Service Schedule & Notifications */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Weekly Service Reminders
            </h3>
          </div>
          <button
            type="button"
            onClick={handleToggleServiceEnabled}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
              serviceEnabled ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                serviceEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {serviceEnabled && (
          <div className="space-y-3 animate-in fade-in duration-150">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tune-Up Day
                </label>
                <select
                  value={serviceDay}
                  onChange={(e) => setServiceDay(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {DAYS.map((day, idx) => (
                    <option key={day} value={idx}>{day}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reminder Time
                </label>
                <input
                  type="time"
                  value={serviceTime}
                  onChange={(e) => setServiceTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Number of Reminders
              </label>
              <div className="flex gap-2">
                {[2, 3].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setRemindersCount(num as 2 | 3)}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-xl border transition-colors ${
                      remindersCount === num
                        ? 'bg-amber-500 text-white border-amber-600'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {num} Reminders
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Notification Permission Status, Exact Alarms & Test Button (always accessible) */}
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-slate-600 dark:text-slate-300">Permission: </span>
              <span className={`font-bold ${
                notifPermission === 'granted'
                  ? 'text-emerald-500'
                  : notifPermission === 'denied'
                  ? 'text-rose-500'
                  : 'text-amber-500'
              }`}>
                {notifPermission}
              </span>
            </div>
            {notifPermission !== 'granted' && (
              <button
                type="button"
                onClick={handleRequestNotificationPermission}
                className="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white transition-all shadow-xs cursor-pointer"
              >
                Allow notifications
              </button>
            )}
          </div>

          {/* Exact Alarms on Android 12+ with inexact fallback notice */}
          {Capacitor.isNativePlatform() && !exactAlarmAllowed && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                  <span className="text-[11px] font-semibold">Exact Alarm Setting: denied (inexact fallback active)</span>
                </div>
                <button
                  type="button"
                  onClick={handleFixExactAlarm}
                  className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] transition-colors cursor-pointer"
                >
                  Open alarm settings
                </button>
              </div>
              <p className="text-[11px] text-amber-700 dark:text-amber-200/90 leading-snug">
                Reminders fall back to inexact timing and may arrive a few minutes late. Allow Alarms &amp; reminders so weekly reminders arrive on time.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={handleSendTestNotification}
            className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-white transition-colors cursor-pointer"
          >
            Send test notification
          </button>

          {testNotificationSent && (
            <p className="text-[11px] text-emerald-500 font-medium text-center">
              ✓ Test reminder scheduled!
            </p>
          )}
        </div>
      </div>

      {/* 3b. Google Calendar Sync */}
      <GoogleCalendarCard />

      {/* 4. Gemini AI Settings (Section 14) */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Gemini AI Features
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setAiEnabled(!aiEnabled)}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
              aiEnabled ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                aiEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Status & Daily Usage */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300 font-medium">Today&apos;s AI Usage</span>
            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
              {aiEnabled ? `${aiUsage.used} / ${aiUsage.limit} used (${aiUsage.remaining} left)` : 'Disabled'}
            </span>
          </div>

          {aiEnabled && (
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  aiUsage.used >= 45 ? 'bg-rose-500' : 'bg-amber-500'
                }`}
                style={{ width: `${Math.min(100, (aiUsage.used / aiUsage.limit) * 100)}%` }}
              />
            </div>
          )}
        </div>

        {/* Friendly AI Offline notice */}
        {aiEnabled && aiOffline && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
            <WifiOff className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
            <span>
              AI is offline{lastApiError ? ` (${lastApiError.summary})` : ''}. Core tracking works normally.
            </span>
          </div>
        )}

        {/* Privacy Note per Section 14 */}
        <div className="p-3 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed space-y-1">
          <p>
            <strong className="font-semibold text-slate-800 dark:text-slate-200">Privacy Note:</strong> AI features send only anonymized refill metrics (amounts, timestamps, canister size, price, and service dates) to Google&apos;s Gemini API.
          </p>
          <p className="text-slate-500 dark:text-slate-400">
            Your name, email, profile photo, and password credentials are never shared.
          </p>
        </div>

        {/* Collapsible Advanced Server Override */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 overflow-hidden">
          <button
            type="button"
            onClick={() => setIsAdvancedServerOpen(!isAdvancedServerOpen)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Server className="w-3.5 h-3.5 text-slate-400" />
              <span>Advanced: Custom server URL override</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform ${
                isAdvancedServerOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isAdvancedServerOpen && (
            <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200/60 dark:border-slate-800 space-y-2.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                Default:{' '}
                <span className="font-mono text-slate-700 dark:text-slate-300 break-all">
                  {Capacitor.isNativePlatform()
                    ? API_BASE_URL || 'Not configured'
                    : 'Relative same-origin (/api)'}
                </span>
              </p>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Custom server URL
                </label>
                <input
                  type="url"
                  value={customServerUrl}
                  onChange={(e) => {
                    setCustomServerUrl(e.target.value);
                    setServerTestFeedback(null);
                  }}
                  placeholder={API_BASE_URL || 'https://your-server-url.run.app'}
                  className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestServerConnection}
                  disabled={testingServerConnection}
                  className="flex-1 py-2 px-3 rounded-xl text-xs font-bold bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-white dark:text-slate-900 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {testingServerConnection ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Testing...</span>
                    </>
                  ) : (
                    <>
                      <Server className="w-3.5 h-3.5" />
                      <span>Test connection</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleApplyCustomServerUrl}
                  className="py-2 px-3 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white transition-colors cursor-pointer"
                >
                  Apply
                </button>

                {customServerUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomServerUrl('');
                      saveCustomServerUrl('');
                      setServerTestFeedback(null);
                      showToast('Custom server URL cleared.', 'info');
                    }}
                    className="py-2 px-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {serverTestFeedback && (
                <p
                  className={`text-[11px] font-mono font-semibold ${
                    serverTestFeedback.ok
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {serverTestFeedback.ok ? '✓ ' : '✕ '}
                  {serverTestFeedback.message}
                </p>
              )}

              <p className="text-[10px] text-slate-400">
                Active target: <span className="font-mono break-all">{getApiBaseUrl() || 'Same-origin (/api)'}</span>
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800/80">
          <span>Official Google Gen AI SDK (@google/genai)</span>
          <span className="italic">AI-generated, may be wrong</span>
        </div>
      </div>

      {/* Section 15d: App Lock (Android only, hidden on standard web) */}
      {Capacitor.isNativePlatform() && (
        <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Fingerprint className="w-4 h-4 text-amber-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                App Lock (Biometrics &amp; Screen Lock)
              </h3>
            </div>
            <button
              type="button"
              onClick={handleToggleAppLock}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                appLockEnabled ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  appLockEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Secures the app with your fingerprint, face, or Android device PIN whenever you open the app and after 1 minute in the background.
          </p>

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between">
            <span>Authentication Status</span>
            <span className={`font-bold ${appLockEnabled ? 'text-emerald-500' : 'text-slate-400'}`}>
              {appLockEnabled ? 'Active (Biometrics Enforced)' : 'Disabled'}
            </span>
          </div>
        </div>
      )}

      {/* 5. Section 9: Bottle Password Security & Change Password */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Bottle Security Password
            </h3>
          </div>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
            PBKDF2 Salted
          </span>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Stored only as a salted cryptographic hash. Required whenever you add, edit, or delete a fuel bottle.
        </p>

        {!isChangingPassword && !showGoogleResetForm ? (
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => {
                setIsChangingPassword(true);
                setShowGoogleResetForm(false);
              }}
              className="py-2.5 px-4 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center gap-2"
            >
              <Lock className="w-3.5 h-3.5 text-amber-500" />
              <span>Change Password</span>
            </button>

            <button
              type="button"
              disabled={resettingWithGoogle}
              onClick={handleStartGoogleReset}
              className="py-2.5 px-4 rounded-xl text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors flex items-center justify-center gap-1.5"
            >
              {resettingWithGoogle ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Shield className="w-3.5 h-3.5" />
              )}
              <span>Forgot? Reset with Google</span>
            </button>
          </div>
        ) : showGoogleResetForm ? (
          <form onSubmit={handleSaveGoogleResetPassword} className="space-y-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 animate-in fade-in duration-150">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-emerald-500" />
                Google Verified: Set New Password
              </h4>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                ✓ Identity Confirmed
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  value={googleResetPassword}
                  onChange={(e) => setGoogleResetPassword(e.target.value)}
                  placeholder="Min 4 chars"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  style={{ fontSize: '16px' }}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={googleResetConfirmPassword}
                  onChange={(e) => setGoogleResetConfirmPassword(e.target.value)}
                  placeholder="Re-type"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  style={{ fontSize: '16px' }}
                />
              </div>
            </div>

            {passwordChangeError && (
              <p className="text-xs text-rose-500 font-semibold">{passwordChangeError}</p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowGoogleResetForm(false);
                  setPasswordChangeError('');
                }}
                className="flex-1 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={changingPassLoading}
                className="flex-1 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-xs"
              >
                {changingPassLoading ? 'Saving...' : 'Set New Password'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleChangePasswordSubmit} className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 animate-in fade-in duration-150">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Change Security Password
            </h4>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Current Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                style={{ fontSize: '16px' }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 4 chars"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  style={{ fontSize: '16px' }}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Confirm New
                </label>
                <input
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-type"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  style={{ fontSize: '16px' }}
                />
              </div>
            </div>

            {passwordChangeError && (
              <p className="text-xs text-rose-500 font-semibold">{passwordChangeError}</p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsChangingPassword(false);
                  setPasswordChangeError('');
                }}
                className="flex-1 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={changingPassLoading}
                className="flex-1 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-xs"
              >
                {changingPassLoading ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Save Settings Button */}
      <button
        type="button"
        onClick={handleSaveAll}
        className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-sm shadow-md transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
      >
        {savedStatus ? (
          <>
            <Check className="w-4 h-4" />
            <span>Settings Saved to Cloud!</span>
          </>
        ) : (
          <span>Save All Settings</span>
        )}
      </button>

      {/* Sign Out */}
      <div className="pt-2">
        <button
          type="button"
          onClick={() => signOut()}
          className="w-full py-3 px-4 rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-950/40 transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out of ({user?.email})</span>
        </button>
      </div>

      {/* App Version Info */}
      <div className="pt-4 text-center text-xs text-slate-400 dark:text-slate-500 space-y-0.5 pb-6">
        <p className="font-semibold text-slate-500 dark:text-slate-400">
          Zippo Refill Tracker v{appVersionStr}
        </p>
        <p className="text-[10px]">
          Precision Lighter Fluid Maintenance Log
        </p>
      </div>

      {/* Google Calendar Weekly Service Event Update Confirmation */}
      <CalendarConfirmModal
        isOpen={Boolean(pendingWeeklyCalendarSync)}
        title={
          pendingWeeklyCalendarSync?.enabled
            ? 'Update Weekly Google Calendar Event?'
            : 'Remove Weekly Google Calendar Event?'
        }
        description={
          pendingWeeklyCalendarSync?.enabled
            ? 'Your weekly servicing schedule changed. Update the recurring weekly event in your "Zippo Tracker" calendar on Google Calendar?'
            : 'Weekly service reminders were turned off. Remove the recurring weekly servicing event from your "Zippo Tracker" calendar?'
        }
        details={
          pendingWeeklyCalendarSync
            ? [
                pendingWeeklyCalendarSync.enabled
                  ? `New recurring schedule: Every ${DAYS[pendingWeeklyCalendarSync.day]} at ${pendingWeeklyCalendarSync.time}`
                  : 'Deletes the recurring weekly servicing event from Zippo Tracker'
              ]
            : undefined
        }
        confirmLabel={
          pendingWeeklyCalendarSync?.enabled ? 'Update Calendar' : 'Remove Event'
        }
        cancelLabel="Skip"
        destructive={!pendingWeeklyCalendarSync?.enabled}
        loading={updatingWeeklyCalendar}
        onConfirm={handleConfirmWeeklyCalendarSync}
        onCancel={() => setPendingWeeklyCalendarSync(null)}
      />

      <NotificationPermissionModal
        isOpen={notifModalOpen}
        permissionStatus={notifPermission}
        onResult={handleNotifModalResult}
        onClose={() => {
          setPendingNotifAction('none');
          setNotifModalOpen(false);
        }}
      />
    </div>
  );
}
