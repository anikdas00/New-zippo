import { Capacitor } from '@capacitor/core';
import {
  GoogleAuthProvider,
  reauthenticateWithPopup,
  signInWithPopup
} from 'firebase/auth';
import { auth } from '../firebase';
import type { RefillRecord, WeeklyTask } from '../types';

export const GOOGLE_CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';
export const ZIPPO_TRACKER_CALENDAR_NAME = 'Zippo Tracker';
export const ZIPPO_CLOUD_MARKER = '[Zippo Refill Tracker]';

// Requested only when user taps "Connect Google Calendar" — NEVER at initial sign-in.
export const GOOGLE_CALENDAR_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.app.created'
];

export type GoogleCalendarErrorCode = 'expired' | 'denied' | 'network' | 'unknown';

export class GoogleCalendarApiError extends Error {
  code: GoogleCalendarErrorCode;
  status?: number;

  constructor(code: GoogleCalendarErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'GoogleCalendarApiError';
    this.code = code;
    this.status = status;
  }
}

export interface GoogleCalendarSessionState {
  hasToken: boolean;
  tokenExpired: boolean;
  lastError: { code: GoogleCalendarErrorCode; message: string } | null;
}

// Strict in-memory token storage (never saved to localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let tokenExpiredFlag = false;
let lastSessionError: { code: GoogleCalendarErrorCode; message: string } | null = null;

const sessionListeners = new Set<() => void>();

function notifySessionListeners() {
  sessionListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function subscribeGoogleCalendarSession(listener: () => void): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

export function getGoogleCalendarSessionState(): GoogleCalendarSessionState {
  return {
    hasToken: Boolean(cachedAccessToken),
    tokenExpired: tokenExpiredFlag,
    lastError: lastSessionError
  };
}

export function hasGoogleCalendarToken(): boolean {
  return Boolean(cachedAccessToken);
}

export function setGoogleCalendarError(code: GoogleCalendarErrorCode, message: string): void {
  lastSessionError = { code, message };
  if (code === 'expired') {
    cachedAccessToken = null;
    tokenExpiredFlag = true;
  }
  notifySessionListeners();
}

export function clearGoogleCalendarError(): void {
  lastSessionError = null;
  notifySessionListeners();
}

export function markGoogleCalendarTokenExpired(
  message = 'Calendar sync paused. Tap to reconnect'
): void {
  cachedAccessToken = null;
  tokenExpiredFlag = true;
  lastSessionError = { code: 'expired', message };
  notifySessionListeners();
}

export function clearGoogleCalendarSession(): void {
  cachedAccessToken = null;
  tokenExpiredFlag = false;
  lastSessionError = null;
  notifySessionListeners();
}

// ------------------------------------------------------------------
// Incremental OAuth Scope Request (Triggered ONLY by Connect button)
// ------------------------------------------------------------------

export async function connectGoogleCalendarOAuth(hintEmail?: string | null): Promise<string> {
  const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();

  if (isNative) {
    try {
      const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
      let result: any;
      try {
        result = await FirebaseAuthentication.signInWithGoogle({
          skipNativeAuth: true,
          scopes: GOOGLE_CALENDAR_SCOPES
        });
      } catch (firstErr: any) {
        const firstMsg = String(firstErr?.message || '').toLowerCase();
        if (firstMsg.includes('cancel') || firstMsg.includes('denied')) {
          throw firstErr;
        }
        result = await FirebaseAuthentication.signInWithGoogle({
          skipNativeAuth: true,
          useCredentialManager: false,
          scopes: GOOGLE_CALENDAR_SCOPES
        });
      }

      const accessToken = result?.credential?.accessToken;
      if (!accessToken) {
        throw new GoogleCalendarApiError(
          'denied',
          'Could not obtain a Google Calendar access token on this device. Please ensure you allowed Calendar access or connect from the web app.'
        );
      }

      cachedAccessToken = accessToken;
      tokenExpiredFlag = false;
      lastSessionError = null;
      notifySessionListeners();
      return accessToken;
    } catch (err: any) {
      if (err instanceof GoogleCalendarApiError) {
        setGoogleCalendarError(err.code, err.message);
        throw err;
      }
      const msg = String(err?.message || '');
      const lower = msg.toLowerCase();
      if (lower.includes('cancel') || lower.includes('denied') || lower.includes('permission')) {
        const deniedMsg = 'Google Calendar permission was denied or canceled. Tap Connect Google Calendar and allow calendar access.';
        setGoogleCalendarError('denied', deniedMsg);
        throw new GoogleCalendarApiError('denied', deniedMsg);
      }
      const errMsg = msg || 'Unable to connect Google Calendar on Android.';
      setGoogleCalendarError('unknown', errMsg);
      throw new GoogleCalendarApiError('unknown', errMsg);
    }
  }

  // Web browser incremental auth via fresh GoogleAuthProvider (never touches initial login provider)
  const calProvider = new GoogleAuthProvider();
  for (const scope of GOOGLE_CALENDAR_SCOPES) {
    calProvider.addScope(scope);
  }
  const customParams: Record<string, string> = {
    prompt: 'consent',
    include_granted_scopes: 'true'
  };
  if (hintEmail) {
    customParams.login_hint = hintEmail;
  }
  calProvider.setCustomParameters(customParams);

  try {
    let result;
    if (auth.currentUser) {
      try {
        result = await reauthenticateWithPopup(auth.currentUser, calProvider);
      } catch (reauthErr: any) {
        if (
          reauthErr?.code === 'auth/user-mismatch' ||
          reauthErr?.code === 'auth/credential-already-in-use'
        ) {
          result = await signInWithPopup(auth, calProvider);
        } else {
          throw reauthErr;
        }
      }
    } else {
      result = await signInWithPopup(auth, calProvider);
    }

    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken;
    if (!accessToken) {
      throw new GoogleCalendarApiError(
        'denied',
        'No Google Calendar access token was granted. Please try connecting again and allow calendar permissions.'
      );
    }

    cachedAccessToken = accessToken;
    tokenExpiredFlag = false;
    lastSessionError = null;
    notifySessionListeners();
    return accessToken;
  } catch (err: any) {
    if (err instanceof GoogleCalendarApiError) {
      setGoogleCalendarError(err.code, err.message);
      throw err;
    }

    const code = err?.code || '';
    const rawMsg = String(err?.message || '');

    if (code === 'auth/popup-blocked') {
      const msg =
        'Google sign-in popup was blocked by your browser. Please allow popups for this site and tap Connect Google Calendar again.';
      setGoogleCalendarError('denied', msg);
      throw new GoogleCalendarApiError('denied', msg);
    }

    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      rawMsg.toLowerCase().includes('access_denied')
    ) {
      const msg =
        'Google Calendar permission was denied or the popup was closed before completion.';
      setGoogleCalendarError('denied', msg);
      throw new GoogleCalendarApiError('denied', msg);
    }

    const fallbackMsg = rawMsg || 'Failed to authorize Google Calendar access.';
    setGoogleCalendarError('unknown', fallbackMsg);
    throw new GoogleCalendarApiError('unknown', fallbackMsg);
  }
}

