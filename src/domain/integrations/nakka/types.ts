import type { TournamentPhase } from '@/domain/tournament/phases';
import type { PointsScheme } from '@/domain/league/types';

export interface NakkaPlayerDto {
  id: string;
  name: string;
  seed?: number;
  rating?: number;
}

export interface NakkaMatchDto {
  id: string;
  player1_id?: string;
  player2_id?: string;
  winner_id?: string;
  p1_legs?: number;
  p2_legs?: number;
  round?: number | string;
}

export interface NakkaTournamentDataDto {
  id: string;
  name?: string;
  title?: string;
  type?: string;
  format?: string;
  legs?: number;
  players?: NakkaPlayerDto[];
  members?: NakkaPlayerDto[];
  matches?: NakkaMatchDto[];
}

export interface NakkaTournamentApiResponse {
  result?: number;
  data?: {
    tournament?: NakkaTournamentDataDto;
    players?: NakkaPlayerDto[];
    members?: NakkaPlayerDto[];
    matches?: NakkaMatchDto[];
  } | NakkaTournamentDataDto;
  error?: string;
}

export interface NakkaImportPlayer {
  name: string;
  seed: number;
  rating?: number;
  nakkaId?: string;
}

export interface NakkaImportedMatch {
  phaseIndex: number;
  groupNumber?: number | null;
  round: number;
  matchOrder: number;
  player1NakkaId?: string | null;
  player2NakkaId?: string | null;
  player1LegsWon: number;
  player2LegsWon: number;
  player1Average?: number | null;
  player2Average?: number | null;
  winnerNakkaId?: string | null;
  status: 'completed' | 'in_progress' | 'pending';
  legsToWin: number;
  gameMode: string;
  matchKey?: string;
  tmid?: string;
  nextMatchKey?: string | null;
  nextMatchSlot?: 1 | 2 | null;
}

export interface PlannedNakkaImport {
  tournamentId: string;
  name: string;
  format: '501' | '301';
  bracketType: 'single_elimination' | 'double_elimination' | 'round_robin';
  legsToWin: number;
  status: 'open' | 'in_progress' | 'completed';
  isCompleted: boolean;
  phases: TournamentPhase[];
  players: NakkaImportPlayer[];
  matchesCount: number;
  importedMatches?: NakkaImportedMatch[];
}

export interface NakkaPlayerStats {
  nakkaId: string;
  name: string;
  threeDartAvg: number;
  firstNineAvg?: number;
  highestFinish?: number;
  oneEighties: number;
  oneForties?: number;
  oneHundreds?: number;
  totalLegsWon?: number;
  totalMatchesWon?: number;
}

export type NakkaTournamentStatusCode = 10 | 20 | 25 | 30 | 40;

export interface NakkaPublicTournamentItem {
  tdid: string;
  title: string;
  createTime?: number;
  updateTime?: number;
  t_date?: number;
  status: number;
  kind?: string;
  lgid?: string;
}

export interface NakkaLiveTournamentFeedItem {
  id: string;
  title: string;
  status: number;
  currentMatch?: string;
  totalScore?: number;
  totalDarts?: number;
  date?: number;
}

export interface NakkaPublicLeagueItem {
  lgid: string;
  title: string;
  createTime?: number;
  updateTime?: number;
}

export interface PlannedNakkaLeagueRound {
  tdid: string;
  roundNumber: number;
  name: string;
  date: string | null;
  time: string | null;
  status: 'completed' | 'in_progress' | 'draft';
  nakkaStatus: number;
}

export interface PlannedNakkaLeaguePlayer {
  lpid: string;
  name: string;
  rank: number;
  totalPoints: number;
  tournamentsPlayed: number;
  threeDartAvg: number | null;
  legsWon: number;
  legsLost: number;
  matchesWon: number;
  matchesPlayed: number;
  count180: number;
  highCheckout: number | null;
}

export interface PlannedNakkaLeagueImport {
  lgid: string;
  name: string;
  description: string | null;
  totalRounds: number;
  bestNRounds: number | null;
  pointsScheme: PointsScheme;
  rounds: PlannedNakkaLeagueRound[];
  players: PlannedNakkaLeaguePlayer[];
}

export interface NakkaTournamentMatchSummary {
  tmid: string;
  startTime?: number;
  title?: string;
  endMatch?: number;
  p1tpid?: string;
  p1name?: string;
  p2tpid?: string;
  p2name?: string;
  p1winLegs?: number;
  p2winLegs?: number;
  p1allScore?: number;
  p1allDarts?: number;
  p2allScore?: number;
  p2allDarts?: number;
  match_type?: string;
}

export interface NakkaMatchVisitDto {
  score: number;
  left: number;
}

export interface NakkaMatchLegDto {
  first: number; // 0 for player 1, 1 for player 2
  winner: number; // 0 for player 1, 1 for player 2
  startTime?: number;
  endTime?: number;
  playerData: NakkaMatchVisitDto[][];
}

export interface NakkaMatchDetailDto {
  tdid?: string;
  tmid?: string;
  mid?: string;
  title?: string;
  match_type?: string;
  startScore?: number;
  legData: NakkaMatchLegDto[];
  statsData?: Array<{
    name?: string;
    allScore?: number;
    allDarts?: number;
    tpid?: string;
    winLegs?: number;
  }>;
}

export interface NakkaMatchTurn {
  legNumber: number;
  roundNumber: number;
  playerId: string;
  throwerSlot: number; // 1 or 2
  pointsScored: number;
  scoreBefore: number;
  scoreAfter: number;
  isBust: boolean;
  /** Exact darts thrown in this visit (1-3 on checkouts, 3 otherwise). */
  dartsThrown?: number;
}

export interface NakkaHighCheckout {
  finish: number;
  legNumber: number;
  playerId: string;
  playerName: string;
}

export interface NakkaMatchRichStats {
  matchId: string;
  highCheckouts: NakkaHighCheckout[];
  player1OneEighties: number;
  player2OneEighties: number;
  player1OneForties: number;
  player2OneForties: number;
  player1OneHundreds: number;
  player2OneHundreds: number;
  player1FirstNineAvg?: number;
  player2FirstNineAvg?: number;
  player1BestLegDarts?: number;
  player2BestLegDarts?: number;
}


