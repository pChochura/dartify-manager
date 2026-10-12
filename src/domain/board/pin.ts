import { err, ok, type Result } from '@/lib/result';

/** Generates a four-digit station PIN from an injectable random source. */
export function generatePin(random: () => number = Math.random): string {
  return String(Math.floor(1000 + random() * 9000));
}

export interface BoardCredentials {
  pin: string | null;
  pinVersion: number | null;
  sessionToken: string | null;
}

export type PinVerification =
  | { kind: 'granted'; pinVersion: number; sessionToken: string | null; needsNewSessionToken: boolean }
  | { kind: 'pin_generated'; pin: string; granted: boolean }
  | { kind: 'denied' };

/**
 * Decides the outcome of a PIN entry. A board that has no PIN yet gets one
 * generated; entering exactly that value is still accepted (legacy behaviour).
 */
export function planPinVerification(
  credentials: BoardCredentials,
  enteredPin: string,
  random: () => number = Math.random
): PinVerification {
  const entered = enteredPin.trim();

  if (!credentials.pin) {
    const pin = generatePin(random);
    return { kind: 'pin_generated', pin, granted: entered === pin };
  }

  if (credentials.pin.trim() !== entered) return { kind: 'denied' };

  return {
    kind: 'granted',
    pinVersion: credentials.pinVersion || 1,
    sessionToken: credentials.sessionToken,
    needsNewSessionToken: !credentials.sessionToken,
  };
}

/** Rotating the PIN bumps the version and issues a new token, revoking every open panel. */
export function planPinRotation(
  currentVersion: number | null,
  random: () => number = Math.random
): { pin: string; pinVersion: number } {
  return { pin: generatePin(random), pinVersion: (currentVersion || 1) + 1 };
}

export function authorizeOrganizer(organizerId: string | null, userId: string): Result<true> {
  // A board without a known organizer is not blocked (matches previous behaviour).
  if (organizerId && organizerId !== userId) return err('unauthorized', 'Unauthorized: Organizer only.');
  return ok(true);
}