// ------------------------------------------------------------------
// Authenticated REST Fetch Wrapper (handles 401 & 403 cleanly)
// ------------------------------------------------------------------

async function calendarFetch<T = any>(
  path: string,
  options: RequestInit = {},
  allow404 = false
): Promise<T | null> {
  if (!cachedAccessToken) {
    const msg =
      'Google Calendar access token expired or is missing in this session. Tap Reconnect Google Calendar to refresh permissions.';
    markGoogleCalendarTokenExpired(msg);
    throw new GoogleCalendarApiError('expired', msg, 401);
  }

  let response: Response;
  try {
    response = await fetch(`${GOOGLE_CALENDAR_API_BASE}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${cachedAccessToken}`,
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
  } catch {
    const netMsg =
      'Network error while reaching Google Calendar. Check your internet connection and try again.';
    setGoogleCalendarError('network', netMsg);
    throw new GoogleCalendarApiError('network', netMsg);
  }

  if (allow404 && (response.status === 404 || response.status === 410)) {
    return null;
  }

  if (response.status === 401) {
    const msg =
      'Your Google Calendar token has expired. Tap Reconnect Google Calendar to continue syncing.';
    markGoogleCalendarTokenExpired(msg);
    throw new GoogleCalendarApiError('expired', msg, 401);
  }

  if (response.status === 403) {
    let apiReason = '';
    try {
      const body = await response.json();
      apiReason = body?.error?.message || '';
    } catch {
      // Ignore JSON parse failures
    }
    const lower = apiReason.toLowerCase();
    const msg = lower.includes('insufficient') || lower.includes('scope') || lower.includes('permission')
      ? 'Google Calendar permission was denied or missing required scope. Tap Reconnect Google Calendar and allow calendar access.'
      : apiReason
        ? `Google Calendar access denied (403): ${apiReason}`
        : 'Google Calendar permission denied (403). Please reconnect and grant Calendar permissions.';
    setGoogleCalendarError('denied', msg);
    throw new GoogleCalendarApiError('denied', msg, 403);
  }

  if (!response.ok) {
    let errDetail = `Google Calendar error (${response.status})`;
    try {
      const body = await response.json();
      if (body?.error?.message) errDetail = body.error.message;
    } catch {
      // Ignore
    }
    setGoogleCalendarError('unknown', errDetail);
    throw new GoogleCalendarApiError('unknown', errDetail, response.status);
  }

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  if (!text) return null;
  return JSON.parse(text) as T;
}

// ------------------------------------------------------------------
// Date / Time Helpers
// ------------------------------------------------------------------

const RRULE_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

export function getUserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatLocalWallDateTime(d: Date): string {
  return (
    `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}` +
    `T${pad2(d.getHours())}:${pad2(d.getMinutes())}:00`
  );
}

function computeNextWeeklyOccurrence(serviceDay: number, serviceTime: string): Date {
  const [hours, minutes] = (serviceTime || '10:00')
    .split(':')
    .map((v) => parseInt(v, 10) || 0);
  const now = new Date();
  const safeDay = ((serviceDay % 7) + 7) % 7;
  const daysUntil = (safeDay - now.getDay() + 7) % 7;
  const candidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntil,
    hours,
    minutes,
    0,
    0
  );
  return candidate;
}

