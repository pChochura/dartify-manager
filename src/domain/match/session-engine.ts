import { getStartingScore } from '@/domain/tournament/bracket-utils';
import {
  planThrow,
  planUndo,
  planThrowEdit,
  getLegStarterPlayerId,
} from './scoring';
import {
  type CricketDart,
  type CricketVariant,
  reconstructCricketLegState,
  processCricketTurn,
  isCricketMode,
  resolveCricketVariant,
  calculateMinimumDartsForCricketHits,
} from './cricket-engine';
import type { Match, MatchConfig, Throw } from './types';
import type { MatchRow, ThrowRow } from '@/types/rows';

export interface SessionThrow {
  id: string;
  matchId: string;
  playerId: string;
  legNumber: number;
  roundNumber: number;
  scoreBefore: number;
  pointsScored: number;
  scoreAfter: number;
  isBust: boolean;
  throwerSlot?: 1 | 2 | null;
  createdAt: string;
  cricketDarts?: CricketDart[];
  dartsAtDouble?: number | null;
  dartsThrown?: number | null;
}

export interface MatchSessionState {
  matchId: string;
  tournamentId: string;
  boardId: string | null;
  stationSessionId: string;
  activeStationName?: string | null;
  stationVersion: number;
  leaseEpoch: number;
  status: 'pending' | 'calling' | 'in_progress' | 'completed' | 'walkover';
  winnerId: string | null;
  currentLeg: number;
  currentTurnPlayerId: string;
  currentThrowerSlot: 1 | 2 | null;
  player1Id: string;
  player2Id: string;
  player1Score: number;
  player2Score: number;
  player1LegsWon: number;
  player2LegsWon: number;
  starterPlayerId: string | null;
  legsToWin: number;
  startingScore: number;
  gameMode?: string | null;
  maxTurnsPerLeg: number | null;
  teamFormat: 'singles' | 'doubles';
  doublesRotationMode: 'leg_reset' | 'continuous';
  throws: SessionThrow[];
  lastModifiedAt: string;
}

export type SessionEvent =
  | { kind: 'normal'; throwId: string; scoreAfter: number; playerId: string }
  | { kind: 'bust'; throwId: string; restoredScore: number; playerId: string }
  | { kind: 'leg_won'; throwId: string; winnerId: string; legNumber: number; checkoutScore: number }
  | { kind: 'leg_draw'; throwId: string; tiedScore: number; roundNumber: number }
  | {
      kind: 'match_won';
      throwId: string;
      winnerId: string;
      p1Legs: number;
      p2Legs: number;
      checkoutScore?: number;
      legNumber?: number;
    }
  | { kind: 'undone'; undoneThrow: SessionThrow; restoredPoints: number | null }
  | { kind: 'edited'; throwId: string; newPoints: number }
  | { kind: 'starter_set'; starterId: string }
  | { kind: 'scores_swapped' }
  | { kind: 'match_started' };

export type MatchSessionAction =
  | { type: 'RECORD_THROW'; points: number; isManualBust?: boolean; throwId?: string; timestamp?: string; dartsAtDouble?: number; dartsThrown?: number }
  | { type: 'RECORD_CRICKET_TURN'; darts: CricketDart[]; throwId?: string; timestamp?: string; variant?: CricketVariant }
  | { type: 'SET_DARTS_AT_DOUBLE'; throwId?: string; dartsAtDouble: number; dartsThrown?: number }
  | { type: 'UNDO_LAST_THROW' }
  | { type: 'EDIT_THROW'; throwId: string; newPoints: number }
  | { type: 'SET_STARTER'; starterPlayerId: string }
  | { type: 'SWAP_SCORES' }
  | { type: 'RESOLVE_DRAW'; winnerPlayerId: string }
  | { type: 'START_MATCH' }
  | { type: 'HYDRATE_FROM_SERVER'; snapshot: Partial<MatchSessionState> };

export interface ReducerResult {
  state: MatchSessionState;
  event?: SessionEvent;
  error?: string;
}

