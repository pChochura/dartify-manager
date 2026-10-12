import { describe, expect, it } from 'vitest';
import { resolveShareOrigin } from './share-origin';

describe('resolveShareOrigin', () => {
  it('replaces localhost with the LAN ip', () => {
    expect(resolveShareOrigin('http://localhost:3000', '192.168.1.5')).toBe('http://192.168.1.5:3000');
    expect(resolveShareOrigin('http://127.0.0.1:3000', '10.0.0.2')).toBe('http://10.0.0.2:3000');
  });
  it('keeps public origins and handles missing data', () => {
    expect(resolveShareOrigin('https://app.example.com', '10.0.0.2')).toBe('https://app.example.com');
    expect(resolveShareOrigin('http://localhost:3000', null)).toBe('http://localhost:3000');
    expect(resolveShareOrigin('', '10.0.0.2')).toBe('');
  });
});
