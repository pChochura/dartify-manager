import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { calculateBracketDimensions } from '@/domain/tournament/bracket-utils';
import { planAutomaticByeAdvancement } from '@/domain/tournament/bye-advancement';
import { planBoardAllocations, resolveDispatchMode, type BoardDispatchMode } from '@/domain/tournament/board-allocation';
import { planMatchResolution, type MatchResolution } from '@/domain/tournament/match-resolution';
import { buildTournamentPhaseMatches, getGroupStandings, rankWildcardCandidates } from '@/domain/tournament/phase-engine';
import {
  evaluatePhaseProgress,
  evaluatePhaseRollbackEligibility,
  getEliminationPhaseWinnerId,
  orderPlayersBySeed,
  resolvePhaseGroupCount,
  shuffleAndSeedPlayers,
} from '@/domain/tournament/phase-progression';
import {
  createDefaultTournamentPhases,
  parseTournamentPhases,
  serializeTournamentPhases,
  type TournamentPhaseFormat,
} from '@/domain/tournament/phases';
import { partitionGroupStandings } from '@/domain/tournament/referee-scheduler';
import { isEligibleForConsolation } from '@/domain/tournament/divisions';
import { planRandomlyPairSoloPlayers } from '@/domain/tournament/roster';
import { isAdmin } from '@/domain/user/role';
import { getBillingCyclePeriod } from '@/domain/entitlements/cycle';
import { resolveEffectiveTier } from '@/domain/entitlements/evaluator';
import { TIER_DEFINITIONS } from '@/domain/entitlements/tier-matrix';
import { createSubscriptionRepository } from './subscription-repository';
import type { PlayerRow, TournamentRow, MatchRow } from '@/types/rows';

type Db = SupabaseClient<Database>;
type MatchInsert = Database['public']['Tables']['matches']['Insert'];

export interface GenerateBracketOptions {
  shuffleSeeds?: boolean;
  orderedPlayerIds?: string[];
  customGroups?: string[][];
}

export interface MatchResolutionOptions {
  status?: 'completed' | 'walkover';
  player1LegsWon?: number;
  player2LegsWon?: number;
}

export interface AssignBoardsOptions {
  forceDispatch?: boolean;
  dispatchMode?: BoardDispatchMode;
}

const errorMessage = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/** Calls queued playable matches to idle boards using the smart allocator. */
/** Parses the persisted board-number -> group-number mapping, ignoring malformed entries. */
function parseBoardGroupAssignments(value: unknown): Record<number, number> {
  const result: Record<number, number> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  for (const [board, group] of Object.entries(value as Record<string, unknown>)) {
    const boardNumber = Number(board);
    if (Number.isInteger(boardNumber) && typeof group === 'number' && Number.isInteger(group)) {
      result[boardNumber] = group;
    }
  }
  return result;
}