export function sessionThrowFromRow(row: ThrowRow): SessionThrow {
  return {
    id: row.id,
    matchId: row.match_id,
    playerId: row.player_id,
    legNumber: row.leg_number,
    roundNumber: row.round_number,
    scoreBefore: row.score_before,
    pointsScored: row.points_scored,
    scoreAfter: row.score_after,
    isBust: Boolean(row.is_bust),
    throwerSlot: (row.thrower_slot as 1 | 2 | null) ?? null,
    createdAt: row.created_at || new Date().toISOString(),
    dartsAtDouble: (row as { darts_at_double?: number | null }).darts_at_double ?? null,
    dartsThrown: (row as { darts_thrown?: number | null }).darts_thrown ?? null,
    cricketDarts:
      (row as { cricketDarts?: CricketDart[]; cricket_darts?: CricketDart[] }).cricketDarts ??
      (row as { cricketDarts?: CricketDart[]; cricket_darts?: CricketDart[] }).cricket_darts ??
      undefined,
  };
}

export function sessionThrowToRow(th: SessionThrow): ThrowRow {
  return {
    id: th.id,
    match_id: th.matchId,
    player_id: th.playerId,
    leg_number: th.legNumber,
    round_number: th.roundNumber,
    score_before: th.scoreBefore,
    points_scored: th.pointsScored,
    score_after: th.scoreAfter,
    is_bust: th.isBust,
    thrower_slot: th.throwerSlot ?? null,
    created_at: th.createdAt,
    ...(th.dartsAtDouble !== undefined ? { darts_at_double: th.dartsAtDouble, dartsAtDouble: th.dartsAtDouble } : {}),
    ...(th.dartsThrown !== undefined ? { darts_thrown: th.dartsThrown, dartsThrown: th.dartsThrown } : {}),
    ...(th.cricketDarts !== undefined ? { cricketDarts: th.cricketDarts, cricket_darts: th.cricketDarts } : {}),
  } as unknown as ThrowRow;
}

export function sessionThrowToDomain(th: SessionThrow): Throw {
  return {
    id: th.id,
    matchId: th.matchId,
    playerId: th.playerId,
    legNumber: th.legNumber,
    roundNumber: th.roundNumber,
    scoreBefore: th.scoreBefore,
    pointsScored: th.pointsScored,
    scoreAfter: th.scoreAfter,
    isBust: th.isBust,
    throwerSlot: th.throwerSlot ?? null,
    createdAt: th.createdAt,
    dartsAtDouble: th.dartsAtDouble ?? null,
    dartsThrown: th.dartsThrown ?? null,
  };
}

export function sessionStateToDomainMatch(state: MatchSessionState): Match {
  return {
    id: state.matchId,
    tournamentId: state.tournamentId,
    boardId: state.boardId,
    status: state.status,
    round: 1,
    matchOrder: 1,
    phaseIndex: 0,
    groupNumber: null,
    gameMode: `${state.startingScore}`,
    legsToWin: state.legsToWin,
    player1Id: state.player1Id,
    player2Id: state.player2Id,
    refereeId: null,
    player1Score: state.player1Score,
    player2Score: state.player2Score,
    player1LegsWon: state.player1LegsWon,
    player2LegsWon: state.player2LegsWon,
    currentLeg: state.currentLeg,
    currentTurnPlayerId: state.currentTurnPlayerId,
    winnerId: state.winnerId,
    nextMatchId: null,
    nextMatchSlot: null,
    nextLoserMatchId: null,
    nextLoserMatchSlot: null,
    starterPlayerId: state.starterPlayerId,
    maxTurnsPerLeg: state.maxTurnsPerLeg,
    currentThrowerSlot: state.currentThrowerSlot,
    player1Average: null,
    player2Average: null,
    stationSessionId: state.stationSessionId,
    activeStationName: state.activeStationName ?? null,
    stationLeaseEpoch: state.leaseEpoch,
    stationVersion: state.stationVersion,
    startedAt: state.status === 'in_progress' || state.status === 'completed' ? state.lastModifiedAt : null,
    endedAt: state.status === 'completed' || state.status === 'walkover' ? state.lastModifiedAt : null,
    updatedAt: state.lastModifiedAt,
  };
}

