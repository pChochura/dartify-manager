/** Swaps a loopback host for the LAN IP so QR codes are reachable from other devices. */
export function resolveShareOrigin(origin: string, lanIp: string | null): string {
  if (!origin) return '';
  const isLoopback = origin.includes('localhost') || origin.includes('127.0.0.1');
  return isLoopback && lanIp ? origin.replace(/localhost|127\.0\.0\.1/, lanIp) : origin;
}