export async function assignIdleBoardsToQueuedMatches(
  supabase: Db,
  tournamentId: string,
  options?: AssignBoardsOptions
) {
  const { data: tournament } = await supabase
    .from('tournaments')
    .select(
      'auto_assign_boards, board_dispatch_mode, has_group_referees, boards_count, assigned_boards, board_group_assignments'
    )
    .eq('id', tournamentId)
    .single();

  const isAutoAssign = tournament?.auto_assign_boards ?? true;
  if (
    !options?.forceDispatch &&
    (!isAutoAssign || tournament?.board_dispatch_mode === 'manual')
  ) {
    return { assigned: 0, allocations: [] };
  }

  let boardsQuery = supabase
    .from('boards')
    .select('*')
    .eq('tournament_id', tournamentId)
    .in('status', ['idle', 'available'])
    .order('board_number', { ascending: true });

  if (tournament?.assigned_boards && tournament.assigned_boards.length > 0) {
    boardsQuery = boardsQuery.in('board_number', tournament.assigned_boards);
  }

  let { data: boards } = await boardsQuery;

  if (!boards || boards.length === 0) {
    const count = tournament?.boards_count && tournament.boards_count > 0 ? tournament.boards_count : 4;
    const boardNumbers =
      tournament?.assigned_boards && tournament.assigned_boards.length > 0
        ? tournament.assigned_boards
        : Array.from({ length: count }, (_, i) => i + 1);

    const initialBoards = boardNumbers.map((num) => ({
      tournament_id: tournamentId,
      board_number: num,
      status: 'idle' as const,
      pin: String(Math.floor(1000 + Math.random() * 9000)),
    }));

    const { data: inserted } = await supabase
      .from('boards')
      .insert(initialBoards)
      .select('*')
      .order('board_number', { ascending: true });

    boards = inserted ?? [];
  }

  if (!boards || boards.length === 0) return { assigned: 0, allocations: [] };

  const { data: allMatches } = await supabase.from('matches').select('*').eq('tournament_id', tournamentId);
  if (!allMatches || allMatches.length === 0) return { assigned: 0, allocations: [] };

  // Group-to-board mapping must be derived from ALL boards of the tournament, not just
  // the idle ones, otherwise it shifts as boards get busy.
  let allBoardsQuery = supabase.from('boards').select('board_number').eq('tournament_id', tournamentId);
  if (tournament?.assigned_boards && tournament.assigned_boards.length > 0) {
    allBoardsQuery = allBoardsQuery.in('board_number', tournament.assigned_boards);
  }
  const { data: allBoards } = await allBoardsQuery;
  const allBoardNumbers = (allBoards && allBoards.length > 0 ? allBoards : boards).map((b) => b.board_number);

  const rawMode = options?.dispatchMode ?? tournament?.board_dispatch_mode;
  const effectiveDispatchMode =
    options?.forceDispatch && rawMode === 'manual'
      ? 'group_pinned'
      : resolveDispatchMode(rawMode);

  const allocations = planBoardAllocations(boards, allMatches, {
    dispatchMode: effectiveDispatchMode,
    checkRefereeAvailability: tournament?.has_group_referees ?? true,
    totalBoardsCount: allBoardNumbers.length > 0 ? allBoardNumbers.length : tournament?.boards_count,
    allBoardNumbers,
    customGroupAssignments: parseBoardGroupAssignments(tournament?.board_group_assignments),
  });
  const now = new Date().toISOString();

  let assignedCount = 0;
  const successfulAllocations: Array<{ boardId: string; matchId: string }> = [];
  for (const { boardId, matchId } of allocations) {
    // Re-check against fresh DB state: concurrent dispatches (e.g. rapid score entry
    // finishing several matches at once) work from stale snapshots and could otherwise
    // call the same player onto two boards.
    const planned = allMatches.find((m) => m.id === matchId);
    const playerIds = [planned?.player1_id, planned?.player2_id].filter((id): id is string => Boolean(id));
    if (playerIds.length > 0) {
      const { data: busy } = await supabase
        .from('matches')
        .select('id')
        .eq('tournament_id', tournamentId)
        .in('status', ['calling', 'in_progress'])
        .neq('id', matchId)
        .or(playerIds.map((id) => `player1_id.eq.${id},player2_id.eq.${id}`).join(','))
        .limit(1);
      if (busy && busy.length > 0) continue;
    }

    const { error: matchErr } = await supabase
      .from('matches')
      .update({ board_id: boardId, status: 'calling', updated_at: now })
      .eq('id', matchId)
      .eq('tournament_id', tournamentId);
    if (matchErr) console.error('assignIdleBoardsToQueuedMatches: failed to update match', matchId, matchErr);
    if (matchErr) continue;

    const { error: boardErr } = await supabase
      .from('boards')
      .update({ status: 'calling', current_match_id: matchId, updated_at: now })
      .eq('id', boardId)
      .eq('tournament_id', tournamentId);
    if (boardErr) console.error('assignIdleBoardsToQueuedMatches: failed to update board', boardId, boardErr);
    if (boardErr) continue;

    assignedCount++;
    successfulAllocations.push({ boardId, matchId });
  }

  return { assigned: assignedCount, allocations: successfulAllocations };
}

async function advanceAutomaticBracketByes(supabase: Db, tournamentId: string): Promise<{ error?: string }> {
  const { data: rows, error } = await supabase.from('matches').select('*').eq('tournament_id', tournamentId);
  if (error || !rows) return { error: error?.message || 'Failed to load bracket matches.' };

  for (const match of planAutomaticByeAdvancement(rows, new Date().toISOString())) {
    const { error: updateError } = await supabase
      .from('matches')
      .update({
        player1_id: match.player1_id,
        player2_id: match.player2_id,
        current_turn_player_id: match.current_turn_player_id,
        status: match.status,
        winner_id: match.winner_id,
        ended_at: match.ended_at,
        updated_at: match.updated_at,
      })
      .eq('id', match.id);
    if (updateError) return { error: updateError.message };
  }

  return {};
}

