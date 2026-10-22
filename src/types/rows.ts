import type { Database } from '@/types/database';

type Tables = Database['public']['Tables'];

export type MatchRow = Tables['matches']['Row'];
export type PlayerRow = Tables['players']['Row'];
export type BoardRow = Tables['boards']['Row'];
export type TournamentRow = Tables['tournaments']['Row'];
export type AdRow = Tables['ads']['Row'];
export type ThrowRow = Tables['throws']['Row'];
export type ProfileRow = Tables['profiles']['Row'];
export type ClubRow = Tables['clubs']['Row'];
export type ClubMembershipRow = Tables['club_memberships']['Row'];
