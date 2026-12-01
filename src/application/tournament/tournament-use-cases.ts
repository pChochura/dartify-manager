import { serializeTournamentPhases, createDefaultTournamentPhases } from '@/domain/tournament/phases';
import { generateTournamentSlug } from '@/lib/slug';
import { planBoardReassignment, validateBoardReassignment } from '@/domain/tournament/board-reassignment';
import { planAddPlayer, planBulkAddPlayers, parseNicknameList, validateNickname } from '@/domain/tournament/roster';
import { generateTournamentPassword } from '@/domain/tournament/password';
import {
  planBoardCountChange,
  validateTournamentSettings,
  type TournamentSettingsInput,
} from '@/domain/tournament/settings';
import { err, ok, type Result } from '@/lib/result';
import type { OwnedTournament, PlayerExtraFields, PlayerRecord, TournamentDeps, TournamentResetSnapshot } from './ports';

const NOT_FOUND = 'Tournament not found or unauthorized.';

async function requireOwned(deps: TournamentDeps, tournamentId: string, ownerId: string): Promise<Result<OwnedTournament>> {
  const tournament = await deps.tournaments.findOwned(tournamentId, ownerId);
  return tournament ? ok(tournament) : err('unauthorized', NOT_FOUND);
}

export async function createTournament(
  deps: TournamentDeps,
  ownerId: string,
  input: TournamentSettingsInput
): Promise<Result<{ id: string; slug: string }>> {
  const resolvedPassword = input.password?.trim() ? input.password.trim() : generateTournamentPassword();
  const settings = validateTournamentSettings({ ...input, password: resolvedPassword });
  if (!settings.ok) return settings;

  let slug = generateTournamentSlug(settings.value.name);
  if (await deps.tournaments.slugExists(slug)) {
    slug = `${slug}-${deps.random().toString(36).substring(2, 6)}`;
  }

  const created = await deps.tournaments.create({ ...settings.value, organizerId: ownerId, slug });
  if (!created.ok) return created;

  // The tournament is kept even if board provisioning fails; boards can be created later.
  const boardNumbers =
    settings.value.boardNumbers && settings.value.boardNumbers.length > 0
      ? settings.value.boardNumbers
      : Array.from({ length: settings.value.boardsCount }, (_, i) => i + 1);
  const boards = await deps.boards.create(created.value.id, boardNumbers);
  if (!boards.ok) console.error('Error creating tournament boards:', boards.error.message);

  return ok({ id: created.value.id, slug });
}

export interface CloneTournamentOptions {
  name?: string | null;
  startsAt?: string | null;
  checkInDeadline?: string | null;
}

export async function cloneTournament(
  deps: TournamentDeps,
  ownerId: string,
  sourceTournamentId: string,
  options?: string | CloneTournamentOptions | null
): Promise<Result<{ id: string; slug: string; sourceTournamentName: string }>> {
  const source = await deps.tournaments.findSettings(sourceTournamentId, ownerId);
  if (!source) return err('not_found', NOT_FOUND);

  const opts: CloneTournamentOptions =
    typeof options === 'string' ? { name: options } : options || {};

  const cloneName = opts.name?.trim() || `${source.name} (Copy)`;
  const phases = source.phases && source.phases.length > 0
    ? source.phases
    : createDefaultTournamentPhases('single_elimination', source.maxPlayers);

  const result = await createTournament(deps, ownerId, {
    name: cloneName,
    gameMode: source.gameMode,
    boardsCount: source.boardNumbers?.length || source.boardsCount,
    boardNumbers: source.boardNumbers,
    assignedBoards: source.assignedBoards ?? source.boardNumbers,
    maxPlayers: source.maxPlayers,
    legsToWin: source.legsToWin,
    phasesJson: JSON.stringify(serializeTournamentPhases(phases)),
    // Cloned tournaments are marked as private drafts by default (not visible to public)
    isPrivate: true,
    password: source.password,
    hasGroupReferees: source.hasGroupReferees,
    registrationFields: source.registrationFields,
    requirePasswordForRegistration: source.requirePasswordForRegistration,
    requiresFee: source.requiresFee,
    entryFeeAmount: source.entryFeeAmount,
    maxTurnsPerLeg: source.maxTurnsPerLeg,
    whoStartsResolver: source.whoStartsResolver,
    askDartsAtDouble: source.askDartsAtDouble,
    teamFormat: source.teamFormat,
    doublesRegistrationMode: source.doublesRegistrationMode,
    doublesRotationMode: source.doublesRotationMode,
    startsAt: opts.startsAt !== undefined ? opts.startsAt : null,
    checkInDeadline: opts.checkInDeadline !== undefined ? opts.checkInDeadline : null,
    clonedFromId: sourceTournamentId,
    clubId: source.clubId ?? null,
    isDraft: true,
  });

  if (!result.ok) return result;
  return ok({ id: result.value.id, slug: result.value.slug, sourceTournamentName: source.name });
}

