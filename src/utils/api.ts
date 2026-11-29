import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { auth } from '../firebase';

/**
 * Baked-in backend API base URL for native Capacitor builds (Android / iOS).
 * Set via VITE_API_BASE_URL at build time.
 * On the web, relative URLs (/api/*) are used by default instead of this constant.
 */
export const API_BASE_URL: string = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || ''
)
  .trim()
  .replace(/\/+$/, '');

export const CUSTOM_SERVER_URL_STORAGE_KEY = 'zippo_custom_server_url';
export const API_TIMEOUT_MS = 10_000;
export const API_MAX_RETRIES = 1;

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
// GLOBAL AI SERVER REACHABILITY STATE
// ==========================================
let aiOfflineState: boolean =
  !isApiConfigured() ||
  (typeof navigator !== 'undefined' && navigator.onLine === false);

const statusListeners = new Set<(offline: boolean) => void>();

function notifyAiStatusListeners() {
  const effective = getEffectiveAiOfflineState();
  statusListeners.forEach((listener) => listener(effective));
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
  notifyAiStatusListeners();
}

if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => {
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
        if (response.status >= 500) {
          markAiOffline();
        } else {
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

      lastError = timedOut
        ? new Error('Request timed out (10s limit reached)')
        : err;

      if (attempt < totalAttempts - 1) {
        await sleep(350);
        continue;
      }
    }
  }

  if (trackReachability) {
    markAiOffline();
  }
  throw lastError instanceof Error ? lastError : new Error('Server unreachable');
}

/**
 * Authenticated fetch helper that automatically attaches Firebase ID Token
 * in the Authorization header: `Bearer <idToken>` and applies 10s timeout + 1 retry.
 */
export async function fetchWithAuth(path: string, options: RequestInit = {}): Promise<Response> {
  if (!isApiConfigured()) {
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
    markAiOffline();
    return {
      ok: false,
      durationMs: 0,
      url: '/api/health',
      error: 'No server URL configured for native app.'
    };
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
      if (isTestingActiveTarget) markAiOnline();
      return {
        ok: true,
        durationMs,
        url: targetUrl,
        status: response.status,
        time: data.time
      };
    }

    return {
      ok: false,
      durationMs,
      url: targetUrl,
      status: response.status,
      error: `HTTP ${response.status} ${response.statusText}`.trim()
    };
  } catch (err: any) {
    const durationMs = Math.round(performance.now() - start);
    if (isTestingActiveTarget) markAiOffline();
    return {
      ok: false,
      durationMs,
      url: targetUrl,
      error: err?.message || 'Connection failed'
    };
  }
}
