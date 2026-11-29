import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

let logRefillTrigger: (() => void) | null = null;
let pendingLogRefillOpen = false;

export function registerLogRefillTrigger(callback: () => void) {
  logRefillTrigger = callback;
  if (pendingLogRefillOpen) {
    pendingLogRefillOpen = false;
    callback();
  }
}

/**
 * Validates whether a URL targets the Log Refill dialog.
 * Strictly ignores all query/hash parameters so deep links can NEVER pass
 * refill amounts or auto-save flags — opening the dialog only.
 */
export function isLogRefillDeepLink(rawUrl?: string | null): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed, 'https://zippo.local');
    if (parsed.protocol === 'zippo:') {
      return (
        parsed.hostname.toLowerCase() === 'log-refill' ||
        parsed.pathname.replace(/^\/+|\/+$/g, '').toLowerCase() === 'log-refill'
      );
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    const actionParam = (parsed.searchParams.get('action') || '').toLowerCase();
    return cleanPath === '/log-refill' || actionParam === 'log-refill';
  } catch {
    return trimmed.toLowerCase().startsWith('zippo://log-refill');
  }
}

function triggerOpenLogRefillDialogOnly() {
  if (logRefillTrigger) {
    logRefillTrigger();
  } else {
    pendingLogRefillOpen = true;
  }
}

export function initDeepLinkListener(): () => void {
  const cleanups: Array<() => void> = [];

  // 1. Native Capacitor deep links (zippo://log-refill) — warm & cold launches
  if (Capacitor.isNativePlatform()) {
    try {
      App.getLaunchUrl()
        .then((launch) => {
          if (launch?.url && isLogRefillDeepLink(launch.url)) {
            triggerOpenLogRefillDialogOnly();
          }
        })
        .catch(() => {});

      const listenerPromise = App.addListener('appUrlOpen', (event) => {
        if (event?.url && isLogRefillDeepLink(event.url)) {
          triggerOpenLogRefillDialogOnly();
        }
      });

      cleanups.push(() => {
        listenerPromise.then((h) => h.remove()).catch(() => {});
      });
    } catch (err) {
      console.warn('Deep link listener error:', err);
    }
  }

  // 2. Web URL check (/log-refill or ?action=log-refill)
  if (typeof window !== 'undefined' && isLogRefillDeepLink(window.location.href)) {
    const timer = setTimeout(() => {
      triggerOpenLogRefillDialogOnly();
      try {
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.delete('action');
        if (currentUrl.pathname.toLowerCase() === '/log-refill') {
          currentUrl.pathname = '/';
        }
        window.history.replaceState({}, '', currentUrl.pathname + currentUrl.search + currentUrl.hash);
      } catch {}
    }, 250);
    cleanups.push(() => clearTimeout(timer));
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
