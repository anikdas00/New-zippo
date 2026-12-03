// Launch Intro utilities:
// - Plays /sounds/zippo.mp3 (or synthesized Web Audio metallic click-open + flick fallback)
// - Controls fresh-launch-only latches so tab switches and background resumes never replay
// - Persists "Startup sound" and "Startup animation" preferences in localStorage

const STARTUP_SOUND_KEY = 'zippo_startup_sound_enabled';
const STARTUP_ANIMATION_KEY = 'zippo_startup_animation_enabled';

const STARTUP_VOLUME = 0.4; // ~40% volume
const MAX_AUDIO_DURATION_SEC = 1.45; // Strictly under 1.5s
const ZIPPO_AUDIO_URL = '/sounds/zippo.mp3';

export type StartupSoundSource = 'checking' | 'file' | 'fallback';

// Module-level latches: reset ONLY on a fresh JS bundle cold launch
let launchSoundTriggered = false;
let launchVisualTriggered = false;
let sharedAudioCtx: AudioContext | null = null;
let cachedZippoBuffer: AudioBuffer | null = null;
let soundSourceState: StartupSoundSource = 'checking';
const soundSourceListeners = new Set<() => void>();

function setSoundSource(next: StartupSoundSource): void {
  if (soundSourceState === next) return;
  soundSourceState = next;
  soundSourceListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore listener errors
    }
  });
}

export function getStartupSoundSource(): StartupSoundSource {
  return soundSourceState;
}

export function subscribeStartupSoundSource(listener: () => void): () => void {
  soundSourceListeners.add(listener);
  return () => {
    soundSourceListeners.delete(listener);
  };
}