// ------------------------------------------------------------------
// Dedicated "Zippo Tracker" Calendar Lookup & Creation
// ------------------------------------------------------------------

interface GoogleCalendarListEntry {
  id: string;
  summary?: string;
  accessRole?: string;
  primary?: boolean;
}

export async function ensureZippoTrackerCalendar(
  existingCalendarId?: string | null
): Promise<{ calendarId: string; calendarName: string; created: boolean }> {
  // 1. Verify existing saved calendar ID if present
  if (existingCalendarId) {
    const existing = await calendarFetch<{ id: string; summary?: string }>(
      `/calendars/${encodeURIComponent(existingCalendarId)}`,
      { method: 'GET' },
      true
    );
    if (existing?.id) {
      return {
        calendarId: existing.id,
        calendarName: existing.summary || ZIPPO_TRACKER_CALENDAR_NAME,
        created: false
      };
    }
  }

  // 2. Search calendarList for an existing writable "Zippo Tracker" calendar
  try {
    const listRes = await calendarFetch<{ items?: GoogleCalendarListEntry[] }>(
      '/users/me/calendarList?minAccessRole=writer',
      { method: 'GET' }
    );
    const matched = (listRes?.items || []).find(
      (item) => (item.summary || '').trim().toLowerCase() === ZIPPO_TRACKER_CALENDAR_NAME.toLowerCase()
    );
    if (matched?.id) {
      return {
        calendarId: matched.id,
        calendarName: matched.summary || ZIPPO_TRACKER_CALENDAR_NAME,
        created: false
      };
    }
  } catch (err) {
    // Re-throw expired/denied errors immediately; allow fallback to POST /calendars only for 404/list gaps
    if (err instanceof GoogleCalendarApiError && err.code === 'expired') {
      throw err;
    }
    if (err instanceof GoogleCalendarApiError && err.code === 'network') {
      throw err;
    }
    // If calendarList was denied because user only approved calendar.app.created, continue to POST /calendars
  }

  // 3. Create dedicated secondary calendar named "Zippo Tracker"
  const created = await calendarFetch<{ id: string; summary?: string }>('/calendars', {
    method: 'POST',
    body: JSON.stringify({
      summary: ZIPPO_TRACKER_CALENDAR_NAME,
      description: 'Weekly Zippo lighter servicing reminders and fuel refill log.',
      timeZone: getUserTimeZone()
    })
  });

  if (!created?.id) {
    throw new GoogleCalendarApiError(
      'unknown',
      'Google Calendar did not return an ID for the new "Zippo Tracker" calendar.'
    );
  }

  return {
    calendarId: created.id,
    calendarName: created.summary || ZIPPO_TRACKER_CALENDAR_NAME,
    created: true
  };
}

// ------------------------------------------------------------------
// Marked Event Lookup & Key Extraction (Dedup + Repair)
// ------------------------------------------------------------------

