import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  Calendar,
  type CalendarEvent,
  type DeviceCalendar,
  type CalendarPermissionStatus
} from '@capacitor/calendar';
import { saveAndShareFile } from '../lib/exportFile';
import { FOCUS_LIST } from './notifications';
import type {
  FuelBottle,
  Lighter,
  RefillRecord,
  UserProfile,
  WeeklyTask,
  ZippoPart
} from '../types';

export const CALENDAR_MARKER = '[Zippo Refill Tracker]';

interface AppSettingsPluginInterface {
  open(): Promise<void>;
}

const AppSettings = registerPlugin<AppSettingsPluginInterface>('AppSettings');

export interface TrackedCalendarEvent {
  key: string;
  eventId: string;
  title: string;
  startDate: number;
  endDate: number;
  isAllDay: boolean;
  dateKey: string;
  calendarId: string;
  calendarName?: string;
  alertsEnabled?: boolean;
}

export interface DeviceCalendarState {
  connected: boolean;
  calendarId: string;
  calendarName: string;
  eventMap: Record<string, TrackedCalendarEvent>;
  lastSyncedAt: string | null;
  lastSyncCount: number;
  lastError: string | null;
  lastAutoSyncAt: number;
}

export interface DesiredCalendarEvent {
  key: string;
  kind: 'weekly' | 'bottle' | 'part' | 'refill';
  title: string;
  notes: string;
  startDate: number;
  endDate: number;
  isAllDay: boolean;
  dateKey: string;
  localYear: number;
  localMonth: number;
  localDay: number;
  localHour: number;
  localMinute: number;
  recurWeekly?: boolean;
}

export interface CalendarSyncInput {
  uid?: string | null;
  profile: UserProfile | null;
  activeBottle: FuelBottle | null;
  bottles: FuelBottle[];
  refills: RefillRecord[];
  parts: ZippoPart[];
  activeLighter: Lighter | null;
  weeklyTasks: WeeklyTask[];
  currentWeeklyTask: WeeklyTask | null;
}

const PART_LABELS: Record<'flint' | 'wick' | 'cotton' | 'felt', string> = {
  flint: 'flint',
  wick: 'wick',
  cotton: 'cotton',
  felt: 'felt pad'
};

const DEFAULT_DEVICE_STATE: DeviceCalendarState = {
  connected: false,
  calendarId: '',
  calendarName: '',
  eventMap: {},
  lastSyncedAt: null,
  lastSyncCount: 0,
  lastError: null,
  lastAutoSyncAt: 0
};

function getStorageKey(uid?: string | null): string {
  return `zippo_gcal_device_state_${uid || 'default'}`;
}

export function getDeviceCalendarState(uid?: string | null): DeviceCalendarState {
  if (typeof window === 'undefined') return { ...DEFAULT_DEVICE_STATE, eventMap: {} };
  try {
    const raw = localStorage.getItem(getStorageKey(uid));
    if (!raw) return { ...DEFAULT_DEVICE_STATE, eventMap: {} };
    const parsed = JSON.parse(raw);
    return {
      connected: Boolean(parsed.connected),
      calendarId: typeof parsed.calendarId === 'string' ? parsed.calendarId : '',
      calendarName: typeof parsed.calendarName === 'string' ? parsed.calendarName : '',
      eventMap: parsed.eventMap && typeof parsed.eventMap === 'object' ? parsed.eventMap : {},
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      lastSyncCount:
        typeof parsed.lastSyncCount === 'number'
          ? parsed.lastSyncCount
          : parsed.eventMap
            ? Object.keys(parsed.eventMap).length
            : 0,
      lastError: typeof parsed.lastError === 'string' ? parsed.lastError : null,
      lastAutoSyncAt: typeof parsed.lastAutoSyncAt === 'number' ? parsed.lastAutoSyncAt : 0
    };
  } catch {
    return { ...DEFAULT_DEVICE_STATE, eventMap: {} };
  }
}

const listeners = new Set<() => void>();

export function subscribeCalendarState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyStateListeners() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  });
}

export type CalendarMappingPersister = (
  uid: string,
  state: DeviceCalendarState
) => Promise<void> | void;

let cloudMappingPersister: CalendarMappingPersister | null = null;
let suppressCloudPersist = false;

export function registerCalendarMappingPersister(
  persister: CalendarMappingPersister | null
): void {
  cloudMappingPersister = persister;
}

export function serializeEventMappingsForCloud(
  eventMap: Record<string, TrackedCalendarEvent>
): TrackedCalendarEvent[] {
  return Object.values(eventMap || {})
    .filter((entry) => entry && typeof entry.key === 'string' && typeof entry.eventId === 'string')
    .sort((a, b) => (b.startDate || 0) - (a.startDate || 0))
    .slice(0, 300);
}

export function hydrateDeviceCalendarStateFromCloud(
  uid: string | null | undefined,
  cloudData?: {
    deviceConnected?: boolean;
    deviceCalendarId?: string;
    deviceCalendarName?: string;
    eventMappings?: TrackedCalendarEvent[];
  } | null
): DeviceCalendarState {
  const local = getDeviceCalendarState(uid);
  if (!uid || !cloudData) return local;

  const cloudMap: Record<string, TrackedCalendarEvent> = {};
  for (const item of cloudData.eventMappings || []) {
    if (item && typeof item.key === 'string' && typeof item.eventId === 'string') {
      cloudMap[item.key] = item;
    }
  }

  const hasLocalEntries = Object.keys(local.eventMap || {}).length > 0;
  const hasCloudEntries = Object.keys(cloudMap).length > 0;

  // Restore missing keys / calendar selection if app data was cleared locally
  const mergedMap = hasCloudEntries ? { ...cloudMap, ...local.eventMap } : local.eventMap;
  const mergedCalendarId = local.calendarId || cloudData.deviceCalendarId || '';
  const mergedCalendarName = local.calendarName || cloudData.deviceCalendarName || '';
  const mergedConnected = local.calendarId
    ? local.connected
    : Boolean(cloudData.deviceConnected && mergedCalendarId);

  const changed =
    mergedCalendarId !== local.calendarId ||
    mergedCalendarName !== local.calendarName ||
    mergedConnected !== local.connected ||
    (!hasLocalEntries && hasCloudEntries) ||
    Object.keys(mergedMap).length !== Object.keys(local.eventMap || {}).length;

  if (!changed) return local;

  const nextState: DeviceCalendarState = {
    ...local,
    connected: mergedConnected,
    calendarId: mergedCalendarId,
    calendarName: mergedCalendarName,
    eventMap: mergedMap,
    lastSyncCount: Object.keys(mergedMap).length
  };

  suppressCloudPersist = true;
  try {
    return saveDeviceCalendarState(uid, nextState);
  } finally {
    suppressCloudPersist = false;
  }
}

