import { describe, it, expect, vi } from 'vitest';
import { SessionUseCases } from './session-use-cases';
import type { UserSessionRepository } from './session-ports';
import { ok } from '@/lib/result';
import type { UserDeviceSession } from '@/domain/user/user-session';

describe('SessionUseCases', () => {
  const mockSession: UserDeviceSession = {
    id: 's-1',
    userId: 'u-1',
    sessionToken: 'token-1',
    deviceType: 'desktop',
    osName: 'macOS',
    browserName: 'Chrome',
    displayName: 'Chrome on macOS',
    deviceInfo: 'Mozilla/5.0...',
    ipAddress: '127.0.0.1',
    isActive: true,
    isCurrent: true,
    lastActiveAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  const mockRepo: UserSessionRepository = {
    getActiveSessions: vi.fn().mockResolvedValue(ok([mockSession])),
    revokeSession: vi.fn().mockResolvedValue(ok(true)),
    revokeAllOtherSessions: vi.fn().mockResolvedValue(ok(2)),
    touchSessionActivity: vi.fn().mockResolvedValue(ok(undefined)),
  };

  it('fails if userId is missing when fetching sessions', async () => {
    const useCases = new SessionUseCases(mockRepo);
    const result = await useCases.getActiveSessions('');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('unauthorized');
    }
  });

  it('delegates getActiveSessions when userId is present', async () => {
    const useCases = new SessionUseCases(mockRepo);
    const result = await useCases.getActiveSessions('u-1', 'token-1');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toHaveLength(1);
      expect(result.value[0].id).toBe('s-1');
    }
    expect(mockRepo.getActiveSessions).toHaveBeenCalledWith('u-1', 'token-1');
  });

  it('validates sessionId on revocation', async () => {
    const useCases = new SessionUseCases(mockRepo);
    const result = await useCases.revokeSession('u-1', '');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('invalid_input');
    }
  });

  it('revokes single session successfully', async () => {
    const useCases = new SessionUseCases(mockRepo);
    const result = await useCases.revokeSession('u-1', 's-2');
    expect(result.ok).toBe(true);
    expect(mockRepo.revokeSession).toHaveBeenCalledWith('u-1', 's-2');
  });

  it('validates currentSessionToken on revokeAllOtherSessions', async () => {
    const useCases = new SessionUseCases(mockRepo);
    const result = await useCases.revokeAllOtherSessions('u-1', '');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('invalid_input');
    }
  });

  it('revokes all other sessions successfully', async () => {
    const useCases = new SessionUseCases(mockRepo);
    const result = await useCases.revokeAllOtherSessions('u-1', 'token-1');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe(2);
    }
    expect(mockRepo.revokeAllOtherSessions).toHaveBeenCalledWith('u-1', 'token-1');
  });
});
