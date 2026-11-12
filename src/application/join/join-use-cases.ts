import { mergePlayerName, normalizeNickname, type PlayerIdentity } from '@/domain/player/identity';
import { resolveTeamDisplayName } from '@/domain/match/doubles-rotation';
import { canLeave, planJoin, validateJoinNickname, verifyTournamentPassword } from '@/domain/tournament/join';
import { validatePlayerRegistrationData } from '@/domain/tournament/registration-fields';
import { err, ok, type Result } from '@/lib/result';
import type {
  JoinRepository,
  JoinedPlayer,
  JoinPlayerExtra,
  TournamentSessionStatusQuery,
  TournamentSessionStatusResult,
} from './ports';

export async function joinTournament(
  repo: JoinRepository,
  slug: string,
  nickname: string,
  password?: string | null,
  registrationData?: Record<string, unknown>,
  userId?: string | null,
  extra?: JoinPlayerExtra,
  identity?: PlayerIdentity
): Promise<Result<{ player: JoinedPlayer; tournamentId: string }>> {
  let effectiveNickname = nickname;
  if (extra?.teamPlayer1Name && extra?.teamPlayer2Name && !extra.isUnpaired) {
    effectiveNickname = resolveTeamDisplayName(extra.teamName, extra.teamPlayer1Name, extra.teamPlayer2Name);
  } else if (extra?.isUnpaired && extra.teamPlayer1Name) {
    effectiveNickname = extra.teamPlayer1Name.trim();
  }

  const name = validateJoinNickname(effectiveNickname);
  if (!name.ok) return name;

  const tournament = await repo.findBySlug(slug);
  if (!tournament) return err('not_found', 'Tournament not found.');

  if (tournament.requirePasswordForRegistration) {
    const passCheck = verifyTournamentPassword(tournament.password, password);
    if (!passCheck.ok) return passCheck;
  }

  const isDoubles = tournament.teamFormat === 'doubles';
  const isPairRegistration = isDoubles && !extra?.isUnpaired && Boolean(extra?.teamPlayer1Name && extra?.teamPlayer2Name);
  const slotsNeeded = isPairRegistration ? 2 : 1;

  const currentCount = isDoubles
    ? await repo.countPlayers(tournament.id, 'player_slots')
    : await repo.countPlayers(tournament.id);

  const plan = planJoin(tournament, currentCount, new Date(), slotsNeeded);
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
    userId,
    extra
  );
  if (!player.ok) return player;

  if (userId && identity) {
    const fullName = mergePlayerName(identity.firstName, identity.lastName);
    if (fullName) {
      await repo.syncProfileIdentity(userId, {
        fullName,
        nickname: normalizeNickname(identity.nickname) || null,
      });
    }
  }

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
  registrationData?: Record<string, unknown>,
  extra?: Partial<JoinPlayerExtra>,
  userId?: string | null,
  identity?: PlayerIdentity
): Promise<Result<{ player: JoinedPlayer; tournamentId: string }>> {
  let effectiveNickname = nickname;
  if (extra?.teamPlayer1Name && extra?.teamPlayer2Name && !extra.isUnpaired) {
    effectiveNickname = resolveTeamDisplayName(extra.teamName, extra.teamPlayer1Name, extra.teamPlayer2Name);
  } else if (extra?.teamPlayer1Name && extra?.isUnpaired) {
    effectiveNickname = extra.teamPlayer1Name.trim();
  }

  const name = validateJoinNickname(effectiveNickname);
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
    cleanedRegistrationData,
    extra
  );
  if (!updated.ok) return updated;

  if (userId && identity) {
    const fullName = mergePlayerName(identity.firstName, identity.lastName);
    if (fullName) {
      await repo.syncProfileIdentity(userId, {
        fullName,
        nickname: normalizeNickname(identity.nickname) || null,
      });
    }
  }

  return ok({ player: updated.value, tournamentId: tournament.id });
}

export async function checkActiveTournamentSessions(
  repo: JoinRepository,
  queries: TournamentSessionStatusQuery[]
): Promise<TournamentSessionStatusResult[]> {
  if (!queries || queries.length === 0) return [];
  return repo.checkTournamentsActiveStatus(queries);
}
