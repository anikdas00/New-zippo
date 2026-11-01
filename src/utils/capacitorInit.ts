import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

/**
 * Initialize native Capacitor platform features when running on Android.
 */
export async function initCapacitorPlatform(isDark: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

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
