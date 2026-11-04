import { Capacitor } from '@capacitor/core';
import { NativeBiometric } from '@capgo/capacitor-native-biometric';
import { App } from '@capacitor/app';

let lastBackgroundTimestamp: number | null = null;
let lockCallback: (() => void) | null = null;

export function registerAppLockListener(onLockNeeded: () => void) {
  lockCallback = onLockNeeded;
}

/**
 * Initializes app background timer listener.
 * Locks the app if it has been in the background for >= 1 minute (60,000 ms).
 */
export function initAppLockBackgroundWatcher(isAppLockEnabled: boolean) {
  if (!Capacitor.isNativePlatform()) return;

  try {
    App.addListener('appStateChange', (state) => {
      if (!isAppLockEnabled) return;

      if (!state.isActive) {
        lastBackgroundTimestamp = Date.now();
      } else {
        if (lastBackgroundTimestamp) {
          const elapsed = Date.now() - lastBackgroundTimestamp;
          if (elapsed >= 60000) {
            // Over 1 minute in background -> Trigger lock
            if (lockCallback) {
              lockCallback();
            }
          }
        }
        lastBackgroundTimestamp = null;
      }
    });
  } catch (err) {
    console.warn('App lock state change listener error:', err);
  }
}

/**
 * Checks if biometrics or device credentials are supported on native device.
 */
export async function isBiometricsAvailable(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;

  try {
    const result = await NativeBiometric.isAvailable();
    return Boolean(result?.isAvailable);
  } catch (err) {
    console.warn('Biometrics check error:', err);
    return false;
  }
}

/**
 * Authenticates user via fingerprint, face, or device PIN/pattern fallback.
 * Returns true if authenticated, false otherwise.
 */
export async function authenticateWithBiometrics(reason = 'Unlock Zippo Refill Tracker'): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true;

  try {
    const available = await isBiometricsAvailable();
    if (!available) {
      // If biometrics hardware is not present or enrolled, do not lock out
      return true;
    }

    await NativeBiometric.verifyIdentity({
      reason,
      title: 'App Lock',
      subtitle: 'Unlock with fingerprint, face, or device screen lock',
      negativeButtonText: 'Cancel',
      useFallback: true
    });

    return true;
  } catch (err: any) {
    console.warn('Biometric authentication failed or canceled:', err);
    return false;
  }
}
