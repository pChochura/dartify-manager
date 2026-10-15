export type IntentGuardState =
  | { status: 'idle' }
  | { status: 'pending_confirmation'; matchId: string; player1Name: string; player2Name: string }
  | { status: 'scoring_unlocked'; matchId: string };

/**
 * Determines whether a match in the given status requires explicit intent confirmation
 * before the interactive scorer keypad can be exposed.
 */
export function isIntentConfirmationRequired(matchStatus: string | null | undefined): boolean {
  return matchStatus === 'calling' || matchStatus === 'in_progress';
}

/**
 * Evaluates the station intent guard state given the current match and confirmed match ID in the session.
 */
export function resolveIntentGuardState({
  matchId,
  matchStatus,
  confirmedMatchId,
  player1Name,
  player2Name,
}: {
  matchId?: string | null;
  matchStatus?: string | null;
  confirmedMatchId?: string | null;
  player1Name?: string | null;
  player2Name?: string | null;
}): IntentGuardState {
  if (!matchId || !isIntentConfirmationRequired(matchStatus)) {
    return { status: 'idle' };
  }

  if (confirmedMatchId === matchId) {
    return { status: 'scoring_unlocked', matchId };
  }

  return {
    status: 'pending_confirmation',
    matchId,
    player1Name: player1Name || '',
    player2Name: player2Name || '',
  };
}