export interface GoogleCalendarApiEvent {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  recurrence?: string[];
  updated?: string;
}

export const WEEKLY_CLOUD_EVENT_KEY = 'weekly:recurring';

export function extractCloudEventKey(ev: GoogleCalendarApiEvent): string | null {
  const desc = ev.description || '';
  if (!desc.includes(ZIPPO_CLOUD_MARKER)) return null;

  const explicitKeyMatch = desc.match(/Event Key:\s*([^\s\r\n]+)/i);
  if (explicitKeyMatch?.[1]) {
    return explicitKeyMatch[1].trim();
  }

  const refillIdMatch = desc.match(/Refill ID:\s*([^\s\r\n]+)/i);
  if (refillIdMatch?.[1]) {
    return `refill:${refillIdMatch[1].trim()}`;
  }

  const summaryLower = (ev.summary || '').toLowerCase();
  if (
    ev.recurrence?.some((r) => r.includes('FREQ=WEEKLY')) ||
    summaryLower.includes('zippo servicing')
  ) {
    return WEEKLY_CLOUD_EVENT_KEY;
  }

  return null;
}

export async function findMarkedCloudEvents(
  calendarId: string
): Promise<GoogleCalendarApiEvent[]> {
  const results: GoogleCalendarApiEvent[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < 4; page++) {
    const params = new URLSearchParams({
      q: ZIPPO_CLOUD_MARKER,
      singleEvents: 'false',
      maxResults: '250',
      showDeleted: 'false'
    });
    if (pageToken) params.set('pageToken', pageToken);

    const data = await calendarFetch<{
      items?: GoogleCalendarApiEvent[];
      nextPageToken?: string;
    }>(`/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`, {
      method: 'GET'
    });

    for (const item of data?.items || []) {
      if (
        item.id &&
        item.status !== 'cancelled' &&
        (item.description || '').includes(ZIPPO_CLOUD_MARKER)
      ) {
        results.push(item);
      }
    }

    if (!data?.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  return results;
}

// ------------------------------------------------------------------
// Recurring Weekly Servicing / Cleaning Event
// ------------------------------------------------------------------

export interface WeeklyEventSyncParams {
  calendarId: string;
  existingEventId?: string | null;
  enabled: boolean;
  weeklyServiceDay: number;
  weeklyServiceTime: string;
  currentWeeklyTask?: WeeklyTask | null;
  prefetchedEvents?: GoogleCalendarApiEvent[];
}

export async function syncWeeklyServiceCloudEvent(
  params: WeeklyEventSyncParams
): Promise<string | null> {
  const {
    calendarId,
    existingEventId,
    enabled,
    weeklyServiceDay,
    weeklyServiceTime,
    currentWeeklyTask,
    prefetchedEvents
  } = params;

  const findExistingWeeklyId = async (): Promise<string | null> => {
    const list = prefetchedEvents ?? (await findMarkedCloudEvents(calendarId));
    const found = list.find((ev) => extractCloudEventKey(ev) === WEEKLY_CLOUD_EVENT_KEY);
    return found?.id || null;
  };

  if (!enabled) {
    const targetId = existingEventId || (await findExistingWeeklyId());
    if (targetId) {
      await calendarFetch(
        `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(targetId)}`,
        { method: 'DELETE' },
        true
      );
    }
    return null;
  }

  const timeZone = getUserTimeZone();
  const safeDay = ((weeklyServiceDay % 7) + 7) % 7;
  const byDay = RRULE_DAYS[safeDay];
  const startDate = computeNextWeeklyOccurrence(safeDay, weeklyServiceTime);
  const endDate = new Date(startDate.getTime() + 30 * 60 * 1000);

  const focusText = currentWeeklyTask?.focus
    ? `This week's focus: ${currentWeeklyTask.focus}`
    : 'Weekly Zippo lighter cleaning, wick trim, flint & cotton check.';

  const eventBody = {
    summary: '🧽 Zippo Servicing & Cleaning',
    description: `${focusText}\n\nOpen Zippo Refill Tracker to check off servicing steps.\nEvent Key: ${WEEKLY_CLOUD_EVENT_KEY}\n${ZIPPO_CLOUD_MARKER}`,
    start: {
      dateTime: formatLocalWallDateTime(startDate),
      timeZone
    },
    end: {
      dateTime: formatLocalWallDateTime(endDate),
      timeZone
    },
    recurrence: [`RRULE:FREQ=WEEKLY;BYDAY=${byDay}`]
  };

  if (existingEventId) {
    const updated = await calendarFetch<{ id?: string; status?: string }>(
      `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(existingEventId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(eventBody)
      },
      true
    );
    if (updated?.id && updated.status !== 'cancelled') {
      clearGoogleCalendarError();
      return updated.id;
    }
  }

  // Always check for an existing marked event before creating a duplicate
  const markedWeeklyId = await findExistingWeeklyId();
  if (markedWeeklyId && markedWeeklyId !== existingEventId) {
    const updated = await calendarFetch<{ id?: string; status?: string }>(
      `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(markedWeeklyId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(eventBody)
      },
      true
    );
    if (updated?.id && updated.status !== 'cancelled') {
      clearGoogleCalendarError();
      return updated.id;
    }
  }

  const created = await calendarFetch<{ id?: string }>(
    `/calendars/${encodeURIComponent(calendarId)}/events`,
    {
      method: 'POST',
      body: JSON.stringify(eventBody)
    }
  );

  clearGoogleCalendarError();
  return created?.id || null;
}

// ------------------------------------------------------------------
// Individual Refill Events (Date, Time, ML)
// ------------------------------------------------------------------

export function buildRefillCloudEventBody(refill: RefillRecord) {
  const startMs = new Date(refill.timestamp).getTime();
  const safeStart = Number.isNaN(startMs) ? new Date() : new Date(startMs);
  const safeEnd = new Date(safeStart.getTime() + 5 * 60 * 1000);
  const timeZone = getUserTimeZone();

  const detailLines = [
    `Amount: ${refill.amountMl} ML`,
    `Bottle: ${refill.bottleName || 'Default Bottle'}`,
    `Lighter: ${refill.lighterName || 'Standard Zippo'}`
  ];
  if (refill.notes?.trim()) {
    detailLines.push(`Notes: ${refill.notes.trim()}`);
  }
  detailLines.push(`Refill ID: ${refill.id}`);
  detailLines.push(`Event Key: refill:${refill.id}`);
  detailLines.push(ZIPPO_CLOUD_MARKER);

  return {
    summary: `⛽ Zippo Refill: ${refill.amountMl} ML`,
    description: detailLines.join('\n'),
    start: {
      dateTime: formatLocalWallDateTime(safeStart),
      timeZone
    },
    end: {
      dateTime: formatLocalWallDateTime(safeEnd),
      timeZone
    }
  };
}

function findMatchingCloudRefillEvent(
  events: GoogleCalendarApiEvent[],
  refill: RefillRecord
): GoogleCalendarApiEvent | undefined {
  const expectedKey = `refill:${refill.id}`;
  const exactByKey = events.find((ev) => extractCloudEventKey(ev) === expectedKey);
  if (exactByKey) return exactByKey;

  const targetMs = new Date(refill.timestamp).getTime();
  if (Number.isNaN(targetMs)) return undefined;

  return events.find((ev) => {
    if (!(ev.description || '').includes(ZIPPO_CLOUD_MARKER)) return false;
    const evStart = ev.start?.dateTime ? new Date(ev.start.dateTime).getTime() : NaN;
    if (Number.isNaN(evStart)) return false;
    return (
      Math.abs(evStart - targetMs) <= 60 * 1000 &&
      (ev.summary || '').toLowerCase().includes('zippo refill')
    );
  });
}

export async function upsertRefillCloudEvent(
  calendarId: string,
  refill: RefillRecord,
  prefetchedEvents?: GoogleCalendarApiEvent[]
): Promise<string | null> {
  const body = buildRefillCloudEventBody(refill);

  if (refill.gcalEventId) {
    const patched = await calendarFetch<{ id?: string; status?: string }>(
      `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(refill.gcalEventId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body)
      },
      true
    );
    if (patched?.id && patched.status !== 'cancelled') {
      clearGoogleCalendarError();
      return patched.id;
    }
  }

  // Check for existing marked event before creating a duplicate
  let candidateList = prefetchedEvents;
  if (!candidateList) {
    const res = await calendarFetch<{ items?: GoogleCalendarApiEvent[] }>(
      `/calendars/${encodeURIComponent(calendarId)}/events?q=${encodeURIComponent(refill.id)}&singleEvents=false&maxResults=25&showDeleted=false`,
      { method: 'GET' }
    ).catch(() => null);
    candidateList = (res?.items || []).filter(
      (ev) => ev.status !== 'cancelled' && (ev.description || '').includes(ZIPPO_CLOUD_MARKER)
    );
  }

  const existingMarked = findMatchingCloudRefillEvent(candidateList, refill);
  if (existingMarked?.id && existingMarked.id !== refill.gcalEventId) {
    const patched = await calendarFetch<{ id?: string; status?: string }>(
      `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(existingMarked.id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body)
      },
      true
    );
    if (patched?.id && patched.status !== 'cancelled') {
      clearGoogleCalendarError();
      return patched.id;
    }
  }

  const created = await calendarFetch<{ id?: string }>(
    `/calendars/${encodeURIComponent(calendarId)}/events`,
    {
      method: 'POST',
      body: JSON.stringify(body)
    }
  );
  clearGoogleCalendarError();
  return created?.id || null;
}

export async function deleteRefillCloudEvent(
  calendarId: string,
  eventId: string
): Promise<void> {
  if (!calendarId || !eventId) return;
  await calendarFetch(
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    { method: 'DELETE' },
    true
  );
  clearGoogleCalendarError();
}

export async function deleteAllTrackedCloudEvents(
  calendarId: string,
  weeklyEventId?: string | null,
  refills: RefillRecord[] = []
): Promise<number> {
  const idsToDelete = new Set<string>();
  if (weeklyEventId) idsToDelete.add(weeklyEventId);
  for (const r of refills) {
    if (r.gcalEventId) idsToDelete.add(r.gcalEventId);
  }

  try {
    const marked = await findMarkedCloudEvents(calendarId);
    for (const ev of marked) {
      if (ev.id) idsToDelete.add(ev.id);
    }
  } catch {
    // Fall back to locally tracked IDs
  }

  let removed = 0;
  for (const id of idsToDelete) {
    await calendarFetch(
      `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      true
    );
    removed++;
  }

  clearGoogleCalendarError();
  return removed;
}

export async function repairCloudCalendarEvents(
  calendarId: string,
  refills: RefillRecord[]
): Promise<{
  weeklyEventId: string | null;
  refillEventMap: Record<string, string>;
  linkedCount: number;
  duplicatesRemoved: number;
}> {
  const markedEvents = await findMarkedCloudEvents(calendarId);
  const grouped = new Map<string, GoogleCalendarApiEvent[]>();
  const refillById = new Map(refills.map((r) => [r.id, r]));

  for (const ev of markedEvents) {
    let key = extractCloudEventKey(ev);
    if (!key) {
      // Try timestamp matching for older marked refill events
      const evStart = ev.start?.dateTime ? new Date(ev.start.dateTime).getTime() : NaN;
      if (!Number.isNaN(evStart)) {
        const matchedRefill = refills.find(
          (r) => Math.abs(new Date(r.timestamp).getTime() - evStart) <= 60 * 1000
        );
        if (matchedRefill) key = `refill:${matchedRefill.id}`;
      }
    }
    if (!key) continue;
    const arr = grouped.get(key) || [];
    arr.push(ev);
    grouped.set(key, arr);
  }

  let weeklyEventId: string | null = null;
  const refillEventMap: Record<string, string> = {};
  let duplicatesRemoved = 0;

  for (const [key, list] of grouped.entries()) {
    // Keep the most recently updated event for each key
    const sorted = [...list].sort((a, b) => {
      const ta = a.updated ? new Date(a.updated).getTime() : 0;
      const tb = b.updated ? new Date(b.updated).getTime() : 0;
      return tb - ta;
    });
    const canonical = sorted[0];
    if (!canonical?.id) continue;

    if (key === WEEKLY_CLOUD_EVENT_KEY) {
      weeklyEventId = canonical.id;
    } else if (key.startsWith('refill:')) {
      const rId = key.slice('refill:'.length);
      if (refillById.has(rId)) {
        refillEventMap[rId] = canonical.id;
      }
    }

    for (let i = 1; i < sorted.length; i++) {
      const dup = sorted[i];
      if (!dup?.id || dup.id === canonical.id) continue;
      await calendarFetch(
        `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(dup.id)}`,
        { method: 'DELETE' },
        true
      ).catch(() => {});
      duplicatesRemoved++;
    }
  }

  clearGoogleCalendarError();
  return {
    weeklyEventId,
    refillEventMap,
    linkedCount: (weeklyEventId ? 1 : 0) + Object.keys(refillEventMap).length,
    duplicatesRemoved
  };
}
