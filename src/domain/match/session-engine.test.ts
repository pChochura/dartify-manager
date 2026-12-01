import { describe, expect, it } from 'vitest';
import {
  createInitialMatchSession,
  reduceMatchSession,
  sessionThrowFromRow,
  sessionThrowToRow,
  sessionStateToMatchRow,
  type MatchSessionState,
} from './session-engine';
import type { ThrowRow } from '@/types/rows';

function createTestState(overrides?: Partial<Parameters<typeof createInitialMatchSession>[0]>): MatchSessionState {
  return createInitialMatchSession({
    matchId: 'match-1',
    tournamentId: 'tourn-1',
    boardId: 'board-1',
    stationSessionId: 'station-session-abc',
    player1Id: 'p1',
    player2Id: 'p2',
    gameMode: '501',
    legsToWin: 2,
    ...overrides,
  });
}

describe('session-engine', () => {
  describe('createInitialMatchSession', () => {
    it('initializes a fresh match session with default starting scores and turn', () => {
      const state = createTestState();
      expect(state.player1Score).toBe(501);
      expect(state.player2Score).toBe(501);
      expect(state.currentLeg).toBe(1);
      expect(state.player1LegsWon).toBe(0);
      expect(state.player2LegsWon).toBe(0);
      expect(state.currentTurnPlayerId).toBe('p1');
      expect(state.status).toBe('in_progress');
      expect(state.stationVersion).toBe(0);
      expect(state.throws).toEqual([]);
    });

    it('respects custom gameMode and legsToWin', () => {
      const state = createTestState({ gameMode: '301', legsToWin: 5 });
      expect(state.startingScore).toBe(301);
      expect(state.player1Score).toBe(301);
      expect(state.player2Score).toBe(301);
      expect(state.legsToWin).toBe(5);
    });

    it('initializes cricket_standard and cricket_cutthroat with 0 starting scores', () => {
      const standardState = createTestState({ gameMode: 'cricket_standard' });
      expect(standardState.startingScore).toBe(0);
      expect(standardState.player1Score).toBe(0);
      expect(standardState.player2Score).toBe(0);

      const cutthroatState = createTestState({ gameMode: 'cricket_cutthroat' });
      expect(cutthroatState.startingScore).toBe(0);
      expect(cutthroatState.player1Score).toBe(0);
      expect(cutthroatState.player2Score).toBe(0);
    });

    it('converts ThrowRow to SessionThrow correctly and preserves cricketDarts', () => {
      const row: ThrowRow = {
        id: 'th-1',
        match_id: 'm-1',
        player_id: 'p1',
        leg_number: 1,
        round_number: 1,
        score_before: 501,
        points_scored: 60,
        score_after: 441,
        is_bust: false,
        thrower_slot: 1,
        created_at: '2026-10-29T10:00:00.000Z',
      };
      const sessionThrow = sessionThrowFromRow(row);
      expect(sessionThrow.id).toBe('th-1');
      expect(sessionThrow.scoreBefore).toBe(501);
      expect(sessionThrow.scoreAfter).toBe(441);
      expect(sessionThrow.pointsScored).toBe(60);
      expect(sessionThrow.isBust).toBe(false);

      const backToRow = sessionThrowToRow(sessionThrow);
      expect(backToRow.score_before).toBe(501);
      expect(backToRow.points_scored).toBe(60);
      expect(backToRow.score_after).toBe(441);

      // With cricketDarts
      const cricketThrow = sessionThrowFromRow({
        ...row,
        score_before: 0,
        score_after: 20,
        cricketDarts: [{ target: 20, multiplier: 1 }],
      } as unknown as ThrowRow);
      expect(cricketThrow.cricketDarts).toEqual([{ target: 20, multiplier: 1 }]);
      const cricketBackToRow = sessionThrowToRow(cricketThrow);
      expect((cricketBackToRow as unknown as { cricketDarts: unknown }).cricketDarts).toEqual([
        { target: 20, multiplier: 1 },
      ]);
    });

    it('sessionStateToMatchRow preserves cricket gameMode', () => {
      const state = createTestState({ gameMode: 'cricket_standard' });
      const row = sessionStateToMatchRow(state);
      expect(row.game_mode).toBe('cricket_standard');
      expect(row.player1_score).toBe(0);
      expect(row.player2_score).toBe(0);
    });

    it('infers currentTurnPlayerId from latest throw when initialTurnPlayerId is not provided', () => {
      const p1Throw: ThrowRow = {
        id: 'th-1',
        match_id: 'm-1',
        player_id: 'p1',
        leg_number: 1,
        round_number: 1,
        score_before: 501,
        points_scored: 60,
        score_after: 441,
        is_bust: false,
        thrower_slot: 1,
        created_at: '2026-10-29T10:00:00.000Z',
      };
      // When initialThrows contains p1's throw mid-leg, the turn should automatically be p2
      const state = createTestState({
        initialTurnPlayerId: undefined,
        initialThrows: [p1Throw],
      });
      expect(state.currentTurnPlayerId).toBe('p2');
    });

    it('alternates leg starter correctly when the latest throw was a leg checkout', () => {
      // Player 2 checked out Leg 1 (score_after: 0). Leg 2 must start with Player 2 (even leg)
      const p2Checkout: ThrowRow = {
        id: 'th-checkout',
        match_id: 'm-1',
        player_id: 'p2',
        leg_number: 1,
        round_number: 3,
        score_before: 32,
        points_scored: 32,
        score_after: 0,
        is_bust: false,
        thrower_slot: 1,
        created_at: '2026-10-29T10:05:00.000Z',
      };
      const state = createTestState({
        starterPlayerId: 'p1',
        initialTurnPlayerId: undefined,
        initialThrows: [p2Checkout],
      });
      // In Leg 2, starter alternates to Player 2 (even leg)
      expect(state.currentTurnPlayerId).toBe('p2');
    });
  });

  describe('RECORD_THROW', () => {
    it('applies a normal score, passes turn to opponent, and increments version', () => {
      const initial = createTestState();
      const res = reduceMatchSession(initial, { type: 'RECORD_THROW', points: 100 });

      expect(res.error).toBeUndefined();
      expect(res.event?.kind).toBe('normal');
      expect(res.state.player1Score).toBe(401);
      expect(res.state.player2Score).toBe(501);
      expect(res.state.currentTurnPlayerId).toBe('p2');
      expect(res.state.stationVersion).toBe(1);
      expect(res.state.throws.length).toBe(1);
      expect(res.state.throws[0].pointsScored).toBe(100);
      expect(res.state.throws[0].scoreBefore).toBe(501);
      expect(res.state.throws[0].scoreAfter).toBe(401);
    });

    it('passes turn back to player 1 on next turn and updates round number', () => {
      const initial = createTestState();
      const step1 = reduceMatchSession(initial, { type: 'RECORD_THROW', points: 60 });
      const step2 = reduceMatchSession(step1.state, { type: 'RECORD_THROW', points: 140 });

      expect(step2.state.player1Score).toBe(441);
      expect(step2.state.player2Score).toBe(361);
      expect(step2.state.currentTurnPlayerId).toBe('p1');
      expect(step2.state.stationVersion).toBe(2);
      expect(step2.state.throws[0].roundNumber).toBe(1);
      expect(step2.state.throws[0].playerId).toBe('p2');
    });

    it('handles busts by restoring score, emitting bust event, and passing turn', () => {
      let state = createTestState();
      // P1: 501 -> 60 (441), P2: 501 -> 60 (441)
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 60 }).state;
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 60 }).state;
      // Set P1 score close to checkout for test
      state = { ...state, player1Score: 32 };

      // Bust with 33 points (score after would be -1)
      const res = reduceMatchSession(state, { type: 'RECORD_THROW', points: 33 });
      expect(res.event?.kind).toBe('bust');
      if (res.event?.kind === 'bust') {
        expect(res.event.restoredScore).toBe(32);
      }
      expect(res.state.player1Score).toBe(32);
      expect(res.state.currentTurnPlayerId).toBe('p2');
      expect(res.state.throws[0].isBust).toBe(true);
    });

    it('handles manual bust correctly', () => {
      const state = createTestState();
      const res = reduceMatchSession(state, { type: 'RECORD_THROW', points: 0, isManualBust: true });
      expect(res.event?.kind).toBe('bust');
      expect(res.state.player1Score).toBe(501);
      expect(res.state.currentTurnPlayerId).toBe('p2');
      expect(res.state.throws[0].isBust).toBe(true);
    });

    it('wins a leg and alternates leg starter for leg 2', () => {
      let state = createTestState({ legsToWin: 2 });
      state = { ...state, player1Score: 40 };

      const res = reduceMatchSession(state, { type: 'RECORD_THROW', points: 40 });
      expect(res.event?.kind).toBe('leg_won');
      if (res.event?.kind === 'leg_won') {
        expect(res.event.winnerId).toBe('p1');
        expect(res.event.legNumber).toBe(1);
      }
      expect(res.state.currentLeg).toBe(2);
      expect(res.state.player1LegsWon).toBe(1);
      expect(res.state.player2LegsWon).toBe(0);
      expect(res.state.player1Score).toBe(501);
      expect(res.state.player2Score).toBe(501);
      // Leg 2 starter should alternate to P2
      expect(res.state.currentTurnPlayerId).toBe('p2');
    });

    it('completes the match when a player reaches legsToWin', () => {
      let state = createTestState({ legsToWin: 2, initialPlayer1LegsWon: 1 });
      state = { ...state, player1Score: 50 };

      const res = reduceMatchSession(state, { type: 'RECORD_THROW', points: 50 });
      expect(res.event?.kind).toBe('match_won');
      if (res.event?.kind === 'match_won') {
        expect(res.event.winnerId).toBe('p1');
        expect(res.event.p1Legs).toBe(2);
      }
      expect(res.state.status).toBe('completed');
      expect(res.state.winnerId).toBe('p1');
      expect(res.state.player1LegsWon).toBe(2);
    });

    it('rejects throws when the match is already completed', () => {
      const state = { ...createTestState(), status: 'completed' as const, winnerId: 'p1' };
      const res = reduceMatchSession(state, { type: 'RECORD_THROW', points: 60 });
      expect(res.error).toBe('Match is already completed.');
    });

    it('rejects invalid scores (> 180)', () => {
      const state = createTestState();
      const res = reduceMatchSession(state, { type: 'RECORD_THROW', points: 181 });
      expect(res.error).toBeDefined();
    });
  });

  describe('UNDO_LAST_THROW', () => {
    it('restores previous score, returns turn to thrower, and removes throw', () => {
      let state = createTestState();
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 100 }).state;
      expect(state.player1Score).toBe(401);
      expect(state.currentTurnPlayerId).toBe('p2');

      const undoRes = reduceMatchSession(state, { type: 'UNDO_LAST_THROW' });
      expect(undoRes.error).toBeUndefined();
      expect(undoRes.event?.kind).toBe('undone');
      if (undoRes.event?.kind === 'undone') {
        expect(undoRes.event.restoredPoints).toBe(100);
      }
      expect(undoRes.state.player1Score).toBe(501);
      expect(undoRes.state.currentTurnPlayerId).toBe('p1');
      expect(undoRes.state.throws).toHaveLength(0);
      expect(undoRes.state.stationVersion).toBe(2);
    });

    it('reopens a completed leg and restores scores to prior state', () => {
      let state = createTestState({ legsToWin: 2 });
      state = { ...state, player1Score: 40 };

      // Leg winning throw
      const won = reduceMatchSession(state, { type: 'RECORD_THROW', points: 40 }).state;
      expect(won.currentLeg).toBe(2);
      expect(won.player1LegsWon).toBe(1);

      // Undo the winning throw
      const undone = reduceMatchSession(won, { type: 'UNDO_LAST_THROW' });
      expect(undone.state.currentLeg).toBe(1);
      expect(undone.state.player1LegsWon).toBe(0);
      expect(undone.state.player1Score).toBe(40);
      expect(undone.state.currentTurnPlayerId).toBe('p1');
    });

    it('reopens a completed match on undoing the final deciding throw', () => {
      let state = createTestState({ legsToWin: 2, initialPlayer1LegsWon: 1 });
      state = { ...state, player1Score: 32 };

      const matchWon = reduceMatchSession(state, { type: 'RECORD_THROW', points: 32 }).state;
      expect(matchWon.status).toBe('completed');
      expect(matchWon.winnerId).toBe('p1');

      const undone = reduceMatchSession(matchWon, { type: 'UNDO_LAST_THROW' });
      expect(undone.state.status).toBe('in_progress');
      expect(undone.state.winnerId).toBeNull();
      expect(undone.state.player1LegsWon).toBe(1);
      expect(undone.state.player1Score).toBe(32);
      expect(undone.state.currentTurnPlayerId).toBe('p1');
    });

    it('does not revert leg when undoing throw of first thrower in leg 2', () => {
      let state = createTestState({ legsToWin: 2 });
      state = { ...state, player1Score: 40 };

      // Leg 1 won by p1
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 40 }).state;
      expect(state.currentLeg).toBe(2);
      expect(state.player1LegsWon).toBe(1);

      // In Leg 2, p2 throws 60
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 60 }).state;
      expect(state.currentLeg).toBe(2);
      expect(state.player2Score).toBe(441);
      expect(state.currentTurnPlayerId).toBe('p1');

      // Now it is p1's turn (second player in leg 2). p1 presses undo
      const undone = reduceMatchSession(state, { type: 'UNDO_LAST_THROW' });
      expect(undone.state.currentLeg).toBe(2);
      expect(undone.state.player1LegsWon).toBe(1);
      expect(undone.state.player2Score).toBe(501);
      expect(undone.state.currentTurnPlayerId).toBe('p2');
    });

    it('returns error when undoing on an empty throw list', () => {
      const state = createTestState();
      const res = reduceMatchSession(state, { type: 'UNDO_LAST_THROW' });
      expect(res.error).toBe('No throws to undo.');
    });
  });

  describe('EDIT_THROW', () => {
    it('retroactively edits a throw in the active leg and recalculates live score', () => {
      let state = createTestState();
      // P1: 501 -> 100 (401), P2: 501 -> 60 (441)
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 100, throwId: 'th-p1-1' }).state;
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 60, throwId: 'th-p2-1' }).state;
      // P1: 401 -> 140 (261)
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 140, throwId: 'th-p1-2' }).state;

      expect(state.player1Score).toBe(261);

      // Edit P1's first throw from 100 to 60:
      // P1 throw 1: 501 -> 60 (441)
      // P1 throw 2: 441 -> 140 (301)
      const editRes = reduceMatchSession(state, {
        type: 'EDIT_THROW',
        throwId: 'th-p1-1',
        newPoints: 60,
      });

      expect(editRes.error).toBeUndefined();
      expect(editRes.event?.kind).toBe('edited');
      expect(editRes.state.player1Score).toBe(301);

      const editedTh1 = editRes.state.throws.find((th) => th.id === 'th-p1-1');
      const editedTh2 = editRes.state.throws.find((th) => th.id === 'th-p1-2');
      expect(editedTh1?.pointsScored).toBe(60);
      expect(editedTh1?.scoreAfter).toBe(441);
      expect(editedTh2?.scoreBefore).toBe(441);
      expect(editedTh2?.scoreAfter).toBe(301);
    });

    it('rejects an edit that would cause a subsequent throw in the leg to bust', () => {
      let state = createTestState();
      // P1: 501 -> 180 (321), P2: 501 -> 60
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 180, throwId: 'th-1' }).state;
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 60 }).state;
      // P1: 321 -> 180 (141)
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 180, throwId: 'th-2' }).state;

      // Now if we try to change th-1 to score 450, or score that causes bust
      state = { ...state, player1Score: 40 };
      const invalidEdit = reduceMatchSession(state, {
        type: 'EDIT_THROW',
        throwId: 'th-1',
        newPoints: 500,
      });
      expect(invalidEdit.error).toBeDefined();
    });

    it('rejects editing a throw that does not exist', () => {
      const state = createTestState();
      const res = reduceMatchSession(state, { type: 'EDIT_THROW', throwId: 'fake-id', newPoints: 60 });
      expect(res.error).toBe('Throw not found.');
    });
  });

  describe('SET_STARTER', () => {
    it('sets the starter and switches current turn to starter', () => {
      const state = createTestState();
      const res = reduceMatchSession(state, { type: 'SET_STARTER', starterPlayerId: 'p2' });
      expect(res.state.starterPlayerId).toBe('p2');
      expect(res.state.currentTurnPlayerId).toBe('p2');
      expect(res.state.stationVersion).toBe(1);
    });

    it('blocks setting starter once match throws have been recorded', () => {
      let state = createTestState();
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 60 }).state;
      const res = reduceMatchSession(state, { type: 'SET_STARTER', starterPlayerId: 'p2' });
      expect(res.error).toBe('Cannot change starter after match has started.');
    });
  });

  describe('SWAP_SCORES', () => {
    it('swaps scores, legs won, turn, starter, and throw ownership between players', () => {
      let state = createTestState({
        initialPlayer1Score: 441,
        initialPlayer2Score: 301,
        initialPlayer1LegsWon: 1,
        initialPlayer2LegsWon: 0,
      });
      state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 60 }).state;
      expect(state.throws.length).toBe(1);
      expect(state.throws[0].playerId).toBe('p1');

      const res = reduceMatchSession(state, { type: 'SWAP_SCORES' });
      expect(res.error).toBeUndefined();
      expect(res.event?.kind).toBe('scores_swapped');
      expect(res.state.player1Score).toBe(state.player2Score);
      expect(res.state.player2Score).toBe(state.player1Score);
      expect(res.state.player1LegsWon).toBe(0);
      expect(res.state.player2LegsWon).toBe(1);
      expect(res.state.throws[0].playerId).toBe('p2');
      expect(res.state.currentTurnPlayerId).toBe('p1'); // was p2 before swap
      expect(res.state.stationVersion).toBe(state.stationVersion + 1);
    });

    it('rejects swapping scores on a completed match', () => {
      const state = createTestState({ initialStatus: 'completed' });
      const res = reduceMatchSession(state, { type: 'SWAP_SCORES' });
      expect(res.error).toBe('Cannot swap scores of a completed match.');
    });
  });

  describe('RESOLVE_DRAW', () => {
    it('awards leg to tiebreaker winner and resets scores for next leg', () => {
      const state = createTestState({ legsToWin: 3 });
      const res = reduceMatchSession(state, { type: 'RESOLVE_DRAW', winnerPlayerId: 'p1' });

      expect(res.event?.kind).toBe('leg_won');
      expect(res.state.player1LegsWon).toBe(1);
      expect(res.state.currentLeg).toBe(2);
      expect(res.state.player1Score).toBe(501);
      expect(res.state.player2Score).toBe(501);
    });

    it('completes the match if tiebreaker winner reaches legsToWin', () => {
      const state = createTestState({ legsToWin: 2, initialPlayer1LegsWon: 1 });
      const res = reduceMatchSession(state, { type: 'RESOLVE_DRAW', winnerPlayerId: 'p1' });

      expect(res.event?.kind).toBe('match_won');
      expect(res.state.status).toBe('completed');
      expect(res.state.winnerId).toBe('p1');
      expect(res.state.player1LegsWon).toBe(2);
    });
  });

  describe('START_MATCH', () => {
    it('transitions calling match to in_progress', () => {
      const state = createTestState({ initialStatus: 'calling' });
      const res = reduceMatchSession(state, { type: 'START_MATCH' });
      expect(res.state.status).toBe('in_progress');
      expect(res.event?.kind).toBe('match_started');
    });

    it('is a no-op if match is already in_progress', () => {
      const state = createTestState({ initialStatus: 'in_progress' });
      const res = reduceMatchSession(state, { type: 'START_MATCH' });
      expect(res.state.stationVersion).toBe(state.stationVersion);
      expect(res.event).toBeUndefined();
    });
  });
});

