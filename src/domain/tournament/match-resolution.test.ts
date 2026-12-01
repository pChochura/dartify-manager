import { describe, expect, it } from 'vitest';
import { getEffectiveMatchLegs, planMatchResolution } from './match-resolution';
import { matchRow } from './test-fixtures';

const NOW = '2026-01-01T00:00:00.000Z';

function bracket() {
  return [
    matchRow({ id: 'a', board_id: 'b1', status: 'in_progress', player1_id: 'p1', player2_id: 'p2', next_match_id: 'f', next_match_slot: 1 }),
    matchRow({ id: 'b', status: 'completed', winner_id: 'p3', player1_id: 'p3', player2_id: 'p4', next_match_id: 'f', next_match_slot: 2, match_order: 2 }),
    matchRow({ id: 'f', round: 2, player2_id: 'p3' }),
  ];
}

const plan = (matches = bracket(), matchId = 'a', resolution: Parameters<typeof planMatchResolution>[0]['resolution'] = { type: 'settle', winnerId: 'p1' }) =>
  planMatchResolution({ tournamentGameMode: '501', matches, matchId, resolution, now: NOW });

describe('planMatchResolution', () => {
  it('rejects unknown matches and invalid winners', () => {
    expect(plan(bracket(), 'zzz')).toMatchObject({ ok: false, error: { code: 'not_found' } });
    expect(plan(bracket(), 'a', { type: 'settle', winnerId: 'other' })).toMatchObject({ ok: false, error: { code: 'invalid_input' } });
    expect(plan(bracket(), 'a', { type: 'settle' })).toMatchObject({ ok: false, error: { code: 'invalid_input' } });
  });

  it('refuses to edit byes and locked earlier phases', () => {
    const byes = [matchRow({ id: 'a', status: 'bye', player1_id: 'p1' })];
    expect(plan(byes, 'a', { type: 'reset' })).toMatchObject({ ok: false, error: { code: 'invalid_state' } });

    const phased = [matchRow({ id: 'a', phase_index: 0, player1_id: 'p1', player2_id: 'p2' }), matchRow({ id: 'x', phase_index: 1 })];
    expect(plan(phased)).toMatchObject({ ok: false, error: { code: 'invalid_state' } });
  });

  it('settles the match, frees its board, advances the winner and assigns loser as next match referee', () => {
    const result = plan();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Array.from(result.value.boardsToFree)).toEqual(['b1']);
    expect(result.value.matchUpdates.get('a')).toMatchObject({ status: 'completed', winner_id: 'p1', board_id: null, ended_at: NOW });
    expect(result.value.matchUpdates.get('f')).toMatchObject({
      player1_id: 'p1',
      player2_id: 'p3',
      current_turn_player_id: 'p1',
      status: 'pending',
      referee_id: 'p2',
    });
  });

  it('clears downstream referee when match is reopened', () => {
    const matches = bracket();
    matches[0] = { ...matches[0], status: 'completed', winner_id: 'p1', board_id: null };
    matches[2] = { ...matches[2], player1_id: 'p1', referee_id: 'p2', status: 'pending' };

    const result = plan(matches, 'a', { type: 'reopen' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.matchUpdates.get('f')).toMatchObject({
      player1_id: null,
      referee_id: null,
      status: 'pending',
    });
  });

  it('leaves referee untouched if downstream match already has a referee assigned', () => {
    const matches = bracket();
    // f already has a referee (e.g. from an earlier finished feeder match)
    matches[2] = { ...matches[2], referee_id: 'existing_ref' };

    const result = plan(matches, 'a', { type: 'settle', winnerId: 'p1' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.matchUpdates.get('f')?.referee_id).toBeUndefined();
  });

  it('clears downstream results when a settled match is edited', () => {
    const matches = bracket();
    matches[0] = { ...matches[0], status: 'completed', winner_id: 'p1', board_id: null };
    matches[2] = { ...matches[2], player1_id: 'p1', status: 'completed', winner_id: 'p1', board_id: 'b2' };

    const result = plan(matches, 'a', { type: 'settle', winnerId: 'p2' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.matchUpdates.get('f')).toMatchObject({ player1_id: 'p2', winner_id: null, status: 'pending', board_id: null });
    expect(result.value.boardsToFree.has('b2')).toBe(true);
  });

  it('resets a match back to its starting state', () => {
    const matches = bracket();
    matches[0] = { ...matches[0], status: 'completed', winner_id: 'p1', player1_score: 0 };
    const result = plan(matches, 'a', { type: 'reset' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.matchUpdates.get('a')).toMatchObject({ status: 'pending', winner_id: null, player1_score: 501, player2_score: 501, current_turn_player_id: 'p1' });
  });

  it('reopens a completed match to in_progress, clears winner, and removes player from downstream pending match', () => {
    const matches = bracket();
    matches[0] = { ...matches[0], status: 'completed', winner_id: 'p1', player1_legs_won: 2, player2_legs_won: 1, board_id: null };
    matches[2] = { ...matches[2], player1_id: 'p1', status: 'pending' };

    const result = plan(matches, 'a', { type: 'reopen' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // Target match is now in_progress with legs preserved
    expect(result.value.matchUpdates.get('a')).toMatchObject({
      status: 'in_progress',
      winner_id: null,
      ended_at: null,
    });
    // Downstream match had p1 cleared back to null
    expect(result.value.matchUpdates.get('f')).toMatchObject({
      player1_id: null,
      status: 'pending',
    });
  });

  it('blocks reopening if the downstream match has already started or completed', () => {
    const matches = bracket();
    matches[0] = { ...matches[0], status: 'completed', winner_id: 'p1', board_id: null };
    matches[2] = { ...matches[2], player1_id: 'p1', status: 'in_progress' };

    const inProgressResult = plan(matches, 'a', { type: 'reopen' });
    expect(inProgressResult).toMatchObject({
      ok: false,
      error: { code: 'invalid_state' },
    });

    matches[2] = { ...matches[2], status: 'completed', winner_id: 'p1' };
    const completedResult = plan(matches, 'a', { type: 'reopen' });
    expect(completedResult).toMatchObject({
      ok: false,
      error: { code: 'invalid_state' },
    });
  });

  it('rejects reopening non-completed matches', () => {
    const matches = bracket();
    const result = plan(matches, 'a', { type: 'reopen' });
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'invalid_state' },
    });
  });

  it('resets a match back to 0:0 but preserves board when keepBoard is true', () => {
    const matches = bracket();
    matches[0] = { ...matches[0], board_id: 'b1', player1_legs_won: 2, player2_legs_won: 1 };
    const result = plan(matches, 'a', { type: 'reset', keepBoard: true });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(Array.from(result.value.boardsToFree)).toEqual([]);
    const aUpdate = result.value.matchUpdates.get('a');
    expect(aUpdate?.status).toBe('in_progress');
    expect(aUpdate?.board_id).toBe('b1');
    expect(aUpdate?.player1_legs_won).toBe(0);
    expect(aUpdate?.player2_legs_won).toBe(0);
    expect(aUpdate?.player1_score).toBe(501);
    expect(aUpdate?.player2_score).toBe(501);
  });

  it('only reopens the reset final when the lower-bracket finalist wins', () => {
    const matches = [
      matchRow({ id: 'gf', status: 'in_progress', player1_id: 'w', player2_id: 'l', next_match_id: 'reset', next_match_slot: 1, next_loser_match_id: 'reset', next_loser_match_slot: 2 }),
      matchRow({ id: 'reset', round: 2 }),
    ];
    const lowerWins = plan(matches, 'gf', { type: 'settle', winnerId: 'l' });
    const upperWins = plan(matches, 'gf', { type: 'settle', winnerId: 'w' });
    expect(lowerWins.ok && lowerWins.value.matchUpdates.get('reset')?.status).toBe('pending');
    expect(upperWins.ok && upperWins.value.matchUpdates.get('reset')?.status).toBe('cancelled');

    const completedMatches = [
      matchRow({ id: 'gf', status: 'completed', winner_id: 'l', player1_id: 'w', player2_id: 'l', next_match_id: 'reset', next_match_slot: 1, next_loser_match_id: 'reset', next_loser_match_slot: 2 }),
      matchRow({ id: 'reset', round: 2, status: 'pending' }),
    ];
    const reopened = plan(completedMatches, 'gf', { type: 'reopen' });
    expect(reopened.ok && reopened.value.matchUpdates.get('reset')?.status).toBe('cancelled');

    const resetGf = plan(completedMatches, 'gf', { type: 'reset' });
    expect(resetGf.ok && resetGf.value.matchUpdates.get('reset')?.status).toBe('cancelled');
  });

  it('does not assign loser as referee if loser is already playing in the parent match', () => {
    const matches = bracket();
    // f has player2_id = 'p2', and match 'a' has player1_id = 'p1', player2_id = 'p2'
    matches[2] = { ...matches[2], player2_id: 'p2' };

    // When p1 wins 'a', the loser is 'p2'. But 'p2' is already player2 of match 'f'
    const result = plan(matches, 'a', { type: 'settle', winnerId: 'p1' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.matchUpdates.get('f')?.referee_id).toBeUndefined();
  });

  it('clears referee in downstream parent match if an advancing player matches designated referee', () => {
    const matches = bracket();
    // Parent match 'f' had referee_id assigned to 'p1'
    matches[2] = { ...matches[2], referee_id: 'p1', player1_id: null };

    // Now match 'a' settles with winner 'p1', who advances into 'f'
    const result = plan(matches, 'a', { type: 'settle', winnerId: 'p1' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.matchUpdates.get('f')?.referee_id).toBeNull();
  });

  it('settles a match as a walkover awarding official legsToWin shutout score to winner', () => {
    const matches = bracket();
    matches[0] = { ...matches[0], legs_to_win: 3, player1_legs_won: 0, player2_legs_won: 0 };

    const result = plan(matches, 'a', { type: 'settle', status: 'walkover', winnerId: 'p1' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const update = result.value.matchUpdates.get('a');
    expect(update).toMatchObject({
      status: 'walkover',
      winner_id: 'p1',
      player1_legs_won: 3,
      player2_legs_won: 0,
    });
  });

  it('settles a walkover in favor of player 2 awarding 0 to legsToWin', () => {
    const matches = bracket();
    matches[0] = { ...matches[0], legs_to_win: 4, player1_legs_won: 0, player2_legs_won: 0 };

    const result = plan(matches, 'a', { type: 'settle', status: 'walkover', winnerId: 'p2' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const update = result.value.matchUpdates.get('a');
    expect(update).toMatchObject({
      status: 'walkover',
      winner_id: 'p2',
      player1_legs_won: 0,
      player2_legs_won: 4,
    });
  });
});

describe('getEffectiveMatchLegs', () => {
  it('returns stored legs for normal completed match', () => {
    const score = getEffectiveMatchLegs({
      status: 'completed',
      winner_id: 'p1',
      player1_id: 'p1',
      player2_id: 'p2',
      player1_legs_won: 3,
      player2_legs_won: 1,
      legs_to_win: 3,
    });
    expect(score).toEqual({ player1Legs: 3, player2Legs: 1, isWalkover: false });
  });

  it('derives shutout legs for walkover match when 0:0 is stored', () => {
    const score = getEffectiveMatchLegs({
      status: 'walkover',
      winner_id: 'p1',
      player1_id: 'p1',
      player2_id: 'p2',
      player1_legs_won: 0,
      player2_legs_won: 0,
      legs_to_win: 3,
    });
    expect(score).toEqual({ player1Legs: 3, player2Legs: 0, isWalkover: true });

    const p2Win = getEffectiveMatchLegs({
      status: 'walkover',
      winner_id: 'p2',
      player1_id: 'p1',
      player2_id: 'p2',
      player1_legs_won: 0,
      player2_legs_won: 0,
      legs_to_win: 5,
    });
    expect(p2Win).toEqual({ player1Legs: 0, player2Legs: 5, isWalkover: true });
  });

  it('bumps station_lease_epoch and resets station_version on match reset', () => {
    const matches = bracket();
    matches[0].station_lease_epoch = 3;
    matches[0].station_version = 12;
    matches[0].station_session_id = 'sess-1';
    const res = planMatchResolution({
      tournamentGameMode: '501',
      matches,
      matchId: 'a',
      resolution: { type: 'reset', keepBoard: true },
      now: NOW,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const update = res.value.matchUpdates.get('a');
    expect(update?.station_lease_epoch).toBe(4);
    expect(update?.station_version).toBe(0);
    expect(update?.status).toBe('in_progress');
  });

  it('falls back to 1 leg shutout if legs_to_win is missing or 0', () => {
    const score = getEffectiveMatchLegs({
      status: 'walkover',
      winner_id: 'p1',
      player1_id: 'p1',
      player2_id: 'p2',
      player1_legs_won: 0,
      player2_legs_won: 0,
    });
    expect(score).toEqual({ player1Legs: 1, player2Legs: 0, isWalkover: true });
  });
});