export async function updateTournament(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  input: TournamentSettingsInput
): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;
  if (tournament.value.status !== 'open') {
    return err('invalid_state', 'Tournament settings can only be edited before starting matches.');
  }

  const settings = validateTournamentSettings(input);
  if (!settings.ok) return settings;

  const updated = await deps.tournaments.updateSettings(tournamentId, ownerId, settings.value);
  if (!updated.ok) return updated;

  if (settings.value.boardNumbers && settings.value.boardNumbers.length > 0 && deps.boards.syncBoardNumbers) {
    const synced = await deps.boards.syncBoardNumbers(tournamentId, settings.value.boardNumbers);
    if (!synced.ok) return synced;
  } else {
    const change = planBoardCountChange(await deps.boards.count(tournamentId), settings.value.boardsCount);
    if (change.action === 'add') await deps.boards.create(tournamentId, change.boardNumbers);
    if (change.action === 'remove') await deps.boards.removeAbove(tournamentId, change.keepUpTo);
  }

  return ok(true);
}

export async function updateLiveTournament(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  data: {
    name?: string;
    legsToWin?: number;
    password?: string | null;
    autoAssignBoards?: boolean;
    boardDispatchMode?: string;
  }
): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;
  if (tournament.value.status === 'completed' || tournament.value.status === 'cancelled') {
    return err('invalid_state', 'Cannot update settings of completed or cancelled tournament.');
  }

  if (data.legsToWin !== undefined && (data.legsToWin < 1 || data.legsToWin > 21)) {
    return err('invalid_input', 'Legs to win must be between 1 and 21.');
  }

  if (deps.tournaments.updateLiveSettings) {
    return deps.tournaments.updateLiveSettings(tournamentId, ownerId, data);
  }
  return ok(true);
}

export async function resetTournament(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string
): Promise<Result<{ snapshot: TournamentResetSnapshot }>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;

  const matches = deps.matches.getSnapshot ? await deps.matches.getSnapshot(tournamentId) : [];
  const snapshot: TournamentResetSnapshot = {
    tournamentId,
    previousStatus: tournament.value.status,
    timestamp: deps.clock.now(),
    matches,
  };

  const reopened = await deps.tournaments.reopen(tournamentId, ownerId);
  if (!reopened.ok) return reopened;

  await deps.matches.deleteAll(tournamentId);
  await deps.boards.resetAllToIdle(tournamentId);
  return ok({ snapshot });
}

export async function restoreTournamentSnapshot(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  snapshot: TournamentResetSnapshot
): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;

  if (snapshot.tournamentId !== tournamentId) {
    return err('invalid_input', 'Snapshot does not match this tournament.');
  }

  // Clear current draft matches if any exist
  await deps.matches.deleteAll(tournamentId);

  // Restore snapshot matches
  if (deps.matches.restoreSnapshot && snapshot.matches.length > 0) {
    const restored = await deps.matches.restoreSnapshot(tournamentId, snapshot.matches);
    if (!restored.ok) return restored;
  }

  // Restore status
  if (deps.tournaments.setStatus) {
    const statusRes = await deps.tournaments.setStatus(
      tournamentId,
      ownerId,
      snapshot.previousStatus || 'in_progress'
    );
    if (!statusRes.ok) return statusRes;
  }

  // Restore boards if matches were active
  await deps.boards.resetAllToIdle(tournamentId);
  for (const match of snapshot.matches) {
    if (match.board_id && (match.status === 'in_progress' || match.status === 'calling')) {
      await deps.boards.activate(match.board_id, match.id);
    }
  }

  return ok(true);
}

export async function deleteTournament(deps: TournamentDeps, ownerId: string, tournamentId: string): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;
  return deps.tournaments.delete(tournamentId, ownerId);
}

export async function restoreTournament(deps: TournamentDeps, ownerId: string, tournamentId: string): Promise<Result<true>> {
  if (deps.tournaments.restore) {
    return deps.tournaments.restore(tournamentId, ownerId);
  }
  return ok(true);
}

export async function permanentDeleteTournament(deps: TournamentDeps, ownerId: string, tournamentId: string): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;
  if (deps.tournaments.permanentDelete) {
    return deps.tournaments.permanentDelete(tournamentId, ownerId);
  }
  return deps.tournaments.delete(tournamentId, ownerId);
}

export async function addPlayer(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  nickname: string,
  extra?: PlayerExtraFields
): Promise<Result<PlayerRecord>> {
  const name = validateNickname(nickname);
  if (!name.ok) return name;

  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;

  const isDoubles = tournament.value.teamFormat === 'doubles';
  const isPair = isDoubles && !extra?.isUnpaired && Boolean(extra?.teamPlayer1Name && extra?.teamPlayer2Name);
  const slotsNeeded = isPair ? 2 : 1;

  const currentCount = isDoubles && deps.players.countSlots
    ? await deps.players.countSlots(tournamentId)
    : await deps.players.count(tournamentId);

  const plan = planAddPlayer(tournament.value, currentCount, slotsNeeded);
  if (!plan.ok) return plan;

  return deps.players.insert(tournamentId, name.value, plan.value.seedNumber, extra);
}

