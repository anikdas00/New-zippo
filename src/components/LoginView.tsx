import React, { useState } from 'react';
import { Flame, AlertCircle, RefreshCw, Sparkles, ShieldCheck, Copy, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getLoginErrorHint } from '../utils/authErrorHints';

export function LoginView() {
  const { signInWithGoogle, authError, clearAuthError } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [copiedDetails, setCopiedDetails] = useState(false);

  const handleSignIn = async () => {
    setSigningIn(true);
    clearAuthError();
    try {
      await signInWithGoogle();
    } catch {
      // error is stored in authError
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-between px-6 safe-pt safe-pb max-w-md mx-auto relative overflow-hidden bg-gradient-to-b from-slate-50 via-white to-amber-50/20 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {/* Decorative ambient background glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 bg-gradient-to-tr from-amber-500/15 to-orange-500/20 rounded-full blur-3xl pointer-events-none" />

      {/* Top spacer */}
      <div className="w-full pt-2 text-center">
        <span className="text-[11px] font-bold tracking-widest text-amber-600 dark:text-amber-400 uppercase bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
          Precision Lighter Fuel Log
        </span>
      </div>

      {/* Center Hero & Logo */}
      <div className="flex flex-col items-center text-center space-y-6 z-10 my-auto py-6">
        <div className="relative">
          <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-amber-500 via-orange-500 to-red-600 flex items-center justify-center shadow-xl shadow-orange-500/30 ring-4 ring-amber-500/20">
            <Flame className="w-14 h-14 text-white fill-white drop-shadow-md animate-pulse" />
          </div>
          <div className="absolute -bottom-2 -right-2 bg-slate-900 text-amber-400 p-1.5 rounded-xl border border-slate-700 shadow-md">
            <Sparkles className="w-4 h-4" />
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Zippo Refill Tracker
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xs leading-relaxed">
            Monitor lighter fluid canisters, prevent dry wick burns, schedule weekly service, and sync seamlessly across devices.
          </p>
        </div>

        {/* Feature Highlights Pill */}
        <div className="flex flex-wrap justify-center gap-2 pt-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1 bg-white/80 dark:bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-800 shadow-2xs">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Offline Sync
          </span>
          <span className="flex items-center gap-1 bg-white/80 dark:bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-800 shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Gemini Insights
          </span>
          <span className="flex items-center gap-1 bg-white/80 dark:bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-800 shadow-2xs">
            ⛽ ML Tracking
          </span>
        </div>
      </div>

      {/* Bottom Action Area */}
      <div className="w-full space-y-4 z-10 pb-2">
        {/* Error Notification if login fails */}
        {authError && (() => {
          const { hint, rawCode } = getLoginErrorHint(authError.code, authError.message);
          return (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-left space-y-3 shadow-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="text-xs min-w-0 flex-1">
                  <p className="font-bold text-rose-800 dark:text-rose-300">
                    Sign-In Failed
                  </p>
                  <p className="text-rose-700 dark:text-rose-400 mt-0.5 leading-relaxed font-medium">
                    {hint}
                  </p>
                  <p className="font-mono text-[10px] text-rose-600/70 dark:text-rose-400/70 mt-1 truncate">
                    Code: {rawCode}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="flex-1 py-2 px-3 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const details = `Sign-in Error: ${hint}\nCode: ${rawCode}\nDetails: ${authError.message}\nTime: ${new Date().toISOString()}`;
                    try {
                      await navigator.clipboard.writeText(details);
                      setCopiedDetails(true);
                      setTimeout(() => setCopiedDetails(false), 2000);
                    } catch {}
                  }}
                  className="py-2 px-3 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedDetails ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy details</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })()}

        {/* Universal Google Sign In Button */}
        <button
          type="button"
          onClick={handleSignIn}
          disabled={signingIn}
          className="w-full py-4 px-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-bold text-base shadow-md hover:bg-slate-50 dark:hover:bg-slate-800/90 active:scale-98 transition-all flex items-center justify-center gap-3 disabled:opacity-50 cursor-pointer focus:outline-none focus:ring-4 focus:ring-amber-500/30"
        >
          {signingIn ? (
            <div className="w-5 h-5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              {/* Google G Logo SVG */}
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Sign in with Google</span>
            </>
          )}
        </button>

        <p className="text-[11px] text-center text-slate-400">
          Your personal data is isolated and encrypted in your Google account.
        </p>
      </div>
    </div>
  );
}
