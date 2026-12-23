/**
 * Cozy, offline-first Web Audio API sound synthesizer.
 * Zero external audio files; gracefully unlocks AudioContext on first user gesture.
 */

const SOUND_STORAGE_KEY = 'vajeh_sound_enabled_v1';

let sharedAudioCtx: AudioContext | null = null;

export function loadSoundPreference(): boolean {
  try {
    const saved = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (saved === 'false') return false;
    if (saved === 'true') return true;
  } catch {
    // Ignore storage errors
  }
  return true;
}

export function saveSoundPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Browser may still require a direct gesture; ignore safely
    });
  }
  return sharedAudioCtx;
}

/**
 * Unlocks AudioContext cleanly on the first user interaction (tap, click, or keypress).
 */
export function unlockAudioContext(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

/**
 * Very soft, short, muted paper tap + air whoosh when flipping a flashcard.
 */
export function playCardFlipSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // 1. Soft filtered vellum brush (short shaped noise burst)
    const duration = 0.068;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.sin((i / sampleCount) * Math.PI);
      channelData[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + duration);
    filter.Q.value = 1.1;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(0.032, now + 0.015);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.01);

    // 2. Muted wooden tactile tap
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.045);

    const tapGain = ctx.createGain();
    tapGain.gain.setValueAtTime(0.0001, now);
    tapGain.gain.linearRampToValueAtTime(0.036, now + 0.006);
    tapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

    osc.connect(tapGain);
    tapGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  } catch {
    // Never break UX if audio synthesis fails
  }
}

/**
 * Gentle, warm ascending chime when finishing all due vocabulary reviews for the day.
 */
export function playDailyCompleteChime(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    // Warm F major 7 ascending arpeggio (F4, A4, C5, E5)
    const notes = [349.23, 440.0, 523.25, 659.25];

    const masterFilter = ctx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.value = 2100;
    masterFilter.connect(ctx.destination);

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.115;
      const isLast = idx === notes.length - 1;
      const release = isLast ? 0.95 : 0.62;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      // Quiet warm overtone
      const harmonic = ctx.createOscillator();
      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(freq * 2, start);

      const noteGain = ctx.createGain();
      noteGain.gain.setValueAtTime(0.0001, start);
      noteGain.gain.linearRampToValueAtTime(isLast ? 0.055 : 0.044, start + 0.024);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, start + release);

      const harmonicGain = ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.0001, start);
      harmonicGain.gain.linearRampToValueAtTime(0.008, start + 0.02);
      harmonicGain.gain.exponentialRampToValueAtTime(0.0001, start + release * 0.55);

      osc.connect(noteGain);
      harmonic.connect(harmonicGain);
      noteGain.connect(masterFilter);
      harmonicGain.connect(masterFilter);

      osc.start(start);
      harmonic.start(start);
      osc.stop(start + release + 0.04);
      harmonic.stop(start + release + 0.04);
    });
  } catch {
    // Ignore audio errors safely
  }
}

/**
 * Tiny soft confirmation pip when unmuting sound effects.
 */
export function playUnmutePip(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(554.37, now + 0.06);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    // Ignore audio errors
  }
}