export async function bulkAddPlayers(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  rawText: string
): Promise<Result<{ count: number }>> {
  const names = parseNicknameList(rawText);
  if (names.length === 0) return err('invalid_input', 'No valid nicknames found.');

  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;

  const isDoubles = tournament.value.teamFormat === 'doubles';
  const currentSlots = isDoubles && deps.players.countSlots
    ? await deps.players.countSlots(tournamentId)
    : (await deps.players.nicknames(tournamentId)).length;

  const plan = planBulkAddPlayers(
    tournament.value,
    names,
    await deps.players.nicknames(tournamentId),
    currentSlots
  );
  if (!plan.ok) return plan;

  const inserted = await deps.players.insertMany(tournamentId, plan.value.records);
  if (!inserted.ok) return inserted;
  return ok({ count: plan.value.records.length });
}

export async function removePlayer(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  playerId: string
): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;
  if (tournament.value.status !== 'open') {
    return err('invalid_state', 'Cannot remove players from an ongoing or completed tournament.');
  }
  return deps.players.delete(tournamentId, playerId);
}

export async function restorePlayer(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  playerId: string
): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;
  if (tournament.value.status !== 'open') {
    return err('invalid_state', 'Cannot restore players to an ongoing or completed tournament.');
  }
  if (deps.players.restore) {
    return deps.players.restore(tournamentId, playerId);
  }
  return ok(true);
}

export async function updatePlayerCheckIn(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  playerId: string,
  checkInStatus: string,
  feePaid?: boolean
): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;
  return deps.players.updateCheckIn(tournamentId, playerId, checkInStatus, feePaid);
}

export async function updatePlayerFeePaid(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  playerId: string,
  feePaid: boolean
): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;
  return deps.players.updateFeePaid(tournamentId, playerId, feePaid);
}

export async function confirmAllPlayers(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string
): Promise<Result<{ count: number }>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;
  return deps.players.confirmAll(tournamentId);
}

export async function markAllPlayersFeePaid(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string
): Promise<Result<{ count: number }>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;
  return deps.players.markAllFeePaid(tournamentId);
}

export async function updatePlayerDetails(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  playerId: string,
  data: {
    nickname?: string;
    registrationData?: Record<string, string | number | boolean>;
    feePaid?: boolean;
    checkInStatus?: string;
    seedNumber?: number | null;
  }
): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;
  return deps.players.updatePlayerData(tournamentId, playerId, data);
}

export async function updateTournamentSeeding(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  orderedPlayerIds: string[]
): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;
  if (tournament.value.status !== 'open') {
    return err('invalid_state', 'Cannot reorder seeding for an ongoing or completed tournament.');
  }
  if (deps.players.updateSeedingOrder) {
    return deps.players.updateSeedingOrder(tournamentId, orderedPlayerIds);
  }
  return ok(true);
}

export async function reassignMatchBoard(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  matchId: string,
  targetBoardId: string | null
): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;

  const match = await deps.matches.findInTournament(tournamentId, matchId);
  if (!match) return err('not_found', 'Match not found.');

  const now = deps.clock.now();
  const occupants = targetBoardId ? await deps.matches.findOnBoard(tournamentId, targetBoardId) : [];
  const otherOccupants = occupants.filter((m) => m.id !== matchId);

  const validation = validateBoardReassignment(match, targetBoardId, otherOccupants);
  if (!validation.ok) return validation;

  const plan = planBoardReassignment(match, targetBoardId, otherOccupants, now);

  for (const id of plan.matchesToUnassign) await deps.matches.unassignBoard(id, now);
  for (const boardId of plan.boardsToFree) await deps.boards.setIdle(boardId);
  if (plan.assignment) {
    const { matchId: id, boardId, startedAt } = plan.assignment;
    await deps.matches.assignBoard(id, boardId, startedAt, now);
    await deps.boards.activate(boardId, id);
  }
  if (plan.redistribute) await deps.distributor.assignQueuedMatches(tournamentId);

  return ok(true);
}

export async function reassignMatchReferee(
  deps: TournamentDeps,
  ownerId: string,
  tournamentId: string,
  matchId: string,
  targetRefereeId: string | null
): Promise<Result<true>> {
  const tournament = await requireOwned(deps, tournamentId, ownerId);
  if (!tournament.ok) return tournament;

  if (!deps.matches.findRefereeTarget || !deps.matches.reassignReferee) {
    return err('unexpected', 'Referee reassignment is not supported by this repository.');
  }

  const match = await deps.matches.findRefereeTarget(tournamentId, matchId);
  if (!match) return err('not_found', 'Match not found.');

  if (targetRefereeId) {
    if (targetRefereeId === match.player1_id || targetRefereeId === match.player2_id) {
      return err('invalid_input', 'A player cannot referee their own match.');
    }
  }

  const now = deps.clock.now();
  return deps.matches.reassignReferee(tournamentId, matchId, targetRefereeId, now);
}
