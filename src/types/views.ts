import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { LeagueInfoRef } from '@/domain/league/types';

export type { LeagueInfoRef };

export type TournamentWithPlayerCount = TournamentRow & {
  players: { count: number }[];
  venue_name?: string | null;
  venue_address?: string | null;
  venue_image_url?: string | null;
  venue_website?: string | null;
  club_name?: string | null;
  club_slug?: string | null;
  league_info?: LeagueInfoRef | null;
};

export type PublicHubTournament = TournamentWithPlayerCount;

export interface TournamentDivisionSummary {
  id: string;
  name: string;
  division_name: string | null;
  public_slug: string;
  is_consolation: boolean;
  status: string;
  assigned_boards: number[] | null;
  max_players: number;
  parent_tournament_id: string | null;
  requires_fee?: boolean;
  entry_fee_amount?: string | null;
}

export interface RefereeAssignedMatch {
  match: MatchRow;
  tournament: TournamentRow;
  board: BoardRow | null;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
}

export interface OrganizerActiveTournamentInfo {
  tournament: TournamentRow;
  boards: BoardRow[];
  activeMatches: MatchRow[];
  playerMap: Record<string, PlayerRow>;
  venueName: string | null;
}

export interface NearbyWifiTournament {
  id: string;
  name: string;
  publicSlug: string;
  organizerId: string;
  venueName: string | null;
  status: string;
  boardsCount: number;
  availableBoards: number[];
  isPrivate: boolean;
  hasPassword: boolean;
  distanceLabel?: string;
  isLoopbackLocal?: boolean;
  activeBoardsCount?: number;
}

export interface ScorerHubContextResult {
  refereeMatches: RefereeAssignedMatch[];
  organizerTournament: OrganizerActiveTournamentInfo | null;
  isOrganizer: boolean;
}