export function isStartupSoundEnabled(): boolean {
  try {
    const val = localStorage.getItem(STARTUP_SOUND_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setStartupSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STARTUP_SOUND_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function isStartupAnimationEnabled(): boolean {
  try {
    const val = localStorage.getItem(STARTUP_ANIMATION_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setStartupAnimationEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STARTUP_ANIMATION_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function prefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

/**
 * Returns true ONCE per fresh app launch if startup animation is enabled
 * and the user has not enabled prefers-reduced-motion.
 */
export function consumeLaunchVisualIntro(): boolean {
  if (launchVisualTriggered) return false;
  launchVisualTriggered = true;

  if (!isStartupAnimationEnabled()) return false;
  if (prefersReducedMotion()) return false;
  return true;
}

function getAudioContextClass(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

function getOrCreateAudioContext(): AudioContext | null {
  try {
    if (sharedAudioCtx && sharedAudioCtx.state !== 'closed') {
      return sharedAudioCtx;
    }
    const Ctor = getAudioContextClass();
    if (!Ctor) return null;
    sharedAudioCtx = new Ctor();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Synthesizes a realistic metallic Zippo "click-open + flint flick" (~0.45s, <= 1.5s)
 * at ~40% volume using the Web Audio API.
 */
function playSynthesizedZippoClick(ctx: AudioContext): void {
  try {
    const now = ctx.currentTime + 0.01;
    const master = ctx.createGain();
    master.gain.setValueAtTime(STARTUP_VOLUME, now);
    master.connect(ctx.destination);

    // 1. Metallic cam spring snap + brass lid clink-open (0ms - 140ms)
    const snapNoise = ctx.createBufferSource();
    snapNoise.buffer = createNoiseBuffer(ctx, 0.018);
    const snapFilter = ctx.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(3400, now);
    snapFilter.Q.setValueAtTime(3.2, now);
    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.45, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    snapNoise.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(master);
    snapNoise.start(now);
    snapNoise.stop(now + 0.02);

    const clinkModes: Array<{
      freq: number;
      endFreq: number;
      type: OscillatorType;
      gain: number;
      dur: number;
    }> = [
      { freq: 2380, endFreq: 2330, type: 'triangle', gain: 0.28, dur: 0.11 },
      { freq: 4120, endFreq: 4090, type: 'sine', gain: 0.22, dur: 0.13 },
      { freq: 5860, endFreq: 5810, type: 'sine', gain: 0.12, dur: 0.08 }
    ];

    for (const mode of clinkModes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = mode.type;
      osc.frequency.setValueAtTime(mode.freq, now);
      osc.frequency.exponentialRampToValueAtTime(mode.endFreq, now + mode.dur);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(mode.gain, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, now + mode.dur);

      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + mode.dur + 0.01);
    }

    // 2. Flint wheel flick + spark (~240ms - 440ms)
    const flickStart = now + 0.23;

    const wheelNoise = ctx.createBufferSource();
    wheelNoise.buffer = createNoiseBuffer(ctx, 0.07);
    const wheelHp = ctx.createBiquadFilter();
    wheelHp.type = 'highpass';
    wheelHp.frequency.setValueAtTime(1800, flickStart);
    const wheelBp = ctx.createBiquadFilter();
    wheelBp.type = 'bandpass';
    wheelBp.frequency.setValueAtTime(2800, flickStart);
    wheelBp.frequency.exponentialRampToValueAtTime(6400, flickStart + 0.06);
    wheelBp.Q.setValueAtTime(2.0, flickStart);

    const wheelGain = ctx.createGain();
    wheelGain.gain.setValueAtTime(0.001, flickStart);
    wheelGain.gain.linearRampToValueAtTime(0.52, flickStart + 0.012);
    wheelGain.gain.exponentialRampToValueAtTime(0.001, flickStart + 0.068);

    wheelNoise.connect(wheelHp);
    wheelHp.connect(wheelBp);
    wheelBp.connect(wheelGain);
    wheelGain.connect(master);
    wheelNoise.start(flickStart);
    wheelNoise.stop(flickStart + 0.072);

    // Spark striker metallic tick
    const sparkTime = flickStart + 0.048;
    const sparkOsc = ctx.createOscillator();
    const sparkGain = ctx.createGain();
    sparkOsc.type = 'sine';
    sparkOsc.frequency.setValueAtTime(4600, sparkTime);
    sparkOsc.frequency.exponentialRampToValueAtTime(2800, sparkTime + 0.028);
    sparkGain.gain.setValueAtTime(0.24, sparkTime);
    sparkGain.gain.exponentialRampToValueAtTime(0.001, sparkTime + 0.032);
    sparkOsc.connect(sparkGain);
    sparkGain.connect(master);
    sparkOsc.start(sparkTime);
    sparkOsc.stop(sparkTime + 0.035);

    // Soft warm ignition puff
    const puffStart = flickStart + 0.06;
    const puffNoise = ctx.createBufferSource();
    puffNoise.buffer = createNoiseBuffer(ctx, 0.14);
    const puffLp = ctx.createBiquadFilter();
    puffLp.type = 'lowpass';
    puffLp.frequency.setValueAtTime(750, puffStart);
    puffLp.frequency.exponentialRampToValueAtTime(280, puffStart + 0.13);
    const puffGain = ctx.createGain();
    puffGain.gain.setValueAtTime(0.001, puffStart);
    puffGain.gain.linearRampToValueAtTime(0.16, puffStart + 0.025);
    puffGain.gain.exponentialRampToValueAtTime(0.001, puffStart + 0.135);
    puffNoise.connect(puffLp);
    puffLp.connect(puffGain);
    puffGain.connect(master);
    puffNoise.start(puffStart);
    puffNoise.stop(puffStart + 0.14);
  } catch {
    // Never surface audio errors
  }
}

function playDecodedBuffer(ctx: AudioContext, buffer: AudioBuffer): void {
  try {
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(STARTUP_VOLUME, now);

    const capped = buffer.duration > MAX_AUDIO_DURATION_SEC;
    if (capped) {
      gain.gain.setValueAtTime(STARTUP_VOLUME, now + MAX_AUDIO_DURATION_SEC - 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + MAX_AUDIO_DURATION_SEC);
    }

    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    if (capped) {
      source.stop(now + MAX_AUDIO_DURATION_SEC + 0.01);
    }
  } catch {
    playSynthesizedZippoClick(ctx);
  }
}

async function loadZippoAudioBuffer(
  ctx: AudioContext,
  forceRefresh = false
): Promise<AudioBuffer | null> {
  if (!forceRefresh && cachedZippoBuffer) {
    setSoundSource('file');
    return cachedZippoBuffer;
  }

  try {
    const res = await fetch(ZIPPO_AUDIO_URL, {
      cache: forceRefresh ? 'no-store' : 'no-cache'
    });
    if (!res.ok) {
      cachedZippoBuffer = null;
      setSoundSource('fallback');
      return null;
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    // Ignore SPA index.html fallback when file doesn't exist
    if (contentType.includes('text/html') || contentType.includes('application/json')) {
      cachedZippoBuffer = null;
      setSoundSource('fallback');
      return null;
    }

    const arrayBuffer = await res.arrayBuffer();
    if (!arrayBuffer || arrayBuffer.byteLength < 128) {
      cachedZippoBuffer = null;
      setSoundSource('fallback');
      return null;
    }

    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    cachedZippoBuffer = decoded;
    setSoundSource('file');
    return decoded;
  } catch {
    cachedZippoBuffer = null;
    setSoundSource('fallback');
    return null;
  }
}

/**
 * Checks whether /sounds/zippo.mp3 is present and decodable ("file")
 * or whether the built-in synthesized fallback will be used ("fallback").
 */
export async function detectStartupSoundSource(): Promise<'file' | 'fallback'> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) {
    setSoundSource('fallback');
    return 'fallback';
  }
  const buf = await loadZippoAudioBuffer(ctx, true);
  return buf ? 'file' : 'fallback';
}

function schedulePlayOnFirstTap(getBufferPromise: () => Promise<AudioBuffer | null>): void {
  if (typeof window === 'undefined') return;

  let handled = false;
  const events: Array<keyof WindowEventMap> = ['pointerdown', 'touchstart', 'keydown'];

  const cleanup = () => {
    for (const evt of events) {
      window.removeEventListener(evt, onFirstTap, { capture: true });
    }
  };

  const onFirstTap = () => {
    if (handled) return;
    handled = true;
    cleanup();

    try {
      const ctx = getOrCreateAudioContext();
      if (!ctx) return;

      // Call resume() synchronously within the user gesture stack
      const resumePromise =
        ctx.state === 'running'
          ? Promise.resolve()
          : ctx.resume().catch(() => {});

      void Promise.all([resumePromise, getBufferPromise()])
        .then(([, buf]) => {
          if (ctx.state !== 'running') return;
          if (buf) {
            playDecodedBuffer(ctx, buf);
          } else {
            playSynthesizedZippoClick(ctx);
          }
        })
        .catch(() => {});
    } catch {
      // Never surface audio errors
    }
  };

  for (const evt of events) {
    window.addEventListener(evt, onFirstTap, { capture: true, passive: true });
  }
}

/**
 * Plays the Zippo startup sound once per fresh app launch (if enabled in Settings).
 * Uses /sounds/zippo.mp3 if present, otherwise synthesizes a metallic Zippo click + flick.
 * If browser/WebView blocks autoplay, queues playback for the user's first tap silently.
 */
export async function playZippoStartupSound(): Promise<void> {
  if (launchSoundTriggered) return;
  launchSoundTriggered = true;

  if (!isStartupSoundEnabled()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const bufferPromise = loadZippoAudioBuffer(ctx);

    if (ctx.state !== 'running') {
      try {
        void ctx.resume().catch(() => {});
      } catch {
        // Ignore resume failure
      }
      // Give the runtime a brief tick to see if autoplay is permitted
      await new Promise((resolve) => setTimeout(resolve, 45));
    }

    if (ctx.state === 'running') {
      const buf = await bufferPromise;
      // Re-verify state in case WebView suspended during async fetch
      if ((ctx.state as AudioContextState) === 'running') {
        if (buf) {
          playDecodedBuffer(ctx, buf);
        } else {
          playSynthesizedZippoClick(ctx);
        }
        return;
      }
    }

    // Autoplay blocked by WebView / browser: play once on the user's first tap
    schedulePlayOnFirstTap(() => bufferPromise);
  } catch {
    // Never delay app or show an error
  }
}

/**
 * Manually plays the startup sound on demand (e.g. from Settings "Test startup sound").
 * Always checks /sounds/zippo.mp3 first and uses the synthesized click only as fallback.
 */
export async function testZippoStartupSound(): Promise<'file' | 'fallback'> {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) {
      setSoundSource('fallback');
      return 'fallback';
    }

    if (ctx.state !== 'running') {
      await ctx.resume().catch(() => {});
    }

    const buf = await loadZippoAudioBuffer(ctx, true);
    if (buf) {
      playDecodedBuffer(ctx, buf);
      return 'file';
    }

    playSynthesizedZippoClick(ctx);
    return 'fallback';
  } catch {
    setSoundSource('fallback');
    return 'fallback';
  }
}
