import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type {
  OrganizerApplicationRecord,
  OrganizerApplicationRepository,
  ReviewOrganizerApplicationInput,
  SubmitOrganizerApplicationInput,
  UserAccessProfile,
} from '@/application/admin/organizer-application-ports';
import { UserRole, OrganizerStatus } from '@/domain/user/role';
import { err, ok, Result } from '@/lib/result';

export type Db = SupabaseClient<Database>;

export function createSupabaseOrganizerApplicationRepository(db: Db): OrganizerApplicationRepository {
  return {
    async getUserAccessProfile(userId: string): Promise<UserAccessProfile | null> {
      const { data, error } = await db
        .from('profiles')
        .select('id, email, role, organizer_status, organizer_approved_at, organizer_rejection_reason')
        .eq('id', userId)
        .maybeSingle();

      if (error || !data) return null;

      return {
        id: data.id,
        email: data.email,
        role: (data.role || 'player') as UserRole,
        organizerStatus: (data.organizer_status || 'none') as OrganizerStatus,
        organizerApprovedAt: data.organizer_approved_at,
        organizerRejectionReason: data.organizer_rejection_reason,
      };
    },

    async getPendingApplicationForUser(userId: string): Promise<OrganizerApplicationRecord | null> {
      const { data, error } = await db
        .from('organizer_applications')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error || !data) return null;

      return {
        id: data.id,
        userId: data.user_id,
        venueName: data.venue_name,
        city: data.city,
        phone: data.phone,
        notes: data.notes,
        status: data.status as OrganizerStatus,
        rejectionReason: data.rejection_reason,
        createdAt: data.created_at,
        reviewedAt: data.reviewed_at,
        reviewedBy: data.reviewed_by,
      };
    },

    async submitApplication(
      userId: string,
      input: SubmitOrganizerApplicationInput
    ): Promise<Result<{ applicationId: string }>> {
      if (input.fullName) {
        await db
          .from('profiles')
          .update({
            full_name: input.fullName.trim(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', userId);
      }

      const { data, error } = await db.rpc('submit_organizer_application', {
        p_venue_name: input.venueName?.trim() || '',
        p_city: input.city,
        p_phone: input.phone,
        p_notes: input.notes,
      });

      if (error) {
        return err('unexpected', error.message);
      }

      const res = data as { success?: boolean; application_id?: string } | null;
      if (!res?.application_id) {
        return err('unexpected', 'failedToCreateApplication');
      }

      return ok({ applicationId: res.application_id });
    },

    async listApplications(filter?: { status?: OrganizerStatus }): Promise<OrganizerApplicationRecord[]> {
      let query = db
        .from('organizer_applications')
        .select(`
          id,
          user_id,
          venue_name,
          city,
          phone,
          notes,
          status,
          rejection_reason,
          created_at,
          reviewed_at,
          reviewed_by,
          profiles:user_id (
            email,
            full_name,
            nickname
          )
        `)
        .order('created_at', { ascending: false });

      if (filter?.status) {
        query = query.eq('status', filter.status);
      }

      const { data, error } = await query;
      if (error || !data) return [];

      interface ApplicationWithProfileRow {
        id: string;
        user_id: string;
        venue_name: string;
        city: string | null;
        phone: string | null;
        notes: string | null;
        status: string;
        rejection_reason: string | null;
        created_at: string;
        reviewed_at: string | null;
        reviewed_by: string | null;
        profiles: {
          email: string;
          full_name: string | null;
          nickname: string | null;
        } | null;
      }

      return (data as unknown as ApplicationWithProfileRow[]).map((row) => ({
        id: row.id,
        userId: row.user_id,
        venueName: row.venue_name,
        city: row.city,
        phone: row.phone,
        notes: row.notes,
        status: row.status as OrganizerStatus,
        rejectionReason: row.rejection_reason,
        createdAt: row.created_at,
        reviewedAt: row.reviewed_at,
        reviewedBy: row.reviewed_by,
        applicant: row.profiles
          ? {
              email: row.profiles.email,
              fullName: row.profiles.full_name,
              nickname: row.profiles.nickname,
            }
          : undefined,
      }));
    },

    async reviewApplication(
      adminUserId: string,
      input: ReviewOrganizerApplicationInput
    ): Promise<Result<{ status: string }>> {
      const { data, error } = await db.rpc('admin_review_organizer_application', {
        p_application_id: input.applicationId,
        p_decision: input.decision,
        p_reason: input.reason,
      });

      if (error) {
        return err('unexpected', error.message);
      }

      const res = data as { success?: boolean; status?: string } | null;
      return ok({ status: res?.status || input.decision });
    },
  };
}
