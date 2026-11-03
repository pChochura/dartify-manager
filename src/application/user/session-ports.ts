import type { Result } from '@/lib/result';
import type { UserDeviceSession } from '@/domain/user/user-session';

export interface UserSessionRepository {
  getActiveSessions(userId: string, currentSessionToken?: string): Promise<Result<UserDeviceSession[]>>;
  revokeSession(userId: string, sessionId: string): Promise<Result<boolean>>;
  revokeAllOtherSessions(userId: string, currentSessionToken: string): Promise<Result<number>>;
  touchSessionActivity(userId: string, currentSessionToken: string, ipAddress?: string): Promise<Result<void>>;
}