export function sessionStateToMatchRow(state: MatchSessionState, fallbackBoardId?: string | null): MatchRow {
  return {
    id: state.matchId,
    tournament_id: state.tournamentId,
    board_id: state.boardId || fallbackBoardId || null,
    status: state.status,
    round: 1,
    match_order: 1,
    phase_index: 0,
    group_number: null,
    game_mode: state.gameMode || `${state.startingScore}`,
    legs_to_win: state.legsToWin,
    player1_id: state.player1Id,
    player2_id: state.player2Id,
    referee_id: null,
    player1_score: state.player1Score,
    player2_score: state.player2Score,
    player1_legs_won: state.player1LegsWon,
    player2_legs_won: state.player2LegsWon,
    current_leg: state.currentLeg,
    current_turn_player_id: state.currentTurnPlayerId,
    winner_id: state.winnerId,
    next_match_id: null,
    next_match_slot: null,
    next_loser_match_id: null,
    next_loser_match_slot: null,
    starter_player_id: state.starterPlayerId,
    max_turns_per_leg: state.maxTurnsPerLeg,
    current_thrower_slot: state.currentThrowerSlot ?? 1,
    player1_average: null,
    player2_average: null,
    station_session_id: state.stationSessionId,
    active_station_name: state.activeStationName ?? null,
    station_lease_epoch: state.leaseEpoch,
    station_version: state.stationVersion,
    lease_updated_at: state.lastModifiedAt,
    started_at: state.status === 'in_progress' || state.status === 'completed' ? state.lastModifiedAt : null,
    ended_at: state.status === 'completed' || state.status === 'walkover' ? state.lastModifiedAt : null,
    updated_at: state.lastModifiedAt,
  };
}

export interface CreateMatchSessionInput {
  matchId: string;
  tournamentId: string;
  boardId?: string | null;
  stationSessionId: string;
  activeStationName?: string | null;
  leaseEpoch?: number;
  stationVersion?: number;
  player1Id: string;
  player2Id: string;
  gameMode?: string | null;
  legsToWin?: number | null;
  tournamentLegsToWin?: number;
  starterPlayerId?: string | null;
  maxTurnsPerLeg?: number | null;
  teamFormat?: 'singles' | 'doubles';
  doublesRotationMode?: 'leg_reset' | 'continuous';
  initialStatus?: 'pending' | 'calling' | 'in_progress' | 'completed' | 'walkover';
  initialWinnerId?: string | null;
  initialCurrentLeg?: number;
  initialTurnPlayerId?: string | null;
  initialPlayer1Score?: number;
  initialPlayer2Score?: number;
  initialPlayer1LegsWon?: number;
  initialPlayer2LegsWon?: number;
  initialThrows?: (SessionThrow | ThrowRow)[];
  initialThrowerSlot?: 1 | 2 | null;
}

export function createInitialMatchSession(input: CreateMatchSessionInput): MatchSessionState {
  const startingScore = getStartingScore(input.gameMode || '501');
  const legsToWin = input.legsToWin ?? input.tournamentLegsToWin ?? 3;
  const initialThrows: SessionThrow[] = (input.initialThrows || []).map((t) => {
    if ('match_id' in t) return sessionThrowFromRow(t);
    return t;
  });

  const starterId = input.starterPlayerId || input.player1Id;
  let turnPlayerId = input.initialTurnPlayerId;
  if (!turnPlayerId) {
    if (initialThrows.length > 0) {
      const lastThrow = initialThrows[0];
      const isLegWon = !lastThrow.isBust && lastThrow.scoreAfter === 0;
      if (isLegWon) {
        // If the last throw checked out and completed the leg, alternate starter for the next leg
        const nextLeg = lastThrow.legNumber + 1;
        const opponentOfStarterId = starterId === input.player1Id ? input.player2Id : input.player1Id;
        turnPlayerId = nextLeg % 2 === 1 ? starterId : opponentOfStarterId;
      } else {
        const isP1 = lastThrow.playerId === input.player1Id;
        turnPlayerId = isP1 ? input.player2Id : input.player1Id;
      }
    } else {
      turnPlayerId = starterId;
    }
  }

  return {
    matchId: input.matchId,
    tournamentId: input.tournamentId,
    boardId: input.boardId ?? null,
    stationSessionId: input.stationSessionId,
    activeStationName: input.activeStationName ?? null,
    stationVersion: input.stationVersion ?? 0,
    leaseEpoch: input.leaseEpoch ?? 1,
    status: input.initialStatus ?? 'in_progress',
    winnerId: input.initialWinnerId ?? null,
    currentLeg: input.initialCurrentLeg ?? 1,
    currentTurnPlayerId: turnPlayerId,
    currentThrowerSlot: input.initialThrowerSlot ?? 1,
    player1Id: input.player1Id,
    player2Id: input.player2Id,
    player1Score: input.initialPlayer1Score ?? startingScore,
    player2Score: input.initialPlayer2Score ?? startingScore,
    player1LegsWon: input.initialPlayer1LegsWon ?? 0,
    player2LegsWon: input.initialPlayer2LegsWon ?? 0,
    starterPlayerId: input.starterPlayerId ?? null,
    legsToWin,
    startingScore,
    gameMode: input.gameMode ?? null,
    maxTurnsPerLeg: input.maxTurnsPerLeg ?? null,
    teamFormat: input.teamFormat ?? 'singles',
    doublesRotationMode: input.doublesRotationMode ?? 'leg_reset',
    throws: initialThrows,
    lastModifiedAt: new Date().toISOString(),
  };
}

