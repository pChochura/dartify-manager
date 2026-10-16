import { err, ok, type Result } from '@/lib/result';
import { validateNickname } from '@/domain/tournament/roster';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';

export interface JoinableTournament {
  id: string;
  status: string;
  maxPlayers: number;
  isPrivate?: boolean;
  password?: string | null;
  registrationFields?: RegistrationFieldDefinition[];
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

export function planJoin(tournament: JoinableTournament, currentCount: number): Result<{ seedNumber: number }> {
  if (tournament.status === 'in_progress') return err('invalid_state', 'Tournament has already started.');
  if (tournament.status !== 'open') return err('invalid_state', 'Registration is closed for this tournament.');
  if (currentCount >= tournament.maxPlayers) {
    return err('invalid_state', `Tournament capacity (${tournament.maxPlayers} players) has been reached.`);
  }
  return ok({ seedNumber: currentCount + 1 });
}

export function validateJoinNickname(nickname: string | null | undefined): Result<string> {
  return validateNickname(nickname ?? '');
}

export function canLeave(status: string): Result<true> {
  return status === 'open' ? ok(true) : err('invalid_state', 'Cannot leave after tournament has started.');
}
