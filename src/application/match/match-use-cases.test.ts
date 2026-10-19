import { describe, expect, it } from 'vitest';
import type { Match, MatchPatch, NewThrow, Throw } from '@/domain/match/types';
import type { MatchDeps } from './ports';
import { recordThrow } from './record-throw';
import { undoLastThrow } from './undo-last-throw';
import { finalizeMatch, startMatch } from './match-lifecycle';

function createMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: 'm1',
    tournamentId: 't1',
    boardId: 'b1',
    status: 'in_progress',
    round: 1,
    matchOrder: 1,
    phaseIndex: 0,
    groupNumber: null,
    gameMode: null,
    legsToWin: null,
    player1Id: 'p1',
    player2Id: 'p2',
    refereeId: null,
    player1Score: 501,
    player2Score: 501,
    player1LegsWon: 0,
    player2LegsWon: 0,
    currentLeg: 1,
    currentTurnPlayerId: 'p1',
    winnerId: null,
    nextMatchId: null,
    nextMatchSlot: null,
    nextLoserMatchId: null,
    nextLoserMatchSlot: null,
    startedAt: null,
    endedAt: null,
    updatedAt: null,
    ...overrides,
  };
}

function createFakes(initial: Match) {
  let match = initial;
  const throwList: Throw[] = [];
  const activatedBoards: string[] = [];
  const completions: unknown[] = [];

  const deps: MatchDeps = {
    matches: {
      findWithTournamentDefaults: async (id) =>
        id === match.id ? { match, tournamentGameMode: '501', tournamentLegsToWin: 2 } : null,
      findById: async (id) => (id === match.id ? match : null),
      update: async (_id, patch: MatchPatch) => (match = { ...match, ...patch }),
      activateBoard: async (id) => {
        activatedBoards.push(id);
      },
    },
    throws: {
      countInLeg: async (_m, leg) => throwList.filter((t) => t.legNumber === leg).length,
      findLast: async () => throwList[throwList.length - 1] ?? null,
      findLastScoreAfterInLeg: async (_m, leg, player) =>
        [...throwList].reverse().find((t) => t.legNumber === leg && t.playerId === player)?.scoreAfter ?? null,
      insert: async (n: NewThrow) => {
        const t = { ...n, id: `t${throwList.length + 1}`, createdAt: null };
        throwList.push(t);
        return t;
      },
      delete: async (id) => {
        throwList.splice(throwList.findIndex((t) => t.id === id), 1);
      },
    },
    completion: {
      complete: async (input) => {
        completions.push(input);
        match = {
          ...match,
          status: 'completed',
          winnerId: input.winnerId,
          player1LegsWon: input.player1LegsWon,
          player2LegsWon: input.player2LegsWon,
        };
        return {};
      },
      reopen: async () => {
        match = { ...match, status: 'in_progress', winnerId: null };
        return {};
      },
    },
    clock: { now: () => '2026-01-01T00:00:00.000Z' },
  };

  return { deps, throwList, activatedBoards, completions, getMatch: () => match };
}

describe('recordThrow', () => {
  it('fails for unknown or finished matches', async () => {
    const { deps } = createFakes(createMatch({ status: 'completed' }));
    expect(await recordThrow(deps, { matchId: 'nope', playerId: 'p1', pointsScored: 60 })).toMatchObject({
      ok: false,
      error: { code: 'not_found' },
    });
    expect(await recordThrow(deps, { matchId: 'm1', playerId: 'p1', pointsScored: 60 })).toMatchObject({
      ok: false,
      error: { code: 'invalid_state' },
    });
  });

  it('returns invalid_input for impossible scores and stores nothing', async () => {
    const { deps, throwList } = createFakes(createMatch());
    const result = await recordThrow(deps, { matchId: 'm1', playerId: 'p1', pointsScored: 179 });
    expect(result).toMatchObject({ ok: false, error: { code: 'invalid_input' } });
    expect(throwList).toHaveLength(0);
  });

  it('persists a normal throw and passes the turn', async () => {
    const { deps, throwList, getMatch } = createFakes(createMatch());
    const result = await recordThrow(deps, { matchId: 'm1', playerId: 'p1', pointsScored: 100 });
    expect(result).toMatchObject({ ok: true, value: { kind: 'normal', scoreAfter: 401 } });
    expect(throwList).toHaveLength(1);
    expect(getMatch()).toMatchObject({ player1Score: 401, currentTurnPlayerId: 'p2' });
  });

  it('starts a called match and activates its board', async () => {
    const { deps, activatedBoards, getMatch } = createFakes(createMatch({ status: 'calling' }));
    await recordThrow(deps, { matchId: 'm1', playerId: 'p1', pointsScored: 60 });
    expect(getMatch().status).toBe('in_progress');
    expect(getMatch().startedAt).toBe('2026-01-01T00:00:00.000Z');
    expect(activatedBoards).toEqual(['b1']);
  });

  it('completes the match through the completion service on the deciding leg', async () => {
    const { deps, completions } = createFakes(createMatch({ player1Score: 40, player1LegsWon: 1 }));
    const result = await recordThrow(deps, { matchId: 'm1', playerId: 'p1', pointsScored: 40 });
    expect(result).toMatchObject({ ok: true, value: { kind: 'match_won', winnerId: 'p1' } });
    expect(completions).toEqual([
      { tournamentId: 't1', matchId: 'm1', winnerId: 'p1', player1LegsWon: 2, player2LegsWon: 0 },
    ]);
  });
});

