import { Capacitor } from '@capacitor/core';
import { LocalNotifications, PermissionStatus } from '@capacitor/local-notifications';
import { UserProfile } from '../types';

export const SERVICE_CHANNEL_ID = 'zippo-service';

let openServiceCallback: (() => void) | null = null;

export function registerNotificationNavigation(callback: () => void) {
  openServiceCallback = callback;
}

/**
 * Initialize the notification channel on Android.
 */
export async function initNotificationChannel(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await LocalNotifications.createChannel({
      id: SERVICE_CHANNEL_ID,
      name: 'Zippo service reminders',
      description: 'Weekly reminders for Zippo lighter maintenance, wick trimming, and flint checks',
      importance: 5, // High importance (shows heads-up notification and sound)
      visibility: 1, // Public on lockscreen
      vibration: true,
      lights: true,
      lightColor: '#f59e0b'
    });
  } catch (err) {
    console.warn('Failed to create notification channel:', err);
  }
}

/**
 * Check notification permissions across Web and native Android.
 */
export async function checkNotificationPermission(): Promise<{
  granted: boolean;
  status: string;
}> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res: PermissionStatus = await LocalNotifications.checkPermissions();
      return {
        granted: res.display === 'granted',
        status: res.display
      };
    } catch (err) {
      console.warn('Error checking Capacitor permissions:', err);
      return { granted: false, status: 'prompt' };
    }
  }

  // Fallback for browser
  if (typeof window !== 'undefined' && 'Notification' in window) {
    return {
      granted: Notification.permission === 'granted',
      status: Notification.permission
    };
  }

  return { granted: false, status: 'denied' };
}

/**
 * Request notification permissions across Web and native Android.
 */
export async function requestNotificationPermission(): Promise<{
  granted: boolean;
  status: string;
}> {
  if (Capacitor.isNativePlatform()) {
    try {
      await initNotificationChannel();
      const res: PermissionStatus = await LocalNotifications.requestPermissions();
      return {
        granted: res.display === 'granted',
        status: res.display
      };
    } catch (err) {
      console.warn('Error requesting Capacitor permissions:', err);
      return { granted: false, status: 'denied' };
    }
  }

  // Fallback for browser
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      const perm = await Notification.requestPermission();
      return {
        granted: perm === 'granted',
        status: perm
      };
    } catch (err) {
      return { granted: false, status: 'denied' };
    }
  }

  return { granted: false, status: 'denied' };
}

/**
 * Check Android 12+ exact alarm setting.
 */
export async function checkExactAlarmSetting(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true;

  try {
    const res = await LocalNotifications.checkExactNotificationSetting();
    return res.exact_alarm === 'granted';
  } catch (err) {
    // If not supported on older Android versions or Web, assume ok
    return true;
  }
}

/**
 * Open Android system settings to grant exact alarm permission.
 */
export async function changeExactAlarmSetting(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await LocalNotifications.changeExactNotificationSetting();
  } catch (err) {
    console.warn('Error changing exact notification setting:', err);
  }
}

/**
 * Helper to compute the target service Date for a given week offset.
 */
function getTargetServiceDate(dayOfWeek: number, timeStr: string, weekOffset: number): Date {
  const [hours, minutes] = (timeStr || '20:00').split(':').map((v) => parseInt(v, 10) || 0);
  const now = new Date();
  const currentDay = now.getDay();
  let daysUntil = (dayOfWeek - currentDay + 7) % 7;

  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntil, hours, minutes, 0, 0);

  // If daysUntil is 0 and the time has already passed today, push to next week
  if (daysUntil === 0 && target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 7);
  }

  if (weekOffset > 0) {
    target.setDate(target.getDate() + weekOffset * 7);
  }

  return target;
}

export const FOCUS_LIST = [
  'exterior polish',
  'chimney & hinge',
  'wick check',
  'flint & spring check',
  'insert & cotton check',
  'deep clean'
];

/**
 * Register Android action types for notification buttons (Done & Snooze).
 */
