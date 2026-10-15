import { describe, expect, it } from 'vitest';
import { isIntentConfirmationRequired, resolveIntentGuardState } from './intent-guard';

describe('match intent guard domain logic', () => {
  it('identifies active match statuses that require confirmation', () => {
    expect(isIntentConfirmationRequired('calling')).toBe(true);
    expect(isIntentConfirmationRequired('in_progress')).toBe(true);
    expect(isIntentConfirmationRequired('completed')).toBe(false);
    expect(isIntentConfirmationRequired('walkover')).toBe(false);
    expect(isIntentConfirmationRequired('pending')).toBe(false);
    expect(isIntentConfirmationRequired(null)).toBe(false);
  });

  it('resolves state to idle when no match or completed match', () => {
    expect(resolveIntentGuardState({ matchId: null, matchStatus: null })).toEqual({ status: 'idle' });
    expect(
      resolveIntentGuardState({ matchId: 'm-1', matchStatus: 'completed', confirmedMatchId: 'm-1' })
    ).toEqual({ status: 'idle' });
  });

  it('resolves state to pending_confirmation for new or unconfirmed active match', () => {
    expect(
      resolveIntentGuardState({
        matchId: 'm-1',
        matchStatus: 'calling',
        confirmedMatchId: null,
        player1Name: 'Alice',
        player2Name: 'Bob',
      })
    ).toEqual({
      status: 'pending_confirmation',
      matchId: 'm-1',
      player1Name: 'Alice',
      player2Name: 'Bob',
    });

    // Mismatched confirmed match ID (e.g. from previous match)
    expect(
      resolveIntentGuardState({
        matchId: 'm-2',
        matchStatus: 'in_progress',
        confirmedMatchId: 'm-1',
        player1Name: 'Charlie',
        player2Name: 'Dave',
      })
    ).toEqual({
      status: 'pending_confirmation',
      matchId: 'm-2',
      player1Name: 'Charlie',
      player2Name: 'Dave',
    });
  });

  it('resolves state to scoring_unlocked when current match was confirmed', () => {
    expect(
      resolveIntentGuardState({
        matchId: 'm-1',
        matchStatus: 'in_progress',
        confirmedMatchId: 'm-1',
        player1Name: 'Alice',
        player2Name: 'Bob',
      })
    ).toEqual({
      status: 'scoring_unlocked',
      matchId: 'm-1',
    });
  });
});
