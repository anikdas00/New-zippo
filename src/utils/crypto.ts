/**
 * Web Crypto API Salted PBKDF2 Password Hashing
 * Secure client-side hashing without plain text storage.
 */

// Generate random cryptographic salt
export function generateSaltHex(length = 16): string {
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return bytesToHex(array);
}

// Convert bytes to hex string
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Convert hex string to Uint8Array
function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
  }
  return bytes;
}

// Hash password with PBKDF2 using SHA-256 and 100,000 iterations
export async function hashPassword(
  password: string,
  saltHex?: string
): Promise<{ hashHex: string; saltHex: string }> {
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const finalSaltHex = saltHex || bytesToHex(salt);

  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits', 'deriveKey']
  );

  const saltBytes = hexToBytes(finalSaltHex);
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes as any,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return {
    hashHex: bytesToHex(new Uint8Array(derivedBits)),
    saltHex: finalSaltHex,
  };
}

// Verify entered password against stored salted hash
export async function verifyPassword(
  password: string,
  storedHashHex: string,
  storedSaltHex: string
): Promise<boolean> {
  if (!password || !storedHashHex || !storedSaltHex) return false;
  try {
    const { hashHex } = await hashPassword(password, storedSaltHex);
    return hashHex === storedHashHex;
  } catch (err) {
    console.error('Password verification failed:', err);
    return false;
  }
}

// Local rate-limiter: 5 wrong attempts triggers a 1-minute lockout
const LOCKOUT_KEY = 'zippo_pwd_lockout_until';
const ATTEMPTS_KEY = 'zippo_pwd_attempts';

export function checkLockout(): { locked: boolean; secondsRemaining: number } {
  try {
    const lockoutUntilStr = localStorage.getItem(LOCKOUT_KEY);
    if (lockoutUntilStr) {
      const until = parseInt(lockoutUntilStr, 10);
      const diffSec = Math.ceil((until - Date.now()) / 1000);
      if (diffSec > 0) {
        return { locked: true, secondsRemaining: diffSec };
      } else {
        localStorage.removeItem(LOCKOUT_KEY);
        localStorage.removeItem(ATTEMPTS_KEY);
      }
    }
  } catch {}
  return { locked: false, secondsRemaining: 0 };
}

export function recordFailedAttempt(): { locked: boolean; secondsRemaining: number; attemptsLeft: number } {
  try {
    const attempts = parseInt(localStorage.getItem(ATTEMPTS_KEY) || '0', 10) + 1;
    localStorage.setItem(ATTEMPTS_KEY, String(attempts));

    if (attempts >= 5) {
      const lockoutUntil = Date.now() + 60 * 1000; // 1 minute
      localStorage.setItem(LOCKOUT_KEY, String(lockoutUntil));
      return { locked: true, secondsRemaining: 60, attemptsLeft: 0 };
    }
    return { locked: false, secondsRemaining: 0, attemptsLeft: 5 - attempts };
  } catch {
    return { locked: false, secondsRemaining: 0, attemptsLeft: 3 };
  }
}

export function resetFailedAttempts(): void {
  try {
    localStorage.removeItem(LOCKOUT_KEY);
    localStorage.removeItem(ATTEMPTS_KEY);
  } catch {}
}
