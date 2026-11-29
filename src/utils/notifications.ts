import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications, PermissionStatus } from '@capacitor/local-notifications';
import { UserProfile } from '../types';

export const SERVICE_CHANNEL_ID = 'zippo-service';

export interface ScheduledReminderPreview {
  id: number;
  title: string;
  body: string;
  triggerAtMillis: number;
  reminderType: 'heads_up' | 'service_day' | 'evening_followup' | 'snooze' | 'test' | string;
  focus?: string;
  weekKey?: string;
  taskId?: string;
  isExact?: boolean;
}

export interface PendingBackgroundReminderAction {
  type: 'done' | 'snooze';
  notificationId?: number;
  taskId?: string;
  weekKey?: string;
  focus?: string;
  title?: string;
  completedAtMillis?: number;
  snoozedUntilMillis?: number;
  timestamp?: number;
}

export interface ReminderScheduleState {
  exactAllowed: boolean;
  usedInexactFallback: boolean;
  scheduledCount: number;
  lastScheduledAt: string | null;
}

interface ZippoRemindersPluginInterface {
  scheduleWeekly(options: {
    allowExact: boolean;
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      triggerAtMillis: number;
      weekKey: string;
      taskId: string;
      focus: string;
      reminderType: string;
      serviceDateIso: string;
      isTest: boolean;
    }>;
  }): Promise<{ scheduledCount: number; usedInexactFallback: boolean; exactAllowed: boolean }>;
  scheduleTest(options: { allowExact: boolean; delayMs: number }): Promise<{
    exactAllowed: boolean;
    usedInexactFallback: boolean;
  }>;
  scheduleSnooze(options: {
    taskId: string;
    weekKey: string;
    focus: string;
    delayMs: number;
  }): Promise<void>;
  cancelAllWeekly(): Promise<void>;
  cancelWeek(options: { weekKey: string; taskId?: string }): Promise<void>;
  unmarkWeekDone(options: { weekKey: string; taskId?: string }): Promise<void>;
  getPending(): Promise<{ notifications: ScheduledReminderPreview[]; exactAllowed: boolean }>;
  drainPendingActions(): Promise<{ actions: PendingBackgroundReminderAction[] }>;
  consumeInitialOpenView(): Promise<{ view: string }>;
  addListener(
    eventName: 'reminderActionPerformed',
    listenerFunc: (action: PendingBackgroundReminderAction) => void
  ): Promise<{ remove: () => Promise<void> }>;
  addListener(
    eventName: 'reminderOpenView',
    listenerFunc: (payload: { view: string }) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

const ZippoReminders = Capacitor.isNativePlatform()
  ? registerPlugin<ZippoRemindersPluginInterface>('ZippoReminders')
  : null;

let openServiceCallback: (() => void) | null = null;

let reminderScheduleState: ReminderScheduleState = {
  exactAllowed: true,
  usedInexactFallback: false,
  scheduledCount: 0,
  lastScheduledAt: null
};

const stateListeners = new Set<(state: ReminderScheduleState) => void>();

function updateReminderScheduleState(partial: Partial<ReminderScheduleState>) {
  reminderScheduleState = { ...reminderScheduleState, ...partial };
  stateListeners.forEach((cb) => {
    try {
      cb(reminderScheduleState);
    } catch {}
  });
}

export function getReminderScheduleState(): ReminderScheduleState {
  return reminderScheduleState;
}

export function subscribeReminderScheduleState(
  listener: (state: ReminderScheduleState) => void
): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

export function registerNotificationNavigation(callback: () => void) {
  openServiceCallback = callback;
}

function getIsoWeekTaskId(d: Date): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `task_${date.getUTCFullYear()}_w${weekNo}`;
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
      importance: 5,
      visibility: 1,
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
 * Check Android 12+ exact alarm setting using plugin API.
 */
export async function checkExactAlarmSetting(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true;

  try {
    if (typeof LocalNotifications.checkExactNotificationSetting === 'function') {
      const res = await LocalNotifications.checkExactNotificationSetting();
      const allowed = res.exact_alarm === 'granted';
      updateReminderScheduleState({ exactAllowed: allowed });
      return allowed;
    }
    return true;
  } catch (err) {
    return true;
  }
}

/**
 * Open Android system settings to grant exact alarm permission.
 */
export async function changeExactAlarmSetting(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true;

  try {
    const res = await LocalNotifications.changeExactNotificationSetting();
    const allowed = res.exact_alarm === 'granted';
    updateReminderScheduleState({ exactAllowed: allowed });
    return allowed;
  } catch (err) {
    console.warn('Error changing exact notification setting:', err);
    return false;
  }
}

function getTargetServiceDate(dayOfWeek: number, timeStr: string, weekOffset: number): Date {
  const [hours, minutes] = (timeStr || '20:00').split(':').map((v) => parseInt(v, 10) || 0);
  const now = new Date();
  const currentDay = now.getDay();
  const daysUntil = (dayOfWeek - currentDay + 7) % 7;

  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntil,
    hours,
    minutes,
    0,
    0
  );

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

export async function registerServiceActionTypes(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: 'SERVICE',
          actions: [
            { id: 'Done', title: 'Done', foreground: true },
            { id: 'Snooze', title: 'Snooze', foreground: true }
          ]
        }
      ]
    });
  } catch (err) {
    console.warn('Failed to register notification action types:', err);
  }
}

