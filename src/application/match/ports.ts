import type { Match, MatchPatch, NewThrow, Throw } from '@/domain/match/types';

export interface MatchWithDefaults {
  match: Match;
  tournamentGameMode: string;
  tournamentLegsToWin: number;
  tournamentMaxTurnsPerLeg?: number | null;
  tournamentWhoStartsResolver?: boolean;
  tournamentTeamFormat?: 'singles' | 'doubles';
  tournamentDoublesRotationMode?: 'leg_reset' | 'continuous';
}

export interface MatchRepository {
  findWithTournamentDefaults(matchId: string): Promise<MatchWithDefaults | null>;
  findById(matchId: string): Promise<Match | null>;
  update(matchId: string, patch: MatchPatch): Promise<Match | null>;
  activateBoard(boardId: string, currentMatchId?: string): Promise<void>;
}

export interface ThrowRepository {
  countInLeg(matchId: string, legNumber: number): Promise<number>;
  findLast(matchId: string): Promise<Throw | null>;
  findLastScoreAfterInLeg(matchId: string, legNumber: number, playerId: string): Promise<number | null>;
  listByMatch(matchId: string): Promise<Throw[]>;
  insert(newThrow: NewThrow): Promise<Throw | null>;
  update(throwId: string, patch: Pick<Throw, 'scoreBefore' | 'pointsScored' | 'scoreAfter'>): Promise<void>;
  delete(throwId: string): Promise<void>;
  bulkSync(matchId: string, throws: Throw[]): Promise<void>;
}

export interface MatchCompletionInput {
  tournamentId: string;
  matchId: string;
  winnerId: string;
  player1LegsWon: number;
  player2LegsWon: number;
}

/** Settles a match and cascades the result through the bracket and board allocation. */
export interface MatchCompletionService {
  complete(input: MatchCompletionInput): Promise<{ error?: string }>;
  reopen?(tournamentId: string, matchId: string): Promise<{ error?: string }>;
}

export interface Clock {
  now(): string;
}

export interface MatchDeps {
  matches: MatchRepository;
  throws: ThrowRepository;
  completion: MatchCompletionService;
  clock: Clock;
}