describe('undoLastThrow', () => {
  it('fails when nothing was thrown', async () => {
    const { deps } = createFakes(createMatch());
    expect(await undoLastThrow(deps, 'm1')).toMatchObject({ ok: false, error: { code: 'invalid_state' } });
  });

  it('restores the state before the last throw', async () => {
    const { deps, throwList, getMatch } = createFakes(createMatch());
    await recordThrow(deps, { matchId: 'm1', playerId: 'p1', pointsScored: 100 });
    const result = await undoLastThrow(deps, 'm1');
    expect(result).toMatchObject({ ok: true, value: { undoneThrowId: 't1' } });
    expect(throwList).toHaveLength(0);
    expect(getMatch()).toMatchObject({ player1Score: 501, currentTurnPlayerId: 'p1' });
  });

  it('calls completion.reopen and restores in_progress state when undoing a match-winning throw', async () => {
    const { deps, throwList, getMatch } = createFakes(createMatch({ player1Score: 40, player1LegsWon: 1 }));
    await recordThrow(deps, { matchId: 'm1', playerId: 'p1', pointsScored: 40 });
    expect(getMatch().status).toBe('completed');
    expect(getMatch().winnerId).toBe('p1');

    const result = await undoLastThrow(deps, 'm1');
    expect(result).toMatchObject({ ok: true, value: { undoneThrowId: 't1' } });
    expect(throwList).toHaveLength(0);
    expect(getMatch()).toMatchObject({
      status: 'in_progress',
      winnerId: null,
      player1Score: 40,
      player1LegsWon: 1,
      currentTurnPlayerId: 'p1',
    });
  });

  it('blocks undoing winning throw if completion.reopen returns an error', async () => {
    const { deps, getMatch } = createFakes(createMatch({ player1Score: 40, player1LegsWon: 1 }));
    await recordThrow(deps, { matchId: 'm1', playerId: 'p1', pointsScored: 40 });
    expect(getMatch().status).toBe('completed');

    deps.completion.reopen = async () => ({
      error: 'Cannot reopen match: The subsequent match in the bracket has already started or completed.',
    });

    const result = await undoLastThrow(deps, 'm1');
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'invalid_state', message: expect.stringContaining('subsequent match') },
    });
  });
});

describe('match lifecycle', () => {
  it('starts a match and activates the board', async () => {
    const { deps, activatedBoards } = createFakes(createMatch({ status: 'calling' }));
    expect(await startMatch(deps, 'm1')).toMatchObject({ ok: true, value: { tournamentId: 't1' } });
    expect(activatedBoards).toEqual(['b1']);
  });

  it('finalizes with the current leg counts', async () => {
    const { deps, completions } = createFakes(createMatch({ player1LegsWon: 2, player2LegsWon: 1 }));
    await finalizeMatch(deps, 'm1', 'p1');
    expect(completions).toEqual([
      { tournamentId: 't1', matchId: 'm1', winnerId: 'p1', player1LegsWon: 2, player2LegsWon: 1 },
    ]);
  });

  it('reports a missing match', async () => {
    const { deps } = createFakes(createMatch());
    expect(await finalizeMatch(deps, 'x', 'p1')).toMatchObject({ ok: false, error: { code: 'not_found' } });
  });
});