export function saveDeviceCalendarState(
  uid: string | null | undefined,
  state: DeviceCalendarState
): DeviceCalendarState {
  const normalized: DeviceCalendarState = {
    ...state,
    lastSyncCount: Object.keys(state.eventMap || {}).length
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(getStorageKey(uid), JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors
    }
  }
  notifyStateListeners();
  if (uid && cloudMappingPersister && !suppressCloudPersist) {
    try {
      void Promise.resolve(cloudMappingPersister(uid, normalized)).catch(() => {});
    } catch {
      // Never block caller on background persistence error
    }
  }
  return normalized;
}

export function setCalendarLastError(uid: string | null | undefined, message: string | null): void {
  const current = getDeviceCalendarState(uid);
  suppressCloudPersist = true;
  try {
    saveDeviceCalendarState(uid, { ...current, lastError: message });
  } finally {
    suppressCloudPersist = false;
  }
}

export function getCalendarToggleDefaults(profile?: Partial<UserProfile> | null) {
  return {
    weekly: profile?.calendarSyncWeekly ?? true,
    runOut: profile?.calendarSyncRunOut ?? true,
    parts: profile?.calendarSyncParts ?? true,
    refills: profile?.calendarSyncRefills ?? false,
    alerts: profile?.calendarSyncAlerts ?? false
  };
}

// ------------------------------------------------------------------
// Date, Week & Forecast Helpers (Local Device Time Zone)
// ------------------------------------------------------------------

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function getIsoWeekNumber(d: Date): { week: number; year: number } {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return { week, year: date.getUTCFullYear() };
}

function makeAllDayTimestamps(year: number, month: number, day: number): {
  startDate: number;
  endDate: number;
} {
  return {
    startDate: Date.UTC(year, month, day, 0, 0, 0, 0),
    endDate: Date.UTC(year, month, day + 1, 0, 0, 0, 0)
  };
}

function computeReminderMinutes(ev: DesiredCalendarEvent, alertsEnabled: boolean): {
  firstReminderMinutes?: number;
  secondReminderMinutes?: number;
} {
  if (!alertsEnabled) return {};
  // 1 day before at 9:00 AM local time + at start time
  const prevDayNineAm = new Date(
    ev.localYear,
    ev.localMonth,
    ev.localDay - 1,
    9,
    0,
    0,
    0
  ).getTime();
  const eventLocalStart = ev.isAllDay
    ? new Date(ev.localYear, ev.localMonth, ev.localDay, 0, 0, 0, 0).getTime()
    : ev.startDate;
  const firstMinutes = Math.max(0, Math.round((eventLocalStart - prevDayNineAm) / 60000));
  return {
    firstReminderMinutes: firstMinutes,
    secondReminderMinutes: 0
  };
}

export function computeBottleRunOutForecast(
  activeBottle: FuelBottle | null,
  refills: RefillRecord[]
): { date: Date; dateKey: string; bottleNumber: number; daysLeft: number } | null {
  if (!activeBottle || activeBottle.endDate || activeBottle.isArchived) return null;
  const remainingMl = Math.max(0, activeBottle.currentLevelMl);
  if (remainingMl <= 0) return null;

  const now = Date.now();
  const thirtyDaysAgo = now - 30 * 86400000;
  const recentRefills = refills.filter((r) => new Date(r.timestamp).getTime() >= thirtyDaysAgo);
  const recentSum = recentRefills.reduce((s, r) => s + r.amountMl, 0);

  let fuelPerDay = 0;
  if (recentSum > 0) {
    fuelPerDay = recentSum / 30;
  } else if (refills.length >= 2) {
    const sorted = [...refills].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
    const totalSum = sorted.reduce((s, r) => s + r.amountMl, 0);
    const firstMs = new Date(sorted[0].timestamp).getTime();
    const lastMs = new Date(sorted[sorted.length - 1].timestamp).getTime();
    const spanDays = Math.max(1, Math.ceil((lastMs - firstMs) / 86400000));
    fuelPerDay = totalSum / spanDays;
  } else if (refills.length === 1) {
    fuelPerDay = 1.2;
  } else {
    return null;
  }

  if (fuelPerDay <= 0) return null;
  const daysLeft = Math.max(1, Math.floor(remainingMl / fuelPerDay));
  const runDate = new Date(now + daysLeft * 86400000);
  const localRunDate = new Date(runDate.getFullYear(), runDate.getMonth(), runDate.getDate());
  return {
    date: localRunDate,
    dateKey: toLocalDateKey(localRunDate),
    bottleNumber: activeBottle.bottleNumber || 1,
    daysLeft
  };
}

