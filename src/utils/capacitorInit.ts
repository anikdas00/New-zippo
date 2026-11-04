import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

/**
 * Initialize native Capacitor platform features when running on Android.
 * - Hides splash screen
 * - Updates status bar styling
 * - Unregisters service workers & wipes caches so WebView never breaks app updates
 */
export async function initCapacitorPlatform(isDark: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  // Requirement: Do not register sw.js when Capacitor.isNativePlatform() is true.
  // Unregister any existing service worker and clear its caches there.
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const registration of registrations) {
        registration.unregister().catch(() => {});
      }
    }).catch(() => {});
  }

  if (typeof window !== 'undefined' && 'caches' in window) {
    caches.keys().then((names) => {
      for (const name of names) {
        caches.delete(name).catch(() => {});
      }
    }).catch(() => {});
  }

  try {
    // Hide splash screen after boot
    await SplashScreen.hide({ fadeOutDuration: 300 });
  } catch {
    // Ignore if not supported
  }

  try {
    // Update StatusBar style to match dark / light theme
    await StatusBar.setStyle({
      style: isDark ? Style.Dark : Style.Light
    });

    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({
        color: isDark ? '#090d16' : '#ffffff'
      });
    }
  } catch {
    // Ignore if not supported
  }
}
