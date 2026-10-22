import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type { ClubRow, ClubMembershipRow } from '@/types/rows';
import type { ClubRepository, ClubMembershipRepository } from '@/application/club/ports';
import type {
  Club,
  ClubMembership,
  ClubMembershipStatus,
} from '@/domain/club/types';
import { err, ok } from '@/lib/result';

export type Db = SupabaseClient<Database>;

export function mapClubRowToClub(row: ClubRow): Club {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    logoUrl: row.logo_url,
    city: row.city,
    address: row.address,
    website: row.website,
    requiresApproval: row.requires_approval,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapClubMembershipRowToMembership(row: ClubMembershipRow): ClubMembership {
  return {
    id: row.id,
    clubId: row.club_id,
    userId: row.user_id,
    status: row.status as ClubMembershipStatus,
    requestedAt: row.requested_at,
    decidedAt: row.decided_at,
    decidedBy: row.decided_by,
  };
}

export function createSupabaseClubRepository(db: Db): ClubRepository {
  return {
    async create(data) {
      const { data: row, error } = await db
        .from('clubs')
        .insert({
          owner_id: data.ownerId,
          name: data.name,
          slug: data.slug,
          description: data.description,
          logo_url: data.logoUrl,
          city: data.city,
          address: data.address,
          website: data.website,
          requires_approval: data.requiresApproval,
        })
        .select('*')
        .single();

      if (error || !row) {
        return err('unexpected', error?.message || 'Failed to create club.');
      }
      return ok(mapClubRowToClub(row));
    },

    async update(id, ownerId, updates) {
      const payload: Database['public']['Tables']['clubs']['Update'] = {
        updated_at: new Date().toISOString(),
      };
      if (updates.name !== undefined) payload.name = updates.name;
      if (updates.slug !== undefined) payload.slug = updates.slug;
      if (updates.description !== undefined) payload.description = updates.description;
      if (updates.logoUrl !== undefined) payload.logo_url = updates.logoUrl;
      if (updates.city !== undefined) payload.city = updates.city;
      if (updates.address !== undefined) payload.address = updates.address;
      if (updates.website !== undefined) payload.website = updates.website;
      if (updates.requiresApproval !== undefined) payload.requires_approval = updates.requiresApproval;

      const { data: row, error } = await db
        .from('clubs')
        .update(payload)
        .eq('id', id)
        .eq('owner_id', ownerId)
        .select('*')
        .maybeSingle();

      if (error || !row) {
        return err('unexpected', error?.message || 'Failed to update club.');
      }
      return ok(mapClubRowToClub(row));
    },

    async delete(id, ownerId) {
      const { error } = await db
        .from('clubs')
        .delete()
        .eq('id', id)
        .eq('owner_id', ownerId);

      if (error) {
        return err('unexpected', error.message);
      }
      return ok(true);
    },

    async getById(id) {
      const { data: row } = await db.from('clubs').select('*').eq('id', id).maybeSingle();
      return row ? mapClubRowToClub(row) : null;
    },

    async getBySlug(slug) {
      const { data: row } = await db.from('clubs').select('*').eq('slug', slug).maybeSingle();
      return row ? mapClubRowToClub(row) : null;
    },

    async listByOwner(ownerId) {
      const { data: clubs } = await db
        .from('clubs')
        .select('*')
        .eq('owner_id', ownerId)
        .order('created_at', { ascending: false });

      if (!clubs || clubs.length === 0) return [];

      const clubIds = clubs.map((c) => c.id);
      const { data: memberships } = await db
        .from('club_memberships')
        .select('club_id, status')
        .in('club_id', clubIds)
        .in('status', ['approved', 'pending']);

      const approvedCounts = new Map<string, number>();
      const pendingCounts = new Map<string, number>();

      for (const m of memberships ?? []) {
        if (m.status === 'approved') {
          approvedCounts.set(m.club_id, (approvedCounts.get(m.club_id) ?? 0) + 1);
        } else if (m.status === 'pending') {
          pendingCounts.set(m.club_id, (pendingCounts.get(m.club_id) ?? 0) + 1);
        }
      }

      return clubs.map((c) => ({
        club: mapClubRowToClub(c),
        memberCount: approvedCounts.get(c.id) ?? 0,
        pendingCount: pendingCounts.get(c.id) ?? 0,
      }));
    },

    async listPublicClubs(query) {
      let req = db.from('clubs').select('*').order('name', { ascending: true });

      if (query && query.trim()) {
        const q = `%${query.trim()}%`;
        req = req.or(`name.ilike.${q},city.ilike.${q}`);
      }

      const { data: clubs } = await req;
      if (!clubs || clubs.length === 0) return [];

      const clubIds = clubs.map((c) => c.id);
      const { data: memberships } = await db
        .from('club_memberships')
        .select('club_id')
        .in('club_id', clubIds)
        .eq('status', 'approved');

      const approvedCounts = new Map<string, number>();
      for (const m of memberships ?? []) {
        approvedCounts.set(m.club_id, (approvedCounts.get(m.club_id) ?? 0) + 1);
      }

      return clubs.map((c) => ({
        club: mapClubRowToClub(c),
        memberCount: approvedCounts.get(c.id) ?? 0,
      }));
    },

    async isSlugAvailable(slug, excludeClubId) {
      let q = db.from('clubs').select('id').eq('slug', slug);
      if (excludeClubId) {
        q = q.neq('id', excludeClubId);
      }
      const { data } = await q.maybeSingle();
      return !data;
    },
  };
}

export function createSupabaseClubMembershipRepository(db: Db): ClubMembershipRepository {
  return {
    async request(_userId, clubId) {
      const { data, error } = await db.rpc('request_club_membership', {
        p_club_id: clubId,
      });

      if (error || !data) {
        return err('unexpected', error?.message || 'Failed to request membership.');
      }
      return ok(mapClubMembershipRowToMembership(data));
    },

    async decide(membershipId, _ownerId, approve) {
      const { data, error } = await db.rpc('decide_club_membership', {
        p_membership_id: membershipId,
        p_approve: approve,
      });

      if (error || !data) {
        return err('unexpected', error?.message || 'Failed to decide membership.');
      }
      return ok(mapClubMembershipRowToMembership(data));
    },

    async leave(_userId, clubId) {
      const { error } = await db.rpc('leave_club', {
        p_club_id: clubId,
      });

      if (error) {
        return err('unexpected', error.message || 'Failed to leave club.');
      }
      return ok(true);
    },

    async removeMember(membershipId) {
      const { error } = await db.rpc('remove_club_member', {
        p_membership_id: membershipId,
      });

      if (error) {
        return err('unexpected', error.message || 'Failed to remove club member.');
      }
      return ok(true);
    },

    async getMembers(clubId, status) {
      let q = db
        .from('club_memberships')
        .select('id, user_id, status, requested_at, decided_at, profiles(id, full_name, nickname, avatar_url)')
        .eq('club_id', clubId);

      if (status) {
        q = q.eq('status', status);
      }

      q = q.order('requested_at', { ascending: false });

      const { data } = await q;
      if (!data) return [];

      return data.map((row) => {
        const prof = row.profiles as unknown as {
          id: string;
          full_name: string | null;
          nickname: string | null;
          avatar_url: string | null;
        } | null;

        return {
          membershipId: row.id,
          userId: row.user_id,
          fullName: prof?.full_name ?? null,
          nickname: prof?.nickname ?? null,
          avatarUrl: prof?.avatar_url ?? null,
          status: row.status as ClubMembershipStatus,
          requestedAt: row.requested_at,
          decidedAt: row.decided_at,
        };
      });
    },

    async getMembershipById(membershipId) {
      const { data } = await db
        .from('club_memberships')
        .select('*')
        .eq('id', membershipId)
        .maybeSingle();

      return data ? mapClubMembershipRowToMembership(data) : null;
    },

    async getActiveMembershipForUser(userId) {
      const { data } = await db
        .from('club_memberships')
        .select('*, clubs(*)')
        .eq('user_id', userId)
        .in('status', ['pending', 'approved'])
        .maybeSingle();

      if (!data || !data.clubs) return null;

      const clubRow = data.clubs as unknown as ClubRow;
      return {
        ...mapClubMembershipRowToMembership(data),
        club: mapClubRowToClub(clubRow),
      };
    },

    async getMemberForUser(clubId, userId) {
      const { data } = await db
        .from('club_memberships')
        .select('id, user_id, status, requested_at, decided_at, profiles(id, full_name, nickname, avatar_url)')
        .eq('club_id', clubId)
        .eq('user_id', userId)
        .in('status', ['pending', 'approved'])
        .maybeSingle();

      if (!data) return null;

      const prof = data.profiles as unknown as {
        id: string;
        full_name: string | null;
        nickname: string | null;
        avatar_url: string | null;
      } | null;

      return {
        membershipId: data.id,
        userId: data.user_id,
        fullName: prof?.full_name ?? null,
        nickname: prof?.nickname ?? null,
        avatarUrl: prof?.avatar_url ?? null,
        status: data.status as ClubMembershipStatus,
        requestedAt: data.requested_at,
        decidedAt: data.decided_at,
      };
    },
  };
}