export async function registerServiceActionTypes(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: 'SERVICE',
          actions: [
            {
              id: 'Done',
              title: 'Done',
              foreground: true
            },
            {
              id: 'Snooze',
              title: 'Snooze',
              foreground: true
            }
          ]
        }
      ]
    });
  } catch (err) {
    console.warn('Failed to register notification action types:', err);
  }
}

/**
 * Schedule weekly service reminders for the next 8 weeks.
 * - Heads-up 1 day before at serviceTime: "🧽 Zippo service tomorrow. This week: <focus>"
 * - Service day at serviceTime: "🧽 Zippo service time. This week: <focus>"
 * - Evening follow-up at 6:00 PM (or 3h after serviceTime): "⏰ Zippo service is still pending"
 */
export async function scheduleWeeklyServiceReminders(
  profile: Partial<UserProfile> | null
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  const isEnabled = profile?.weeklyServiceEnabled ?? true;
  if (!isEnabled) {
    await cancelAllServiceReminders();
    return;
  }

  const { granted } = await checkNotificationPermission();
  if (!granted) return;

  await initNotificationChannel();
  await registerServiceActionTypes();

  const serviceDay = profile?.weeklyServiceDay ?? 6; // Default Saturday (6)
  const serviceTime = profile?.weeklyServiceTime ?? '10:00'; // Default 10:00 AM
  const remindersCount = profile?.remindersCount ?? 3; // Default 3

  // Clear existing pending service reminders first to avoid duplicates
  await cancelAllServiceReminders();

  const now = Date.now();
  const notificationsToSchedule: any[] = [];

  for (let week = 0; week < 8; week++) {
    const mainServiceDate = getTargetServiceDate(serviceDay, serviceTime, week);
    const serviceDateIso = mainServiceDate.toISOString().split('T')[0];
    const focus = FOCUS_LIST[week % FOCUS_LIST.length];

    // 1. Heads-up one day before at chosen time
    const headsUpDate = new Date(mainServiceDate.getTime() - 24 * 60 * 60 * 1000);
    if (headsUpDate.getTime() > now + 5000) {
      notificationsToSchedule.push({
        id: 1000 + week * 10 + 1,
        title: 'Zippo Service',
        body: `🧽 Zippo service tomorrow. This week: ${focus}`,
        schedule: { at: headsUpDate, allowWhileIdle: true },
        channelId: SERVICE_CHANNEL_ID,
        actionTypeId: 'SERVICE',
        extra: {
          type: 'weekly_service',
          weekIndex: week,
          focus,
          reminderType: 'heads_up',
          serviceDateIso
        }
      });
    }

    // 2. Service day at chosen time
    if (mainServiceDate.getTime() > now + 5000) {
      notificationsToSchedule.push({
        id: 1000 + week * 10 + 2,
        title: 'Zippo Service',
        body: `🧽 Zippo service time. This week: ${focus}`,
        schedule: { at: mainServiceDate, allowWhileIdle: true },
        channelId: SERVICE_CHANNEL_ID,
        actionTypeId: 'SERVICE',
        extra: {
          type: 'weekly_service',
          weekIndex: week,
          focus,
          reminderType: 'service_day',
          serviceDateIso
        }
      });
    }

    // 3. Evening follow-up (same evening at 6:00 PM or 3h after serviceTime if later)
    if (remindersCount === 3) {
      const [sh, sm] = serviceTime.split(':').map((v) => parseInt(v, 10) || 0);
      const serviceHoursFloat = sh + sm / 60;
      const threeHoursAfterFloat = serviceHoursFloat + 3;
      // 6:00 PM is 18.0
      const targetFollowUpHours = Math.max(18, Math.min(23, threeHoursAfterFloat));
      const followUpH = Math.floor(targetFollowUpHours);
      const followUpM = Math.round((targetFollowUpHours - followUpH) * 60);

      const followUpDate = new Date(mainServiceDate);
      followUpDate.setHours(followUpH, followUpM, 0, 0);

      if (followUpDate.getTime() > now + 5000) {
        notificationsToSchedule.push({
          id: 1000 + week * 10 + 3,
          title: 'Zippo Service',
          body: '⏰ Zippo service is still pending',
          schedule: { at: followUpDate, allowWhileIdle: true },
          channelId: SERVICE_CHANNEL_ID,
          actionTypeId: 'SERVICE',
          extra: {
            type: 'weekly_service',
            weekIndex: week,
            focus,
            reminderType: 'evening_followup',
            serviceDateIso
          }
        });
      }
    }
  }

  if (notificationsToSchedule.length > 0) {
    try {
      await LocalNotifications.schedule({
        notifications: notificationsToSchedule
      });
    } catch (err) {
      console.warn('Failed to schedule weekly service notifications:', err);
    }
  }
}

