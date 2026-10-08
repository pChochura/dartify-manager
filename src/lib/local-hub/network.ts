import os from 'os';

export interface LanInterface {
  name: string;
  address: string;
  netmask: string;
  family: 'IPv4';
  mac: string;
}

export interface LocalHubConfig {
  primaryIp: string;
  port: number;
  mDnsHost: string;
  interfaces: LanInterface[];
  isHotspotLike: boolean;
}

export interface HubEndpoints {
  lanDashboardUrl: string;
  lanJoinUrl?: string;
  lanTvUrl?: string;
  mDnsDashboardUrl: string;
  mDnsJoinUrl?: string;
  mDnsTvUrl?: string;
}

/**
 * Returns all active non-internal IPv4 network interfaces on this machine.
 */
export function getLanIpAddresses(): LanInterface[] {
  const interfaces = os.networkInterfaces();
  const validIps: LanInterface[] = [];

  for (const [name, netList] of Object.entries(interfaces)) {
    if (!netList) continue;
    for (const net of netList) {
      // Ignore IPv6 and internal loopback (127.0.0.1)
      if (net.family === 'IPv4' && !net.internal) {
        validIps.push({
          name,
          address: net.address,
          netmask: net.netmask,
          family: 'IPv4',
          mac: net.mac,
        });
      }
    }
  }

  return validIps;
}

/**
 * Determines the primary LAN IPv4 address for local hub broadcasting.
 * Prioritizes standard Wi-Fi / private subnets (192.168.x.x, 10.x.x.x, 172.16-31.x.x).
 */
export function getPrimaryLanIp(): string {
  const ips = getLanIpAddresses();
  if (ips.length === 0) {
    return '127.0.0.1';
  }

  // 1. Prioritize Wi-Fi (en0 on Mac, wlan0 on Linux) with 192.168.x.x or 10.x.x.x
  const wifiOrPrivate = ips.find(
    (i) =>
      (i.address.startsWith('192.168.') || i.address.startsWith('10.')) &&
      (i.name.includes('en0') || i.name.includes('wlan') || i.name.includes('Wi-Fi'))
  );
  if (wifiOrPrivate) return wifiOrPrivate.address;

  // 2. Any 192.168.x.x
  const standardHome = ips.find((i) => i.address.startsWith('192.168.'));
  if (standardHome) return standardHome.address;

  // 3. Any 10.x.x.x
  const classA = ips.find((i) => i.address.startsWith('10.'));
  if (classA) return classA.address;

  // 4. Any 172.16-31.x.x
  const classB = ips.find((i) => {
    const parts = i.address.split('.').map(Number);
    return parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31;
  });
  if (classB) return classB.address;

  // 5. Fallback to first available interface
  return ips[0].address;
}

/**
 * Returns complete local hub configuration.
 */
export function getLocalHubConfig(port: number = 8080): LocalHubConfig {
  const primaryIp = getPrimaryLanIp();
  const interfaces = getLanIpAddresses();

  // Mobile hotspots commonly assign 172.20.10.x (iPhone) or 192.168.43.x (Android)
  const isHotspotLike =
    primaryIp.startsWith('172.20.10.') || primaryIp.startsWith('192.168.43.');

  return {
    primaryIp,
    port,
    mDnsHost: 'dartify.local',
    interfaces,
    isHotspotLike,
  };
}

/**
 * Builds standard pairing URLs for player check-in, TV scoreboard, and organizer dashboard.
 */
export function getHubEndpoints(
  options: {
    tournamentSlug?: string;
    tournamentId?: string;
    port?: number;
    ip?: string;
  } = {}
): HubEndpoints {
  const port = options.port ?? 8080;
  const ip = options.ip ?? getPrimaryLanIp();
  const mDns = 'dartify.local';

  const portSuffix = port === 80 ? '' : `:${port}`;

  const lanBase = `http://${ip}${portSuffix}`;
  const mDnsBase = `http://${mDns}${portSuffix}`;

  return {
    lanDashboardUrl: `${lanBase}/dashboard`,
    lanJoinUrl: options.tournamentSlug ? `${lanBase}/join/${options.tournamentSlug}` : undefined,
    lanTvUrl: options.tournamentId ? `${lanBase}/tv/${options.tournamentId}` : undefined,
    mDnsDashboardUrl: `${mDnsBase}/dashboard`,
    mDnsJoinUrl: options.tournamentSlug ? `${mDnsBase}/join/${options.tournamentSlug}` : undefined,
    mDnsTvUrl: options.tournamentId ? `${mDnsBase}/tv/${options.tournamentId}` : undefined,
  };
}
