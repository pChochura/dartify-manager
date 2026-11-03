import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type { UserSessionRepository } from '@/application/user/session-ports';
import { type UserDeviceSession, parseUserAgent, type DeviceType } from '@/domain/user/user-session';
import { ok, err, type Result } from '@/lib/result';

export function createUserSessionRepository(
  supabase: SupabaseClient<Database>
): UserSessionRepository {
  return {
    async getActiveSessions(
      userId: string,
      currentSessionToken?: string
    ): Promise<Result<UserDeviceSession[]>> {
      try {
        const { data, error } = await supabase
          .from('user_sessions')
          .select('*')
          .eq('user_id', userId)
          .eq('is_active', true)
          .order('last_active_at', { ascending: false });

        if (error) {
          return err('unexpected', error.message);
        }

        const sessions: UserDeviceSession[] = (data || []).map((row) => {
          const parsed = parseUserAgent(row.device_info);
          const deviceType: DeviceType = (row.device_type as DeviceType) || parsed.deviceType;
          const osName = row.os_name || parsed.osName;
          const browserName = row.browser_name || parsed.browserName;
          const displayName = `${browserName} on ${osName}`;
          const isCurrent = Boolean(currentSessionToken && row.session_token === currentSessionToken);

          return {
            id: row.id,
            userId: row.user_id,
            sessionToken: row.session_token,
            deviceType,
            osName,
            browserName,
            displayName,
            deviceInfo: row.device_info,
            ipAddress: row.ip_address,
            isActive: row.is_active ?? true,
            isCurrent,
            lastActiveAt: row.last_active_at || row.created_at || new Date().toISOString(),
            createdAt: row.created_at || new Date().toISOString(),
            revokedAt: row.revoked_at,
            revokedBy: row.revoked_by,
          };
        });

        // Ensure current device appears first in the list
        sessions.sort((a, b) => {
          if (a.isCurrent) return -1;
          if (b.isCurrent) return 1;
          return new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime();
        });

        return ok(sessions);
      } catch (e) {
        return err('unexpected', e instanceof Error ? e.message : 'Failed to query user sessions');
      }
    },

    async revokeSession(userId: string, sessionId: string): Promise<Result<boolean>> {
      try {
        const { data, error } = await supabase.rpc('revoke_user_session', {
          p_user_id: userId,
          p_session_id: sessionId,
        });

        if (error) {
          // Fallback to direct update if RPC is missing/pending
          const { error: updateError } = await supabase
            .from('user_sessions')
            .update({
              is_active: false,
              revoked_at: new Date().toISOString(),
              revoked_by: 'user',
            })
            .eq('id', sessionId)
            .eq('user_id', userId);

          if (updateError) {
            return err('unexpected', updateError.message);
          }
          return ok(true);
        }

        return ok(Boolean(data));
      } catch (e) {
        return err('unexpected', e instanceof Error ? e.message : 'Failed to revoke session');
      }
    },

    async revokeAllOtherSessions(
      userId: string,
      currentSessionToken: string
    ): Promise<Result<number>> {
      try {
        const { data, error } = await supabase.rpc('revoke_all_other_sessions', {
          p_user_id: userId,
          p_current_session_token: currentSessionToken,
        });

        if (error) {
          // Fallback to direct update
          const { error: updateError, count } = await supabase
            .from('user_sessions')
            .update({
              is_active: false,
              revoked_at: new Date().toISOString(),
              revoked_by: 'user',
            })
            .eq('user_id', userId)
            .neq('session_token', currentSessionToken)
            .eq('is_active', true);

          if (updateError) {
            return err('unexpected', updateError.message);
          }
          return ok(count ?? 0);
        }

        return ok(typeof data === 'number' ? data : 0);
      } catch (e) {
        return err('unexpected', e instanceof Error ? e.message : 'Failed to revoke all other sessions');
      }
    },

    async touchSessionActivity(
      userId: string,
      currentSessionToken: string,
      ipAddress?: string
    ): Promise<Result<void>> {
      try {
        await supabase.rpc('touch_session_activity', {
          p_user_id: userId,
          p_session_token: currentSessionToken,
          p_ip_address: ipAddress,
        });
        return ok(undefined);
      } catch {
        // Heartbeat failure shouldn't disrupt user requests
        return ok(undefined);
      }
    },
  };
}