async function transferEliminatedPlayerToConsolation(
  supabase: Db,
  tournament: TournamentRow,
  match: MatchRow,
  loserId: string
) {
  if (
    !isEligibleForConsolation({
      matchRound: match.round,
      phaseIndex: match.phase_index,
      isMainTournament: !tournament.is_consolation,
      hasConsolationEnabled: true,
    })
  ) {
    return;
  }

  // Find linked consolation division
  const parentId = tournament.parent_tournament_id || tournament.id;
  const { data: consolationTournaments } = await supabase
    .from('tournaments')
    .select('*')
    .eq('is_consolation', true)
    .or(`consolation_source_id.eq.${tournament.id},parent_tournament_id.eq.${parentId}`);

  if (!consolationTournaments || consolationTournaments.length === 0) return;

  const { data: loserPlayer } = await supabase
    .from('players')
    .select('*')
    .eq('id', loserId)
    .maybeSingle();

  if (!loserPlayer) return;

  for (const consolTourn of consolationTournaments) {
    let query = supabase.from('players').select('id').eq('tournament_id', consolTourn.id);
    if (loserPlayer.user_id) {
      query = query.eq('user_id', loserPlayer.user_id);
    } else {
      query = query.eq('nickname', loserPlayer.nickname);
    }
    const { data: existing } = await query.maybeSingle();

    if (!existing) {
      await supabase.from('players').insert({
        tournament_id: consolTourn.id,
        nickname: loserPlayer.nickname,
        user_id: loserPlayer.user_id,
        check_in_status: 'confirmed',
        checked_in: true,
        fee_paid: true,
      });
    }
  }
}

async function applyMatchResolutionAndCascade(
  supabase: Db,
  tournamentId: string,
  matchId: string,
  resolution: MatchResolution
): Promise<{ error?: string; success?: boolean; stationLeaseEpoch?: number }> {
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', tournamentId)
    .single();
  if (tournError || !tournament) return { error: 'Tournament not found.' };

  const { data: allMatches, error: allMatchesError } = await supabase
    .from('matches')
    .select('*')
    .eq('tournament_id', tournamentId);
  if (allMatchesError || !allMatches || allMatches.length === 0) {
    return { error: 'Failed to fetch tournament matches.' };
  }

  const now = new Date().toISOString();
  const plan = planMatchResolution({
    tournamentGameMode: tournament.game_mode,
    hasReferees: tournament.has_group_referees ?? true,
    matches: allMatches,
    matchId,
    resolution,
    now,
  });
  if (!plan.ok) return { error: plan.error.message };

  // Automated consolation transfer if player was eliminated
  if (resolution.type === 'settle' && resolution.winnerId) {
    const currentMatch = allMatches.find((m) => m.id === matchId);
    if (currentMatch) {
      const loserId =
        currentMatch.player1_id === resolution.winnerId
          ? currentMatch.player2_id
          : currentMatch.player1_id;
      if (loserId) {
        await transferEliminatedPlayerToConsolation(supabase, tournament, currentMatch, loserId);
      }
    }
  }

  if (resolution.type === 'reset') {
    await supabase.from('throws').delete().eq('match_id', matchId);
  }

  for (const boardId of Array.from(plan.value.boardsToFree)) {
    await supabase.from('boards').update({ status: 'idle', current_match_id: null, updated_at: now }).eq('id', boardId);
  }

  for (const [id, update] of Array.from(plan.value.matchUpdates.entries())) {
    const { error: updateError } = await supabase.from('matches').update(update).eq('id', id);
    if (updateError) {
      console.error(`Error updating match ${id} during cascade:`, updateError);
      return { error: updateError.message };
    }
  }

  const byeResult = await advanceAutomaticBracketByes(supabase, tournamentId);
  if (byeResult.error) return { error: byeResult.error };

  const phaseResult = await advanceTournamentPhaseIfComplete(supabase, tournamentId);
  if (phaseResult.error) return { error: phaseResult.error };

  await assignIdleBoardsToQueuedMatches(supabase, tournamentId);
  const stationLeaseEpoch = plan.value.matchUpdates.get(matchId)?.station_lease_epoch ?? undefined;
  return { success: true, ...(stationLeaseEpoch != null ? { stationLeaseEpoch } : {}) };
}

/**
 * Completes or edits a match, advances the winner, frees boards and cascades participant
 * changes through later bracket matches.
 */
export async function completeMatchAndAdvance(
  supabase: Db,
  tournamentId: string,
  matchId: string,
  winnerId: string,
  options?: MatchResolutionOptions
) {
  return applyMatchResolutionAndCascade(supabase, tournamentId, matchId, {
    type: 'settle',
    winnerId,
    status: options?.status || 'completed',
    player1LegsWon: options?.player1LegsWon,
    player2LegsWon: options?.player2LegsWon,
  });
}

/** Resets a match to pending (0:0) and removes its participants from later matches. */
export async function resetMatchResult(
  supabase: Db,
  tournamentId: string,
  matchId: string,
  options?: { keepBoard?: boolean }
) {
  return applyMatchResolutionAndCascade(supabase, tournamentId, matchId, {
    type: 'reset',
    keepBoard: options?.keepBoard,
  });
}

/** Reopens a completed match back to in_progress, preserving scores, and clears downstream slots. */
export async function reopenMatchResult(supabase: Db, tournamentId: string, matchId: string) {
  return applyMatchResolutionAndCascade(supabase, tournamentId, matchId, { type: 'reopen' });
}

