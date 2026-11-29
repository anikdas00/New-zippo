import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, Info, X, RotateCcw } from 'lucide-react';

export interface ToastOptions {
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => Promise<void> | void;
  position?: 'top' | 'bottom';
}

interface Toast {
  id: string;
  message: string;
  type?: 'success' | 'error' | 'info';
  durationMs: number;
  actionLabel?: string;
  onAction?: () => Promise<void> | void;
  position: 'top' | 'bottom';
}

interface ToastContextType {
  showToast: (
    message: string,
    type?: 'success' | 'error' | 'info',
    options?: ToastOptions
  ) => void;
}

const ToastContext = createContext<ToastContextType>({
  showToast: () => {},
});

export function dispatchToast(
  message: string,
  type: 'success' | 'error' | 'info' = 'success',
  options?: ToastOptions
) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app:toast', { detail: { message, type, options } }));
  }
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const removeToast = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      message: string,
      type: 'success' | 'error' | 'info' = 'success',
      options?: ToastOptions
    ) => {
      const id = 'toast_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const durationMs = options?.durationMs ?? 3200;
      const position: 'top' | 'bottom' =
        options?.position ?? (options?.actionLabel ? 'bottom' : 'top');

      const nextToast: Toast = {
        id,
        message,
        type,
        durationMs,
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
        position
      };

      setToasts((prev) => {
        // Keep at most one active bottom snackbar so Undo stays crisp and uncluttered
        const filtered = position === 'bottom' ? prev.filter((t) => t.position !== 'bottom') : prev;
        return [...filtered, nextToast];
      });

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    []
  );

  useEffect(() => {
    const handleToastEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{
        message: string;
        type?: 'success' | 'error' | 'info';
        options?: ToastOptions;
      }>;
      if (customEvent.detail?.message) {
        showToast(
          customEvent.detail.message,
          customEvent.detail.type || 'success',
          customEvent.detail.options
        );
      }
    };
    window.addEventListener('app:toast', handleToastEvent);
    return () => {
      window.removeEventListener('app:toast', handleToastEvent);
      timersRef.current.forEach((timer) => clearTimeout(timer));
      timersRef.current.clear();
    };
  }, [showToast]);

  const handleActionClick = async (toast: Toast) => {
    if (!toast.onAction || busyActionId === toast.id) return;
    setBusyActionId(toast.id);
    try {
      await toast.onAction();
      removeToast(toast.id);
    } catch (err: any) {
      showToast(err?.message || 'Unable to undo action', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const topToasts = toasts.filter((t) => t.position === 'top');
  const bottomToasts = toasts.filter((t) => t.position === 'bottom');

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* Top floating notification pills */}
            {topToasts.length > 0 && (
              <div
                aria-live="polite"
                className="fixed safe-toast-top left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none w-full max-w-sm px-4"
              >
                {topToasts.map((toast) => (
                  <div
                    key={toast.id}
                    className={`pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-full text-xs font-bold shadow-xl border backdrop-blur-md transition-all animate-in fade-in slide-in-from-top-3 duration-200 ${
                      toast.type === 'error'
                        ? 'bg-rose-900/95 text-rose-100 border-rose-700/80'
                        : toast.type === 'info'
                        ? 'bg-slate-900/95 text-slate-100 border-slate-700/80'
                        : 'bg-emerald-950/95 text-emerald-100 border-emerald-600/80 dark:bg-emerald-900/95'
                    }`}
                  >
                    {toast.type === 'error' ? (
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    ) : toast.type === 'info' ? (
                      <Info className="w-4 h-4 text-sky-400 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    <span>{toast.message}</span>
                    <button
                      type="button"
                      onClick={() => removeToast(toast.id)}
                      aria-label="Dismiss notification"
                      className="ml-1 p-1 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Bottom Snackbar (used for 8-second Undo after logging refills) */}
            {bottomToasts.length > 0 && (
              <div
                aria-live="polite"
                role="status"
                className="fixed safe-pwa-bottom left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none w-full max-w-md px-4"
              >
                {bottomToasts.map((toast) => (
                  <div
                    key={toast.id}
                    className="pointer-events-auto w-full flex items-center justify-between gap-2 pl-4 pr-2 py-2 rounded-2xl shadow-2xl border backdrop-blur-md bg-slate-900/95 dark:bg-slate-100/95 text-slate-50 dark:text-slate-900 border-slate-700/80 dark:border-slate-300/80 animate-in fade-in slide-in-from-bottom-3 duration-200"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
                      <span className="text-xs font-bold truncate">{toast.message}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {toast.actionLabel && toast.onAction && (
                        <button
                          type="button"
                          disabled={busyActionId === toast.id}
                          onClick={() => handleActionClick(toast)}
                          className="min-h-[44px] px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-400 dark:text-amber-700 hover:bg-white/10 dark:hover:bg-slate-900/10 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{busyActionId === toast.id ? 'Undoing...' : toast.actionLabel}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeToast(toast.id)}
                        aria-label="Dismiss snackbar"
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 dark:text-slate-600 hover:text-white dark:hover:text-slate-900 transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>,
          document.body
        )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
