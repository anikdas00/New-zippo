import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { auth } from '../firebase';

const DEFAULT_NATIVE_API_BASE_URL =
  'https://ais-pre-47osqfkrime6nk6wumkeb2-981367796718.asia-southeast1.run.app';

/**
 * Baked-in backend API base URL for native Capacitor builds (Android / iOS).
 * Set via VITE_API_BASE_URL at build time.
 * On the web, relative URLs (/api/*) are used by default instead of this constant.
 */
export const API_BASE_URL: string = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
  DEFAULT_NATIVE_API_BASE_URL
)
  .trim()
  .replace(/\/+$/, '');

export const CUSTOM_SERVER_URL_STORAGE_KEY = 'zippo_custom_server_url';
export const API_TIMEOUT_MS = 10_000;
export const API_MAX_RETRIES = 1;

export type ApiErrorKind = 'cors' | 'timeout' | 'http' | 'network' | 'config';

export interface ApiErrorRecord {
  kind: ApiErrorKind;
  summary: string;
  detail: string;
  status?: number;
  url: string;
  time: string;
}

function normalizeBaseUrl(raw?: string | null): string {
  if (!raw) return '';
  return raw.trim().replace(/\/+$/, '');
}

export function getCustomServerUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    return normalizeBaseUrl(localStorage.getItem(CUSTOM_SERVER_URL_STORAGE_KEY));
  } catch {
    return '';
  }
}

