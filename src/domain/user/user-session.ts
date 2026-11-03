/**
 * Domain types and pure logic for user devices and sessions.
 * Language-agnostic, zero infrastructure/UI imports.
 */

export type DeviceType = 'desktop' | 'mobile' | 'tablet' | 'unknown';

export interface ParsedDeviceInfo {
  deviceType: DeviceType;
  osName: string;
  browserName: string;
  displayName: string;
}

export interface UserDeviceSession {
  id: string;
  userId: string;
  sessionToken: string;
  deviceType: DeviceType;
  osName: string;
  browserName: string;
  displayName: string;
  deviceInfo: string | null;
  ipAddress: string | null;
  isActive: boolean;
  isCurrent: boolean;
  lastActiveAt: string;
  createdAt: string;
  revokedAt?: string | null;
  revokedBy?: string | null;
}

/**
 * Pure user-agent string parser returning structured device, OS, and browser info.
 */
export function parseUserAgent(userAgent: string | null | undefined): ParsedDeviceInfo {
  if (!userAgent || typeof userAgent !== 'string' || userAgent.trim().length === 0) {
    return {
      deviceType: 'unknown',
      osName: 'Unknown OS',
      browserName: 'Unknown Browser',
      displayName: 'Unknown Device',
    };
  }

  const ua = userAgent.trim();

  // Detect Operating System
  let osName = 'Unknown OS';
  if (/iPad|iPhone|iPod/i.test(ua)) {
    osName = 'iOS';
  } else if (/Android/i.test(ua)) {
    osName = 'Android';
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    osName = 'macOS';
  } else if (/Windows NT/i.test(ua)) {
    osName = 'Windows';
  } else if (/CrOS/i.test(ua)) {
    osName = 'ChromeOS';
  } else if (/Linux/i.test(ua)) {
    osName = 'Linux';
  }

  // Detect Device Type
  let deviceType: DeviceType = 'desktop';
  if (/iPad|Tablet|(Android(?!.*Mobile))/i.test(ua)) {
    deviceType = 'tablet';
  } else if (/Mobile|iPhone|iPod|Android.*Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    deviceType = 'mobile';
  } else if (osName === 'macOS' || osName === 'Windows' || osName === 'Linux' || osName === 'ChromeOS') {
    deviceType = 'desktop';
  } else {
    deviceType = 'unknown';
  }

  // Detect Browser Name (order matters due to UA token inheritance)
  let browserName = 'Browser';
  if (/Edg\//i.test(ua)) {
    browserName = 'Edge';
  } else if (/OPR\/|Opera\//i.test(ua)) {
    browserName = 'Opera';
  } else if (/Chrome\/|CriOS\//i.test(ua)) {
    browserName = 'Chrome';
  } else if (/Firefox\/|FxiOS\//i.test(ua)) {
    browserName = 'Firefox';
  } else if (/Safari\//i.test(ua) && !/Chrome\/|CriOS\//i.test(ua)) {
    browserName = 'Safari';
  }

  const displayName = `${browserName} on ${osName}`;

  return {
    deviceType,
    osName,
    browserName,
    displayName,
  };
}

/**
 * Formats an ISO date string into human-friendly relative time (e.g., "5 minutes ago", "przed chwilą").
 */
export function formatRelativeTime(
  dateString: string | null | undefined,
  locale = 'en'
): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';

  const now = new Date();
  const diffInSeconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const diffInMinutes = Math.round(diffInSeconds / 60);
  const diffInHours = Math.round(diffInMinutes / 60);
  const diffInDays = Math.round(diffInHours / 24);

  try {
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    if (Math.abs(diffInMinutes) < 1) {
      return rtf.format(0, 'minute');
    }
    if (Math.abs(diffInMinutes) < 60) {
      return rtf.format(diffInMinutes, 'minute');
    }
    if (Math.abs(diffInHours) < 24) {
      return rtf.format(diffInHours, 'hour');
    }
    return rtf.format(diffInDays, 'day');
  } catch {
    return date.toLocaleDateString(locale, { dateStyle: 'short' });
  }
}