describe('RECORD_CRICKET_TURN', () => {
  it('applies cricket darts, computes marks/points, and alternates turns', () => {
    let session = createInitialMatchSession({
      matchId: 'm1',
      tournamentId: 't1',
      stationSessionId: 's1',
      player1Id: 'p1',
      player2Id: 'p2',
      gameMode: 'cricket',
      legsToWin: 2,
    });

    // P1 throws T20, S19
    const res1 = reduceMatchSession(session, {
      type: 'RECORD_CRICKET_TURN',
      darts: [
        { target: 20, multiplier: 3 },
        { target: 19, multiplier: 1 },
      ],
    });

    expect(res1.error).toBeUndefined();
    session = res1.state;
    expect(session.currentTurnPlayerId).toBe('p2');
    expect(session.player1Score).toBe(0);
    expect(session.throws).toHaveLength(1);
    expect(session.throws[0].cricketDarts).toHaveLength(2);

    // P2 throws Miss
    const res2 = reduceMatchSession(session, {
      type: 'RECORD_CRICKET_TURN',
      darts: ['miss'],
    });
    expect(res2.error).toBeUndefined();
    session = res2.state;
    expect(session.currentTurnPlayerId).toBe('p1');

    // Undo P2 throw
    const undoRes = reduceMatchSession(session, { type: 'UNDO_LAST_THROW' });
    expect(undoRes.error).toBeUndefined();
    expect(undoRes.state.currentTurnPlayerId).toBe('p2');
    expect(undoRes.state.throws).toHaveLength(1);
  });

  it('handles cricket_standard and cricket_cutthroat with turn recording and undo', () => {
    let session = createInitialMatchSession({
      matchId: 'm1',
      tournamentId: 't1',
      stationSessionId: 's1',
      player1Id: 'p1',
      player2Id: 'p2',
      gameMode: 'cricket_standard',
      legsToWin: 2,
    });

    const res1 = reduceMatchSession(session, {
      type: 'RECORD_CRICKET_TURN',
      darts: [{ target: 20, multiplier: 3 }],
    });
    expect(res1.error).toBeUndefined();
    session = res1.state;
    expect(session.throws).toHaveLength(1);

    const undoRes = reduceMatchSession(session, { type: 'UNDO_LAST_THROW' });
    expect(undoRes.error).toBeUndefined();
    expect(undoRes.state.throws).toHaveLength(0);
    expect(undoRes.state.player1Score).toBe(0);
  });

  it('updates darts at double on the last throw using SET_DARTS_AT_DOUBLE', () => {
    let session = createInitialMatchSession({
      matchId: 'm1',
      tournamentId: 't1',
      boardId: 'b1',
      stationSessionId: 's1',
      player1Id: 'p1',
      player2Id: 'p2',
      gameMode: '501',
      legsToWin: 3,
      initialStatus: 'in_progress',
      initialPlayer1Score: 40,
      initialPlayer2Score: 501,
    });

    const res = reduceMatchSession(session, {
      type: 'RECORD_THROW',
      points: 40,
    });
    session = res.state;
    expect(session.throws[0].dartsAtDouble).toBeNull();

    const withDoubleDarts = reduceMatchSession(session, {
      type: 'SET_DARTS_AT_DOUBLE',
      dartsAtDouble: 2,
      dartsThrown: 1,
    });
    expect(withDoubleDarts.state.throws[0].dartsAtDouble).toBe(2);
    expect(withDoubleDarts.state.throws[0].dartsThrown).toBe(1);

    const serialized = sessionThrowToRow(withDoubleDarts.state.throws[0]);
    expect(serialized.darts_thrown).toBe(1);
    expect(serialized.darts_at_double).toBe(2);

    const hydrated = sessionThrowFromRow(serialized);
    expect(hydrated.dartsThrown).toBe(1);
    expect(hydrated.dartsAtDouble).toBe(2);
  });

  it('blocks RECORD_THROW and RECORD_CRICKET_TURN when winning legs were already reached', () => {
    const x01Resumed = createInitialMatchSession({
      matchId: 'm-won-x01',
      tournamentId: 't1',
      boardId: 'b1',
      stationSessionId: 's1',
      player1Id: 'p1',
      player2Id: 'p2',
      gameMode: '501',
      legsToWin: 2,
      initialStatus: 'in_progress',
      initialPlayer1LegsWon: 2,
      initialPlayer2LegsWon: 0,
    });
    const x01Throw = reduceMatchSession(x01Resumed, { type: 'RECORD_THROW', points: 60 });
    expect(x01Throw.error).toBe('Match is already completed.');

    const cricketResumed = createInitialMatchSession({
      matchId: 'm-won-cricket',
      tournamentId: 't1',
      boardId: 'b1',
      stationSessionId: 's1',
      player1Id: 'p1',
      player2Id: 'p2',
      gameMode: 'cricket',
      legsToWin: 2,
      initialStatus: 'in_progress',
      initialPlayer1LegsWon: 0,
      initialPlayer2LegsWon: 2,
    });
    const cricketThrow = reduceMatchSession(cricketResumed, {
      type: 'RECORD_CRICKET_TURN',
      darts: [{ target: 20, multiplier: 1 }],
    });
    expect(cricketThrow.error).toBe('Match is already completed.');
  });
});
