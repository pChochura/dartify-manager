import { describe, expect, it } from 'vitest';
import type { ClubRepository, ClubMembershipRepository } from './ports';
import type { Club, ClubMembership } from '@/domain/club/types';
import {
  createClub,
  decideClubMembership,
  deleteClub,
  getClubBySlug,
  leaveClub,
  requestClubMembership,
  updateClub,
} from './club-use-cases';
import { ok, err } from '@/lib/result';

function createInMemoryClubRepo(): ClubRepository {
  const clubs: Club[] = [];

  return {
    async create(data) {
      const now = new Date().toISOString();
      const club: Club = {
        id: `club-${clubs.length + 1}`,
        createdAt: now,
        updatedAt: now,
        ...data,
      };
      clubs.push(club);
      return ok(club);
    },
    async update(id, ownerId, updates) {
      const club = clubs.find((c) => c.id === id);
      if (!club) return err('not_found', 'clubNotFound');
      if (club.ownerId !== ownerId) return err('unauthorized', 'notClubOwner');
      Object.assign(club, updates, { updatedAt: new Date().toISOString() });
      return ok(club);
    },
    async delete(id, ownerId) {
      const idx = clubs.findIndex((c) => c.id === id);
      if (idx === -1) return err('not_found', 'clubNotFound');
      if (clubs[idx].ownerId !== ownerId) return err('unauthorized', 'notClubOwner');
      clubs.splice(idx, 1);
      return ok(true);
    },
    async getById(id) {
      return clubs.find((c) => c.id === id) ?? null;
    },
    async getBySlug(slug) {
      return clubs.find((c) => c.slug === slug) ?? null;
    },
    async listByOwner(ownerId) {
      return clubs
        .filter((c) => c.ownerId === ownerId)
        .map((club) => ({ club, memberCount: 5, pendingCount: 1 }));
    },
    async listPublicClubs(query) {
      let filtered = clubs;
      if (query) {
        const q = query.toLowerCase();
        filtered = clubs.filter(
          (c) => c.name.toLowerCase().includes(q) || c.city?.toLowerCase().includes(q)
        );
      }
      return filtered.map((club) => ({ club, memberCount: 5 }));
    },
    async isSlugAvailable(slug, excludeClubId) {
      return !clubs.some((c) => c.slug === slug && c.id !== excludeClubId);
    },
  };
}

function createInMemoryMembershipRepo(): ClubMembershipRepository {
  const memberships: ClubMembership[] = [];

  return {
    async request(userId, clubId) {
      const membership: ClubMembership = {
        id: `mem-${memberships.length + 1}`,
        clubId,
        userId,
        status: 'pending',
        requestedAt: new Date().toISOString(),
        decidedAt: null,
        decidedBy: null,
      };
      memberships.push(membership);
      return ok(membership);
    },
    async decide(membershipId, ownerId, approve) {
      const mem = memberships.find((m) => m.id === membershipId);
      if (!mem) return err('not_found', 'membershipNotFound');
      mem.status = approve ? 'approved' : 'rejected';
      mem.decidedAt = new Date().toISOString();
      mem.decidedBy = ownerId;
      return ok(mem);
    },
    async leave(userId, clubId) {
      const mem = memberships.find(
        (m) => m.userId === userId && m.clubId === clubId && (m.status === 'pending' || m.status === 'approved')
      );
      if (!mem) return err('not_found', 'membershipNotFound');
      mem.status = 'left';
      return ok(true);
    },
    async removeMember(membershipId, ownerId) {
      const mem = memberships.find((m) => m.id === membershipId);
      if (!mem) return err('not_found', 'membershipNotFound');
      mem.status = 'removed';
      mem.decidedAt = new Date().toISOString();
      mem.decidedBy = ownerId;
      return ok(true);
    },
    async getMembers(clubId, status) {
      return memberships
        .filter((m) => m.clubId === clubId && (!status || m.status === status))
        .map((m) => ({
          membershipId: m.id,
          userId: m.userId,
          fullName: 'Test Player',
          nickname: 'Tester',
          avatarUrl: null,
          status: m.status,
          requestedAt: m.requestedAt,
          decidedAt: m.decidedAt,
        }));
    },
    async getMembershipById(membershipId) {
      return memberships.find((m) => m.id === membershipId) ?? null;
    },
    async getActiveMembershipForUser(userId) {
      const mem = memberships.find(
        (m) => m.userId === userId && (m.status === 'pending' || m.status === 'approved')
      );
      if (!mem) return null;
      return {
        ...mem,
        club: {
          id: mem.clubId,
          ownerId: 'owner-1',
          name: 'Target Club',
          slug: 'target-club',
          description: null,
          logoUrl: null,
          city: null,
          address: null,
          website: null,
          requiresApproval: true,
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
        },
      };
    },
    async getMemberForUser(clubId, userId) {
      const mem = memberships.find(
        (m) => m.userId === userId && m.clubId === clubId && (m.status === 'pending' || m.status === 'approved')
      );
      if (!mem) return null;
      return {
        membershipId: mem.id,
        userId: mem.userId,
        fullName: 'Test Player',
        nickname: 'Tester',
        avatarUrl: null,
        status: mem.status,
        requestedAt: mem.requestedAt,
        decidedAt: mem.decidedAt,
      };
    },
  };
}

