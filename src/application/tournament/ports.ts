import type { BoardAssignmentMatch } from '@/domain/tournament/board-reassignment';
import type { TournamentSettings } from '@/domain/tournament/settings';
import type { Result } from '@/lib/result';
import type { Database } from '@/types/database';

export type PlayerRecord = Database['public']['Tables']['players']['Row'];

export interface OwnedTournament {
  id: string;
  status: string;
  maxPlayers: number;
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
    }
  ): Promise<Result<true>>;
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

export interface PlayerRepository {
  count(tournamentId: string): Promise<number>;
  nicknames(tournamentId: string): Promise<string[]>;
  insert(tournamentId: string, nickname: string, seedNumber: number): Promise<Result<PlayerRecord>>;
  insertMany(tournamentId: string, records: { nickname: string; seedNumber: number }[]): Promise<Result<true>>;
  delete(tournamentId: string, playerId: string): Promise<Result<true>>;
  restore?(tournamentId: string, playerId: string): Promise<Result<true>>;
  updateCheckIn(tournamentId: string, playerId: string, checkInStatus: string, feePaid?: boolean): Promise<Result<true>>;
  updateFeePaid(tournamentId: string, playerId: string, feePaid: boolean): Promise<Result<true>>;
  confirmAll(tournamentId: string): Promise<Result<{ count: number }>>;
  updatePlayerData(
    tournamentId: string,
    playerId: string,
    data: {
      nickname?: string;
      registrationData?: Record<string, string | number | boolean>;
      feePaid?: boolean;
      checkInStatus?: string;
      seedNumber?: number | null;
    }
  ): Promise<Result<true>>;
}

export interface MatchAdminRepository {
  findInTournament(tournamentId: string, matchId: string): Promise<BoardAssignmentMatch | null>;
  findOnBoard(tournamentId: string, boardId: string): Promise<BoardAssignmentMatch[]>;
  unassignBoard(matchId: string, now: string): Promise<void>;
  assignBoard(matchId: string, boardId: string, startedAt: string, now: string): Promise<void>;
  deleteAll(tournamentId: string): Promise<void>;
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
