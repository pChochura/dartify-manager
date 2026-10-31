'use client';

/**
 * Mobile vibration and haptics utility for Dartify.
 */

export type VibrationPattern = 'pub_alert' | 'gentle' | 'single';

const PATTERNS: Record<VibrationPattern, number[]> = {
  // Urgent attention in a noisy pub: two sharp pulses followed by a longer buzz
  pub_alert: [200, 100, 200, 100, 450],
  // Gentle reminder: two softer pulses
  gentle: [150, 100, 150],
  // Quick confirmation
  single: [250],
};

/**
 * Triggers haptic vibration if supported by device and browser.
 */
export function triggerVibration(pattern: VibrationPattern = 'pub_alert'): boolean {
  if (typeof window === 'undefined') return false;

  try {
    if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
      const sequence = PATTERNS[pattern] || PATTERNS.pub_alert;
      return navigator.vibrate(sequence);
    }
  } catch {
    // Some browsers or webviews restrict vibration without user gesture
  }

  return false;
}

/**
 * Short haptic pulse for keypad taps and button clicks.
 */
export function triggerHaptic(duration = 20): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
      return navigator.vibrate(duration);
    }
  } catch {
    // Ignore restricted vibration
  }
  return false;
}

/**
 * Checks whether navigator.vibrate is supported in current environment.
 */
export function isVibrationSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'vibrate' in navigator && typeof navigator.vibrate === 'function';
}
