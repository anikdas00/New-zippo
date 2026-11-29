export interface SavedSignInError {
  code: string;
  message: string;
  hint: string;
  time: string;
}

export const LAST_SIGNIN_ERROR_KEY = 'zippo_last_signin_error';

export const APP_SIGNING_SHA1_HINT =
  ((import.meta as any).env?.VITE_EXPECTED_SHA1 as string | undefined)?.trim() ||
  '72:02:74:3F:5F:83:DD:57:C1:28:6A:14:DD:91:07:34:B4:7D:0D:02';

export function isGoogleCode10Error(code?: string, rawMessage?: string): boolean {
  const c = (code || '').trim().toLowerCase();
  const m = (rawMessage || '').trim().toLowerCase();
  return (
    c === '10' ||
    c === 'code-10' ||
    c === 'auth/10' ||
    c === 'developer_error' ||
    c === 'developer error' ||
    m.includes('developer error') ||
    m.includes('developer_error') ||
    m.includes('sha-1 mismatch') ||
    /\bcode\s*10\b/.test(m) ||
    /\bstatus_code\s*=?\s*10\b/.test(m) ||
    /\bapiexception:\s*10\b/.test(m) ||
    /\b10:\s/.test(m)
  );
}

export function getLoginErrorHint(code?: string, rawMessage?: string): { hint: string; rawCode: string } {
  const c = (code || '').toLowerCase();
  const m = (rawMessage || '').toLowerCase();
  const code10 = isGoogleCode10Error(code, rawMessage);
  const rawCode = code || (code10 ? '10' : 'ERROR');

  if (m.includes('plugin is not implemented') || m.includes('unimplemented') || c.includes('unimplemented')) {
    return {
      hint: 'This build of the app is missing the Google sign-in plugin. Install the latest build.',
      rawCode: code || 'UNIMPLEMENTED'
    };
  }

  if (code10) {
    return {
      hint: 'SHA-1 mismatch in Firebase',
      rawCode: code || '10'
    };
  }

  if (
    c === '12501' ||
    c === '16' ||
    m.includes('12501') ||
    m.includes('cancelled') ||
    m.includes('canceled') ||
    c.includes('cancel') ||
    c.includes('popup-closed-by-user') ||
    c.includes('cancelled-popup-request')
  ) {
    return {
      hint: 'Sign-in was cancelled.',
      rawCode: code || 'CANCELLED'
    };
  }

  if (
    c.includes('network') ||
    m.includes('network') ||
    m.includes('offline') ||
    m.includes('unavailable') ||
    c.includes('unavailable')
  ) {
    return {
      hint: 'No internet connection.',
      rawCode: code || 'NETWORK_ERROR'
    };
  }

  return {
    hint: rawMessage || 'Sign-in failed. Please try again.',
    rawCode: code || 'UNKNOWN_ERROR'
  };
}

export function saveLastSignInError(code: string | undefined, message: string): SavedSignInError {
  const { hint, rawCode } = getLoginErrorHint(code, message);
  const errorObj: SavedSignInError = {
    code: rawCode,
    message,
    hint,
    time: new Date().toISOString()
  };
  try {
    localStorage.setItem(LAST_SIGNIN_ERROR_KEY, JSON.stringify(errorObj));
  } catch (e) {
    console.warn('Failed to save last sign-in error:', e);
  }
  return errorObj;
}

export function getLastSignInError(): SavedSignInError | null {
  try {
    const raw = localStorage.getItem(LAST_SIGNIN_ERROR_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearLastSignInError(): void {
  try {
    localStorage.removeItem(LAST_SIGNIN_ERROR_KEY);
  } catch (e) {
    console.warn('Failed to clear last sign-in error:', e);
  }
}
