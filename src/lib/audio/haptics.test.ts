import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { triggerVibration, isVibrationSupported } from './haptics';

describe('haptics', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal('window', {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('detects vibration support accurately', () => {
    vi.stubGlobal('navigator', { vibrate: vi.fn() });
    expect(isVibrationSupported()).toBe(true);

    vi.stubGlobal('navigator', {});
    expect(isVibrationSupported()).toBe(false);
  });

  it('triggers vibration with appropriate patterns', () => {
    const vibrateMock = vi.fn().mockReturnValue(true);
    vi.stubGlobal('navigator', { vibrate: vibrateMock });

    expect(triggerVibration('pub_alert')).toBe(true);
    expect(vibrateMock).toHaveBeenCalledWith([200, 100, 200, 100, 450]);

    expect(triggerVibration('gentle')).toBe(true);
    expect(vibrateMock).toHaveBeenCalledWith([150, 100, 150]);

    expect(triggerVibration('single')).toBe(true);
    expect(vibrateMock).toHaveBeenCalledWith([250]);
  });
});