describe('Club Application Use Cases', () => {
  describe('createClub', () => {
    it('creates club with auto-generated slug when valid', async () => {
      const repo = createInMemoryClubRepo();
      const res = await createClub(repo, 'owner-1', {
        name: 'Tavern Darts Club',
        city: 'Kraków',
        requiresApproval: true,
      });

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.name).toBe('Tavern Darts Club');
        expect(res.value.slug).toBe('tavern-darts-club');
        expect(res.value.city).toBe('Kraków');
        expect(res.value.requiresApproval).toBe(true);
      }
    });

    it('deduplicates slug when collision occurs', async () => {
      const repo = createInMemoryClubRepo();
      await createClub(repo, 'owner-1', { name: 'Tavern Darts Club' });
      const second = await createClub(repo, 'owner-2', { name: 'Tavern Darts Club' });

      expect(second.ok).toBe(true);
      if (second.ok) {
        expect(second.value.slug).toBe('tavern-darts-club-2');
      }
    });

    it('rejects unauthenticated user', async () => {
      const repo = createInMemoryClubRepo();
      const res = await createClub(repo, '', { name: 'Some Club' });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('unauthenticated');
      }
    });
  });

  describe('updateClub & deleteClub', () => {
    it('allows owner to update their club', async () => {
      const repo = createInMemoryClubRepo();
      const created = await createClub(repo, 'owner-1', { name: 'Old Club Name' });
      if (!created.ok) throw new Error();

      const res = await updateClub(repo, 'owner-1', created.value.id, {
        name: 'New Club Name',
        city: 'Warszawa',
      });

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.name).toBe('New Club Name');
        expect(res.value.city).toBe('Warszawa');
      }
    });

    it('forbids non-owner from updating club', async () => {
      const repo = createInMemoryClubRepo();
      const created = await createClub(repo, 'owner-1', { name: 'Old Club Name' });
      if (!created.ok) throw new Error();

      const res = await updateClub(repo, 'intruder', created.value.id, { name: 'Hacked' });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('notClubOwner');
      }
    });

    it('allows owner to delete club', async () => {
      const repo = createInMemoryClubRepo();
      const created = await createClub(repo, 'owner-1', { name: 'Club To Delete' });
      if (!created.ok) throw new Error();

      const res = await deleteClub(repo, 'owner-1', created.value.id);
      expect(res.ok).toBe(true);

      const fetchRes = await getClubBySlug(repo, created.value.slug);
      expect(fetchRes.ok).toBe(false);
    });
  });

  describe('memberships', () => {
    it('allows player to request membership if they have no active club', async () => {
      const memRepo = createInMemoryMembershipRepo();
      const res = await requestClubMembership(memRepo, 'player-1', 'club-1');

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.status).toBe('pending');
      }
    });

    it('prevents requesting another club if player already has an active club', async () => {
      const memRepo = createInMemoryMembershipRepo();
      await requestClubMembership(memRepo, 'player-1', 'club-1');

      const second = await requestClubMembership(memRepo, 'player-1', 'club-2');
      expect(second.ok).toBe(false);
      if (!second.ok) {
        expect(second.error.message).toBe('alreadyHasActiveMembership');
      }
    });

    it('allows owner to approve pending membership', async () => {
      const memRepo = createInMemoryMembershipRepo();
      const req = await requestClubMembership(memRepo, 'player-1', 'club-1');
      if (!req.ok) throw new Error();

      const res = await decideClubMembership(memRepo, 'owner-1', req.value.id, true);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.status).toBe('approved');
        expect(res.value.decidedBy).toBe('owner-1');
      }
    });

    it('allows player to leave their club', async () => {
      const memRepo = createInMemoryMembershipRepo();
      await requestClubMembership(memRepo, 'player-1', 'club-1');

      const leaveRes = await leaveClub(memRepo, 'player-1', 'club-1');
      expect(leaveRes.ok).toBe(true);
    });
  });
});
