import { canLeave, planJoin, validateJoinNickname, verifyTournamentPassword } from '@/domain/tournament/join';
import { validatePlayerRegistrationData } from '@/domain/tournament/registration-fields';
import { err, ok, type Result } from '@/lib/result';
import type { JoinRepository, JoinedPlayer } from './ports';

export async function joinTournament(
  repo: JoinRepository,
  slug: string,
  nickname: string,
  password?: string | null,
  registrationData?: Record<string, unknown>,
  userId?: string | null
): Promise<Result<{ player: JoinedPlayer; tournamentId: string }>> {
  const name = validateJoinNickname(nickname);
  if (!name.ok) return name;

  const tournament = await repo.findBySlug(slug);
  if (!tournament) return err('not_found', 'Tournament not found.');

  if (tournament.requirePasswordForRegistration) {
    const passCheck = verifyTournamentPassword(tournament.password, password);
    if (!passCheck.ok) return passCheck;
  }

  const plan = planJoin(tournament, await repo.countPlayers(tournament.id));
  if (!plan.ok) return plan;

  if (await repo.nicknameTaken(tournament.id, name.value)) {
    return err('invalid_input', `Nickname "${name.value}" is already taken in this tournament.`);
  }

  let cleanedRegistrationData: Record<string, string | number | boolean> = {};
  if (tournament.registrationFields && tournament.registrationFields.length > 0) {
    const validatedData = validatePlayerRegistrationData(
      tournament.registrationFields,
      registrationData ?? {}
    );
    if (!validatedData.ok) return validatedData;
    cleanedRegistrationData = validatedData.value;
  }

  if (plan.value.isLate) {
    cleanedRegistrationData._is_late = true;
  }

  const player = await repo.addPlayer(
    tournament.id,
    name.value,
    plan.value.seedNumber,
    cleanedRegistrationData,
    userId
  );
  if (!player.ok) return player;
  return ok({ player: player.value, tournamentId: tournament.id });
}

export async function leaveTournament(
  repo: JoinRepository,
  slug: string,
  playerId: string
): Promise<Result<{ tournamentId: string }>> {
  const tournament = await repo.findBySlug(slug);
  if (!tournament) return err('not_found', 'Tournament not found.');

  const allowed = canLeave(tournament.status);
  if (!allowed.ok) return allowed;

  const removed = await repo.removePlayer(tournament.id, playerId);
  if (!removed.ok) return removed;
  return ok({ tournamentId: tournament.id });
}

export async function updatePlayerRegistration(
  repo: JoinRepository,
  slug: string,
  playerId: string,
  nickname: string,
  registrationData?: Record<string, unknown>
): Promise<Result<{ player: JoinedPlayer; tournamentId: string }>> {
  const name = validateJoinNickname(nickname);
  if (!name.ok) return name;

  const tournament = await repo.findBySlug(slug);
  if (!tournament) return err('not_found', 'Tournament not found.');

  if (tournament.status !== 'open') {
    return err('invalid_state', 'Cannot edit registration once tournament has started.');
  }

  if (await repo.nicknameTaken(tournament.id, name.value, playerId)) {
    return err('invalid_input', `Nickname "${name.value}" is already taken in this tournament.`);
  }

  let cleanedRegistrationData: Record<string, string | number | boolean> = {};
  if (tournament.registrationFields && tournament.registrationFields.length > 0) {
    const validatedData = validatePlayerRegistrationData(
      tournament.registrationFields,
      registrationData ?? {}
    );
    if (!validatedData.ok) return validatedData;
    cleanedRegistrationData = validatedData.value;
  }

  const updated = await repo.updatePlayer(
    tournament.id,
    playerId,
    name.value,
    cleanedRegistrationData
  );
  if (!updated.ok) return updated;

  return ok({ player: updated.value, tournamentId: tournament.id });
}