function parseLocalYmd(dateStr?: string): Date | null {
  if (!dateStr) return null;
  const ymd = dateStr.split('T')[0];
  const parts = ymd.split('-').map((n) => parseInt(n, 10));
  if (parts.length === 3 && !parts.some(isNaN)) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function computeDesiredCalendarEvents(
  input: CalendarSyncInput,
  existingMap: Record<string, TrackedCalendarEvent> = {}
): DesiredCalendarEvent[] {
  const {
    profile,
    activeBottle,
    refills,
    parts,
    activeLighter,
    weeklyTasks,
    currentWeeklyTask
  } = input;

  const toggles = getCalendarToggleDefaults(profile);
  const desired: DesiredCalendarEvent[] = [];

  // 1. Weekly Zippo service (next 8 weeks)
  if (toggles.weekly && profile?.weeklyServiceEnabled !== false) {
    const serviceDay = profile?.weeklyServiceDay ?? 6;
    const serviceTime = profile?.weeklyServiceTime || '10:00';
    const [hours, minutes] = serviceTime.split(':').map((v) => parseInt(v, 10) || 0);

    const now = new Date();
    const daysUntil = (serviceDay - now.getDay() + 7) % 7;
    const baseDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + daysUntil,
      hours,
      minutes,
      0,
      0
    );

    const addedWeeklyKeys = new Set<string>();

    for (let weekOffset = 0; weekOffset < 8; weekOffset++) {
      const target = new Date(
        baseDate.getFullYear(),
        baseDate.getMonth(),
        baseDate.getDate() + weekOffset * 7,
        hours,
        minutes,
        0,
        0
      );
      const { week, year } = getIsoWeekNumber(target);
      const key = `weekly:${year}_w${week}`;
      addedWeeklyKeys.add(key);

      const matchingTask =
        currentWeeklyTask && currentWeeklyTask.year === year && currentWeeklyTask.weekNumber === week
          ? currentWeeklyTask
          : weeklyTasks.find((t) => t.year === year && t.weekNumber === week);

      const isDone = Boolean(
        matchingTask && (matchingTask.status === 'done' || Boolean(matchingTask.completedAt))
      );
      const focus = matchingTask?.focus || FOCUS_LIST[weekOffset % FOCUS_LIST.length];
      const title = isDone ? '✅ Zippo service: done' : `🧽 Zippo service: ${focus}`;

      const startMs = target.getTime();
      desired.push({
        key,
        kind: 'weekly',
        title,
        notes: `Open Zippo Refill Tracker for the checklist\nEvent Key: ${key}\n${CALENDAR_MARKER}`,
        startDate: startMs,
        endDate: startMs + 30 * 60 * 1000,
        isAllDay: false,
        dateKey: toLocalDateKey(target),
        localYear: target.getFullYear(),
        localMonth: target.getMonth(),
        localDay: target.getDate(),
        localHour: target.getHours(),
        localMinute: target.getMinutes(),
        recurWeekly: weekOffset === 0
      });
    }

    // If current week's task was earlier in this calendar week and already tracked on device,
    // keep/update its status (e.g., marked done a day late) instead of deleting it.
    if (currentWeeklyTask) {
      const curKey = `weekly:${currentWeeklyTask.year}_w${currentWeeklyTask.weekNumber}`;
      const existingCur = existingMap[curKey];
      if (existingCur && !addedWeeklyKeys.has(curKey)) {
        const isDone =
          currentWeeklyTask.status === 'done' || Boolean(currentWeeklyTask.completedAt);
        const startD = new Date(existingCur.startDate);
        desired.push({
          key: curKey,
          kind: 'weekly',
          title: isDone ? '✅ Zippo service: done' : `🧽 Zippo service: ${currentWeeklyTask.focus}`,
          notes: `Open Zippo Refill Tracker for the checklist\nEvent Key: ${curKey}\n${CALENDAR_MARKER}`,
          startDate: existingCur.startDate,
          endDate: existingCur.endDate,
          isAllDay: false,
          dateKey: toLocalDateKey(startD),
          localYear: startD.getFullYear(),
          localMonth: startD.getMonth(),
          localDay: startD.getDate(),
          localHour: startD.getHours(),
          localMinute: startD.getMinutes()
        });
      }
    }
  }

  // 2. Fuel bottle run-out forecast
  if (toggles.runOut) {
    const forecast = computeBottleRunOutForecast(activeBottle, refills);
    if (forecast && activeBottle) {
      const y = forecast.date.getFullYear();
      const m = forecast.date.getMonth();
      const d = forecast.date.getDate();
      const { startDate, endDate } = makeAllDayTimestamps(y, m, d);
      const key = `bottle:${activeBottle.id}`;
      desired.push({
        key,
        kind: 'bottle',
        title: `⛽ Bottle #${forecast.bottleNumber} expected to run out`,
        notes: `Estimated from recent refill usage.\nEvent Key: ${key}\n${CALENDAR_MARKER}`,
        startDate,
        endDate,
        isAllDay: true,
        dateKey: forecast.dateKey,
        localYear: y,
        localMonth: m,
        localDay: d,
        localHour: 0,
        localMinute: 0
      });
    }
  }

  // 3. Parts due (flint, wick, cotton, felt pad)
  if (toggles.parts) {
    const effectiveParts =
      activeLighter?.parts && activeLighter.parts.length > 0 ? activeLighter.parts : parts;
    for (const part of effectiveParts) {
      if (!PART_LABELS[part.id]) continue;
      const base = parseLocalYmd(part.lastReplacedDate);
      if (!base) continue;
      const interval = Math.max(1, Number(part.reminderIntervalDays) || 30);
      const dueDate = new Date(base.getFullYear(), base.getMonth(), base.getDate() + interval);
      const y = dueDate.getFullYear();
      const m = dueDate.getMonth();
      const d = dueDate.getDate();
      const { startDate, endDate } = makeAllDayTimestamps(y, m, d);
      const label = PART_LABELS[part.id];
      const key = `part:${part.id}`;
      desired.push({
        key,
        kind: 'part',
        title: `🔧 Replace ${label}`,
        notes: `Maintenance reminder from Zippo Refill Tracker.\nEvent Key: ${key}\n${CALENDAR_MARKER}`,
        startDate,
        endDate,
        isAllDay: true,
        dateKey: toLocalDateKey(dueDate),
        localYear: y,
        localMonth: m,
        localDay: d,
        localHour: 0,
        localMinute: 0
      });
    }
  }

  // 4. Log each refill as a calendar event (off by default)
  if (toggles.refills) {
    for (const refill of refills) {
      const startDateObj = new Date(refill.timestamp);
      const startMs = startDateObj.getTime();
      if (isNaN(startMs)) continue;
      const key = `refill:${refill.id}`;
      desired.push({
        key,
        kind: 'refill',
        title: `⛽ Refilled ${refill.amountMl} ML`,
        notes: `Logged refill.\nRefill ID: ${refill.id}\nEvent Key: ${key}\n${CALENDAR_MARKER}`,
        startDate: startMs,
        endDate: startMs + 5 * 60 * 1000,
        isAllDay: false,
        dateKey: toLocalDateKey(startDateObj),
        localYear: startDateObj.getFullYear(),
        localMonth: startDateObj.getMonth(),
        localDay: startDateObj.getDate(),
        localHour: startDateObj.getHours(),
        localMinute: startDateObj.getMinutes()
      });
    }
  }

  return desired;
}

