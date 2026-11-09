import { calculateBracketDimensions, calculateDoubleEliminationStructure } from './bracket-utils';
import type { TournamentPhase } from './phases';
import type { MatchRow } from '@/types/rows';

export interface TournamentRemainingTimeInput {
  tournamentStatus: string;
  gameMode?: string | null;
  legsToWin?: number | null;
  totalBoardsCount: number;
  playerCount: number;
  phases: TournamentPhase[];
  matches: MatchRow[];
  now?: Date;
}

export interface TournamentRemainingTimeEstimate {
  isCompleted: boolean;
  totalMatches: number;
  completedMatches: number;
  inProgressMatches: number;
  callingMatches: number;
  pendingMatches: number;
  remainingMatches: number;
  progressPercent: number;
  estimatedMinutesRemaining: number;
  hours: number;
  minutes: number;
  estimatedRoundsRemaining: number;
  averageMinutesPerMatch: number;
  activeBoardsCount: number;
  totalBoardsCount: number;
  estimatedCompletionDate: Date | null;
}

export interface RemainingTimeDuration {
  hours: number;
  minutes: number;
  totalMinutes: number;
}

export function splitRemainingMinutes(totalMinutes: number): RemainingTimeDuration {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  return {
    hours: Math.floor(safeMinutes / 60),
    minutes: safeMinutes % 60,
    totalMinutes: safeMinutes,
  };
}

/**
 * Formats a duration in minutes to a clean display string (e.g. "~1h 30m" or "~45 min").
 */
export function formatEstimatedTimeDisplay(totalMinutes: number): string {
  if (totalMinutes <= 0) return '—';
  const { hours, minutes } = splitRemainingMinutes(totalMinutes);
  if (hours > 0) {
    return minutes > 0 ? `~${hours}h ${minutes}m` : `~${hours}h`;
  }
  return `~${minutes} min`;
}

/**
 * Computes live tournament pacing, remaining matches, and estimated completion time.
 * Pure business logic with zero framework or infrastructure dependencies.
 */
