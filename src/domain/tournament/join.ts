import { err, ok, type Result } from '@/lib/result';
import { validateNickname } from '@/domain/tournament/roster';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';

export interface JoinableTournament {
  id: string;
  status: string;
  maxPlayers: number;
  isDraft?: boolean;
  isPrivate?: boolean;
  password?: string | null;
  requirePasswordForRegistration?: boolean;
  registrationFields?: RegistrationFieldDefinition[];
  startsAt?: string | null;
  checkInDeadline?: string | null;
  allowLateRegistration?: boolean;
  teamFormat?: 'singles' | 'doubles';
  doublesRegistrationMode?: 'pairs_only' | 'open_individuals';
}

export function verifyTournamentPassword(
  tournamentPassword: string | null | undefined,
  enteredPassword: string | null | undefined
): Result<true> {
  if (!tournamentPassword || tournamentPassword.trim() === '') return ok(true);
  if (!enteredPassword || enteredPassword.trim().toUpperCase() !== tournamentPassword.trim().toUpperCase()) {
    return err('unauthorized', 'Incorrect tournament password.');
  }
  return ok(true);
}

export function planJoin(
  tournament: JoinableTournament,
  currentCount: number,
  now: Date = new Date(),
  slotsNeeded: number = 1
): Result<{ seedNumber: number; isLate: boolean }> {
  if (tournament.isDraft) {
    return err('invalid_state', 'Tournament is currently in draft mode and not accepting registrations.');
  }
  if (tournament.status === 'in_progress') return err('invalid_state', 'Tournament has already started.');
  if (tournament.status !== 'open') return err('invalid_state', 'Registration is closed for this tournament.');

  const isDoubles = tournament.teamFormat === 'doubles';
  const maxCapacity = isDoubles ? tournament.maxPlayers * 2 : tournament.maxPlayers;

  if (currentCount + slotsNeeded > maxCapacity) {
    const remaining = Math.max(0, maxCapacity - currentCount);
    if (slotsNeeded > 1 && remaining > 0) {
      return err('invalid_state', `Only ${remaining} player slot remaining. A pair requires 2 slots.`);
    }
    return err('invalid_state', `Tournament capacity (${maxCapacity} players) has been reached.`);
  }

  const isPastDeadline = Boolean(
    tournament.checkInDeadline && now.getTime() > new Date(tournament.checkInDeadline).getTime()
  );

  if (isPastDeadline && !tournament.allowLateRegistration) {
    return err('invalid_state', 'Registration and check-in have closed for this tournament.');
  }

  return ok({ seedNumber: currentCount + 1, isLate: isPastDeadline });
}

export function validateJoinNickname(nickname: string | null | undefined): Result<string> {
  return validateNickname(nickname ?? '');
}

export function canLeave(status: string): Result<true> {
  return status === 'open' ? ok(true) : err('invalid_state', 'Cannot leave after tournament has started.');
}
