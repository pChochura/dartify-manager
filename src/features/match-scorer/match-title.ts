import { formatGroupLetter } from '@/domain/tournament/seeding';
import type { TournamentPhase } from '@/domain/tournament/phases';
import type { MatchRow } from '@/types/rows';

interface TitleTranslators {
  tBracket: (key: string, values?: Record<string, string | number>) => string;
  tScorer: (key: string, values?: Record<string, string | number>) => string;
}

/**
 * Resolves a high-visibility, clean match title matching the redesign.
 * E.g. "Ćwierćfinał", "Półfinał", "Finał", "Grupa A", or "Runda 1".
 */
export function resolveMatchDisplayTitle(
  match: MatchRow,
  phases: TournamentPhase[] | undefined,
  allMatches: MatchRow[] | undefined,
  { tBracket, tScorer }: TitleTranslators
): string {
  // 1. Group Stage Match
  if (match.group_number != null) {
    return tBracket('groupLetter', { letter: formatGroupLetter(match.group_number) });
  }

  // 2. Knockout / Bracket Match
  if (match.round != null) {
    const phaseIndex = match.phase_index ?? 0;
    const phase = phases?.[phaseIndex];
    const isGroup = phase?.format === 'groups' || phase?.format === 'round_robin';

    if (!isGroup && allMatches && allMatches.length > 0) {
      const phaseMatches = allMatches.filter((m) => (m.phase_index ?? 0) === phaseIndex);
      const highestRound = Math.max(1, ...phaseMatches.map((m) => m.round));

      if (highestRound >= 3) {
        if (match.round === highestRound) return tBracket('final');
        if (match.round === highestRound - 1) return tBracket('semifinal');
        if (match.round === highestRound - 2) return tBracket('quarterfinal');
      } else if (highestRound === 2) {
        if (match.round === highestRound) return tBracket('final');
        if (match.round === highestRound - 1) return tBracket('semifinal');
      } else if (highestRound === 1) {
        return tBracket('final');
      }
    }

    return tBracket('round', { round: match.round });
  }

  // 3. Fallback
  return tScorer('title');
}