export function calculateTournamentRemainingTime(
  input: TournamentRemainingTimeInput
): TournamentRemainingTimeEstimate {
  const {
    tournamentStatus,
    legsToWin = 2,
    totalBoardsCount,
    playerCount,
    phases,
    matches,
    now = new Date(),
  } = input;

  const effectiveBoards = Math.max(1, totalBoardsCount);
  const baseLegs = Math.max(1, legsToWin || 2);
  const theoreticalMatchMinutes = Math.max(5, Math.round(baseLegs * 3.5 + 2));

  // If tournament is officially completed or there are no matches and not in progress
  if (tournamentStatus === 'completed') {
    const totalPlayable = matches.filter((m) => m.status !== 'bye').length;
    return {
      isCompleted: true,
      totalMatches: totalPlayable,
      completedMatches: totalPlayable,
      inProgressMatches: 0,
      callingMatches: 0,
      pendingMatches: 0,
      remainingMatches: 0,
      progressPercent: 100,
      estimatedMinutesRemaining: 0,
      hours: 0,
      minutes: 0,
      estimatedRoundsRemaining: 0,
      averageMinutesPerMatch: theoreticalMatchMinutes,
      activeBoardsCount: 0,
      totalBoardsCount: effectiveBoards,
      estimatedCompletionDate: null,
    };
  }

  // Calculate actual observed duration from finished matches with realistic timestamps
  const observedDurations: number[] = [];
  for (const match of matches) {
    if (
      (match.status === 'completed' || match.status === 'walkover') &&
      match.started_at &&
      match.ended_at
    ) {
      const dur = (new Date(match.ended_at).getTime() - new Date(match.started_at).getTime()) / 60000;
      if (dur >= 3 && dur <= 60) {
        observedDurations.push(dur);
      }
    }
  }

  let averageMinutesPerMatch = theoreticalMatchMinutes;
  if (observedDurations.length > 0) {
    const observedAvg = observedDurations.reduce((a, b) => a + b, 0) / observedDurations.length;
    // Blend theoretical and observed based on sample size
    const weight = Math.min(observedDurations.length, 5);
    averageMinutesPerMatch = Math.round(
      (theoreticalMatchMinutes * (5 - weight) + observedAvg * weight) / 5
    );
    averageMinutesPerMatch = Math.max(4, Math.min(40, averageMinutesPerMatch));
  }

  // Filter playable matches in current database (byes are automatic and require no board time)
  const dbPlayableMatches = matches.filter((m) => m.status !== 'bye');
  const completedMatches = matches.filter(
    (m) => m.status === 'completed' || m.status === 'walkover'
  ).length;
  const inProgressMatches = matches.filter((m) => m.status === 'in_progress');
  const callingMatches = matches.filter((m) => m.status === 'calling');
  const pendingMatches = matches.filter((m) => m.status === 'pending');

  // Check if current tournament phase is complete or what phase we are in
  const currentPhaseIndex = matches.length > 0
    ? Math.max(0, ...matches.map((m) => m.phase_index ?? 0))
    : 0;

  // Determine advancing players and estimate matches for ungenerated future phases
  let futureMatchesCount = 0;
  interface FuturePhaseRound {
    matchesCount: number;
    legs: number;
  }
  const futurePhaseRounds: FuturePhaseRound[] = [];

  if (phases && phases.length > currentPhaseIndex + 1) {
    let currentAdvancing = Math.max(2, playerCount);
    // Project player advancement up to currentPhaseIndex
    for (let pIdx = 0; pIdx <= currentPhaseIndex; pIdx++) {
      const p = phases[pIdx];
      if (!p) continue;
      if (p.format === 'groups' || p.format === 'round_robin') {
        const gCount = p.format === 'round_robin' ? 1 : Math.max(1, p.groupCount);
        const qCount = Math.max(1, p.qualifiersPerGroup);
        currentAdvancing = gCount * qCount;
      } else {
        currentAdvancing = 1;
      }
    }

    // Now calculate future phases
    for (let fIdx = currentPhaseIndex + 1; fIdx < phases.length; fIdx++) {
      const fPhase = phases[fIdx];
      if (!fPhase) continue;
      const pLegs = fPhase.legsToWin || legsToWin || 2;
      if (fPhase.format === 'single_elimination') {
        const dims = calculateBracketDimensions(Math.max(2, currentAdvancing));
        let roundMatches = dims.bracketSize / 2;
        for (let r = 0; r < dims.totalRounds; r++) {
          const count = Math.max(1, roundMatches);
          futurePhaseRounds.push({ matchesCount: count, legs: pLegs });
          futureMatchesCount += count;
          roundMatches = Math.floor(roundMatches / 2);
        }
        if (fPhase.hasThirdPlaceMatch && dims.totalRounds >= 2) {
          const finalLegs = fPhase.roundLegsToWin?.[dims.totalRounds] ?? pLegs;
          futurePhaseRounds.push({ matchesCount: 1, legs: finalLegs });
          futureMatchesCount += 1;
        }
        currentAdvancing = 1;
      } else if (fPhase.format === 'double_elimination') {
        const dims = calculateBracketDimensions(Math.max(2, currentAdvancing));
        const isCutoff = fPhase.singleEliminationCutoff !== false;
        const deStructure = calculateDoubleEliminationStructure(dims.bracketSize, isCutoff);
        for (const deRound of deStructure.rounds) {
          const rLegs = fPhase.roundLegsToWin?.[deRound.roundNumber] ?? pLegs;
          futurePhaseRounds.push({ matchesCount: deRound.matchesCount, legs: rLegs });
        }
        futureMatchesCount += deStructure.totalMatches;
        if (isCutoff && fPhase.hasThirdPlaceMatch && dims.bracketSize >= 4) {
          const finalRoundNum = deStructure.rounds[deStructure.rounds.length - 1]?.roundNumber ?? 1;
          const finalLegs = fPhase.roundLegsToWin?.[finalRoundNum] ?? pLegs;
          futurePhaseRounds.push({ matchesCount: 1, legs: finalLegs });
          futureMatchesCount += 1;
        }
        currentAdvancing = 1;
      } else {
        // Groups or round robin
        const gCount = fPhase.format === 'round_robin' ? 1 : Math.max(1, fPhase.groupCount);
        const qCount = Math.max(1, fPhase.qualifiersPerGroup);
        const baseSize = Math.floor(currentAdvancing / gCount);
        const rem = currentAdvancing % gCount;
        let pMatches = 0;
        for (let g = 0; g < gCount; g++) {
          const size = baseSize + (g < rem ? 1 : 0);
          pMatches += size >= 2 ? (size * (size - 1)) / 2 : 0;
        }
        futurePhaseRounds.push({ matchesCount: pMatches, legs: pLegs });
        futureMatchesCount += pMatches;
        currentAdvancing = gCount * qCount;
      }
    }
  }

  const totalMatches = dbPlayableMatches.length + futureMatchesCount;
  const remainingMatches =
    inProgressMatches.length + callingMatches.length + pendingMatches.length + futureMatchesCount;

  // If no remaining matches, it's done
  if (remainingMatches === 0 && (completedMatches > 0 || matches.length > 0)) {
    return {
      isCompleted: true,
      totalMatches,
      completedMatches,
      inProgressMatches: 0,
      callingMatches: 0,
      pendingMatches: 0,
      remainingMatches: 0,
      progressPercent: 100,
      estimatedMinutesRemaining: 0,
      hours: 0,
      minutes: 0,
      estimatedRoundsRemaining: 0,
      averageMinutesPerMatch,
      activeBoardsCount: 0,
      totalBoardsCount: effectiveBoards,
      estimatedCompletionDate: null,
    };
  }

  // --- Parallel Scheduling Simulation across Boards ---
  // Each board tracks the minute offset when it becomes free (0 = free now)
  const boardAvailableAt: number[] = new Array(effectiveBoards).fill(0);
  let activeBoardsCount = 0;

  // 1. Assign currently running matches to boards
  let boardIdx = 0;
  for (const match of inProgressMatches) {
    if (boardIdx < effectiveBoards) {
      let remainingMatchDuration = averageMinutesPerMatch;
      if (match.started_at) {
        const elapsed = (now.getTime() - new Date(match.started_at).getTime()) / 60000;
        if (elapsed > 0) {
          remainingMatchDuration = Math.max(2, averageMinutesPerMatch - elapsed);
        }
      } else {
        // Assume partially completed based on legs won
        const legsPlayed = (match.player1_legs_won || 0) + (match.player2_legs_won || 0);
        if (legsPlayed > 0) {
          remainingMatchDuration = Math.max(2, Math.round(averageMinutesPerMatch * 0.5));
        }
      }
      boardAvailableAt[boardIdx] = remainingMatchDuration;
      boardIdx++;
      activeBoardsCount++;
    }
  }

  // 2. Assign currently calling matches to remaining boards
  for (let i = 0; i < callingMatches.length; i++) {
    if (boardIdx < effectiveBoards) {
      boardAvailableAt[boardIdx] = averageMinutesPerMatch + 1;
      boardIdx++;
      activeBoardsCount++;
    } else {
      // Boards full, queue it on the earliest board
      boardAvailableAt.sort((a, b) => a - b);
      boardAvailableAt[0] += averageMinutesPerMatch + 1;
    }
  }

  // 3. Schedule pending matches in current phase
  // Group elimination matches by round so subsequent rounds start after prior rounds
  const currentPhase = phases ? phases[currentPhaseIndex] : undefined;
  const isKnockout = currentPhase?.format === 'single_elimination' || currentPhase?.format === 'double_elimination';

  if (isKnockout && pendingMatches.length > 0) {
    const byRound = new Map<number, MatchRow[]>();
    for (const m of pendingMatches) {
      const r = m.round;
      const list = byRound.get(r) || [];
      list.push(m);
      byRound.set(r, list);
    }
    const sortedRounds = Array.from(byRound.keys()).sort((a, b) => a - b);

    for (const roundNum of sortedRounds) {
      const roundMatches = byRound.get(roundNum)!;
      // All matches in this round must finish before the next round begins
      for (let i = 0; i < roundMatches.length; i++) {
        boardAvailableAt.sort((a, b) => a - b);
        boardAvailableAt[0] += averageMinutesPerMatch;
      }
      // If there are more rounds ahead in this knockout phase,
      // all boards synchronize to at least the completion of the current round
      if (roundNum !== sortedRounds[sortedRounds.length - 1]) {
        const roundEnd = Math.max(...boardAvailableAt);
        for (let i = 0; i < boardAvailableAt.length; i++) {
          boardAvailableAt[i] = Math.max(boardAvailableAt[i], roundEnd);
        }
      }
    }
  } else {
    // Group phase or general pending queue: simple pool distribution
    for (let i = 0; i < pendingMatches.length; i++) {
      boardAvailableAt.sort((a, b) => a - b);
      boardAvailableAt[0] += averageMinutesPerMatch;
    }
  }

  // 4. Schedule future phases
  if (futurePhaseRounds.length > 0) {
    let phaseStart = Math.max(...boardAvailableAt);
    for (const fRound of futurePhaseRounds) {
      const roundMinutes = Math.max(5, Math.round(fRound.legs * 3.5 + 2));
      // Reset boards to phase/round start if advancing to new knockout tier
      for (let i = 0; i < boardAvailableAt.length; i++) {
        boardAvailableAt[i] = Math.max(boardAvailableAt[i], phaseStart);
      }
      for (let m = 0; m < fRound.matchesCount; m++) {
        boardAvailableAt.sort((a, b) => a - b);
        boardAvailableAt[0] += roundMinutes;
      }
      phaseStart = Math.max(...boardAvailableAt);
    }
  }

  const estimatedMinutesRemaining = Math.max(0, Math.round(Math.max(...boardAvailableAt)));
  const split = splitRemainingMinutes(estimatedMinutesRemaining);
  const estimatedRoundsRemaining = Math.ceil(remainingMatches / effectiveBoards);
  const progressPercent = totalMatches > 0
    ? Math.min(99, Math.max(0, Math.round((completedMatches / totalMatches) * 100)))
    : 0;

  const estimatedCompletionDate = estimatedMinutesRemaining > 0
    ? new Date(now.getTime() + estimatedMinutesRemaining * 60000)
    : null;

  return {
    isCompleted: false,
    totalMatches,
    completedMatches,
    inProgressMatches: inProgressMatches.length,
    callingMatches: callingMatches.length,
    pendingMatches: pendingMatches.length,
    remainingMatches,
    progressPercent,
    estimatedMinutesRemaining,
    hours: split.hours,
    minutes: split.minutes,
    estimatedRoundsRemaining,
    averageMinutesPerMatch,
    activeBoardsCount,
    totalBoardsCount: effectiveBoards,
    estimatedCompletionDate,
  };
}
