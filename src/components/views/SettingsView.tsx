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
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useData } from '../../context/DataContext';
import { ThemeMode } from '../../types';
import { hashPassword, verifyPassword, checkLockout, recordFailedAttempt, resetFailedAttempts } from '../../utils/crypto';
import { useToast } from '../../context/ToastContext';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function SettingsView() {
  const { signOut, user, signInWithGoogle } = useAuth();
  const { theme, setTheme } = useTheme();
  const { profile, updateProfileSettings } = useData();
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
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>('default');
  const [testNotificationSent, setTestNotificationSent] = useState(false);

  // AI settings
  const [aiEnabled, setAiEnabled] = useState<boolean>(
    profile?.aiEnabled ?? true
  );

  // Change Password Modal/State
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordChangeError, setPasswordChangeError] = useState('');
  const [changingPassLoading, setChangingPassLoading] = useState(false);

  // Reset Password via Google Re-auth
  const [resettingWithGoogle, setResettingWithGoogle] = useState(false);

  const [savedStatus, setSavedStatus] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPermission(Notification.permission);
    }
  }, []);

  const handleRequestNotificationPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm = await Notification.requestPermission();
        setNotifPermission(perm);
      } catch (e) {
        console.error('Notification error:', e);
      }
    }
  };

  const handleSendTestNotification = () => {
    setTestNotificationSent(true);
    setTimeout(() => setTestNotificationSent(false), 3000);

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('⛽ Zippo Refill Tracker', {
          body: 'Test tune-up reminder: Time to inspect flint, wick, and fuel level!',
          icon: '/icon.svg'
        });
      } catch {}
    }
  };

  const handleSaveAll = async () => {
    const parsedAmount = Math.max(0.5, parseFloat(defaultAmount) || 9);
    const parsedBudget = monthlyBudget ? parseFloat(monthlyBudget) : undefined;

    await updateProfileSettings({
      defaultRefillAmount: parsedAmount,
      currencySymbol: currencySymbol.trim() || '৳',
      monthlyBudget: parsedBudget,
      motionEnabled,
      weeklyServiceEnabled: serviceEnabled,
      weeklyServiceDay: serviceDay,
      weeklyServiceTime: serviceTime,
      remindersCount,
      aiEnabled
    });

    setSavedStatus(true);
    showToast('Settings saved to cloud!', 'success');
    setTimeout(() => setSavedStatus(false), 2000);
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
        passwordSalt: saltHex,
        bottlePassword: newPassword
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

  // Reset password via Google re-authentication
  const handleResetPasswordWithGoogle = async () => {
    setPasswordChangeError('');
    setResettingWithGoogle(true);
    try {
      await signInWithGoogle();
      // Re-auth successful! Allow user to set fresh password
      const newPrompt = window.prompt('Set your new Zippo bottle protection password:');
      if (newPrompt && newPrompt.length >= 4) {
        const { hashHex, saltHex } = await hashPassword(newPrompt);
        await updateProfileSettings({
          passwordHash: hashHex,
          passwordSalt: saltHex,
          bottlePassword: newPrompt
        });
        resetFailedAttempts();
        showToast('Password successfully reset via Google verification!', 'success');
      } else if (newPrompt) {
        showToast('Password must be at least 4 characters.', 'error');
      }
    } catch (err: any) {
      setPasswordChangeError(err?.message || 'Google re-authentication failed');
    } finally {
      setResettingWithGoogle(false);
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
            onClick={() => setServiceEnabled(!serviceEnabled)}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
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

            {/* Notification Permission Status & Test Button */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300">Notification Permission</span>
                <span className={`font-bold capitalize ${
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
                  className="w-full py-1.5 px-3 rounded-lg text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-colors"
                >
                  Enable / Fix Device Notifications
                </button>
              )}

              <button
                type="button"
                onClick={handleSendTestNotification}
                className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-white transition-colors"
              >
                Send Test Notification
              </button>

              {testNotificationSent && (
                <p className="text-[11px] text-emerald-500 font-medium text-center">
                  ✓ Test reminder dispatched!
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 4. Gemini AI Settings */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Gemini AI Fuel Intelligence
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setAiEnabled(!aiEnabled)}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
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

        <div className="flex items-center justify-between text-xs py-1">
          <span className="text-slate-600 dark:text-slate-300">Today&apos;s AI Insights Usage</span>
          <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
            {aiEnabled ? 'Active (Ready)' : 'Disabled'}
          </span>
        </div>

        <div className="p-3 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/30 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
          <strong>Privacy Note:</strong> Prompts contain anonymized refill statistics and lighter maintenance data only. No personal identity is shared with Gemini.
        </div>
      </div>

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

        {!isChangingPassword ? (
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => setIsChangingPassword(true)}
              className="py-2.5 px-4 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center gap-2"
            >
              <Lock className="w-3.5 h-3.5 text-amber-500" />
              <span>Change Password</span>
            </button>

            <button
              type="button"
              disabled={resettingWithGoogle}
              onClick={handleResetPasswordWithGoogle}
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
    </div>
  );
}
