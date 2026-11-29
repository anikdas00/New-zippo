import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Lock, AlertTriangle, ShieldCheck, Check, Clock } from 'lucide-react';
import { verifyPassword, checkLockout, recordFailedAttempt, resetFailedAttempts } from '../utils/crypto';
import { useToast } from '../context/ToastContext';
import { useData } from '../context/DataContext';

interface TypedVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  actionType: 'add' | 'delete';
  summaryLine: string; // "Add refill: 9 ML on 18 Oct 2026, 9:30 PM"
  toastMessage?: string; // "Refill added" / "Refill deleted"
  requirePassword?: boolean;
  expectedWord?: string; // defaults to 'add' or 'delete'
  confirmLabel?: string;
  children?: React.ReactNode;
  isLoading?: boolean;
  suppressSuccessToast?: boolean;
}

export function TypedVerificationModal({
  isOpen,
  onClose,
  onConfirm,
  actionType,
  summaryLine,
  toastMessage,
  requirePassword = false,
  expectedWord = actionType,
  confirmLabel,
  children,
  isLoading = false,
  suppressSuccessToast = false,
}: TypedVerificationModalProps) {
  const { profile } = useData();
  const { showToast } = useToast();

  const [typedInput, setTypedInput] = useState('');
  const [enteredPassword, setEnteredPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [lockoutSec, setLockoutSec] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const cleanExpected = expectedWord.trim().toLowerCase();
  const isWordValid = typedInput.trim().toLowerCase() === cleanExpected;
  const isLocked = lockoutSec > 0;
  const isPasswordProvided = !requirePassword || enteredPassword.length > 0;
  const canConfirm = isWordValid && isPasswordProvided && !isLocked && !submitting && !isLoading;

  // Lockout countdown timer
  useEffect(() => {
    if (lockoutSec <= 0) return;
    const interval = setInterval(() => {
      setLockoutSec((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutSec]);

  // Check lockout and reset on open
  useEffect(() => {
    if (isOpen) {
      setTypedInput('');
      setEnteredPassword('');
      setPasswordError('');
      setSubmitting(false);

      const status = checkLockout();
      if (status.locked) {
        setLockoutSec(status.secondsRemaining);
      } else {
        setLockoutSec(0);
      }

      // Close on Escape
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleKeyDown);

      // Autofocus target input after small delay
      const timer = setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
        }
      }, 180);

      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        clearTimeout(timer);
      };
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canConfirm) return;

    // Password verification if required
    if (requirePassword) {
      const lockCheck = checkLockout();
      if (lockCheck.locked) {
        setLockoutSec(lockCheck.secondsRemaining);
        setPasswordError(`Too many attempts. Please wait ${lockCheck.secondsRemaining} seconds.`);
        return;
      }

      const storedHash = profile?.passwordHash;
      const storedSalt = profile?.passwordSalt;

      let isValid = false;
      if (storedHash && storedSalt) {
        isValid = await verifyPassword(enteredPassword, storedHash, storedSalt);
      } else if (profile?.bottlePassword) {
        // Fallback for legacy plain password if any
        isValid = enteredPassword === profile.bottlePassword;
      } else {
        // No password set yet
        isValid = true;
      }

      if (!isValid) {
        const attempt = recordFailedAttempt();
        if (attempt.locked) {
          setLockoutSec(attempt.secondsRemaining);
          setPasswordError('Wrong password. Too many attempts, please wait 1 minute.');
        } else {
          setPasswordError(`Wrong password (${attempt.attemptsLeft} attempts remaining)`);
        }
        return;
      } else {
        resetFailedAttempts();
      }
    }

    setSubmitting(true);
    try {
      await onConfirm();
      if (!suppressSuccessToast) {
        const defaultToast = actionType === 'delete' ? 'Refill deleted' : 'Refill added';
        showToast(toastMessage || defaultToast, 'success');
      }
      onClose();
    } catch (err: any) {
      console.error('Confirmation action error:', err);
      setPasswordError(err?.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const isDelete = actionType === 'delete';
  const modalTitle = isDelete ? 'Confirm delete' : 'Confirm add';

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:px-4 safe-pt safe-pb bg-black/65 backdrop-blur-xs transition-opacity animate-in fade-in duration-200">
      {/* Tap overlay to close */}
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      {/* Modal Dialog: Material 3 Bottom sheet on phones, centered dialog on larger screens */}
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-sm:fixed max-sm:bottom-0 max-sm:inset-x-0 max-sm:rounded-t-[28px] safe-sheet-max-h sm:max-w-md sm:rounded-[28px] sm:max-h-[85vh] bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border-t sm:border border-[var(--md-sys-color-outline-variant)]/30 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-5 sm:zoom-in-95 duration-200"
      >
        {/* Sticky Header */}
        <div className="sticky top-0 z-20 bg-[var(--md-sys-color-surface-container-high)]/95 backdrop-blur-md px-5 py-4 border-b border-[var(--md-sys-color-outline-variant)]/20 flex items-start justify-between">
          <div className="flex items-center gap-3 min-w-0 pr-2">
            <div
              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                isDelete
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
              }`}
            >
              {isDelete ? <AlertTriangle className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base leading-tight">
                {modalTitle}
              </h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 truncate leading-snug">
                {summaryLine}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-highest)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Injected custom form inputs (ML, bottle details, date, etc.) */}
          {children}

          {/* Password Field if required */}
          {requirePassword && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-500" />
                  Security Password
                </label>
                {isLocked && (
                  <span className="text-[11px] font-mono text-rose-500 font-bold flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Wait {lockoutSec}s
                  </span>
                )}
              </div>
              <input
                type="password"
                disabled={isLocked}
                value={enteredPassword}
                onChange={(e) => {
                  setEnteredPassword(e.target.value);
                  setPasswordError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canConfirm) {
                    handleSubmit();
                  }
                }}
                placeholder="Enter your security password"
                className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-50"
                style={{ fontSize: '16px' }}
              />
              {passwordError && (
                <p className="text-[11px] text-rose-500 font-semibold">{passwordError}</p>
              )}
            </div>
          )}

          {/* Typed Verification Input Guard */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Type &ldquo;<span className="text-amber-600 dark:text-amber-400 font-bold">{cleanExpected}</span>&rdquo; to confirm
              </label>
              <span className="text-[11px] text-slate-400 font-mono">
                {isWordValid ? 'Matched' : 'Required'}
              </span>
            </div>

            <div className="relative">
              <input
                ref={inputRef}
                type="text"
                autoFocus
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canConfirm) {
                    handleSubmit();
                  }
                }}
                placeholder={`Type "${cleanExpected}" to confirm`}
                className={`w-full px-4 py-3 text-base sm:text-sm font-mono rounded-xl border transition-all ${
                  isWordValid
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-950/20 text-slate-900 dark:text-slate-100 font-bold'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500'
                }`}
                style={{ fontSize: '16px' }}
              />
              {isWordValid && (
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-emerald-500">
                  <Check className="w-5 h-5 stroke-[2.5]" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Keyboard-Safe Footer */}
        {/* Sticky Footer */}
        <div className="sticky bottom-0 z-20 bg-[var(--md-sys-color-surface-container-high)]/95 backdrop-blur-md px-5 pt-3.5 safe-pb border-t border-[var(--md-sys-color-outline-variant)]/20 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-5 text-xs font-semibold rounded-full border border-[var(--md-sys-color-outline)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-highest)] active:scale-95 transition-all cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => handleSubmit()}
            className={`flex-1 py-2.5 px-5 text-xs font-bold rounded-full transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer ${
              !canConfirm
                ? 'bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)]/40 cursor-not-allowed shadow-none'
                : isDelete
                ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/30 active:scale-98'
                : 'bg-[var(--md-sys-color-primary)] hover:brightness-105 active:scale-98 text-[var(--md-sys-color-on-primary)] shadow-sm'
            }`}
          >
            {submitting || isLoading ? (
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              confirmLabel || (isDelete ? 'Delete' : 'Add')
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
