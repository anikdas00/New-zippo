import React, { useEffect, useState } from 'react';
import { Lock, Fingerprint, Shield, Sparkles } from 'lucide-react';
import { useData } from '../context/DataContext';

export function AppLockScreen() {
  const { isAppLocked, unlockApp } = useData();
  const [errorMsg, setErrorMsg] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  useEffect(() => {
    if (isAppLocked) {
      // Trigger native biometric prompt automatically on display
      handleUnlock();
    }
  }, [isAppLocked]);

  if (!isAppLocked) return null;

  const handleUnlock = async () => {
    setErrorMsg('');
    setIsAuthenticating(true);
    try {
      const success = await unlockApp();
      if (!success) {
        setErrorMsg('Authentication canceled or unverified. Tap below to try again.');
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Authentication error.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 safe-pt safe-pb bg-slate-950 text-white animate-in fade-in duration-200">
      {/* Background Subtle Ambience */}
      <div className="absolute inset-0 bg-radial-gradient from-amber-500/10 via-slate-950 to-slate-950 pointer-events-none" />

      <div className="w-full max-w-xs text-center space-y-6 relative z-10">
        {/* Logo and Lock Emblem */}
        <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
          <div className="absolute inset-0 rounded-3xl bg-amber-500/15 border border-amber-500/30 blur-xs" />
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-amber-600 via-orange-500 to-amber-400 p-0.5 shadow-xl shadow-amber-500/25 flex items-center justify-center">
            <div className="w-full h-full rounded-[14px] bg-slate-950 flex items-center justify-center">
              <span className="text-3xl">🔥</span>
            </div>
          </div>
          <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shadow-md">
            <Lock className="w-4 h-4 stroke-[2.5]" />
          </div>
        </div>

        {/* Text Details */}
        <div className="space-y-1.5">
          <h2 className="text-xl font-extrabold text-white tracking-tight">
            Zippo Refill Tracker
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Locked with Android device biometrics &amp; screen lock
          </p>
        </div>

        {/* Action Button */}
        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={handleUnlock}
            disabled={isAuthenticating}
            className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 hover:from-amber-600 hover:to-orange-600 active:scale-95 text-white font-extrabold text-sm shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50"
          >
            <Fingerprint className="w-5 h-5" />
            <span>{isAuthenticating ? 'Verifying...' : 'Unlock with Biometrics / PIN'}</span>
          </button>

          {errorMsg && (
            <p className="text-xs text-amber-400 font-semibold text-center animate-in fade-in">
              {errorMsg}
            </p>
          )}
        </div>

        <div className="pt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
          <Shield className="w-3.5 h-3.5 text-amber-500/70" />
          <span>Biometric credential secured on-device</span>
        </div>
      </div>
    </div>
  );
}