// ------------------------------------------------------------------
// Native Android Permission, Calendars & App Settings Helpers
// ------------------------------------------------------------------

export async function checkCalendarPermissionsStatus(): Promise<{
  granted: boolean;
  readCalendar: string;
  writeCalendar: string;
}> {
  if (!Capacitor.isNativePlatform()) {
    return { granted: false, readCalendar: 'web', writeCalendar: 'web' };
  }
  try {
    const res: CalendarPermissionStatus = await Calendar.checkPermissions();
    const granted = res.readCalendar === 'granted' && res.writeCalendar === 'granted';
    return {
      granted,
      readCalendar: res.readCalendar,
      writeCalendar: res.writeCalendar
    };
  } catch {
    return { granted: false, readCalendar: 'prompt', writeCalendar: 'prompt' };
  }
}

export async function requestCalendarPermissionsAccess(): Promise<{
  granted: boolean;
  readCalendar: string;
  writeCalendar: string;
}> {
  if (!Capacitor.isNativePlatform()) {
    return { granted: false, readCalendar: 'web', writeCalendar: 'web' };
  }
  const res = await Calendar.requestPermissions({
    permissions: ['readCalendar', 'writeCalendar']
  });
  return {
    granted: res.readCalendar === 'granted' && res.writeCalendar === 'granted',
    readCalendar: res.readCalendar,
    writeCalendar: res.writeCalendar
  };
}

export async function openPhoneAppSettings(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await AppSettings.open();
    return true;
  } catch (err) {
    console.warn('Could not open phone app settings:', err);
    return false;
  }
}

function isLikelyReadOnlySystemCalendar(cal: DeviceCalendar): boolean {
  const combined = `${cal.name || ''} ${cal.displayName || ''}`.toLowerCase();
  return (
    combined.includes('holiday@group.v.calendar.google.com') ||
    combined.includes('#contacts@group.v.calendar.google.com') ||
    combined.includes('addressbook#contacts') ||
    combined.includes('#weather@group.v.calendar.google.com') ||
    combined.startsWith('holidays in ')
  );
}

export function selectPreferredGoogleCalendar(
  calendars: DeviceCalendar[],
  userEmail?: string | null
): DeviceCalendar | null {
  if (!calendars.length) return null;
  const emailLower = userEmail?.trim().toLowerCase() || '';

  if (emailLower) {
    const exactPrimary = calendars.find(
      (c) =>
        c.isPrimary &&
        (c.name?.toLowerCase() === emailLower || c.displayName?.toLowerCase() === emailLower)
    );
    if (exactPrimary) return exactPrimary;

    const exactEmail = calendars.find(
      (c) => c.name?.toLowerCase() === emailLower || c.displayName?.toLowerCase() === emailLower
    );
    if (exactEmail) return exactEmail;
  }

  const primaryGoogle = calendars.find(
    (c) => c.isPrimary && (c.name?.includes('@') || c.displayName?.includes('@'))
  );
  if (primaryGoogle) return primaryGoogle;

  const anyPrimary = calendars.find((c) => c.isPrimary);
  if (anyPrimary) return anyPrimary;

  const anyEmail = calendars.find((c) => c.name?.includes('@') || c.displayName?.includes('@'));
  if (anyEmail) return anyEmail;

  return calendars[0];
}

export async function fetchWritableCalendars(userEmail?: string | null): Promise<{
  calendars: DeviceCalendar[];
  preselectedId: string | null;
}> {
  const { calendars } = await Calendar.listCalendars();
  const filtered = calendars.filter((c) => !isLikelyReadOnlySystemCalendar(c));
  const usable = filtered.length > 0 ? filtered : calendars;
  const preferred = selectPreferredGoogleCalendar(usable, userEmail);
  return {
    calendars: usable,
    preselectedId: preferred?.id || null
  };
}

// ------------------------------------------------------------------
// Native Sync Execution (Serialized Queue + Marker Deduplication)
// ------------------------------------------------------------------

let syncQueuePromise: Promise<DeviceCalendarState> = Promise.resolve({
  ...DEFAULT_DEVICE_STATE,
  eventMap: {}
});

function enqueueCalendarOp<T>(task: () => Promise<T>): Promise<T> {
  const next = syncQueuePromise.then(task, task);
  syncQueuePromise = next.then(
    () => ({ ...DEFAULT_DEVICE_STATE, eventMap: {} }),
    () => ({ ...DEFAULT_DEVICE_STATE, eventMap: {} })
  );
  return next;
}

export function extractDeviceEventKey(
  ev: CalendarEvent,
  activeBottleId?: string | null
): string | null {
  const notes = ev.notes || '';
  if (!notes.includes(CALENDAR_MARKER)) return null;

  const explicitKeyMatch = notes.match(/Event Key:\s*([^\s\r\n]+)/i);
  if (explicitKeyMatch?.[1]) {
    return explicitKeyMatch[1].trim();
  }

  const refillIdMatch = notes.match(/Refill ID:\s*([^\s\r\n]+)/i);
  if (refillIdMatch?.[1]) {
    return `refill:${refillIdMatch[1].trim()}`;
  }

  const title = (ev.title || '').trim();
  const lower = title.toLowerCase();

  if (lower.startsWith('🧽 zippo service:') || lower.startsWith('✅ zippo service:')) {
    const startD = new Date(ev.startDate);
    if (!isNaN(startD.getTime())) {
      const { week, year } = getIsoWeekNumber(startD);
      return `weekly:${year}_w${week}`;
    }
  }

  if (lower.includes('expected to run out') && activeBottleId) {
    return `bottle:${activeBottleId}`;
  }

  for (const [partId, label] of Object.entries(PART_LABELS)) {
    if (lower === `🔧 replace ${label}` || lower.includes(`replace ${label}`)) {
      return `part:${partId}`;
    }
  }

  return null;
}

