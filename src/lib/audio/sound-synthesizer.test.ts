import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { playSynthesizedTone, type SoundTone } from './sound-synthesizer';

describe('playSynthesizedTone', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.window = originalWindow;
  });

  it('safely handles missing window or AudioContext without throwing', () => {
    // @ts-expect-error test undefined window
    globalThis.window = undefined;
    expect(() => playSynthesizedTone('classic_chime')).not.toThrow();
  });

  it('initializes oscillator and gain nodes when AudioContext is present', () => {
    const startMock = vi.fn();
    const stopMock = vi.fn();
    const connectMock = vi.fn();
    const setValueAtTimeMock = vi.fn();
    const exponentialRampToValueAtTimeMock = vi.fn();

    class MockAudioContext {
      currentTime = 0;
      destination = {};
      state = 'running';
      createOscillator() {
        return {
          type: 'sine',
          frequency: { setValueAtTime: setValueAtTimeMock },
          connect: connectMock,
          start: startMock,
          stop: stopMock,
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: setValueAtTimeMock,
            exponentialRampToValueAtTime: exponentialRampToValueAtTimeMock,
          },
          connect: connectMock,
        };
      }
      resume() {
        return Promise.resolve();
      }
    }

    globalThis.window = {
      AudioContext: MockAudioContext as unknown as typeof AudioContext,
    } as unknown as Window & typeof globalThis;

    const tones: SoundTone[] = [
      'classic_chime',
      'modern_triad',
      'crisp_bell',
      'urgent_staccato',
      'referee_call',
      'victory_fanfare',
    ];

    for (const tone of tones) {
      expect(() => playSynthesizedTone(tone, 0.7)).not.toThrow();
    }

    expect(startMock).toHaveBeenCalled();
    expect(stopMock).toHaveBeenCalled();
  });
});
