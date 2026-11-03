import { err, type Result } from '@/lib/result';
import type { UserDeviceSession } from '@/domain/user/user-session';
import type { UserSessionRepository } from './session-ports';

export class SessionUseCases {
  constructor(private readonly repository: UserSessionRepository) {}

  async getActiveSessions(userId: string, currentSessionToken?: string): Promise<Result<UserDeviceSession[]>> {
    if (!userId) {
      return err('unauthorized', 'User ID is required');
    }
    return this.repository.getActiveSessions(userId, currentSessionToken);
  }

  async revokeSession(userId: string, sessionId: string): Promise<Result<boolean>> {
    if (!userId) {
      return err('unauthorized', 'User ID is required');
    }
    if (!sessionId) {
      return err('invalid_input', 'Session ID is required');
    }
    return this.repository.revokeSession(userId, sessionId);
  }

  async revokeAllOtherSessions(userId: string, currentSessionToken: string): Promise<Result<number>> {
    if (!userId) {
      return err('unauthorized', 'User ID is required');
    }
    if (!currentSessionToken) {
      return err('invalid_input', 'Current session token is required to preserve active session');
    }
    return this.repository.revokeAllOtherSessions(userId, currentSessionToken);
  }
}