/**
 * Cancel all weekly service reminders.
 */
export async function cancelAllServiceReminders(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    const pending = await LocalNotifications.getPending();
    const serviceNotifs = pending.notifications.filter(
      (n) => (n.extra && n.extra.type === 'weekly_service') || (n.id >= 1000 && n.id <= 1100)
    );
    if (serviceNotifs.length > 0) {
      await LocalNotifications.cancel({
        notifications: serviceNotifs.map((n) => ({ id: n.id }))
      });
    }
  } catch (err) {
    console.warn('Error cancelling service reminders:', err);
  }
}

/**
 * When the user marks the task done or skips it, cancel only that week's remaining reminders.
 */
export async function cancelCurrentWeekServiceReminders(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    const pending = await LocalNotifications.getPending();
    if (!pending.notifications.length) return;

    const now = Date.now();
    // One week window: from 2 days ago to 5 days ahead
    const weekStart = now - 2 * 24 * 60 * 60 * 1000;
    const weekEnd = now + 5 * 24 * 60 * 60 * 1000;

    const thisWeekReminders = pending.notifications.filter((n) => {
      if (n.extra && n.extra.type === 'weekly_service') {
        if (n.extra.weekIndex === 0) return true;
        if (n.schedule && n.schedule.at) {
          const atTime = new Date(n.schedule.at).getTime();
          return atTime >= weekStart && atTime <= weekEnd;
        }
      }
      return n.id >= 1000 && n.id <= 1009;
    });

    if (thisWeekReminders.length > 0) {
      await LocalNotifications.cancel({
        notifications: thisWeekReminders.map((n) => ({ id: n.id }))
      });
    }
  } catch (err) {
    console.warn('Error cancelling current week reminders:', err);
  }
}

/**
 * Send a test notification a few seconds later.
 */
export async function sendTestNotification(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await initNotificationChannel();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 99999,
          title: '⛽ Zippo Refill Tracker',
          body: 'Test tune-up reminder: Time to inspect flint, wick, and fuel level!',
          schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true },
          channelId: SERVICE_CHANNEL_ID,
          extra: { type: 'test' }
        }
      ]
    });
    return;
  }

  // Web Browser fallback
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    setTimeout(() => {
      try {
        new Notification('⛽ Zippo Refill Tracker', {
          body: 'Test tune-up reminder: Time to inspect flint, wick, and fuel level!',
          icon: '/icon.svg'
        });
      } catch {}
    }, 1000);
  }
}

/**
 * Initialize listener for notification taps to open the Service & parts page.
 */
export function setupNotificationListeners(handlers?: {
  onDone?: () => void;
  onSnooze?: () => void;
  onOpen?: () => void;
}): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};

  registerServiceActionTypes().catch(() => {});

  let listenerPromise = LocalNotifications.addListener(
    'localNotificationActionPerformed',
    (action) => {
      const actionId = action.actionId;
      if (actionId === 'Done') {
        if (handlers?.onDone) {
          handlers.onDone();
        } else if (openServiceCallback) {
          openServiceCallback();
        }
      } else if (actionId === 'Snooze') {
        if (handlers?.onSnooze) {
          handlers.onSnooze();
        } else if (openServiceCallback) {
          openServiceCallback();
        }
      } else {
        if (handlers?.onOpen) {
          handlers.onOpen();
        } else if (openServiceCallback) {
          openServiceCallback();
        }
      }
    }
  );

  return () => {
    listenerPromise.then((handle) => handle.remove()).catch(() => {});
  };
}
