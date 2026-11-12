export function formatSubstituteError(
  error: string | null | undefined,
  t: (key: string, values?: Record<string, string | number>) => string
): string | null {
  if (!error) return null;
  const trimmed = error.trim();

  if (trimmed.includes('part of a finished match') || trimmed === 'substituteErrorFinishedMatch') {
    return t('roster.substituteErrorFinishedMatch');
  }
  if (trimmed.includes('already thrown darts') || trimmed === 'substituteErrorDartsThrown') {
    return t('roster.substituteErrorDartsThrown');
  }
  if (trimmed.includes('already taken') || trimmed === 'substituteErrorNicknameTaken') {
    const match = trimmed.match(/Nickname "(.+)" is already taken/);
    const name = match ? match[1] : '';
    return t('roster.substituteErrorNicknameTaken', name ? { name } : undefined);
  }
  if (trimmed.includes('between 2 and 32 characters') || trimmed === 'substituteErrorNicknameLength') {
    return t('roster.substituteErrorNicknameLength');
  }
  if (trimmed.includes('not found in active roster') || trimmed === 'substituteErrorPlayerNotFound') {
    return t('roster.substituteErrorPlayerNotFound');
  }
  if (trimmed.includes('already completed') || trimmed === 'substituteErrorTournamentCompleted') {
    return t('roster.substituteErrorTournamentCompleted');
  }
  if (
    trimmed.includes('Failed to create substitute') ||
    trimmed.includes('Failed to substitute') ||
    trimmed === 'substituteErrorFailed'
  ) {
    return t('roster.substituteErrorFailed');
  }

  return error;
}