async function cancelLegacyPluginReminders(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const legacy = (pending.notifications || []).filter(
      (n) =>
        (n.extra && n.extra.type === 'weekly_service') ||
        (n.id >= 1000 && n.id <= 1100) ||
        n.id === 99999
    );
    if (legacy.length > 0) {
      await LocalNotifications.cancel({
        notifications: legacy.map((n) => ({ id: n.id }))
      });
    }
  } catch {}
}

/**
 * Schedule weekly service reminders for the next 8 weeks.
 * Checks exact-alarm permission first and falls back cleanly to inexact scheduling if denied.
 */
export async function scheduleWeeklyServiceReminders(
  profile: Partial<UserProfile> | null
): Promise<ReminderScheduleState> {
  if (!Capacitor.isNativePlatform()) {
    return reminderScheduleState;
  }

  const isEnabled = profile?.weeklyServiceEnabled ?? true;
  if (!isEnabled) {
    await cancelAllServiceReminders();
    return reminderScheduleState;
  }

  const { granted } = await checkNotificationPermission();
  if (!granted) {
    return reminderScheduleState;
  }

  await initNotificationChannel();
  await cancelLegacyPluginReminders();

  // Check exact-alarm permission before scheduling
  const exactAllowed = await checkExactAlarmSetting();

  const serviceDay = profile?.weeklyServiceDay ?? 6;
  const serviceTime = profile?.weeklyServiceTime ?? '10:00';
  const remindersCount = profile?.remindersCount ?? 3;

  const now = Date.now();
  const notificationsToSchedule: Array<{
    id: number;
    title: string;
    body: string;
    triggerAtMillis: number;
    weekKey: string;
    taskId: string;
    focus: string;
    reminderType: string;
    serviceDateIso: string;
    isTest: boolean;
  }> = [];

  for (let week = 0; week < 8; week++) {
    const mainServiceDate = getTargetServiceDate(serviceDay, serviceTime, week);
    const serviceDateIso = mainServiceDate.toISOString().split('T')[0];
    const weekKey = getIsoWeekTaskId(mainServiceDate);
    const focus = FOCUS_LIST[week % FOCUS_LIST.length];

    // 1. Heads-up one day before at chosen time
    const headsUpDate = new Date(mainServiceDate.getTime() - 24 * 60 * 60 * 1000);
    if (headsUpDate.getTime() > now + 5000) {
      notificationsToSchedule.push({
        id: 1000 + week * 10 + 1,
        title: 'Zippo Service',
        body: `🧽 Zippo service tomorrow. This week: ${focus}`,
        triggerAtMillis: headsUpDate.getTime(),
        weekKey,
        taskId: weekKey,
        focus,
        reminderType: 'heads_up',
        serviceDateIso,
        isTest: false
      });
    }

    // 2. Service day at chosen time
    if (mainServiceDate.getTime() > now + 5000) {
      notificationsToSchedule.push({
        id: 1000 + week * 10 + 2,
        title: 'Zippo Service',
        body: `🧽 Zippo service time. This week: ${focus}`,
        triggerAtMillis: mainServiceDate.getTime(),
        weekKey,
        taskId: weekKey,
        focus,
        reminderType: 'service_day',
        serviceDateIso,
        isTest: false
      });
    }

    // 3. Evening follow-up (same evening at 6:00 PM or 3h after serviceTime if later)
    if (remindersCount === 3) {
      const [sh, sm] = serviceTime.split(':').map((v) => parseInt(v, 10) || 0);
      const serviceHoursFloat = sh + sm / 60;
      const targetFollowUpHours = Math.max(18, Math.min(23, serviceHoursFloat + 3));
      const followUpH = Math.floor(targetFollowUpHours);
      const followUpM = Math.round((targetFollowUpHours - followUpH) * 60);

      const followUpDate = new Date(mainServiceDate);
      followUpDate.setHours(followUpH, followUpM, 0, 0);

      if (followUpDate.getTime() > now + 5000) {
        notificationsToSchedule.push({
          id: 1000 + week * 10 + 3,
          title: 'Zippo Service',
          body: '⏰ Zippo service is still pending',
          triggerAtMillis: followUpDate.getTime(),
          weekKey,
          taskId: weekKey,
          focus,
          reminderType: 'evening_followup',
          serviceDateIso,
          isTest: false
        });
      }
    }
  }

  if (ZippoReminders) {
    try {
      const outcome = await ZippoReminders.scheduleWeekly({
        allowExact: exactAllowed,
        notifications: notificationsToSchedule
      });
      updateReminderScheduleState({
        exactAllowed: outcome.exactAllowed,
        usedInexactFallback: outcome.usedInexactFallback,
        scheduledCount: outcome.scheduledCount,
        lastScheduledAt: new Date().toISOString()
      });
      return reminderScheduleState;
    } catch (err) {
      console.warn('Failed to schedule via ZippoReminders plugin:', err);
    }
  }

  // Defensive LocalNotifications fallback if native bridge is absent
  try {
    await registerServiceActionTypes();
    await LocalNotifications.schedule({
      notifications: notificationsToSchedule.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        schedule: { at: new Date(n.triggerAtMillis), allowWhileIdle: true },
        isExactNotification: exactAllowed,
        channelId: SERVICE_CHANNEL_ID,
        actionTypeId: 'SERVICE',
        extra: {
          type: 'weekly_service',
          weekKey: n.weekKey,
          focus: n.focus,
          reminderType: n.reminderType,
          serviceDateIso: n.serviceDateIso
        }
      }))
    });
    updateReminderScheduleState({
      exactAllowed,
      usedInexactFallback: !exactAllowed,
      scheduledCount: notificationsToSchedule.length,
      lastScheduledAt: new Date().toISOString()
    });
  } catch (err) {
    console.warn('Fallback schedule failed:', err);
  }

  return reminderScheduleState;
}

