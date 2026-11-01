import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

/**
 * Universal Haptic feedback trigger for native Android & PWA Web.
 * Safe fallback to navigator.vibrate when in standard browser.
 */
export type HapticType = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection';

export async function triggerHaptic(type: HapticType = 'light'): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      switch (type) {
        case 'light':
        case 'selection':
          await Haptics.impact({ style: ImpactStyle.Light });
          break;
        case 'medium':
          await Haptics.impact({ style: ImpactStyle.Medium });
          break;
        case 'heavy':
          await Haptics.impact({ style: ImpactStyle.Heavy });
          break;
        case 'success':
          await Haptics.notification({ type: NotificationType.Success });
          break;
        case 'warning':
          await Haptics.notification({ type: NotificationType.Warning });
          break;
        case 'error':
          await Haptics.notification({ type: NotificationType.Error });
          break;
        default:
          await Haptics.impact({ style: ImpactStyle.Light });
      }
      return;
    }

    // Web browser fallback via navigator.vibrate
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      switch (type) {
        case 'light':
        case 'selection':
          navigator.vibrate(12);
          break;
        case 'medium':
          navigator.vibrate(25);
          break;
        case 'heavy':
          navigator.vibrate(40);
          break;
        case 'success':
          navigator.vibrate([15, 40, 20]);
          break;
        case 'warning':
        case 'error':
          navigator.vibrate([30, 40, 30]);
          break;
        default:
          navigator.vibrate(15);
      }
    }
  } catch {
    // Graceful silence on devices where vibration is disabled or not supported
  }
}