function doesExistingEventMatchDesired(
  ev: CalendarEvent,
  desired: DesiredCalendarEvent
): boolean {
  if (!ev.notes || !ev.notes.includes(CALENDAR_MARKER)) return false;

  // 1. Exact key match in notes (works even when title/date/ML was edited)
  const extractedKey = extractDeviceEventKey(ev);
  if (extractedKey && extractedKey === desired.key) {
    return true;
  }

  // 2. Legacy refill timestamp match
  if (desired.kind === 'refill' && (ev.title || '').toLowerCase().includes('refill')) {
    return Math.abs(ev.startDate - desired.startDate) <= 60 * 1000;
  }

  // 3. Fallback exact title & date match
  if ((ev.title || '').trim() !== desired.title.trim()) return false;
  if (Boolean(ev.isAllDay) !== desired.isAllDay) return false;
  if (desired.isAllDay) {
    return Math.abs(ev.startDate - desired.startDate) <= 12 * 3600 * 1000;
  }
  return Math.abs(ev.startDate - desired.startDate) <= 60 * 1000;
}

async function safeDeleteEventById(eventId: string): Promise<void> {
  if (!eventId) return;
  try {
    await Calendar.deleteEvent({ id: eventId });
  } catch (err: any) {
    const code = err?.code || '';
    const msg = String(err?.message || '').toLowerCase();
    // OS-PLUG-CLDR-0001 = event no longer exists on phone calendar
    if (code === 'OS-PLUG-CLDR-0001' || msg.includes('not found') || msg.includes('invalid')) {
      return;
    }
    throw err;
  }
}

async function findAllMarkedEventsOnPhone(
  startDate: number,
  endDate: number
): Promise<CalendarEvent[]> {
  try {
    const found = await Calendar.findEvents({
      notes: CALENDAR_MARKER,
      startDate,
      endDate
    });
    return (found.events || []).filter((ev) => (ev.notes || '').includes(CALENDAR_MARKER));
  } catch {
    return [];
  }
}

async function modifyOrReplaceDeviceEvent(
  existing: CalendarEvent,
  desired: DesiredCalendarEvent,
  targetCalendarId: string,
  targetCalendarName: string | undefined,
  alertsEnabled: boolean
): Promise<string | null> {
  const reminderOpts = computeReminderMinutes(desired, alertsEnabled);
  const exactEventOnTargetCalendar = !existing.calendarId || existing.calendarId === targetCalendarId;

  if (exactEventOnTargetCalendar && existing.title) {
    try {
      await Calendar.modifyEvent({
        filter: {
          title: existing.title,
          notes: CALENDAR_MARKER,
          startDate: existing.startDate - (existing.isAllDay ? 43200000 : 60000),
          endDate: (existing.endDate || existing.startDate) + (existing.isAllDay ? 43200000 : 60000),
          ...(targetCalendarName ? { calendarName: targetCalendarName } : {})
        },
        newEvent: {
          title: desired.title,
          notes: desired.notes,
          startDate: desired.startDate,
          endDate: desired.endDate,
          isAllDay: desired.isAllDay,
          ...(alertsEnabled
            ? reminderOpts
            : { firstReminderMinutes: null as unknown as number })
        }
      });
      if (existing.id) return existing.id;
    } catch {
      // Fall back to safe replace below
    }
  }

  if (existing.id) {
    await safeDeleteEventById(existing.id).catch(() => {});
  }

  const created = await Calendar.createEvent({
    calendarId: targetCalendarId,
    title: desired.title,
    notes: desired.notes,
    startDate: desired.startDate,
    endDate: desired.endDate,
    isAllDay: desired.isAllDay,
    ...reminderOpts
  });
  return created.id || null;
}

