import type { BoardAssignmentMatch } from '@/domain/tournament/board-reassignment';
import type { TournamentSettings } from '@/domain/tournament/settings';
import type { Result } from '@/lib/result';
import type { Database } from '@/types/database';

export type PlayerRecord = Database['public']['Tables']['players']['Row'];

export interface OwnedTournament {
  id: string;
  status: string;
  maxPlayers: number;
  teamFormat?: 'singles' | 'doubles';
}

export interface NewTournament extends TournamentSettings {
  organizerId: string;
  slug: string;
  parentTournamentId?: string | null;
  divisionName?: string | null;
  isConsolation?: boolean;
  consolationSourceId?: string | null;
  assignedBoards?: number[] | null;
}

export interface TournamentRepository {
  slugExists(slug: string): Promise<boolean>;
  create(input: NewTournament): Promise<Result<{ id: string }>>;
  findOwned(tournamentId: string, ownerId: string): Promise<OwnedTournament | null>;
  findSettings(tournamentId: string, ownerId: string): Promise<TournamentSettings | null>;
  updateSettings(tournamentId: string, ownerId: string, settings: TournamentSettings): Promise<Result<true>>;
  reopen(tournamentId: string, ownerId: string): Promise<Result<true>>;
  delete(tournamentId: string, ownerId: string): Promise<Result<true>>;
  restore?(tournamentId: string, ownerId: string): Promise<Result<true>>;
  permanentDelete?(tournamentId: string, ownerId: string): Promise<Result<true>>;
  updateLiveSettings?(
    tournamentId: string,
    ownerId: string,
    settings: {
      name?: string;
      legsToWin?: number;
      password?: string | null;
      autoAssignBoards?: boolean;
      boardDispatchMode?: string;
      maxTurnsPerLeg?: number | null;
      whoStartsResolver?: boolean;
      askDartsAtDouble?: boolean;
    }
  ): Promise<Result<true>>;
  setStatus?(tournamentId: string, ownerId: string, status: string): Promise<Result<true>>;
}

export interface BoardRepository {
  create(tournamentId: string, boardNumbers: number[]): Promise<Result<true>>;
  count(tournamentId: string): Promise<number>;
  removeAbove(tournamentId: string, boardNumber: number): Promise<void>;
  resetAllToIdle(tournamentId: string): Promise<void>;
  setIdle(boardId: string): Promise<void>;
  activate(boardId: string, matchId: string): Promise<void>;
  syncBoardNumbers?(tournamentId: string, boardNumbers: number[]): Promise<Result<true>>;
  remove?(boardId: string): Promise<Result<true>>;
  pause?(boardId: string): Promise<Result<true>>;
  resume?(boardId: string): Promise<Result<true>>;
}

export interface PlayerExtraFields {
  teamName?: string | null;
  teamPlayer1Name?: string | null;
  teamPlayer2Name?: string | null;
  teamPlayer1UserId?: string | null;
  teamPlayer2UserId?: string | null;
  isUnpaired?: boolean | null;
}

export interface PlayerRepository {
  count(tournamentId: string): Promise<number>;
  countSlots?(tournamentId: string): Promise<number>;
  nicknames(tournamentId: string): Promise<string[]>;
  insert(tournamentId: string, nickname: string, seedNumber: number, extra?: PlayerExtraFields): Promise<Result<PlayerRecord>>;
  insertMany(tournamentId: string, records: { nickname: string; seedNumber: number; extra?: PlayerExtraFields }[]): Promise<Result<true>>;
  delete(tournamentId: string, playerId: string): Promise<Result<true>>;
  restore?(tournamentId: string, playerId: string): Promise<Result<true>>;
  updateCheckIn(tournamentId: string, playerId: string, checkInStatus: string, feePaid?: boolean): Promise<Result<true>>;
  updateFeePaid(tournamentId: string, playerId: string, feePaid: boolean): Promise<Result<true>>;
  confirmAll(tournamentId: string): Promise<Result<{ count: number }>>;
  markAllFeePaid(tournamentId: string): Promise<Result<{ count: number }>>;
  updatePlayerData(
    tournamentId: string,
    playerId: string,
    data: {
      nickname?: string;
      registrationData?: Record<string, string | number | boolean>;
      feePaid?: boolean;
      checkInStatus?: string;
      seedNumber?: number | null;
      teamName?: string | null;
      teamPlayer1Name?: string | null;
      teamPlayer2Name?: string | null;
      isUnpaired?: boolean | null;
    }
  ): Promise<Result<true>>;
  updateSeedingOrder?(tournamentId: string, orderedPlayerIds: string[]): Promise<Result<true>>;
}

export interface MatchSnapshot {
  id: string;
  round: number;
  match_order: number;
  phase_index: number;
  group_number: number | null;
  player1_id: string | null;
  player2_id: string | null;
  winner_id: string | null;
  player1_score: number;
  player2_score: number;
  player1_legs_won: number;
  player2_legs_won: number;
  current_leg: number;
  current_turn_player_id: string | null;
  status: string;
  board_id: string | null;
  started_at: string | null;
  ended_at: string | null;
  game_mode: string | null;
  legs_to_win: number | null;
  next_match_id: string | null;
  next_match_slot: number | null;
  next_loser_match_id: string | null;
  next_loser_match_slot: number | null;
  referee_id: string | null;
}

export interface TournamentResetSnapshot {
  tournamentId: string;
  previousStatus: string;
  timestamp: string;
  matches: MatchSnapshot[];
}

export interface MatchAdminRepository {
  findInTournament(tournamentId: string, matchId: string): Promise<BoardAssignmentMatch | null>;
  findOnBoard(tournamentId: string, boardId: string): Promise<BoardAssignmentMatch[]>;
  unassignBoard(matchId: string, now: string): Promise<void>;
  assignBoard(matchId: string, boardId: string, startedAt: string, now: string): Promise<void>;
  deleteAll(tournamentId: string): Promise<void>;
  getSnapshot?(tournamentId: string): Promise<MatchSnapshot[]>;
  restoreSnapshot?(tournamentId: string, matches: MatchSnapshot[]): Promise<Result<true>>;
  findRefereeTarget?(
    tournamentId: string,
    matchId: string
  ): Promise<{ id: string; player1_id: string | null; player2_id: string | null; referee_id: string | null } | null>;
  reassignReferee?(
    tournamentId: string,
    matchId: string,
    refereeId: string | null,
    now: string
  ): Promise<Result<true>>;
}

export interface BoardDistributor {
  assignQueuedMatches(tournamentId: string): Promise<void>;
}

export interface TournamentDeps {
  tournaments: TournamentRepository;
  boards: BoardRepository;
  players: PlayerRepository;
  matches: MatchAdminRepository;
  distributor: BoardDistributor;
  clock: { now(): string };
  random: () => number;
}
