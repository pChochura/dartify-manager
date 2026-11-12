const ERROR_MAP: Record<string, string> = {
  // Domain / Phase Engine error messages & semantic keys
  'Each group needs at least two registered players.': 'errors.eachGroupNeedsTwoPlayers',
  'eachGroupNeedsTwoPlayers': 'errors.eachGroupNeedsTwoPlayers',
  'Each group must contain at least as many players as the number of qualifiers.': 'errors.groupQualifiersExceedPlayers',
  'groupQualifiersExceedPlayers': 'errors.groupQualifiersExceedPlayers',
  'At least two players must qualify for an elimination phase.': 'errors.minEliminationQualifiers',
  'minEliminationQualifiers': 'errors.minEliminationQualifiers',
  'At least two players must qualify for double elimination.': 'errors.minDoubleEliminationQualifiers',
  'minDoubleEliminationQualifiers': 'errors.minDoubleEliminationQualifiers',
  'Unable to seed an elimination bracket.': 'errors.unableToSeedBracket',
  'unableToSeedBracket': 'errors.unableToSeedBracket',
  'Invalid double-elimination bracket structure.': 'errors.invalidDoubleEliminationStructure',
  'invalidDoubleEliminationStructure': 'errors.invalidDoubleEliminationStructure',

  // Bracket utilities
  'At least 2 players are required to calculate a tournament bracket.': 'errors.minConfirmedPlayers',

  // Engine lifecycle error messages
  'At least 2 confirmed players are required to start the tournament. Please confirm attendance before starting.': 'errors.minConfirmedPlayers',
  'minConfirmedPlayers': 'errors.minConfirmedPlayers',
  'Tournament not found or unauthorized.': 'errors.tournamentNotFound',
  'tournamentNotFound': 'errors.tournamentNotFound',
  'Tournament has already been started or completed.': 'errors.alreadyStartedOrCompleted',
  'alreadyStartedOrCompleted': 'errors.alreadyStartedOrCompleted',
  'Failed to load tournament players.': 'errors.failedToLoadPlayers',
  'failedToLoadPlayers': 'errors.failedToLoadPlayers',
  'Failed to prepare tournament phase.': 'errors.failedToPreparePhase',
  'failedToPreparePhase': 'errors.failedToPreparePhase',
  'Failed to start tournament.': 'errors.failedToStart',
  'failedToStart': 'errors.failedToStart',
  'Failed to reset tournament.': 'errors.failedToReset',
  'failedToReset': 'errors.failedToReset',
  'Failed to delete tournament.': 'errors.failedToDelete',
  'failedToDelete': 'errors.failedToDelete',

  // Paywall & Entitlement errors
  'MONTHLY_QUOTA_EXCEEDED': 'errors.monthlyQuotaExceeded',
  'CONCURRENCY_LIMIT_REACHED': 'errors.concurrencyLimitReached',
  'BOARDS_LIMIT_EXCEEDED': 'errors.boardLimitExceeded',
  'FEATURE_LOCKED': 'errors.featureLocked',
};

/**
 * Translates known tournament lifecycle and engine error strings into localized messages.
 * Falls back to the raw error string if no mapping exists.
 */
export function formatTournamentError(
  error: string | null | undefined,
  t: (key: string) => string
): string | null {
  if (!error) return null;
  const trimmed = error.trim();
  const translationKey = ERROR_MAP[trimmed];
  if (translationKey) {
    try {
      return t(translationKey);
    } catch {
      return error;
    }
  }
  return error;
}
