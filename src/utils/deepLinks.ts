import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

let logRefillTrigger: (() => void) | null = null;

export function registerLogRefillTrigger(callback: () => void) {
  logRefillTrigger = callback;
}

export function initDeepLinkListener() {
  // 1. Native Capacitor deep links (zippo://log-refill)
  if (Capacitor.isNativePlatform()) {
    try {
      App.addListener('appUrlOpen', (event) => {
        if (event.url && (event.url.includes('log-refill') || event.url.includes('zippo://log-refill'))) {
          if (logRefillTrigger) {
            logRefillTrigger();
          }
        }
      });
    } catch (err) {
      console.warn('Deep link listener error:', err);
    }
  }

  // 2. Web URL check (/log-refill or ?action=log-refill)
  if (typeof window !== 'undefined') {
    const isLogRefillRoute =
      window.location.pathname === '/log-refill' ||
      window.location.search.includes('action=log-refill');

    if (isLogRefillRoute) {
      setTimeout(() => {
        if (logRefillTrigger) {
          logRefillTrigger();
        }
      }, 350);
    }
  }
}