export async function syncGoogleCalendarNow(input: CalendarSyncInput): Promise<DeviceCalendarState> {
  return enqueueCalendarOp(async () => {
    const state = getDeviceCalendarState(input.uid);
    if (!Capacitor.isNativePlatform()) {
      return state;
    }
    if (!state.connected || !state.calendarId) {
      return state;
    }

    const perm = await checkCalendarPermissionsStatus();
    if (!perm.granted) {
      return saveDeviceCalendarState(input.uid, {
        ...state,
        lastError: 'Calendar permission is not granted. Open phone app settings to enable it.'
      });
    }

    try {
      const toggles = getCalendarToggleDefaults(input.profile);
      const alertsEnabled = toggles.alerts;
      const desiredList = computeDesiredCalendarEvents(input, state.eventMap);
      const desiredMap = new Map<string, DesiredCalendarEvent>();
      for (const item of desiredList) {
        desiredMap.set(item.key, item);
      }

      const nextEventMap: Record<string, TrackedCalendarEvent> = { ...state.eventMap };

      // 1. Delete events that are no longer desired (e.g. finished bottle forecast, deleted refill, turned off toggle)
      for (const key of Object.keys(nextEventMap)) {
        if (!desiredMap.has(key)) {
          const tracked = nextEventMap[key];
          await safeDeleteEventById(tracked.eventId);
          delete nextEventMap[key];
        }
      }

      // 2. Prefetch ALL [Zippo Refill Tracker] events across calendars on this phone
      //    so we never create a duplicate in another calendar or lose track of existing marked events.
      const minDesiredStart = desiredList.reduce(
        (min, item) => Math.min(min, item.startDate),
        Date.now() - 180 * 86400000
      );
      const maxDesiredEnd = desiredList.reduce(
        (max, item) => Math.max(max, item.endDate),
        Date.now() + 365 * 86400000
      );

      const allPhoneMarkedEvents = await findAllMarkedEventsOnPhone(
        minDesiredStart - 24 * 3600 * 1000,
        maxDesiredEnd + 24 * 3600 * 1000
      );

      // 3. Create or update desired events
      for (const item of desiredList) {
        const existing = nextEventMap[item.key];
        const reminderOpts = computeReminderMinutes(item, alertsEnabled);

        if (existing) {
          const sameCalendar = existing.calendarId === state.calendarId;
          const sameTitle = existing.title === item.title;
          const sameDate = item.kind === 'bottle'
            ? existing.dateKey === item.dateKey
            : existing.startDate === item.startDate &&
              existing.endDate === item.endDate &&
              existing.isAllDay === item.isAllDay;
          const sameAlerts = Boolean(existing.alertsEnabled) === alertsEnabled;

          const matchedOnPhone = allPhoneMarkedEvents.find(
            (ev) => ev.id === existing.eventId
          );

          if (sameCalendar && sameTitle && sameDate && sameAlerts && matchedOnPhone) {
            continue;
          }

          if (matchedOnPhone) {
            const targetCalId = matchedOnPhone.calendarId || state.calendarId;
            const targetCalName =
              targetCalId === state.calendarId ? state.calendarName : undefined;
            const updatedId = await modifyOrReplaceDeviceEvent(
              matchedOnPhone,
              item,
              targetCalId,
              targetCalName,
              alertsEnabled
            );
            if (updatedId) {
              nextEventMap[item.key] = {
                key: item.key,
                eventId: updatedId,
                title: item.title,
                startDate: item.startDate,
                endDate: item.endDate,
                isAllDay: item.isAllDay,
                dateKey: item.dateKey,
                calendarId: targetCalId,
                calendarName: targetCalName || existing.calendarName,
                alertsEnabled
              };
              continue;
            }
          }

          // Fallback: delete stale reference cleanly before checking/recreating
          await safeDeleteEventById(existing.eventId).catch(() => {});
          delete nextEventMap[item.key];
        }

        // ALWAYS check for an existing event with [Zippo Refill Tracker] marker on the phone before creating
        const existingMarked = allPhoneMarkedEvents.find((ev) =>
          doesExistingEventMatchDesired(ev, item)
        );
        if (existingMarked && existingMarked.id) {
          const sameTitle = (existingMarked.title || '').trim() === item.title.trim();
          const sameStart = item.isAllDay
            ? Math.abs(existingMarked.startDate - item.startDate) <= 12 * 3600 * 1000
            : Math.abs(existingMarked.startDate - item.startDate) <= 60 * 1000;
          const hasKeyInNotes = (existingMarked.notes || '').includes(`Event Key: ${item.key}`);

          const targetCalId = existingMarked.calendarId || state.calendarId;
          const targetCalName =
            targetCalId === state.calendarId ? state.calendarName : undefined;

          if (sameTitle && sameStart && hasKeyInNotes) {
            nextEventMap[item.key] = {
              key: item.key,
              eventId: existingMarked.id,
              title: item.title,
              startDate: item.startDate,
              endDate: item.endDate,
              isAllDay: item.isAllDay,
              dateKey: item.dateKey,
              calendarId: targetCalId,
              calendarName: targetCalName,
              alertsEnabled
            };
            continue;
          }

          // Update existing marked event in-place instead of creating a duplicate
          const updatedId = await modifyOrReplaceDeviceEvent(
            existingMarked,
            item,
            targetCalId,
            targetCalName,
            alertsEnabled
          );
          if (updatedId) {
            nextEventMap[item.key] = {
              key: item.key,
              eventId: updatedId,
              title: item.title,
              startDate: item.startDate,
              endDate: item.endDate,
              isAllDay: item.isAllDay,
              dateKey: item.dateKey,
              calendarId: targetCalId,
              calendarName: targetCalName,
              alertsEnabled
            };
          }
          continue;
        }

        // Create new event when no matching marked event exists
        const created = await Calendar.createEvent({
          calendarId: state.calendarId,
          title: item.title,
          notes: item.notes,
          startDate: item.startDate,
          endDate: item.endDate,
          isAllDay: item.isAllDay,
          ...reminderOpts
        });

        if (created.id) {
          nextEventMap[item.key] = {
            key: item.key,
            eventId: created.id,
            title: item.title,
            startDate: item.startDate,
            endDate: item.endDate,
            isAllDay: item.isAllDay,
            dateKey: item.dateKey,
            calendarId: state.calendarId,
            calendarName: state.calendarName,
            alertsEnabled
          };
        }
      }

      return saveDeviceCalendarState(input.uid, {
        ...state,
        eventMap: nextEventMap,
        lastSyncedAt: new Date().toISOString(),
        lastSyncCount: Object.keys(nextEventMap).length,
        lastError: null,
        lastAutoSyncAt: Date.now()
      });
    } catch (err: any) {
      const msg = err?.message || 'Calendar sync failed';
      return saveDeviceCalendarState(input.uid, {
        ...state,
        lastError: msg
      });
    }
  });
}

