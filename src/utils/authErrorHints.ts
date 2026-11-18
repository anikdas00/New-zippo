export interface SavedSignInError {
  code: string;
  message: string;
  hint: string;
  time: string;
}

export const LAST_SIGNIN_ERROR_KEY = 'zippo_last_signin_error';

export function getLoginErrorHint(code?: string, rawMessage?: string): { hint: string; rawCode: string } {
  const c = (code || '').toLowerCase();
  const m = (rawMessage || '').toLowerCase();
  const rawCode = code || (m.includes('code 10') || m.includes('10:') ? '10' : 'ERROR');

  if (m.includes('plugin is not implemented') || m.includes('unimplemented') || c.includes('unimplemented')) {
    return {
      hint: 'This build of the app is missing the Google sign-in plugin. Install the latest build.',
      rawCode: code || 'UNIMPLEMENTED'
    };
  }

  if (m.includes('developer error') || m.includes('code 10') || m.includes('10:') || c === '10' || c === 'code-10') {
    return {
      hint: "This build's signing key (SHA-1) is not registered in Firebase.",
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
