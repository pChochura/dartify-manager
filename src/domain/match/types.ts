import type { ThrowRow } from '@/types/rows';

export type MatchStatus = 'pending' | 'calling' | 'in_progress' | 'completed' | 'walkover' | (string & {});

export interface Match {
  id: string;
  tournamentId: string;
  boardId: string | null;
  status: MatchStatus;
  round: number;
  matchOrder: number;
  phaseIndex: number;
  groupNumber: number | null;
  gameMode: string | null;
  legsToWin: number | null;
  player1Id: string | null;
  player2Id: string | null;
  refereeId: string | null;
  player1Score: number;
  player2Score: number;
  player1LegsWon: number;
  player2LegsWon: number;
  currentLeg: number;
  currentTurnPlayerId: string | null;
  winnerId: string | null;
  nextMatchId: string | null;
  nextMatchSlot: number | null;
  nextLoserMatchId: string | null;
  nextLoserMatchSlot: number | null;
  starterPlayerId: string | null;
  maxTurnsPerLeg: number | null;
  currentThrowerSlot?: number | null;
  player1Average?: number | null;
  player2Average?: number | null;
  stationSessionId?: string | null;
  stationVersion?: number;
  stationLeaseEpoch?: number;
  activeStationName?: string | null;
  leaseUpdatedAt?: string | null;
  startedAt: string | null;
  endedAt: string | null;
  updatedAt: string | null;
}

export type MatchPatch = Partial<Omit<Match, 'id' | 'tournamentId'>>;

export interface Throw {
  id: string;
  matchId: string;
  playerId: string;
  legNumber: number;
  roundNumber: number;
  scoreBefore: number;
  pointsScored: number;
  scoreAfter: number;
  isBust: boolean | null;
  throwerSlot?: number | null;
  createdAt: string | null;
  dartsAtDouble?: number | null;
  dartsThrown?: number | null;
}

export type NewThrow = Omit<Throw, 'id' | 'createdAt'>;

export interface MatchConfig {
  startingScore: number;
  legsToWin: number;
  maxTurnsPerLeg?: number | null;
  starterPlayerId?: string | null;
  teamFormat?: 'singles' | 'doubles';
  doublesRotationMode?: 'leg_reset' | 'continuous';
}

export interface SyncSnapshotPayload {
  matchId: string;
  tournamentId: string;
  stationSessionId: string;
  stationVersion: number;
  leaseEpoch: number;
  stationName?: string;
  status: 'pending' | 'calling' | 'in_progress' | 'completed' | 'walkover';
  winnerId: string | null;
  currentLeg: number;
  currentTurnPlayerId: string | null;
  currentThrowerSlot: 1 | 2 | null;
  player1Score: number;
  player2Score: number;
  player1LegsWon: number;
  player2LegsWon: number;
  starterPlayerId: string | null;
  throws: ThrowRow[];
  isCompleted?: boolean;
}