/** Seeds players, builds the first phase, persists it and calls the first matches to boards. */
export async function startTournamentWithEngine(
  supabase: Db,
  tournamentId: string,
  organizerId: string,
  options?: GenerateBracketOptions
) {
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', tournamentId)
    .single();

  if (tournError || !tournament || tournament.organizer_id !== organizerId) {
    return { error: 'Tournament not found or unauthorized.' };
  }
  if (tournament.status !== 'open') {
    return { error: 'Tournament has already been started or completed.' };
  }

  const { data: rawPlayers, error: playersError } = await supabase
    .from('players')
    .select('*')
    .eq('tournament_id', tournamentId)
    .is('deleted_at', null)
    .order('created_at', { ascending: true });
  if (playersError || !rawPlayers) {
    return { error: 'Failed to load tournament players.' };
  }

  let players = rawPlayers.filter(
    (p) => p.check_in_status === 'confirmed' || (p.checked_in && p.check_in_status !== 'absent')
  );

  if (tournament.team_format === 'doubles') {
    const completeTeams = players.filter((p) => !p.is_unpaired);
    const soloConfirmed = players.filter((p) => p.is_unpaired);

    if (tournament.doubles_registration_mode === 'pairs_only') {
      const maxTeams = tournament.max_players;
      const missingTeams = Math.max(0, maxTeams - completeTeams.length);

      // Only when there are missing teams, they will be drawn and take part!
      if (missingTeams > 0 && soloConfirmed.length >= 2) {
        const teamsToDraw = Math.min(Math.floor(soloConfirmed.length / 2), missingTeams);
        const { pairsToMerge } = planRandomlyPairSoloPlayers(soloConfirmed, Math.random, teamsToDraw);

        for (const { targetPlayer, partnerPlayer, nickname } of pairsToMerge) {
          const p1Name = targetPlayer.team_player1_name || targetPlayer.nickname;
          const p2Name = partnerPlayer.team_player1_name || partnerPlayer.nickname;

          await supabase
            .from('players')
            .update({
              nickname,
              team_name: null,
              team_player1_name: p1Name,
              team_player2_name: p2Name,
              team_player1_user_id: targetPlayer.team_player1_user_id || targetPlayer.user_id || null,
              team_player2_user_id: partnerPlayer.team_player1_user_id || partnerPlayer.user_id || null,
              is_unpaired: false,
              check_in_status: 'confirmed',
              checked_in: true,
            })
            .eq('id', targetPlayer.id);

          const { error: delErr } = await supabase
            .from('players')
            .delete()
            .eq('id', partnerPlayer.id);

          if (delErr) {
            await supabase
              .from('players')
              .update({ deleted_at: new Date().toISOString() })
              .eq('id', partnerPlayer.id);
          }

          const originalRow = soloConfirmed.find((p) => p.id === targetPlayer.id);
          if (originalRow) {
            originalRow.nickname = nickname;
            originalRow.team_player1_name = p1Name;
            originalRow.team_player2_name = p2Name;
            originalRow.is_unpaired = false;
            originalRow.check_in_status = 'confirmed';
            originalRow.checked_in = true;
            completeTeams.push(originalRow);
          }
        }
      }

      if (completeTeams.length < 2) {
        return {
          error: 'At least 2 complete confirmed teams are required to start the doubles tournament.',
        };
      }
      players = completeTeams;
    } else {
      const unpaired = players.filter((p) => p.is_unpaired);
      if (unpaired.length > 0) {
        return {
          error: `Cannot start doubles tournament: ${unpaired.length} player(s) remain unpaired. Pair them or remove them before starting.`,
        };
      }
      if (players.length < 2) {
        return {
          error: 'At least 2 complete confirmed teams are required to start the doubles tournament.',
        };
      }
    }
  } else {
    if (players.length < 2) {
      return {
        error: 'At least 2 confirmed players are required to start the tournament. Please confirm attendance before starting.',
      };
    }
  }

  const { data: boards } = await supabase
    .from('boards')
    .select('*')
    .eq('tournament_id', tournamentId)
    .order('board_number', { ascending: true });

  if ((boards || []).length === 0 && tournament.boards_count > 0) {
    const boardNumbers =
      tournament.assigned_boards && tournament.assigned_boards.length > 0
        ? tournament.assigned_boards
        : Array.from({ length: tournament.boards_count }, (_, i) => i + 1);
    const initialBoards = boardNumbers.map((num) => ({
      tournament_id: tournamentId,
      board_number: num,
      status: 'idle' as const,
      pin: String(Math.floor(1000 + Math.random() * 9000)),
    }));
    await supabase.from('boards').insert(initialBoards);
  }

  // Paywall, Monthly Quota & Concurrency Guard
  const { data: organizerProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', organizerId)
    .maybeSingle();

  const userRole = organizerProfile?.role;
  if (!isAdmin(userRole)) {
    const subRepo = createSubscriptionRepository(supabase);
    const subscription = await subRepo.getSubscription(organizerId);
    const cycle = getBillingCyclePeriod(subscription?.cycleAnchorDay ?? 1);
    const tier = resolveEffectiveTier(subscription);
    const tierDef = TIER_DEFINITIONS[tier];

    // Check board limit loose constraint
    const totalBoards = (boards || []).length || tournament.boards_count;
    const maxBoards = tierDef.limits.boards_per_tournament;
    if (maxBoards !== -1 && totalBoards > maxBoards) {
      return {
        error: 'BOARDS_LIMIT_EXCEEDED',
        limit: maxBoards,
        current: totalBoards,
      };
    }

    // Check if tournament was previously started (anti-infinite tournament glitch)
    const { count: priorStarts } = await supabase
      .from('tournament_start_events')
      .select('*', { count: 'exact', head: true })
      .eq('tournament_id', tournamentId);

    const isReopen = (priorStarts ?? 0) > 0;

    const guardRes = await subRepo.startTournamentWithGuard({
      tournamentId,
      organizerId,
      maxMonthlyQuota: tierDef.limits.tournaments_monthly_quota,
      maxConcurrent: tierDef.limits.concurrent_active_tournaments,
      periodStart: cycle.periodStart,
      isReopen,
    });

    if (!guardRes.ok) {
      return {
        error: guardRes.error.code,
        rejection: guardRes.error,
        cycleRenewalDate: cycle.periodEnd.toISOString(),
      };
    }
  }

  let orderedPlayers: PlayerRow[];
  let seedUpdates: Array<{ id: string; seed_number: number }> = [];
  if (options?.orderedPlayerIds && options.orderedPlayerIds.length > 0) {
    const playerMap = new Map(players.map((p) => [p.id, p]));
    const customOrdered: PlayerRow[] = [];
    for (const id of options.orderedPlayerIds) {
      const found = playerMap.get(id);
      if (found) {
        customOrdered.push(found);
        playerMap.delete(id);
      }
    }
    for (const remaining of Array.from(playerMap.values())) {
      customOrdered.push(remaining);
    }
    orderedPlayers = customOrdered.map((p, idx) => ({ ...p, seed_number: idx + 1 }));
    seedUpdates = orderedPlayers.map((p) => ({ id: p.id, seed_number: p.seed_number as number }));
  } else if (options?.shuffleSeeds) {
    const shuffled = shuffleAndSeedPlayers(players);
    orderedPlayers = shuffled.players;
    seedUpdates = shuffled.seedUpdates;
  } else {
    const sorted = orderPlayersBySeed(players);
    orderedPlayers = sorted.map((p, idx) => ({ ...p, seed_number: idx + 1 }));
    seedUpdates = orderedPlayers.map((p) => ({ id: p.id, seed_number: p.seed_number as number }));
  }

  let phases = parseTournamentPhases(tournament.phases);
  if (phases.length === 0) {
    phases = createDefaultTournamentPhases(tournament.bracket_type as TournamentPhaseFormat, tournament.max_players);
  }
  const firstPhase = resolvePhaseGroupCount(phases[0], tournament.max_players, orderedPlayers.length);
  phases[0] = firstPhase;

  let customGroupRows: PlayerRow[][] | undefined = undefined;
  if (options?.customGroups && options.customGroups.length > 0) {
    const pMap = new Map(players.map((p) => [p.id, p]));
    customGroupRows = options.customGroups.map((grp) =>
      grp.map((id) => pMap.get(id)).filter((p): p is PlayerRow => Boolean(p))
    );
  }

  let phaseMatches: MatchInsert[];
  try {
    phaseMatches = buildTournamentPhaseMatches(tournament, firstPhase, 0, orderedPlayers, customGroupRows);
  } catch (error) {
    return { error: errorMessage(error, 'Failed to prepare tournament phase.') };
  }

  for (const update of seedUpdates) {
    await supabase.from('players').update({ seed_number: update.seed_number }).eq('id', update.id);
  }

  // Defensive: clear stale matches before inserting the first phase.
  await supabase.from('matches').delete().eq('tournament_id', tournamentId);

  const { error: insertMatchesError } = await supabase.from('matches').insert(phaseMatches);
  if (insertMatchesError) {
    return { error: `Failed to insert bracket matches: ${insertMatchesError.message}` };
  }

  const { error: tournUpdateError } = await supabase
    .from('tournaments')
    .update({
      status: 'in_progress',
      phases: serializeTournamentPhases(phases),
      updated_at: new Date().toISOString(),
    })
    .eq('id', tournamentId);
  if (tournUpdateError) return { error: tournUpdateError.message };

  const byeResult = await advanceAutomaticBracketByes(supabase, tournamentId);
  if (byeResult.error) return { error: byeResult.error };
  const allocation = await assignIdleBoardsToQueuedMatches(supabase, tournamentId);

  return {
    success: true,
    dimensions: calculateBracketDimensions(orderedPlayers.length),
    activeMatches: allocation.assigned,
  };
}

async function advanceTournamentPhaseIfComplete(
  supabase: Db,
  tournamentId: string
): Promise<{ error?: string; complete?: boolean }> {
  const [{ data: tournament, error: tournamentError }, { data: matches, error: matchesError }] = await Promise.all([
    supabase.from('tournaments').select('*').eq('id', tournamentId).single(),
    supabase.from('matches').select('*').eq('tournament_id', tournamentId),
  ]);

  if (tournamentError || !tournament || matchesError || !matches?.length) {
    return { error: tournamentError?.message || matchesError?.message || 'Failed to load tournament phases.' };
  }

  let phases = parseTournamentPhases(tournament.phases);
  if (phases.length === 0) {
    phases = createDefaultTournamentPhases('single_elimination', tournament.max_players);
  }

  const progress = evaluatePhaseProgress(phases, matches);
  if (progress.status === 'in_progress') {
    if (tournament.status === 'completed') {
      await supabase
        .from('tournaments')
        .update({ status: 'in_progress', updated_at: new Date().toISOString() })
        .eq('id', tournamentId);
    }
    return { complete: false };
  }

  if (progress.status === 'tournament_complete') {
    const { error } = await supabase
      .from('tournaments')
      .update({ status: 'completed', updated_at: new Date().toISOString() })
      .eq('id', tournamentId);
    if (error) return { error: error.message };

    // Auto-advance league round if this tournament belongs to a league season
    try {
      const { advanceLeagueRoundAfterCompletion } = await import('./league-round-advancer');
      await advanceLeagueRoundAfterCompletion(supabase, tournamentId);
    } catch (e) {
      console.error('Failed to advance league round:', e);
    }

    return { complete: true };
  }

  const { currentPhaseIndex, currentPhaseMatches } = progress;
  const priorPhase = phases[currentPhaseIndex];

  if (priorPhase.manualAdvancementReview) {
    return { complete: false };
  }

  let qualifiers: PlayerRow[] = [];
  let groupContext: { playerGroupMap?: Map<string, number>; eliminatedByGroup?: Map<number, PlayerRow[]> } | undefined;
  if (priorPhase.format === 'groups' || priorPhase.format === 'round_robin') {
    const { data: players, error: playersError } = await supabase
      .from('players')
      .select('*')
      .eq('tournament_id', tournamentId)
      .is('deleted_at', null);
    if (playersError || !players) return { error: playersError?.message || 'Failed to load phase qualifiers.' };
    const groupCount = priorPhase.format === 'round_robin' ? 1 : priorPhase.groupCount;
    const standings = getGroupStandings(currentPhaseMatches, players, groupCount);
    const partition = partitionGroupStandings(
      standings,
      priorPhase.qualifiersPerGroup,
      Boolean(priorPhase.extraQualifierForLargerGroups)
    );
    qualifiers = [...partition.qualifiers];

    if (priorPhase.wildcardCount && priorPhase.wildcardCount > 0) {
      const candidates = rankWildcardCandidates(
        standings,
        priorPhase.qualifiersPerGroup,
        Boolean(priorPhase.extraQualifierForLargerGroups),
        currentPhaseMatches
      );
      const topWildcards = candidates.slice(0, priorPhase.wildcardCount);
      for (const wc of topWildcards) {
        if (!qualifiers.some((q) => q.id === wc.player.id)) {
          qualifiers.push(wc.player);
        }
      }
    }

    const qualifierIds = new Set(qualifiers.map((q) => q.id));
    const cleanedEliminatedByGroup = new Map<number, PlayerRow[]>();
    partition.eliminatedByGroup.forEach((pList: PlayerRow[], grp: number) => {
      cleanedEliminatedByGroup.set(grp, pList.filter((p: PlayerRow) => !qualifierIds.has(p.id)));
    });

    groupContext = {
      playerGroupMap: partition.playerGroupMap,
      eliminatedByGroup: cleanedEliminatedByGroup,
    };
  } else {
    const winnerId = getEliminationPhaseWinnerId(currentPhaseMatches);
    if (winnerId) {
      const { data: player, error: playerError } = await supabase.from('players').select('*').eq('id', winnerId).single();
      if (playerError || !player) return { error: playerError?.message || 'Failed to load phase winner.' };
      qualifiers = [player];
    }
  }

  if (qualifiers.length < 2) {
    return { error: 'A following elimination phase needs at least two qualifiers.' };
  }

  const nextPhase = resolvePhaseGroupCount(phases[currentPhaseIndex + 1], tournament.max_players, qualifiers.length);
  phases[currentPhaseIndex + 1] = nextPhase;

  let nextMatches: MatchInsert[];
  try {
    nextMatches = buildTournamentPhaseMatches(
      tournament,
      nextPhase,
      currentPhaseIndex + 1,
      qualifiers,
      undefined,
      groupContext
    );
  } catch (error) {
    return { error: errorMessage(error, 'Failed to prepare the next tournament phase.') };
  }

  const { error: phaseSaveError } = await supabase
    .from('tournaments')
    .update({ phases: serializeTournamentPhases(phases), updated_at: new Date().toISOString() })
    .eq('id', tournamentId);
  if (phaseSaveError) return { error: phaseSaveError.message };

  const { error: insertError } = await supabase.from('matches').insert(nextMatches);
  if (insertError) {
    // Concurrent advancement may already have inserted this phase; only fail if it did not.
    const { count, error: countError } = await supabase
      .from('matches')
      .select('id', { count: 'exact', head: true })
      .eq('tournament_id', tournamentId)
      .eq('phase_index', currentPhaseIndex + 1);
    if (countError || count !== nextMatches.length) return { error: insertError.message };
  }

  const byeResult = await advanceAutomaticBracketByes(supabase, tournamentId);
  if (byeResult.error) return { error: byeResult.error };

  await assignIdleBoardsToQueuedMatches(supabase, tournamentId);
  return { complete: true };
}

/**
 * Rolls back the latest generated tournament phase (e.g. from knockout back to groups),
 * freeing boards and deleting pending phase matches so previous phase scores can be amended.
 */
export async function rollbackTournamentPhase(
  supabase: Db,
  tournamentId: string,
  organizerId: string
): Promise<{ success: boolean; rolledBackFromPhaseIndex?: number; error?: string }> {
  const { data: tournament, error: tournError } = await supabase
    .from('tournaments')
    .select('id, organizer_id, status')
    .eq('id', tournamentId)
    .single();

  if (tournError || !tournament || tournament.organizer_id !== organizerId) {
    return { success: false, error: 'Tournament not found or unauthorized.' };
  }

  const { data: matches, error: matchesError } = await supabase
    .from('matches')
    .select('*')
    .eq('tournament_id', tournamentId);

  if (matchesError || !matches || matches.length === 0) {
    return { success: false, error: 'No tournament matches found.' };
  }

  const eligibility = evaluatePhaseRollbackEligibility(matches);
  if (!eligibility.canRollback) {
    const errorMsg =
      eligibility.reason === 'initial_phase'
        ? 'Cannot roll back initial tournament phase.'
        : eligibility.reason === 'phase_in_progress'
        ? 'Cannot roll back phase: one or more matches in this phase have already started or finished.'
        : 'Cannot roll back phase.';
    return { success: false, error: errorMsg };
  }

  const targetPhaseMatches = matches.filter(
    (m) => (m.phase_index ?? 0) === eligibility.currentPhaseIndex
  );

  const boardsToFree = targetPhaseMatches
    .map((m) => m.board_id)
    .filter(Boolean) as string[];

  const now = new Date().toISOString();
  if (boardsToFree.length > 0) {
    await supabase
      .from('boards')
      .update({ status: 'idle', current_match_id: null, updated_at: now })
      .in('id', boardsToFree);
  }

  const matchIds = targetPhaseMatches.map((m) => m.id);
  if (matchIds.length > 0) {
    await supabase.from('throws').delete().in('match_id', matchIds);
  }

  const { error: deleteError } = await supabase
    .from('matches')
    .delete()
    .eq('tournament_id', tournamentId)
    .eq('phase_index', eligibility.currentPhaseIndex);

  if (deleteError) {
    return { success: false, error: deleteError.message };
  }

  if (tournament.status === 'completed') {
    await supabase
      .from('tournaments')
      .update({ status: 'in_progress', updated_at: now })
      .eq('id', tournamentId);
  }

  await assignIdleBoardsToQueuedMatches(supabase, tournamentId);

  return { success: true, rolledBackFromPhaseIndex: eligibility.currentPhaseIndex };
}

/**
 * Manually advances a tournament phase after review, allowing the organizer to
 * select or override the advancing qualifiers (including wildcards).
 */
export async function advanceTournamentPhaseManually(
  supabase: Db,
  tournamentId: string,
  options?: {
    qualifierPlayerIds?: string[];
  }
): Promise<{ error?: string; success?: boolean }> {
  const [{ data: tournament, error: tournamentError }, { data: matches, error: matchesError }] = await Promise.all([
    supabase.from('tournaments').select('*').eq('id', tournamentId).single(),
    supabase.from('matches').select('*').eq('tournament_id', tournamentId),
  ]);

  if (tournamentError || !tournament || matchesError || !matches?.length) {
    return { error: tournamentError?.message || matchesError?.message || 'Failed to load tournament phases.' };
  }

  let phases = parseTournamentPhases(tournament.phases);
  if (phases.length === 0) {
    phases = createDefaultTournamentPhases('single_elimination', tournament.max_players);
  }

  const progress = evaluatePhaseProgress(phases, matches);
  if (progress.status !== 'advance') {
    return { error: 'Tournament phase is not ready for advancement.' };
  }

  const { currentPhaseIndex, currentPhaseMatches } = progress;
  const priorPhase = phases[currentPhaseIndex];

  const { data: players, error: playersError } = await supabase
    .from('players')
    .select('*')
    .eq('tournament_id', tournamentId)
    .is('deleted_at', null);

  if (playersError || !players) {
    return { error: playersError?.message || 'Failed to load tournament players.' };
  }

  let qualifiers: PlayerRow[] = [];
  let groupContext: { playerGroupMap?: Map<string, number>; eliminatedByGroup?: Map<number, PlayerRow[]> } | undefined;

  if (priorPhase.format === 'groups' || priorPhase.format === 'round_robin') {
    const groupCount = priorPhase.format === 'round_robin' ? 1 : priorPhase.groupCount;
    const standings = getGroupStandings(currentPhaseMatches, players, groupCount);
    const partition = partitionGroupStandings(
      standings,
      priorPhase.qualifiersPerGroup,
      Boolean(priorPhase.extraQualifierForLargerGroups)
    );
    if (options?.qualifierPlayerIds && options.qualifierPlayerIds.length >= 2) {
      const playerMap = new Map(players.map((p) => [p.id, p]));
      for (const id of options.qualifierPlayerIds) {
        const found = playerMap.get(id);
        if (found) qualifiers.push(found);
      }
    } else {
      qualifiers = [...partition.qualifiers];
      if (priorPhase.wildcardCount && priorPhase.wildcardCount > 0) {
        const candidates = rankWildcardCandidates(
          standings,
          priorPhase.qualifiersPerGroup,
          Boolean(priorPhase.extraQualifierForLargerGroups),
          currentPhaseMatches
        );
        const topWildcards = candidates.slice(0, priorPhase.wildcardCount);
        for (const wc of topWildcards) {
          if (!qualifiers.some((q) => q.id === wc.player.id)) {
            qualifiers.push(wc.player);
          }
        }
      }
    }

    const qualifierIds = new Set(qualifiers.map((q) => q.id));
    const cleanedEliminatedByGroup = new Map<number, PlayerRow[]>();
    partition.eliminatedByGroup.forEach((pList: PlayerRow[], grp: number) => {
      cleanedEliminatedByGroup.set(grp, pList.filter((p: PlayerRow) => !qualifierIds.has(p.id)));
    });

    groupContext = {
      playerGroupMap: partition.playerGroupMap,
      eliminatedByGroup: cleanedEliminatedByGroup,
    };
  } else {
    if (options?.qualifierPlayerIds && options.qualifierPlayerIds.length >= 2) {
      const playerMap = new Map(players.map((p) => [p.id, p]));
      for (const id of options.qualifierPlayerIds) {
        const found = playerMap.get(id);
        if (found) qualifiers.push(found);
      }
    } else {
      const winnerId = getEliminationPhaseWinnerId(currentPhaseMatches);
      if (winnerId) {
        const found = players.find((p) => p.id === winnerId);
        if (found) qualifiers = [found];
      }
    }
  }

  if (qualifiers.length < 2) {
    return { error: 'A following elimination phase needs at least two qualifiers.' };
  }

  const nextPhase = resolvePhaseGroupCount(phases[currentPhaseIndex + 1], tournament.max_players, qualifiers.length);
  phases[currentPhaseIndex + 1] = nextPhase;

  let nextMatches: MatchInsert[];
  try {
    nextMatches = buildTournamentPhaseMatches(
      tournament,
      nextPhase,
      currentPhaseIndex + 1,
      qualifiers,
      undefined,
      groupContext
    );
  } catch (error) {
    return { error: (error as Error).message || 'Failed to prepare the next tournament phase.' };
  }

  const { error: phaseSaveError } = await supabase
    .from('tournaments')
    .update({ phases: serializeTournamentPhases(phases), updated_at: new Date().toISOString() })
    .eq('id', tournamentId);
  if (phaseSaveError) return { error: phaseSaveError.message };

  const { error: insertError } = await supabase.from('matches').insert(nextMatches);
  if (insertError) {
    const { count, error: countError } = await supabase
      .from('matches')
      .select('id', { count: 'exact', head: true })
      .eq('tournament_id', tournamentId)
      .eq('phase_index', currentPhaseIndex + 1);
    if (countError || count !== nextMatches.length) return { error: insertError.message };
  }

  const byeResult = await advanceAutomaticBracketByes(supabase, tournamentId);
  if (byeResult.error) return { error: byeResult.error };

  await assignIdleBoardsToQueuedMatches(supabase, tournamentId);
  return { success: true };
}