/**
 * Cancel all weekly service reminders.
 */
export async function cancelAllServiceReminders(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  if (ZippoReminders) {
    try {
      await ZippoReminders.cancelAllWeekly();
    } catch (err) {
      console.warn('Error cancelling native reminders:', err);
    }
  }
  await cancelLegacyPluginReminders();
  updateReminderScheduleState({ scheduledCount: 0 });
}

/**
 * Mark a week done/skipped and cancel only that week's remaining reminders.
 */
export async function cancelCurrentWeekServiceReminders(weekKey?: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const resolvedWeekKey = weekKey || getIsoWeekTaskId(new Date());

  if (ZippoReminders) {
    try {
      await ZippoReminders.cancelWeek({ weekKey: resolvedWeekKey, taskId: resolvedWeekKey });
    } catch (err) {
      console.warn('Error cancelling native week reminders:', err);
    }
  }

  try {
    const pending = await LocalNotifications.getPending();
    if (!pending.notifications.length) return;

    const now = Date.now();
    const weekStart = now - 2 * 24 * 60 * 60 * 1000;
    const weekEnd = now + 5 * 24 * 60 * 60 * 1000;

    const thisWeekReminders = pending.notifications.filter((n) => {
      if (n.extra && n.extra.type === 'weekly_service') {
        if (n.extra.weekKey === resolvedWeekKey || n.extra.weekIndex === 0) return true;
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
  } catch {}
}

export async function scheduleNativeSnooze(options: {
  taskId: string;
  focus?: string;
  delayMs?: number;
}): Promise<void> {
  if (!Capacitor.isNativePlatform() || !ZippoReminders) return;
  const { granted } = await checkNotificationPermission();
  if (!granted) return;
  try {
    await ZippoReminders.scheduleSnooze({
      taskId: options.taskId,
      weekKey: options.taskId,
      focus: options.focus || '',
      delayMs: options.delayMs ?? 3 * 3600 * 1000
    });
  } catch (err) {
    console.warn('Error scheduling native snooze reminder:', err);
  }
}

export async function getScheduledReminders(): Promise<ScheduledReminderPreview[]> {
  if (!Capacitor.isNativePlatform()) return [];

  if (ZippoReminders) {
    try {
      const res = await ZippoReminders.getPending();
      return (res.notifications || [])
        .filter((n) => n.triggerAtMillis > Date.now())
        .sort((a, b) => a.triggerAtMillis - b.triggerAtMillis);
    } catch (err) {
      console.warn('Failed reading native pending reminders:', err);
    }
  }

  try {
    const pending = await LocalNotifications.getPending();
    return (pending.notifications || [])
      .filter((n) => n.schedule?.at && new Date(n.schedule.at).getTime() > Date.now())
      .map((n) => ({
        id: n.id,
        title: n.title || 'Zippo Service',
        body: n.body || '',
        triggerAtMillis: new Date(n.schedule!.at!).getTime(),
        reminderType: n.extra?.reminderType || 'weekly_service',
        focus: n.extra?.focus,
        weekKey: n.extra?.weekKey
      }))
      .sort((a, b) => a.triggerAtMillis - b.triggerAtMillis);
  } catch {
    return [];
  }
}

export async function getNextScheduledReminders(limit = 3): Promise<ScheduledReminderPreview[]> {
  const all = await getScheduledReminders();
  return all.slice(0, limit);
}

export async function drainPendingBackgroundReminderActions(): Promise<
  PendingBackgroundReminderAction[]
> {
  if (!Capacitor.isNativePlatform() || !ZippoReminders) return [];
  try {
    const res = await ZippoReminders.drainPendingActions();
    return Array.isArray(res.actions) ? res.actions : [];
  } catch {
    return [];
  }
}

export async function consumeInitialNotificationOpenView(): Promise<string> {
  if (!Capacitor.isNativePlatform() || !ZippoReminders) return '';
  try {
    const res = await ZippoReminders.consumeInitialOpenView();
    return res.view || '';
  } catch {
    return '';
  }
}

/**
 * Send a test notification a few seconds later (respecting exact-alarm check & inexact fallback).
 */
export async function sendTestNotification(): Promise<{
  exactAllowed: boolean;
  usedInexactFallback: boolean;
}> {
  if (Capacitor.isNativePlatform()) {
    await initNotificationChannel();
    const exactAllowed = await checkExactAlarmSetting();

    if (ZippoReminders) {
      try {
        const res = await ZippoReminders.scheduleTest({
          allowExact: exactAllowed,
          delayMs: 3000
        });
        return {
          exactAllowed: res.exactAllowed,
          usedInexactFallback: res.usedInexactFallback
        };
      } catch (err) {
        console.warn('Native scheduleTest failed, falling back:', err);
      }
    }

    await LocalNotifications.schedule({
      notifications: [
        {
          id: 99999,
          title: '⛽ Zippo Refill Tracker',
          body: 'Test tune-up reminder: Time to inspect flint, wick, and fuel level!',
          schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true },
          isExactNotification: exactAllowed,
          channelId: SERVICE_CHANNEL_ID,
          extra: { type: 'test' }
        }
      ]
    });
    return { exactAllowed, usedInexactFallback: !exactAllowed };
  }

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
  return { exactAllowed: true, usedInexactFallback: false };
}

/**
 * Initialize listeners for both foreground and background-queued notification interactions.
 */
export function setupNotificationListeners(handlers?: {
  onDone?: (action?: PendingBackgroundReminderAction) => void;
  onSnooze?: (action?: PendingBackgroundReminderAction) => void;
  onOpen?: () => void;
}): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};

  registerServiceActionTypes().catch(() => {});

  const cleanups: Array<() => void> = [];

  if (ZippoReminders) {
    const actionSub = ZippoReminders.addListener('reminderActionPerformed', (action) => {
      if (action.type === 'done') {
        handlers?.onDone?.(action);
      } else if (action.type === 'snooze') {
        handlers?.onSnooze?.(action);
      }
    });
    cleanups.push(() => {
      actionSub.then((h) => h.remove()).catch(() => {});
    });

    const openSub = ZippoReminders.addListener('reminderOpenView', (payload) => {
      if (payload?.view === 'service') {
        if (handlers?.onOpen) handlers.onOpen();
        else openServiceCallback?.();
      }
    });
    cleanups.push(() => {
      openSub.then((h) => h.remove()).catch(() => {});
    });
  }

  const legacySub = LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
    const actionId = action.actionId;
    if (actionId === 'Done') {
      if (handlers?.onDone) {
        handlers.onDone({
          type: 'done',
          notificationId: action.notification?.id,
          weekKey: action.notification?.extra?.weekKey,
          focus: action.notification?.extra?.focus
        });
      } else {
        openServiceCallback?.();
      }
    } else if (actionId === 'Snooze') {
      if (handlers?.onSnooze) {
        handlers.onSnooze({
          type: 'snooze',
          notificationId: action.notification?.id,
          weekKey: action.notification?.extra?.weekKey,
          focus: action.notification?.extra?.focus,
          snoozedUntilMillis: Date.now() + 3 * 3600 * 1000
        });
      } else {
        openServiceCallback?.();
      }
    } else {
      if (handlers?.onOpen) {
        handlers.onOpen();
      } else {
        openServiceCallback?.();
      }
    }
  });
  cleanups.push(() => {
    legacySub.then((h) => h.remove()).catch(() => {});
  });

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