export function saveCustomServerUrl(url: string): void {
  if (typeof window === 'undefined') return;
  try {
    const cleaned = normalizeBaseUrl(url);
    if (cleaned) {
      localStorage.setItem(CUSTOM_SERVER_URL_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(CUSTOM_SERVER_URL_STORAGE_KEY);
    }
    // Reset offline latch so the new override can be tested/used right away
    resetAiServerStatus();
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Returns the effective API Base URL:
 * 1. Advanced override: Settings "Custom server URL" (stored in localStorage)
 * 2. On native platforms (Android/iOS Capacitor): API_BASE_URL (from VITE_API_BASE_URL)
 * 3. On the web: '' (keeps relative /api/* URLs)
 */
export function getApiBaseUrl(): string {
  const customUrl = getCustomServerUrl();
  if (customUrl) {
    return customUrl;
  }
  if (Capacitor.isNativePlatform()) {
    return API_BASE_URL;
  }
  return '';
}

export interface ServerUrlInfo {
  url: string;
  source: 'custom' | 'default';
  healthUrl: string;
}

/**
 * Returns the exact server URL currently in use and whether it is default or custom.
 */
export function getServerUrlInfo(): ServerUrlInfo {
  const customUrl = getCustomServerUrl();
  if (customUrl) {
    return {
      url: customUrl,
      source: 'custom',
      healthUrl: `${customUrl}/api/health`
    };
  }
  if (Capacitor.isNativePlatform()) {
    return {
      url: API_BASE_URL,
      source: 'default',
      healthUrl: API_BASE_URL ? `${API_BASE_URL}/api/health` : '/api/health'
    };
  }
  const webOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? normalizeBaseUrl(window.location.origin)
      : '';
  return {
    url: webOrigin || 'Same-origin (/api)',
    source: 'default',
    healthUrl: webOrigin ? `${webOrigin}/api/health` : '/api/health'
  };
}

/**
 * Checks whether an API server URL is configured for the current platform.
 */
export function isApiConfigured(): boolean {
  if (!Capacitor.isNativePlatform()) {
    return true; // Web uses relative same-origin URLs
  }
  return Boolean(getApiBaseUrl());
}

/**
 * Resolves a full API URL given an endpoint path.
 */
export function apiUrl(path: string, overrideBaseUrl?: string): string {
  const base =
    overrideBaseUrl !== undefined ? normalizeBaseUrl(overrideBaseUrl) : getApiBaseUrl();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (!base) {
    return cleanPath;
  }
  return `${base}${cleanPath}`;
}

// ==========================================
// GLOBAL AI SERVER REACHABILITY & ERROR STATE
// ==========================================
let aiOfflineState: boolean =
  !isApiConfigured() ||
  (typeof navigator !== 'undefined' && navigator.onLine === false);

let lastApiErrorState: ApiErrorRecord | null = !isApiConfigured()
  ? {
      kind: 'config',
      summary: 'Config missing',
      detail: 'No API server URL is configured for this build.',
      url: '/api/health',
      time: new Date().toISOString()
    }
  : null;

const statusListeners = new Set<(offline: boolean) => void>();
const errorListeners = new Set<(error: ApiErrorRecord | null) => void>();
const healthListeners = new Set<(result: (ApiHealthResult & { checkedAt: string }) | null) => void>();

export type LastHealthResult = ApiHealthResult & { checkedAt: string };
let lastHealthResultState: LastHealthResult | null = null;

function notifyAiStatusListeners() {
  const effective = getEffectiveAiOfflineState();
  statusListeners.forEach((listener) => listener(effective));
}

function notifyErrorListeners() {
  errorListeners.forEach((listener) => listener(lastApiErrorState));
}

function setLastHealthResult(result: ApiHealthResult): void {
  lastHealthResultState = {
    ...result,
    checkedAt: new Date().toISOString()
  };
  healthListeners.forEach((listener) => listener(lastHealthResultState));
}

export function getLastHealthResult(): LastHealthResult | null {
  return lastHealthResultState;
}

export function useLastHealthResult(): LastHealthResult | null {
  const [res, setRes] = useState<LastHealthResult | null>(() => lastHealthResultState);

  useEffect(() => {
    setRes(lastHealthResultState);
    const listener = (next: LastHealthResult | null) => setRes(next);
    healthListeners.add(listener);
    return () => {
      healthListeners.delete(listener);
    };
  }, []);

  return res;
}

export function getLastApiError(): ApiErrorRecord | null {
  return lastApiErrorState;
}

export function setLastApiError(error: ApiErrorRecord | null): void {
  lastApiErrorState = error;
  notifyErrorListeners();
}

export function clearLastApiError(): void {
  if (lastApiErrorState !== null) {
    lastApiErrorState = null;
    notifyErrorListeners();
  }
}

export function useLastApiError(): ApiErrorRecord | null {
  const [err, setErr] = useState<ApiErrorRecord | null>(() => lastApiErrorState);

  useEffect(() => {
    setErr(lastApiErrorState);
    const listener = (next: ApiErrorRecord | null) => setErr(next);
    errorListeners.add(listener);
    return () => {
      errorListeners.delete(listener);
    };
  }, []);

  return err;
}

function getEffectiveAiOfflineState(): boolean {
  if (!isApiConfigured()) return true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  return aiOfflineState;
}

export function isAiOffline(): boolean {
  return getEffectiveAiOfflineState();
}

export function markAiOffline(): void {
  if (!aiOfflineState) {
    aiOfflineState = true;
    notifyAiStatusListeners();
  }
}

export function markAiOnline(): void {
  if (aiOfflineState) {
    aiOfflineState = false;
    notifyAiStatusListeners();
  }
}

export function resetAiServerStatus(): void {
  aiOfflineState = !isApiConfigured();
  if (isApiConfigured()) {
    lastApiErrorState = null;
  } else {
    lastApiErrorState = {
      kind: 'config',
      summary: 'Config missing',
      detail: 'No API server URL is configured for this build.',
      url: '/api/health',
      time: new Date().toISOString()
    };
  }
  notifyErrorListeners();
  notifyAiStatusListeners();
}

if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => {
    setLastApiError({
      kind: 'network',
      summary: 'Device Offline',
      detail: 'Device has no active network connection.',
      url: apiUrl('/api/health'),
      time: new Date().toISOString()
    });
    markAiOffline();
  });
  window.addEventListener('online', () => {
    resetAiServerStatus();
  });
}

export function useAiOfflineStatus(): boolean {
  const [offline, setOffline] = useState<boolean>(() => getEffectiveAiOfflineState());

  useEffect(() => {
    setOffline(getEffectiveAiOfflineState());
    const listener = (nextOffline: boolean) => setOffline(nextOffline);
    statusListeners.add(listener);
    return () => {
      statusListeners.delete(listener);
    };
  }, []);

  return offline;
}

// ==========================================
// ERROR CLASSIFICATION HELPER
// ==========================================
function isCrossOriginUrl(targetUrl: string): boolean {
  if (typeof window === 'undefined') return false;
  if (!/^https?:\/\//i.test(targetUrl)) return false;
  try {
    const parsed = new URL(targetUrl);
    return parsed.origin !== window.location.origin;
  } catch {
    return false;
  }
}

export function classifyFetchFailure(
  url: string,
  err: unknown,
  timedOut: boolean
): ApiErrorRecord {
  const now = new Date().toISOString();
  const message = err instanceof Error ? err.message : String(err || '');
  const name = err instanceof Error ? err.name : '';

  if (timedOut || name === 'TimeoutError' || /timed out/i.test(message)) {
    return {
      kind: 'timeout',
      summary: 'Timeout (10s limit)',
      detail: 'Request exceeded the 10 second timeout without a server response.',
      url,
      time: now
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      kind: 'network',
      summary: 'Device Offline',
      detail: 'Device reports no active internet connection.',
      url,
      time: now
    };
  }

  const looksLikeCorsOrFetchBlock =
    err instanceof TypeError ||
    /failed to fetch|load failed|networkerror|cors|preflight/i.test(message);

  if (isCrossOriginUrl(url) && looksLikeCorsOrFetchBlock) {
    return {
      kind: 'cors',
      summary: 'CORS / Connection blocked',
      detail: `Cross-origin request blocked by CORS policy or server unreachable (${message || 'Failed to fetch'}).`,
      url,
      time: now
    };
  }

  return {
    kind: 'network',
    summary: 'Network Error',
    detail: message || 'Unable to reach server.',
    url,
    time: now
  };
}

// ==========================================
// TIMEOUT + RETRY FETCH HELPER (10s + 1 retry)
// ==========================================
function isRetryableStatus(status: number): boolean {
  return status >= 500;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithTimeoutAndRetry(
  url: string,
  options: RequestInit = {},
  {
    timeoutMs = API_TIMEOUT_MS,
    retries = API_MAX_RETRIES,
    trackReachability = true
  }: {
    timeoutMs?: number;
    retries?: number;
    trackReachability?: boolean;
  } = {}
): Promise<Response> {
  const totalAttempts = Math.max(1, 1 + retries);
  const externalSignal = options.signal;
  let lastError: unknown;
  let lastClassifiedError: ApiErrorRecord | null = null;

  for (let attempt = 0; attempt < totalAttempts; attempt++) {
    if (externalSignal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const controller = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => {
      controller.abort(externalSignal?.reason);
    };

    if (externalSignal) {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort(new DOMException('Request timed out after 10 seconds', 'TimeoutError'));
    }, timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }

      if (isRetryableStatus(response.status) && attempt < totalAttempts - 1) {
        await sleep(350);
        continue;
      }

      if (trackReachability) {
        if (!response.ok) {
          let serverError = '';
          let code = '';
          try {
            const payload = await response.clone().json();
            if (payload && typeof payload === 'object') {
              serverError = String(payload.error || payload.message || '');
              code = String(payload.code || '');
            }
          } catch {
            // Non-JSON error body
          }

          setLastApiError({
            kind: 'http',
            status: response.status,
            summary: `HTTP ${response.status}${code ? ` (${code})` : ''}`,
            detail: serverError || response.statusText || `Server returned HTTP ${response.status}`,
            url,
            time: new Date().toISOString()
          });

          if (response.status >= 500 || response.status === 404) {
            markAiOffline();
          } else {
            markAiOnline();
          }
        } else {
          clearLastApiError();
          markAiOnline();
        }
      }

      return response;
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }

      if (externalSignal?.aborted) {
        throw err;
      }

      lastClassifiedError = classifyFetchFailure(url, err, timedOut);
      lastError = timedOut
        ? new Error(lastClassifiedError.summary)
        : err;

      if (attempt < totalAttempts - 1) {
        await sleep(350);
        continue;
      }
    }
  }

  if (trackReachability) {
    if (lastClassifiedError) {
      setLastApiError(lastClassifiedError);
    }
    markAiOffline();
  }
  throw lastError instanceof Error ? lastError : new Error(lastClassifiedError?.summary || 'Server unreachable');
}

/**
 * Authenticated fetch helper that automatically attaches Firebase ID Token
 * in the Authorization header: `Bearer <idToken>` and applies 10s timeout + 1 retry.
 */
export async function fetchWithAuth(path: string, options: RequestInit = {}): Promise<Response> {
  if (!isApiConfigured()) {
    setLastApiError({
      kind: 'config',
      summary: 'Config missing',
      detail: 'AI server URL is not configured.',
      url: path,
      time: new Date().toISOString()
    });
    markAiOffline();
    throw new Error('AI server URL is not configured.');
  }

  const url = apiUrl(path);
  const headers = new Headers(options.headers || {});

  try {
    const currentUser = auth.currentUser;
    if (currentUser) {
      const idToken = await currentUser.getIdToken();
      if (idToken) {
        headers.set('Authorization', `Bearer ${idToken}`);
      }
    }
  } catch (err) {
    console.warn('Failed to attach Firebase ID Token to request:', err);
  }

  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  return fetchWithTimeoutAndRetry(url, {
    ...options,
    headers
  });
}

export interface ApiHealthResult {
  ok: boolean;
  durationMs: number;
  url: string;
  status?: number;
  time?: string;
  error?: string;
  errorKind?: ApiErrorKind;
  detail?: string;
}

/**
 * Tests backend connectivity against GET /api/health with a 10s timeout and 1 retry.
 */
export async function testApiHealth(overrideBaseUrl?: string): Promise<ApiHealthResult> {
  const cleanedOverride =
    overrideBaseUrl !== undefined ? normalizeBaseUrl(overrideBaseUrl) : undefined;
  const effectiveBase =
    cleanedOverride && cleanedOverride.length > 0 ? cleanedOverride : getApiBaseUrl();

  if (Capacitor.isNativePlatform() && !effectiveBase) {
    const record: ApiErrorRecord = {
      kind: 'config',
      summary: 'Config missing',
      detail: 'No server URL configured for native app.',
      url: '/api/health',
      time: new Date().toISOString()
    };
    setLastApiError(record);
    markAiOffline();
    const result: ApiHealthResult = {
      ok: false,
      durationMs: 0,
      url: '/api/health',
      errorKind: 'config',
      error: record.summary,
      detail: record.detail
    };
    setLastHealthResult(result);
    return result;
  }

  const targetUrl = apiUrl('/api/health', cleanedOverride && cleanedOverride.length > 0 ? cleanedOverride : undefined);
  const start = performance.now();
  const isTestingActiveTarget = !cleanedOverride || cleanedOverride === getApiBaseUrl();

  try {
    const response = await fetchWithTimeoutAndRetry(
      targetUrl,
      { method: 'GET' },
      { trackReachability: isTestingActiveTarget }
    );
    const durationMs = Math.round(performance.now() - start);

    if (response.ok) {
      const data = await response.json().catch(() => ({}));
      if (isTestingActiveTarget) {
        clearLastApiError();
        markAiOnline();
      }
      const result: ApiHealthResult = {
        ok: true,
        durationMs,
        url: targetUrl,
        status: response.status,
        time: data.time
      };
      if (isTestingActiveTarget) {
        setLastHealthResult(result);
      }
      return result;
    }

    let serverError = '';
    let code = '';
    try {
      const errBody = await response.json();
      if (errBody && typeof errBody === 'object') {
        serverError = String(errBody.error || errBody.message || '');
        code = String(errBody.code || '');
      }
    } catch {
      // Ignore parse error
    }

    const summary = `HTTP ${response.status}${code ? ` (${code})` : ''}`;
    const detail = serverError || response.statusText || `Server returned HTTP ${response.status}`;

    if (isTestingActiveTarget) {
      setLastApiError({
        kind: 'http',
        status: response.status,
        summary,
        detail,
        url: targetUrl,
        time: new Date().toISOString()
      });
    }

    const result: ApiHealthResult = {
      ok: false,
      durationMs,
      url: targetUrl,
      status: response.status,
      errorKind: 'http',
      error: summary,
      detail
    };
    if (isTestingActiveTarget) {
      setLastHealthResult(result);
    }
    return result;
  } catch (err: any) {
    const durationMs = Math.round(performance.now() - start);
    const classified = classifyFetchFailure(
      targetUrl,
      err,
      Boolean(err instanceof Error && /timed out/i.test(err.message))
    );
    if (isTestingActiveTarget) {
      setLastApiError(classified);
      markAiOffline();
    }
    const result: ApiHealthResult = {
      ok: false,
      durationMs,
      url: targetUrl,
      errorKind: classified.kind,
      error: classified.summary,
      detail: classified.detail
    };
    if (isTestingActiveTarget) {
      setLastHealthResult(result);
    }
    return result;
  }
}
