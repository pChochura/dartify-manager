import { describe, it, expect } from 'vitest';
import { parseUserAgent, formatRelativeTime } from './user-session';

describe('user-session domain', () => {
  it('handles empty or missing user agent', () => {
    expect(parseUserAgent(null)).toEqual({
      deviceType: 'unknown',
      osName: 'Unknown OS',
      browserName: 'Unknown Browser',
      displayName: 'Unknown Device',
    });
    expect(parseUserAgent('')).toEqual({
      deviceType: 'unknown',
      osName: 'Unknown OS',
      browserName: 'Unknown Browser',
      displayName: 'Unknown Device',
    });
  });

  it('correctly identifies macOS and Chrome', () => {
    const ua = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
    const result = parseUserAgent(ua);
    expect(result.deviceType).toBe('desktop');
    expect(result.osName).toBe('macOS');
    expect(result.browserName).toBe('Chrome');
    expect(result.displayName).toBe('Chrome on macOS');
  });

  it('correctly identifies iPhone and Safari', () => {
    const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Mobile/15E148 Safari/604.1';
    const result = parseUserAgent(ua);
    expect(result.deviceType).toBe('mobile');
    expect(result.osName).toBe('iOS');
    expect(result.browserName).toBe('Safari');
    expect(result.displayName).toBe('Safari on iOS');
  });

  it('correctly identifies iPad as tablet', () => {
    const ua = 'Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1';
    const result = parseUserAgent(ua);
    expect(result.deviceType).toBe('tablet');
    expect(result.osName).toBe('iOS');
    expect(result.browserName).toBe('Safari');
  });

  it('correctly identifies Android mobile phone', () => {
    const ua = 'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.6312.80 Mobile Safari/537.36';
    const result = parseUserAgent(ua);
    expect(result.deviceType).toBe('mobile');
    expect(result.osName).toBe('Android');
    expect(result.browserName).toBe('Chrome');
    expect(result.displayName).toBe('Chrome on Android');
  });

  it('correctly identifies Windows and Edge', () => {
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36 Edg/123.0.0.0';
    const result = parseUserAgent(ua);
    expect(result.deviceType).toBe('desktop');
    expect(result.osName).toBe('Windows');
    expect(result.browserName).toBe('Edge');
    expect(result.displayName).toBe('Edge on Windows');
  });

  it('correctly identifies Linux and Firefox', () => {
    const ua = 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:124.0) Gecko/20100101 Firefox/124.0';
    const result = parseUserAgent(ua);
    expect(result.deviceType).toBe('desktop');
    expect(result.osName).toBe('Linux');
    expect(result.browserName).toBe('Firefox');
    expect(result.displayName).toBe('Firefox on Linux');
  });

  describe('formatRelativeTime', () => {
    it('handles empty or invalid inputs', () => {
      expect(formatRelativeTime(null)).toBe('');
      expect(formatRelativeTime('')).toBe('');
      expect(formatRelativeTime('invalid-date')).toBe('');
    });

    it('formats recent times in English', () => {
      const now = new Date();
      const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000).toISOString();
      expect(formatRelativeTime(tenMinutesAgo, 'en')).toBe('10 minutes ago');
    });

    it('formats recent times in Polish', () => {
      const now = new Date();
      const fiveHoursAgo = new Date(now.getTime() - 5 * 60 * 60 * 1000).toISOString();
      expect(formatRelativeTime(fiveHoursAgo, 'pl')).toContain('godz');
    });
  });
});
