export const PIN_LENGTH = 4;

export function appendDigit(pin: string, digit: string): string {
  return pin.length < PIN_LENGTH && /^\d$/.test(digit) ? pin + digit : pin;
}

export function removeLastDigit(pin: string): string {
  return pin.slice(0, -1);
}

export function isPinComplete(pin: string): boolean {
  return pin.length === PIN_LENGTH;
}

/** A station is revoked when the organizer regenerated the PIN (version changed). */
export function isPinVersionRevoked(remoteVersion: number | null | undefined, activeVersion: number): boolean {
  return Boolean(remoteVersion) && remoteVersion !== activeVersion;
}