export async function repairDeviceCalendarEvents(input: CalendarSyncInput): Promise<{
  linkedCount: number;
  duplicatesRemoved: number;
  state: DeviceCalendarState;
}> {
  return enqueueCalendarOp(async () => {
    const state = getDeviceCalendarState(input.uid);
    if (!Capacitor.isNativePlatform()) {
      return { linkedCount: 0, duplicatesRemoved: 0, state };
    }

    const perm = await requestCalendarPermissionsAccess();
    if (!perm.granted) {
      const next = saveDeviceCalendarState(input.uid, {
        ...state,
        lastError: 'Calendar read/write permission is required to repair events.'
      });
      return { linkedCount: 0, duplicatesRemoved: 0, state: next };
    }

    const now = Date.now();
    const markedEvents = await findAllMarkedEventsOnPhone(
      now - 365 * 86400000,
      now + 730 * 86400000
    );

    const desiredList = computeDesiredCalendarEvents(input, state.eventMap);
    const desiredByKey = new Map(desiredList.map((d) => [d.key, d]));
    const grouped = new Map<string, CalendarEvent[]>();

    for (const ev of markedEvents) {
      if (!ev.id) continue;
      let key = extractDeviceEventKey(ev, input.activeBottle?.id);
      if (!key) {
        // Fallback match against desired events or refills
        const matchedDesired = desiredList.find((d) => doesExistingEventMatchDesired(ev, d));
        if (matchedDesired) {
          key = matchedDesired.key;
        } else if ((ev.title || '').toLowerCase().includes('refill')) {
          const matchedRefill = input.refills.find(
            (r) => Math.abs(new Date(r.timestamp).getTime() - ev.startDate) <= 60 * 1000
          );
          if (matchedRefill) key = `refill:${matchedRefill.id}`;
        }
      }
      if (!key) continue;

      const list = grouped.get(key) || [];
      list.push(ev);
      grouped.set(key, list);
    }

    const rebuiltMap: Record<string, TrackedCalendarEvent> = {};
    let duplicatesRemoved = 0;

    for (const [key, list] of grouped.entries()) {
      // Prefer event in chosen calendar, otherwise keep the first found
      const sorted = [...list].sort((a, b) => {
        const aChosen = a.calendarId === state.calendarId ? 0 : 1;
        const bChosen = b.calendarId === state.calendarId ? 0 : 1;
        return aChosen - bChosen;
      });
      const canonical = sorted[0];
      if (!canonical?.id) continue;

      const desired = desiredByKey.get(key);
      const startDate = canonical.startDate;
      const startD = new Date(startDate);
      rebuiltMap[key] = {
        key,
        eventId: canonical.id,
        title: desired?.title || canonical.title || 'Zippo Tracker Event',
        startDate,
        endDate: canonical.endDate || startDate + 30 * 60 * 1000,
        isAllDay: Boolean(canonical.isAllDay),
        dateKey: desired?.dateKey || toLocalDateKey(isNaN(startD.getTime()) ? new Date() : startD),
        calendarId: canonical.calendarId || state.calendarId,
        calendarName: state.calendarName,
        alertsEnabled: getCalendarToggleDefaults(input.profile).alerts
      };

      for (let i = 1; i < sorted.length; i++) {
        const dup = sorted[i];
        if (!dup?.id || dup.id === canonical.id) continue;
        await safeDeleteEventById(dup.id).catch(() => {});
        duplicatesRemoved++;
      }
    }

    const nextState = saveDeviceCalendarState(input.uid, {
      ...state,
      eventMap: rebuiltMap,
      lastSyncedAt: new Date().toISOString(),
      lastSyncCount: Object.keys(rebuiltMap).length,
      lastError: null
    });

    return {
      linkedCount: Object.keys(rebuiltMap).length,
      duplicatesRemoved,
      state: nextState
    };
  });
}

const AUTO_SYNC_DEBOUNCE_MS = 10 * 60 * 1000; // 10 minutes

export async function syncGoogleCalendarIfDue(
  input: CalendarSyncInput
): Promise<DeviceCalendarState | null> {
  if (!Capacitor.isNativePlatform()) return null;
  const state = getDeviceCalendarState(input.uid);
  if (!state.connected || !state.calendarId) return null;
  if (Date.now() - (state.lastAutoSyncAt || 0) < AUTO_SYNC_DEBOUNCE_MS) {
    return null;
  }
  return syncGoogleCalendarNow(input);
}

export async function disconnectGoogleCalendar(uid?: string | null): Promise<DeviceCalendarState> {
  return enqueueCalendarOp(async () => {
    const state = getDeviceCalendarState(uid);
    // Stop syncing, keep existing calendar events & eventMap intact
    return saveDeviceCalendarState(uid, {
      ...state,
      connected: false,
      lastError: null
    });
  });
}

export async function removeAllAppCreatedCalendarEvents(
  uid?: string | null
): Promise<{ deletedCount: number; state: DeviceCalendarState }> {
  let deletedCount = 0;
  const nextState = await enqueueCalendarOp(async () => {
    const state = getDeviceCalendarState(uid);
    if (!Capacitor.isNativePlatform()) {
      return saveDeviceCalendarState(uid, {
        ...state,
        eventMap: {},
        lastSyncCount: 0,
        lastError: null
      });
    }

    const perm = await requestCalendarPermissionsAccess();
    if (!perm.granted) {
      return saveDeviceCalendarState(uid, {
        ...state,
        lastError: 'Calendar read/write permission is required to remove events.'
      });
    }

    const candidateIds = new Set<string>();
    const trackedEntries = Object.values(state.eventMap || {});
    for (const tracked of trackedEntries) {
      if (tracked.eventId) candidateIds.add(tracked.eventId);
    }

    // Also scan marked events created by this app inside the calendar so cross-device / legacy tracked events are cleaned too
    try {
      const now = Date.now();
      const found = await Calendar.findEvents({
        notes: CALENDAR_MARKER,
        startDate: now - 365 * 86400000,
        endDate: now + 730 * 86400000,
        ...(state.calendarName ? { calendarName: state.calendarName } : {})
      });
      for (const ev of found.events || []) {
        if (ev.id && (ev.notes || '').includes(CALENDAR_MARKER)) {
          candidateIds.add(ev.id);
        }
      }
    } catch {
      // Fallback safely using device eventMap IDs
    }

    for (const eventId of candidateIds) {
      try {
        await safeDeleteEventById(eventId);
        deletedCount++;
      } catch {
        // Continue deleting remaining tracked events
      }
    }

    return saveDeviceCalendarState(uid, {
      ...state,
      eventMap: {},
      lastSyncCount: 0,
      lastError: null
    });
  });

  return { deletedCount, state: nextState };
}