export function generateSessionThrowId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function reduceMatchSession(
  state: MatchSessionState,
  action: MatchSessionAction
): ReducerResult {
  const now = new Date().toISOString();

  switch (action.type) {
    case 'START_MATCH': {
      if (state.status === 'in_progress') {
        return { state };
      }
      return {
        state: {
          ...state,
          status: 'in_progress',
          stationVersion: state.stationVersion + 1,
          lastModifiedAt: now,
        },
        event: { kind: 'match_started' },
      };
    }

    case 'SET_DARTS_AT_DOUBLE': {
      if (state.throws.length === 0) {
        return { state };
      }
      const targetId = action.throwId || state.throws[0].id;
      const updatedThrows = state.throws.map((th) =>
        th.id === targetId
          ? {
              ...th,
              dartsAtDouble: action.dartsAtDouble,
              ...(action.dartsThrown !== undefined ? { dartsThrown: action.dartsThrown } : {}),
            }
          : th
      );
      return {
        state: {
          ...state,
          throws: updatedThrows,
          stationVersion: state.stationVersion + 1,
          lastModifiedAt: now,
        },
      };
    }

    case 'SET_STARTER': {
      if (state.throws.length > 0) {
        return { state, error: 'Cannot change starter after match has started.' };
      }
      if (action.starterPlayerId !== state.player1Id && action.starterPlayerId !== state.player2Id) {
        return { state, error: 'Invalid starter player ID.' };
      }
      return {
        state: {
          ...state,
          starterPlayerId: action.starterPlayerId,
          currentTurnPlayerId: action.starterPlayerId,
          stationVersion: state.stationVersion + 1,
          lastModifiedAt: now,
        },
        event: { kind: 'starter_set', starterId: action.starterPlayerId },
      };
    }

    case 'SWAP_SCORES': {
      if (state.status === 'completed' || state.status === 'walkover') {
        return { state, error: 'Cannot swap scores of a completed match.' };
      }
      const p1Id = state.player1Id;
      const p2Id = state.player2Id;
      if (!p1Id || !p2Id) {
        return { state, error: 'Both players must be present to swap scores.' };
      }

      // Invert throws playerId and throwerSlot between the two players
      const swappedThrows = state.throws.map((th) => ({
        ...th,
        playerId: th.playerId === p1Id ? p2Id : th.playerId === p2Id ? p1Id : th.playerId,
        throwerSlot: th.throwerSlot === 1 ? (2 as const) : th.throwerSlot === 2 ? (1 as const) : th.throwerSlot,
      }));

      // Invert current turn player
      const nextTurn =
        state.currentTurnPlayerId === p1Id
          ? p2Id
          : state.currentTurnPlayerId === p2Id
          ? p1Id
          : state.currentTurnPlayerId;

      // Invert current thrower slot
      const nextSlot =
        state.currentThrowerSlot === 1 ? 2 : state.currentThrowerSlot === 2 ? 1 : state.currentThrowerSlot;

      // Invert starter player
      const nextStarter =
        state.starterPlayerId === p1Id
          ? p2Id
          : state.starterPlayerId === p2Id
          ? p1Id
          : state.starterPlayerId;

      return {
        state: {
          ...state,
          player1Score: state.player2Score,
          player2Score: state.player1Score,
          player1LegsWon: state.player2LegsWon,
          player2LegsWon: state.player1LegsWon,
          currentTurnPlayerId: nextTurn,
          currentThrowerSlot: nextSlot,
          starterPlayerId: nextStarter,
          throws: swappedThrows,
          stationVersion: state.stationVersion + 1,
          lastModifiedAt: now,
        },
        event: { kind: 'scores_swapped' },
      };
    }

    case 'RECORD_CRICKET_TURN': {
      if (
        state.status === 'completed' ||
        state.status === 'walkover' ||
        state.player1LegsWon >= state.legsToWin ||
        state.player2LegsWon >= state.legsToWin
      ) {
        return { state, error: 'Match is already completed.' };
      }

      const activePlayerId = state.currentTurnPlayerId || state.player1Id;
      const isP1 = activePlayerId === state.player1Id;
      const opponentId = isP1 ? state.player2Id : state.player1Id;
      const currentLegThrows = state.throws.filter((th) => th.legNumber === state.currentLeg);

      // Reconstruct chronological throws in current leg (state.throws is newest first)
      const chronologicalThrows = [...currentLegThrows].reverse();
      const variant =
        action.variant || resolveCricketVariant(state.gameMode);
      const legStateBefore = reconstructCricketLegState(
        chronologicalThrows,
        state.player1Id,
        variant
      );

      const turnResult = processCricketTurn(
        legStateBefore,
        isP1 ? 1 : 2,
        action.darts
      );

      const throwId = action.throwId || generateSessionThrowId();
      const throwTimestamp = action.timestamp || now;
      const currentRoundNumber = Math.floor(currentLegThrows.length / 2) + 1;
      const scoreBefore = isP1 ? state.player1Score : state.player2Score;
      const scoreAfter = isP1
        ? turnResult.updatedState.player1Score
        : turnResult.updatedState.player2Score;
      const pointsScored = scoreAfter - scoreBefore;

      const newSessionThrow: SessionThrow = {
        id: throwId,
        matchId: state.matchId,
        playerId: activePlayerId,
        legNumber: state.currentLeg,
        roundNumber: currentRoundNumber,
        scoreBefore,
        pointsScored,
        scoreAfter,
        isBust: false,
        throwerSlot: isP1 ? 1 : 2,
        createdAt: throwTimestamp,
        cricketDarts: action.darts,
        dartsThrown: turnResult.isLegWon
          ? Math.max(1, Math.min(3, calculateMinimumDartsForCricketHits(action.darts)))
          : 3,
      };

      const baseNextState: MatchSessionState = {
        ...state,
        stationVersion: state.stationVersion + 1,
        lastModifiedAt: now,
        throws: [newSessionThrow, ...state.throws],
      };

      if (turnResult.isLegWon) {
        const nextP1Legs = isP1 ? state.player1LegsWon + 1 : state.player1LegsWon;
        const nextP2Legs = !isP1 ? state.player2LegsWon + 1 : state.player2LegsWon;
        const wonMatch = nextP1Legs >= state.legsToWin || nextP2Legs >= state.legsToWin;

        if (wonMatch) {
          return {
            state: {
              ...baseNextState,
              status: 'completed',
              winnerId: activePlayerId,
              player1LegsWon: nextP1Legs,
              player2LegsWon: nextP2Legs,
              player1Score: turnResult.updatedState.player1Score,
              player2Score: turnResult.updatedState.player2Score,
            },
            event: {
              kind: 'match_won',
              throwId,
              winnerId: activePlayerId,
              p1Legs: nextP1Legs,
              p2Legs: nextP2Legs,
              checkoutScore: pointsScored,
              legNumber: state.currentLeg,
            },
          };
        }

        // Leg won, advance to next leg
        const nextLeg = state.currentLeg + 1;
        const starterId = state.starterPlayerId || state.player1Id;
        const opponentOfStarterId =
          starterId === state.player1Id ? state.player2Id : state.player1Id;
        const nextTurnPlayerId = nextLeg % 2 === 1 ? starterId : opponentOfStarterId;

        return {
          state: {
            ...baseNextState,
            currentLeg: nextLeg,
            player1LegsWon: nextP1Legs,
            player2LegsWon: nextP2Legs,
            player1Score: 0,
            player2Score: 0,
            currentTurnPlayerId: nextTurnPlayerId,
          },
          event: {
            kind: 'leg_won',
            throwId,
            winnerId: activePlayerId,
            legNumber: state.currentLeg,
            checkoutScore: pointsScored,
          },
        };
      }

      // Normal turn
      return {
        state: {
          ...baseNextState,
          player1Score: turnResult.updatedState.player1Score,
          player2Score: turnResult.updatedState.player2Score,
          currentTurnPlayerId: opponentId,
        },
        event: {
          kind: 'normal',
          throwId,
          scoreAfter,
          playerId: activePlayerId,
        },
      };
    }

    case 'RECORD_THROW': {
      if (
        state.status === 'completed' ||
        state.status === 'walkover' ||
        state.player1LegsWon >= state.legsToWin ||
        state.player2LegsWon >= state.legsToWin
      ) {
        return { state, error: 'Match is already completed.' };
      }

      const activePlayerId = state.currentTurnPlayerId || state.player1Id;
      const currentLegThrows = state.throws.filter((th) => th.legNumber === state.currentLeg);
      const throwsInCurrentLeg = currentLegThrows.length;

      const domainMatch = sessionStateToDomainMatch(state);
      const config: MatchConfig = {
        startingScore: state.startingScore,
        legsToWin: state.legsToWin,
        maxTurnsPerLeg: state.maxTurnsPerLeg,
        starterPlayerId: state.starterPlayerId,
        teamFormat: state.teamFormat,
        doublesRotationMode: state.doublesRotationMode,
      };

      const plan = planThrow({
        match: domainMatch,
        playerId: activePlayerId,
        pointsScored: action.points,
        isManualBust: Boolean(action.isManualBust),
        config,
        throwsInCurrentLeg,
      });

      if (plan.kind === 'invalid') {
        return { state, error: plan.reason };
      }

      const throwId = action.throwId || generateSessionThrowId();
      const throwTimestamp = action.timestamp || now;
      const isDoubles = state.teamFormat === 'doubles';

      const newSessionThrow: SessionThrow = {
        id: throwId,
        matchId: state.matchId,
        playerId: activePlayerId,
        legNumber: state.currentLeg,
        roundNumber: plan.newThrow.roundNumber,
        scoreBefore: plan.newThrow.scoreBefore,
        pointsScored: plan.newThrow.pointsScored,
        scoreAfter: plan.newThrow.scoreAfter,
        isBust: Boolean(plan.newThrow.isBust),
        throwerSlot: isDoubles ? (plan.newThrow.throwerSlot as 1 | 2 | null) : null,
        createdAt: throwTimestamp,
        dartsAtDouble: action.dartsAtDouble ?? null,
        dartsThrown: action.dartsThrown ?? null,
      };

      const updatedThrows = [newSessionThrow, ...state.throws];
      const isStarting = state.status === 'calling' || state.status === 'pending';
      const baseNextState: MatchSessionState = {
        ...state,
        status: isStarting ? 'in_progress' : state.status,
        stationVersion: state.stationVersion + 1,
        throws: updatedThrows,
        lastModifiedAt: now,
      };

      switch (plan.kind) {
        case 'bust': {
          return {
            state: {
              ...baseNextState,
              currentTurnPlayerId: plan.nextTurnPlayerId || state.currentTurnPlayerId,
              currentThrowerSlot: (plan.matchPatch.currentThrowerSlot as 1 | 2 | null) ?? state.currentThrowerSlot,
            },
            event: {
              kind: 'bust',
              throwId,
              restoredScore: plan.restoredScore,
              playerId: activePlayerId,
            },
          };
        }

        case 'normal': {
          const isP1 = activePlayerId === state.player1Id;
          return {
            state: {
              ...baseNextState,
              player1Score: isP1 ? plan.scoreAfter : state.player1Score,
              player2Score: !isP1 ? plan.scoreAfter : state.player2Score,
              currentTurnPlayerId: plan.nextTurnPlayerId || state.currentTurnPlayerId,
              currentThrowerSlot: (plan.matchPatch.currentThrowerSlot as 1 | 2 | null) ?? state.currentThrowerSlot,
            },
            event: {
              kind: 'normal',
              throwId,
              scoreAfter: plan.scoreAfter,
              playerId: activePlayerId,
            },
          };
        }

        case 'leg_draw': {
          const isP1 = activePlayerId === state.player1Id;
          return {
            state: {
              ...baseNextState,
              player1Score: isP1 ? plan.matchPatch.player1Score! : state.player1Score,
              player2Score: !isP1 ? plan.matchPatch.player2Score! : state.player2Score,
              currentTurnPlayerId: plan.matchPatch.currentTurnPlayerId || state.currentTurnPlayerId,
            },
            event: {
              kind: 'leg_draw',
              throwId,
              tiedScore: plan.tiedScore,
              roundNumber: plan.roundNumber,
            },
          };
        }

        case 'leg_won': {
          return {
            state: {
              ...baseNextState,
              currentLeg: plan.nextLeg,
              player1LegsWon: plan.player1LegsWon,
              player2LegsWon: plan.player2LegsWon,
              player1Score: state.startingScore,
              player2Score: state.startingScore,
              currentTurnPlayerId: plan.nextTurnPlayerId || state.currentTurnPlayerId,
              currentThrowerSlot: (plan.matchPatch.currentThrowerSlot as 1 | 2 | null) ?? 1,
            },
            event: {
              kind: 'leg_won',
              throwId,
              winnerId: plan.winnerId,
              legNumber: state.currentLeg,
              checkoutScore: action.points,
            },
          };
        }

        case 'match_won': {
          const isP1 = activePlayerId === state.player1Id;
          return {
            state: {
              ...baseNextState,
              status: 'completed',
              winnerId: plan.winnerId || activePlayerId,
              player1LegsWon: plan.player1LegsWon,
              player2LegsWon: plan.player2LegsWon,
              player1Score: isP1 ? 0 : state.player1Score,
              player2Score: !isP1 ? 0 : state.player2Score,
            },
            event: {
              kind: 'match_won',
              throwId,
              winnerId: plan.winnerId || activePlayerId,
              p1Legs: plan.player1LegsWon,
              p2Legs: plan.player2LegsWon,
              checkoutScore: action.points,
              legNumber: state.currentLeg,
            },
          };
        }
      }
    }

    case 'UNDO_LAST_THROW': {
      if (state.throws.length === 0) {
        return { state, error: 'No throws to undo.' };
      }

      const [lastThrow, ...remainingThrows] = state.throws;

      if (isCricketMode(state.gameMode)) {
        const undoneLeg = lastThrow.legNumber;
        const remainingInUndoneLeg = remainingThrows.filter(
          (th) => th.legNumber === undoneLeg
        );
        const chronological = [...remainingInUndoneLeg].reverse();
        const variant = resolveCricketVariant(state.gameMode);
        const legState = reconstructCricketLegState(
          chronological,
          state.player1Id,
          variant
        );
        const isP1Throw = lastThrow.playerId === state.player1Id;
        const isLegReopened =
          state.currentLeg > undoneLeg || state.status === 'completed';

        return {
          state: {
            ...state,
            status: 'in_progress',
            winnerId: null,
            currentLeg: undoneLeg,
            player1Score: legState.player1Score,
            player2Score: legState.player2Score,
            player1LegsWon:
              isLegReopened && isP1Throw
                ? Math.max(0, state.player1LegsWon - 1)
                : state.player1LegsWon,
            player2LegsWon:
              isLegReopened && !isP1Throw
                ? Math.max(0, state.player2LegsWon - 1)
                : state.player2LegsWon,
            currentTurnPlayerId: lastThrow.playerId,
            currentThrowerSlot: lastThrow.throwerSlot ?? 1,
            throws: remainingThrows,
            stationVersion: state.stationVersion + 1,
            lastModifiedAt: now,
          },
          event: {
            kind: 'undone',
            undoneThrow: lastThrow,
            restoredPoints: lastThrow.pointsScored,
          },
        };
      }

      const legThrows = state.throws.filter((th) => th.legNumber === lastThrow.legNumber);
      const isP1Throw = lastThrow.playerId === state.player1Id;
      const opponentId = isP1Throw ? state.player2Id : state.player1Id;

      const opponentThrows = legThrows.filter((th) => th.playerId === opponentId && th.id !== lastThrow.id);
      const opponentScoreAfterInLeg = opponentThrows.length > 0 ? opponentThrows[0].scoreAfter : null;

      const domainMatch = sessionStateToDomainMatch(state);
      const domainThrow = sessionThrowToDomain(lastThrow);

      const patch = planUndo({
        match: domainMatch,
        lastThrow: domainThrow,
        opponentScoreAfterInLeg,
        startingScore: state.startingScore,
      });

      const nextState: MatchSessionState = {
        ...state,
        status: (patch.status as MatchSessionState['status']) ?? state.status,
        winnerId: patch.winnerId !== undefined ? patch.winnerId : state.winnerId,
        currentLeg: patch.currentLeg ?? state.currentLeg,
        player1LegsWon: patch.player1LegsWon ?? state.player1LegsWon,
        player2LegsWon: patch.player2LegsWon ?? state.player2LegsWon,
        player1Score: patch.player1Score ?? state.player1Score,
        player2Score: patch.player2Score ?? state.player2Score,
        currentTurnPlayerId: patch.currentTurnPlayerId ?? state.currentTurnPlayerId,
        currentThrowerSlot: (patch.currentThrowerSlot as 1 | 2 | null) ?? state.currentThrowerSlot,
        stationVersion: state.stationVersion + 1,
        throws: remainingThrows,
        lastModifiedAt: now,
      };

      const restoredPoints = !lastThrow.isBust && lastThrow.pointsScored > 0 ? lastThrow.pointsScored : null;

      return {
        state: nextState,
        event: {
          kind: 'undone',
          undoneThrow: lastThrow,
          restoredPoints,
        },
      };
    }

    case 'EDIT_THROW': {
      const targetThrow = state.throws.find((th) => th.id === action.throwId);
      if (!targetThrow) {
        return { state, error: 'Throw not found.' };
      }
      if (targetThrow.legNumber !== state.currentLeg) {
        return { state, error: 'Only throws in the current leg can be edited.' };
      }

      const legThrows = state.throws.filter((th) => th.legNumber === state.currentLeg);
      const maxTurns = state.maxTurnsPerLeg;
      if (maxTurns && legThrows.length >= maxTurns * 2) {
        return { state, error: 'The turn limit for this leg has been reached.' };
      }

      const playerLegThrows = legThrows
        .filter((th) => th.playerId === targetThrow.playerId)
        .slice()
        .sort((a, b) => a.roundNumber - b.roundNumber)
        .map(sessionThrowToDomain);

      const plan = planThrowEdit({
        playerLegThrows,
        throwId: action.throwId,
        pointsScored: action.newPoints,
        startingScore: state.startingScore,
      });

      if (plan.kind === 'invalid') {
        return { state, error: plan.reason };
      }

      const updatesMap = new Map<string, { scoreBefore: number; pointsScored: number; scoreAfter: number }>();
      for (const update of plan.updates) {
        updatesMap.set(update.id, {
          scoreBefore: update.scoreBefore,
          pointsScored: update.pointsScored,
          scoreAfter: update.scoreAfter,
        });
      }

      const updatedThrows = state.throws.map((th) => {
        const update = updatesMap.get(th.id);
        if (!update) return th;
        return {
          ...th,
          scoreBefore: update.scoreBefore,
          pointsScored: update.pointsScored,
          scoreAfter: update.scoreAfter,
          isBust: update.pointsScored === 0 && th.isBust,
        };
      });

      const isP1 = targetThrow.playerId === state.player1Id;
      const nextState: MatchSessionState = {
        ...state,
        player1Score: isP1 ? plan.finalScore : state.player1Score,
        player2Score: !isP1 ? plan.finalScore : state.player2Score,
        stationVersion: state.stationVersion + 1,
        throws: updatedThrows,
        lastModifiedAt: now,
      };

      return {
        state: nextState,
        event: { kind: 'edited', throwId: action.throwId, newPoints: action.newPoints },
      };
    }

    case 'RESOLVE_DRAW': {
      if (action.winnerPlayerId !== state.player1Id && action.winnerPlayerId !== state.player2Id) {
        return { state, error: 'Invalid tiebreaker winner player ID.' };
      }

      const isP1Winner = action.winnerPlayerId === state.player1Id;
      const p1Legs = isP1Winner ? state.player1LegsWon + 1 : state.player1LegsWon;
      const p2Legs = !isP1Winner ? state.player2LegsWon + 1 : state.player2LegsWon;
      const winnerLegs = isP1Winner ? p1Legs : p2Legs;

      if (winnerLegs >= state.legsToWin) {
        return {
          state: {
            ...state,
            status: 'completed',
            winnerId: action.winnerPlayerId,
            player1LegsWon: p1Legs,
            player2LegsWon: p2Legs,
            stationVersion: state.stationVersion + 1,
            lastModifiedAt: now,
          },
          event: {
            kind: 'match_won',
            throwId: `tiebreak-${Date.now()}`,
            winnerId: action.winnerPlayerId,
            p1Legs,
            p2Legs,
          },
        };
      }

      const nextLeg = state.currentLeg + 1;
      const legStarter = getLegStarterPlayerId(
        { player1Id: state.player1Id, player2Id: state.player2Id, starterPlayerId: state.starterPlayerId },
        nextLeg
      );

      return {
        state: {
          ...state,
          currentLeg: nextLeg,
          player1LegsWon: p1Legs,
          player2LegsWon: p2Legs,
          player1Score: state.startingScore,
          player2Score: state.startingScore,
          currentTurnPlayerId: legStarter || state.player1Id,
          stationVersion: state.stationVersion + 1,
          lastModifiedAt: now,
        },
        event: {
          kind: 'leg_won',
          throwId: `tiebreak-${Date.now()}`,
          winnerId: action.winnerPlayerId,
          legNumber: state.currentLeg,
          checkoutScore: 50,
        },
      };
    }

    case 'HYDRATE_FROM_SERVER': {
      return {
        state: {
          ...state,
          ...action.snapshot,
          stationVersion: Math.max(state.stationVersion, action.snapshot.stationVersion ?? 0),
          lastModifiedAt: now,
        },
      };
    }
  }
}
