import { Capacitor } from '@capacitor/core';
import { auth } from '../firebase';

/**
 * Returns the effective API Base URL:
 * 1. Custom Server URL from Settings (stored in localStorage)
 * 2. VITE_API_BASE_URL environment variable
 * 3. Empty string on the web (falls back to relative path when running in same-origin browser)
 */
export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const customUrl = localStorage.getItem('zippo_custom_server_url');
    if (customUrl && customUrl.trim()) {
      return customUrl.trim().replace(/\/+$/, '');
    }
  }
  const envUrl = (import.meta.env.VITE_API_BASE_URL as string) || '';
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  return '';
}

/**
 * Checks whether an API server URL is configured or reachable.
 * In native Capacitor (Android), if neither VITE_API_BASE_URL nor customServerUrl is configured,
 * relative API calls would hit https://localhost/api/* which has no local server.
 */
export function isApiConfigured(): boolean {
  if (!Capacitor.isNativePlatform()) {
    return true; // Web browser can call same-origin Express server
  }
  const base = getApiBaseUrl();
  return Boolean(base && base.trim().length > 0);
}

/**
 * Resolves a full API URL given an endpoint path.
 * Ensures leading slash is handled cleanly and honors VITE_API_BASE_URL.
 */
export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (!base) {
    return cleanPath;
  }
  return `${base}${cleanPath}`;
}

/**
 * Authenticated fetch helper that automatically attaches Firebase ID Token
 * in the Authorization header: `Bearer <idToken>`.
 */
export async function fetchWithAuth(path: string, options: RequestInit = {}): Promise<Response> {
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

  return fetch(url, {
    ...options,
    headers,
  });
}