export async function createDiagnosticTestCalendarEvent(
  uid?: string | null
): Promise<{ eventId?: string; calendarName?: string }> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Device calendar API is only available in the Android app.');
  }

  const perm = await requestCalendarPermissionsAccess();
  if (!perm.granted) {
    const errMsg = 'Calendar permission denied. Allow Calendar permission in phone settings.';
    setCalendarLastError(uid, errMsg);
    throw new Error(errMsg);
  }

  const state = getDeviceCalendarState(uid);
  let targetCalendarId = state.calendarId;
  let targetCalendarName = state.calendarName;

  if (!targetCalendarId) {
    const { calendars, preselectedId } = await fetchWritableCalendars();
    const chosen = calendars.find((c) => c.id === preselectedId) || calendars[0];
    if (!chosen) {
      const errMsg = 'No writable calendar found on this device.';
      setCalendarLastError(uid, errMsg);
      throw new Error(errMsg);
    }
    targetCalendarId = chosen.id;
    targetCalendarName = chosen.displayName || chosen.name;
  }

  const startMs = Date.now() + 5 * 60 * 1000;
  const endMs = startMs + 10 * 60 * 1000;
  const startDateObj = new Date(startMs);
  const testKey = `test:${startMs}`;
  const title = '🔥 Zippo Tracker Test Event';

  const res = await Calendar.createEvent({
    calendarId: targetCalendarId,
    title,
    notes: `Diagnostic test event from Zippo Refill Tracker.\n\n${CALENDAR_MARKER}`,
    startDate: startMs,
    endDate: endMs,
    isAllDay: false,
    firstReminderMinutes: 0
  });

  if (res.id) {
    const latest = getDeviceCalendarState(uid);
    const updatedMap: Record<string, TrackedCalendarEvent> = {
      ...latest.eventMap,
      [testKey]: {
        key: testKey,
        eventId: res.id,
        title,
        startDate: startMs,
        endDate: endMs,
        isAllDay: false,
        dateKey: toLocalDateKey(startDateObj),
        calendarId: targetCalendarId,
        calendarName: targetCalendarName,
        alertsEnabled: true
      }
    };
    saveDeviceCalendarState(uid, {
      ...latest,
      eventMap: updatedMap,
      lastError: null
    });
  }

  return { eventId: res.id, calendarName: targetCalendarName };
}

// ------------------------------------------------------------------
// Web Google Calendar Template Links & .ics Export Helper
// ------------------------------------------------------------------

function formatGoogleUrlLocalDateTime(ms: number): string {
  const d = new Date(ms);
  return (
    `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}` +
    `T${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`
  );
}

function formatGoogleUrlAllDay(year: number, month: number, day: number): string {
  const d = new Date(year, month, day);
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
}

export function buildGoogleCalendarTemplateUrl(ev: DesiredCalendarEvent): string {
  const params = new URLSearchParams();
  params.set('action', 'TEMPLATE');
  params.set('text', ev.title);

  if (ev.isAllDay) {
    const startStr = formatGoogleUrlAllDay(ev.localYear, ev.localMonth, ev.localDay);
    const nextD = new Date(ev.localYear, ev.localMonth, ev.localDay + 1);
    const endStr = formatGoogleUrlAllDay(nextD.getFullYear(), nextD.getMonth(), nextD.getDate());
    params.set('dates', `${startStr}/${endStr}`);
  } else {
    const startStr = formatGoogleUrlLocalDateTime(ev.startDate);
    const endStr = formatGoogleUrlLocalDateTime(ev.endDate);
    params.set('dates', `${startStr}/${endStr}`);
  }

  params.set('details', ev.notes);

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) params.set('ctz', tz);
  } catch {
    // Ignore if unavailable
  }

  if (ev.recurWeekly) {
    params.set('recur', 'RRULE:FREQ=WEEKLY');
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatIcsUtcDateTime(ms: number): string {
  const d = new Date(ms);
  return (
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` +
    `T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`
  );
}

export function generateZippoIcsContent(input: CalendarSyncInput): string {
  const events = computeDesiredCalendarEvents(input);
  const alertsEnabled = getCalendarToggleDefaults(input.profile).alerts;
  const dtStamp = formatIcsUtcDateTime(Date.now());

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Zippo Refill Tracker//Calendar Sync//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Zippo Refill Tracker'
  ];

  for (const ev of events) {
    const safeUid = `${ev.key.replace(/[^a-zA-Z0-9_-]/g, '_')}@zippo-refill-tracker`;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${safeUid}`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(ev.notes)}`);

    if (ev.isAllDay) {
      const startStr = formatGoogleUrlAllDay(ev.localYear, ev.localMonth, ev.localDay);
      const nextD = new Date(ev.localYear, ev.localMonth, ev.localDay + 1);
      const endStr = formatGoogleUrlAllDay(
        nextD.getFullYear(),
        nextD.getMonth(),
        nextD.getDate()
      );
      lines.push(`DTSTART;VALUE=DATE:${startStr}`);
      lines.push(`DTEND;VALUE=DATE:${endStr}`);
    } else {
      lines.push(`DTSTART:${formatIcsUtcDateTime(ev.startDate)}`);
      lines.push(`DTEND:${formatIcsUtcDateTime(ev.endDate)}`);
    }

    if (alertsEnabled) {
      const rem = computeReminderMinutes(ev, true);
      if (typeof rem.firstReminderMinutes === 'number') {
        lines.push('BEGIN:VALARM');
        lines.push('ACTION:DISPLAY');
        lines.push(`DESCRIPTION:${escapeIcsText(ev.title)}`);
        lines.push(`TRIGGER:-PT${rem.firstReminderMinutes}M`);
        lines.push('END:VALARM');
      }
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push(`DESCRIPTION:${escapeIcsText(ev.title)}`);
      lines.push('TRIGGER:PT0M');
      lines.push('END:VALARM');
    }

    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export async function exportZippoIcsFile(input: CalendarSyncInput): Promise<void> {
  const icsContent = generateZippoIcsContent(input);
  await saveAndShareFile({
    filename: 'zippo-refill-schedule.ics',
    mimeType: 'text/calendar;charset=utf-8',
    data: icsContent,
    title: 'Zippo Refill Schedule (.ics)',
    dialogTitle: 'Export Calendar Schedule',
    successMessage: 'Calendar .ics file ready to save or import!'
  });
}
