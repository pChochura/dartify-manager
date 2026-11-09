import { TERMINAL_MATCH_STATUSES } from './bye-advancement';
import { recommendGroupCount, type TournamentPhase } from './phases';
import type { MatchRow, PlayerRow } from '@/types/rows';

/** Orders players by explicit seed, falling back to registration time. */
export function orderPlayersBySeed(players: PlayerRow[]): PlayerRow[] {
  return [...players].sort((a, b) => {
    const seedA = a.seed_number ?? Number.MAX_SAFE_INTEGER;
    const seedB = b.seed_number ?? Number.MAX_SAFE_INTEGER;
    if (seedA !== seedB) return seedA - seedB;
    return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
  });
}

/** Fisher-Yates shuffle that also assigns fresh seeds 1..N. `random` is injectable for tests. */
export function shuffleAndSeedPlayers(
  players: PlayerRow[],
  random: () => number = Math.random
): { players: PlayerRow[]; seedUpdates: Array<{ id: string; seed_number: number }> } {
  const shuffled = [...players];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const seeded = shuffled.map((player, index) => ({ ...player, seed_number: index + 1 }));
  return {
    players: seeded,
    seedUpdates: seeded.map((player) => ({ id: player.id, seed_number: player.seed_number as number })),
  };
}

/**
 * When a group phase still uses the group count recommended for the planned field,
 * recompute it for the number of players that actually take part.
 */
export function resolvePhaseGroupCount(
  phase: TournamentPhase,
  plannedPlayers: number,
  actualPlayers: number
): TournamentPhase {
  if (!phase) return phase;
  const isGroupFormat = phase.format === 'groups' || phase.format === 'round_robin';
  if (!isGroupFormat || phase.groupCount !== recommendGroupCount(plannedPlayers)) return phase;
  return {
    ...phase,
    groupCount: phase.format === 'round_robin' ? 1 : recommendGroupCount(actualPlayers),
  };
}

export type PhaseProgress =
  | { status: 'in_progress' }
  | { status: 'tournament_complete' }
  | { status: 'advance'; currentPhaseIndex: number; currentPhaseMatches: MatchRow[] };

export function getChampionId(phase: TournamentPhase | undefined | null, phaseMatches: MatchRow[]): string | null {
  if (!phase || phaseMatches.length === 0) return null;
  const lastRound = Math.max(...phaseMatches.map((item) => item.round));
  if (phase.format === 'single_elimination') {
    return (
      phaseMatches.find((match) => match.round === lastRound && match.match_order === 1)?.winner_id ??
      phaseMatches.find((match) => match.next_match_id === null)?.winner_id ??
      null
    );
  }
  if (phase.format === 'double_elimination') {
    const hasResetFinal =
      phase.singleEliminationCutoff === false ||
      phaseMatches.some((m) => Boolean(m.next_match_id && m.next_match_id === m.next_loser_match_id)) ||
      (phaseMatches.filter((m) => m.round === lastRound).length === 1 &&
       phaseMatches.filter((m) => m.round === lastRound - 1).length === 1);

    if (hasResetFinal) {
      const resetFinal = phaseMatches.find((match) => match.round === lastRound);
      const grandFinal = phaseMatches.find((match) => match.round === lastRound - 1);

      // If a repeated final is scheduled/active (not cancelled), tournament champion is NOT decided until it finishes!
      if (resetFinal && resetFinal.status !== 'cancelled') {
        if (resetFinal.status === 'completed' || resetFinal.status === 'walkover') {
          return resetFinal.winner_id ?? null;
        }
        return null;
      }

      return grandFinal?.winner_id ?? null;
    }
    return (
      phaseMatches.find((match) => match.round === lastRound && match.match_order === 1)?.winner_id ??
      phaseMatches.find((match) => match.next_match_id === null)?.winner_id ??
      null
    );
  }
  return null;
}

/** Determines whether the latest phase is finished and what should happen next. */
export function evaluatePhaseProgress(phases: TournamentPhase[], matches: MatchRow[]): PhaseProgress {
  if (matches.length === 0) {
    return { status: 'in_progress' };
  }
  const currentPhaseIndex = Math.max(...matches.map((match) => match.phase_index ?? 0));
  const currentPhaseMatches = matches.filter((match) => (match.phase_index ?? 0) === currentPhaseIndex);
  if (!currentPhaseMatches.every((match) => TERMINAL_MATCH_STATUSES.has(match.status))) {
    return { status: 'in_progress' };
  }

  // A tournament cannot complete or advance while any match across all phases is still active/unfinished
  if (matches.some((match) => !TERMINAL_MATCH_STATUSES.has(match.status))) {
    return { status: 'in_progress' };
  }

  if (phases.length === 0 || currentPhaseIndex >= phases.length - 1) {
    const currentPhase = phases[currentPhaseIndex];
    if (!currentPhase) {
      const lastRound = Math.max(...currentPhaseMatches.map((item) => item.round));
      const finalMatch =
        currentPhaseMatches.find((m) => m.round === lastRound && m.next_match_id === null) ??
        currentPhaseMatches.find((m) => m.round === lastRound);
      return finalMatch?.winner_id ? { status: 'tournament_complete' } : { status: 'in_progress' };
    }
    return getChampionId(currentPhase, currentPhaseMatches)
      ? { status: 'tournament_complete' }
      : { status: 'in_progress' };
  }

  return { status: 'advance', currentPhaseIndex, currentPhaseMatches };
}

/** The winner of the last played match of an elimination phase, if any. */
export function getEliminationPhaseWinnerId(phaseMatches: MatchRow[]): string | null {
  const lastRound = Math.max(0, ...phaseMatches.map((m) => m.round));
  const finalMatch = phaseMatches.find((m) => m.round === lastRound && m.match_order === 1);
  if (finalMatch && (finalMatch.status === 'completed' || finalMatch.status === 'walkover')) {
    return finalMatch.winner_id ?? null;
  }
  const completed = phaseMatches
    .filter((match) => match.status === 'completed' || match.status === 'walkover')
    .sort((a, b) => b.round - a.round || a.match_order - b.match_order)[0];
  return completed?.winner_id ?? null;
}

export interface PhaseRollbackEligibility {
  canRollback: boolean;
  currentPhaseIndex: number;
  reason?: 'initial_phase' | 'phase_in_progress' | 'no_matches';
}

/**
 * Checks whether the tournament's latest phase can be safely rolled back.
 * Rollback is permitted when the latest phase is > 0 and no match in that phase
 * has started throwing darts or completed.
 */
export function evaluatePhaseRollbackEligibility(matches: MatchRow[]): PhaseRollbackEligibility {
  if (matches.length === 0) {
    return { canRollback: false, currentPhaseIndex: 0, reason: 'no_matches' };
  }

  const currentPhaseIndex = Math.max(...matches.map((m) => m.phase_index ?? 0));
  if (currentPhaseIndex === 0) {
    return { canRollback: false, currentPhaseIndex: 0, reason: 'initial_phase' };
  }

  const currentPhaseMatches = matches.filter((m) => (m.phase_index ?? 0) === currentPhaseIndex);
  const hasStarted = currentPhaseMatches.some(
    (m) =>
      m.status === 'in_progress' ||
      m.status === 'completed' ||
      m.status === 'walkover' ||
      (m.player1_legs_won ?? 0) > 0 ||
      (m.player2_legs_won ?? 0) > 0
  );

  if (hasStarted) {
    return { canRollback: false, currentPhaseIndex, reason: 'phase_in_progress' };
  }

  return { canRollback: true, currentPhaseIndex };
}
