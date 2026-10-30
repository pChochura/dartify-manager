import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getStationSessionId,
  getStationDeviceToken,
  STATION_SESSION_ID_KEY,
  STATION_DEVICE_TOKEN_KEY,
} from './station-storage';

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class MockStorage {
  private store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  clear(): void {
    this.store.clear();
  }
}

describe('station-storage', () => {
  let mockStorage: MockStorage;

  beforeEach(() => {
    mockStorage = new MockStorage();
    vi.stubGlobal('window', { navigator: { userAgent: 'Chrome' } });
    vi.stubGlobal('localStorage', mockStorage);
    vi.stubGlobal('document', { cookie: '' });
  });

  it('generates a valid RFC4122 v4 UUID when no station session exists', () => {
    const id = getStationSessionId();
    expect(id).toMatch(UUID_V4_REGEX);
    expect(localStorage.getItem(STATION_SESSION_ID_KEY)).toBe(id);
  });

  it('re-uses an existing valid UUID from localStorage', () => {
    const validUuid = '12345678-1234-4234-8234-123456789abc';
    localStorage.setItem(STATION_SESSION_ID_KEY, validUuid);

    const id = getStationSessionId();
    expect(id).toBe(validUuid);
  });

  it('detects and overwrites legacy non-UUID station session strings with a valid UUID', () => {
    localStorage.setItem(STATION_SESSION_ID_KEY, 'st-m71a4f00-abc1234');

    const id = getStationSessionId();
    expect(id).toMatch(UUID_V4_REGEX);
    expect(id).not.toBe('st-m71a4f00-abc1234');
    expect(localStorage.getItem(STATION_SESSION_ID_KEY)).toBe(id);
  });

  it('detects and overwrites station-ssr string with a valid UUID', () => {
    localStorage.setItem(STATION_SESSION_ID_KEY, 'station-ssr');

    const id = getStationSessionId();
    expect(id).toMatch(UUID_V4_REGEX);
    expect(id).not.toBe('station-ssr');
    expect(localStorage.getItem(STATION_SESSION_ID_KEY)).toBe(id);
  });

  it('generates a valid fallback token for getStationDeviceToken', () => {
    const token = getStationDeviceToken();
    expect(token).toBeTruthy();
    expect(localStorage.getItem(STATION_DEVICE_TOKEN_KEY)).toBe(token);
  });
});
