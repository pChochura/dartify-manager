'use client';

/**
 * Pure Web Audio API Sound Synthesizer for Dartify.
 * Zero external MP3 assets, zero network latency, 100% offline-ready.
 */

export type SoundTone =
  | 'classic_chime'
  | 'modern_triad'
  | 'crisp_bell'
  | 'urgent_staccato'
  | 'referee_call'
  | 'victory_fanfare';

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    if (!AudioContextClass) return null;

    if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
      sharedAudioContext = new AudioContextClass();
    }

    if (sharedAudioContext.state === 'suspended') {
      sharedAudioContext.resume().catch(() => {
        // May fail if user hasn't interacted yet
      });
    }

    return sharedAudioContext;
  } catch {
    return null;
  }
}

/**
 * Plays a synthesized tone using Web Audio API.
 * @param tone The tone recipe to play.
 * @param volume Volume level from 0 to 1 (default 0.7).
 */
export function playSynthesizedTone(tone: SoundTone, volume = 0.7): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(Math.max(0, Math.min(1, volume)), ctx.currentTime);
  masterGain.connect(ctx.destination);

  const now = ctx.currentTime;

  switch (tone) {
    case 'classic_chime': {
      // Classic airport / venue 2-tone: D5 (587Hz) -> A5 (880Hz)
      playToneSegment(ctx, masterGain, 587.33, now, 0.22, 'sine');
      playToneSegment(ctx, masterGain, 880.0, now + 0.18, 0.45, 'sine');
      break;
    }

    case 'modern_triad': {
      // Ascending major chord triad: C5 (523Hz) -> E5 (659Hz) -> G5 (784Hz)
      playToneSegment(ctx, masterGain, 523.25, now, 0.14, 'triangle');
      playToneSegment(ctx, masterGain, 659.25, now + 0.12, 0.14, 'triangle');
      playToneSegment(ctx, masterGain, 783.99, now + 0.24, 0.4, 'sine');
      break;
    }

    case 'crisp_bell': {
      // Pure crystalline bell tone (880Hz) with natural decay
      playToneSegment(ctx, masterGain, 880.0, now, 0.5, 'sine');
      playToneSegment(ctx, masterGain, 1760.0, now, 0.25, 'sine', 0.2); // Harmonious overtone
      break;
    }

    case 'urgent_staccato': {
      // Fast, alert double blip: 1046.5Hz (C6)
      playToneSegment(ctx, masterGain, 1046.5, now, 0.08, 'sine');
      playToneSegment(ctx, masterGain, 1046.5, now + 0.11, 0.15, 'sine');
      break;
    }

    case 'referee_call': {
      // Authoritative two-tone: G4 (392Hz) -> C5 (523Hz)
      playToneSegment(ctx, masterGain, 392.0, now, 0.18, 'triangle');
      playToneSegment(ctx, masterGain, 523.25, now + 0.15, 0.4, 'sine');
      break;
    }

    case 'victory_fanfare': {
      // Upbeat victory arpeggio: C5 -> E5 -> G5 -> C6
      playToneSegment(ctx, masterGain, 523.25, now, 0.12, 'triangle');
      playToneSegment(ctx, masterGain, 659.25, now + 0.1, 0.12, 'triangle');
      playToneSegment(ctx, masterGain, 783.99, now + 0.2, 0.12, 'triangle');
      playToneSegment(ctx, masterGain, 1046.5, now + 0.3, 0.5, 'sine');
      break;
    }
  }
}

function playToneSegment(
  ctx: AudioContext,
  destination: AudioNode,
  frequency: number,
  startTime: number,
  duration: number,
  type: OscillatorType,
  relativeGain = 1.0
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startTime);

  // Attack and decay envelope
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(relativeGain, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.05);
}
