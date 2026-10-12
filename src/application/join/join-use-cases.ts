import { canLeave, planJoin, validateJoinNickname, verifyTournamentPassword } from '@/domain/tournament/join';
import { err, ok, type Result } from '@/lib/result';
import type { JoinRepository, JoinedPlayer } from './ports';

export async function joinTournament(
  repo: JoinRepository,
  slug: string,
  nickname: string,
  password?: string | null
): Promise<Result<{ player: JoinedPlayer; tournamentId: string }>> {
  const name = validateJoinNickname(nickname);
  if (!name.ok) return name;

  const tournament = await repo.findBySlug(slug);
  if (!tournament) return err('not_found', 'Tournament not found.');

  const passCheck = verifyTournamentPassword(tournament.password, password);
  if (!passCheck.ok) return passCheck;

  const plan = planJoin(tournament, await repo.countPlayers(tournament.id));
  if (!plan.ok) return plan;

  if (await repo.nicknameTaken(tournament.id, name.value)) {
    return err('invalid_input', `Nickname "${name.value}" is already taken in this tournament.`);
  }

  const player = await repo.addPlayer(tournament.id, name.value, plan.value.seedNumber);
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
