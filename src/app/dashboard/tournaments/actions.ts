'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { tournamentAuthCookie } from '@/app/match/actions';
import { createTournamentAuthToken, isValidTournamentPassword } from '@/domain/tournament/password';
import {
  addPlayer,
  bulkAddPlayers,
  cloneTournament,
  confirmAllPlayers,
  createTournament,
  deleteTournament,
  markAllPlayersFeePaid,
  permanentDeleteTournament,
  reassignMatchBoard,
  removePlayer,
  resetTournament,
  restorePlayer,
  restoreTournament,
  restoreTournamentSnapshot,
  updateLiveTournament,
  updatePlayerCheckIn,
  updatePlayerDetails,
  updatePlayerFeePaid,
  updateTournament,
  updateTournamentSeeding,
} from '@/application/tournament/tournament-use-cases';
import type { TournamentResetSnapshot } from '@/application/tournament/ports';
import { generatePin } from '@/domain/board/pin';
import { createTournamentDeps } from '@/infrastructure/supabase/tournament-repositories';
import {
  completeMatchAndAdvance,
  resetMatchResult,
  reopenMatchResult,
  rollbackTournamentPhase,
  startTournamentWithEngine,
  assignIdleBoardsToQueuedMatches,
  type GenerateBracketOptions,
} from '@/infrastructure/supabase/tournament-engine';
import { validateTournamentSettings, type TournamentSettingsInput } from '@/domain/tournament/settings';
import type { BoardDispatchMode } from '@/domain/tournament/board-allocation';
import { generateTournamentSlug } from '@/lib/slug';
import { createDefaultTournamentPhases, serializeTournamentPhases, validateTournamentPhases, type TournamentPhase, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';

type TournamentUpdate = Database['public']['Tables']['tournaments']['Update'];

export interface CreateTournamentResult {
  error?: string;
  success?: boolean;
  tournamentId?: string;
  slug?: string;
}

const UNAUTHORIZED = 'Unauthorized';

function settingsFromForm(formData: FormData): TournamentSettingsInput {
  const text = (key: string) => (formData.get(key) as string | null) ?? null;
  const phases = formData.get('phases');
  const isPrivateRaw = formData.get('is_private');
  const isPrivate = isPrivateRaw === 'true' || isPrivateRaw === 'on';
  const hasGroupRefereesRaw = formData.get('has_group_referees');
  const hasGroupReferees =
    hasGroupRefereesRaw === null
      ? true
      : hasGroupRefereesRaw === 'true' || hasGroupRefereesRaw === 'on';
  const registrationFields = formData.get('registration_fields');
  const boardNumbersJson = text('board_numbers');
  const divisionName = text('division_name');
  const assignedBoardsJson = text('assigned_boards');
  let assignedBoards: number[] | null = null;
  if (assignedBoardsJson) {
    try {
      const parsed = JSON.parse(assignedBoardsJson);
      if (Array.isArray(parsed) && parsed.length > 0) {
        assignedBoards = parsed.filter((n: unknown) => typeof n === 'number');
      }
    } catch {
      // ignore
    }
  }

  const startsAt = text('starts_at');
  const checkInDeadline = text('check_in_deadline');
  const allowLateRegistrationRaw = formData.get('allow_late_registration');
  const allowLateRegistration =
    allowLateRegistrationRaw === 'true' || allowLateRegistrationRaw === 'on';
  const requirePasswordForRegistrationRaw = formData.get('require_password_for_registration');
  const requirePasswordForRegistration =
    requirePasswordForRegistrationRaw === 'true' || requirePasswordForRegistrationRaw === 'on';
  const requiresFeeRaw = formData.get('requires_fee');
  const requiresFee = requiresFeeRaw === null ? true : requiresFeeRaw === 'true' || requiresFeeRaw === 'on';
  const entryFeeAmount = requiresFee ? text('entry_fee_amount') : null;
  const maxTurnsPerLeg = text('max_turns_per_leg');
  const whoStartsResolverRaw = formData.get('who_starts_resolver');
  const whoStartsResolver =
    whoStartsResolverRaw === 'true' || whoStartsResolverRaw === 'on';

  return {
    name: text('name'),
    gameMode: text('game_mode'),
    boardsCount: text('boards_count'),
    boardNumbersJson,
    maxPlayers: text('max_players'),
    legsToWin: text('legs_to_win'),
    phasesJson: typeof phases === 'string' ? phases : null,
    isPrivate,
    password: text('password'),
    hasGroupReferees,
    registrationFieldsJson: typeof registrationFields === 'string' ? registrationFields : null,
    divisionName,
    assignedBoards,
    startsAt,
    checkInDeadline,
    allowLateRegistration,
    requirePasswordForRegistration,
    requiresFee,
    entryFeeAmount,
    maxTurnsPerLeg,
    whoStartsResolver,
  };
}

/** Resolves the signed-in organizer and the dependencies bound to their session. */
async function organizerContext() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user, deps: createTournamentDeps(supabase) };
}

function revalidateTournament(tournamentId: string, includeDashboard = false) {
  if (includeDashboard) revalidatePath('/dashboard');
  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  revalidatePath(`/dashboard/tournaments/${tournamentId}`, 'page');
}

export interface AddTournamentDivisionInput {
  divisionName: string;
  gameMode?: string;
  bracketType?: string;
  legsToWin?: number;
  maxPlayers?: number;
  assignedBoards?: number[] | null;
  isConsolation?: boolean;
  phases?: TournamentPhase[];
  phasesJson?: string;
}

export async function addTournamentDivisionAction(
  parentTournamentId: string,
  input: AddTournamentDivisionInput
): Promise<{ error?: string; success?: boolean; divisionId?: string }> {
  const { user, deps, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  // Fetch parent tournament
  const { data: parent } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', parentTournamentId)
    .eq('organizer_id', user.id)
    .single();

  if (!parent) return { error: 'Parent tournament not found or unauthorized.' };

  const rootTournamentId = parent.parent_tournament_id ?? parent.id;
  const divisionName = input.divisionName.trim();
  if (!divisionName) return { error: 'Division name is required.' };

  const childName = `${parent.name} - ${divisionName}`;
  const bracketType = (input.bracketType || 'single_elimination') as TournamentPhaseFormat;
  const maxPlayers = input.maxPlayers || parent.max_players || 16;
  const legsToWin = input.legsToWin || parent.legs_to_win || 2;
  const gameMode = input.gameMode || parent.game_mode || '501';

  let slug = generateTournamentSlug(childName);
  if (await deps.tournaments.slugExists(slug)) {
    slug = `${slug}-${deps.random().toString(36).substring(2, 6)}`;
  }

  const assignedBoards = input.assignedBoards && input.assignedBoards.length > 0 ? input.assignedBoards : null;
  const boardCount = assignedBoards ? assignedBoards.length : parent.boards_count;

  let phases: TournamentPhase[];
  if (input.phases && input.phases.length > 0) {
    const validated = validateTournamentPhases(input.phases);
    phases = validated && validated.length > 0 ? validated : createDefaultTournamentPhases(bracketType, maxPlayers);
  } else if (input.phasesJson) {
    try {
      const parsed = JSON.parse(input.phasesJson);
      const validated = validateTournamentPhases(parsed);
      phases = validated && validated.length > 0 ? validated : createDefaultTournamentPhases(bracketType, maxPlayers);
    } catch {
      phases = createDefaultTournamentPhases(bracketType, maxPlayers);
    }
  } else {
    phases = createDefaultTournamentPhases(bracketType, maxPlayers);
  }

  const created = await deps.tournaments.create({
    name: childName,
    slug,
    organizerId: user.id,
    gameMode,
    boardsCount: boardCount,
    boardNumbers: assignedBoards ?? undefined,
    maxPlayers,
    legsToWin,
    phases,
    isPrivate: parent.is_private,
    password: parent.password,
    hasGroupReferees: parent.has_group_referees,
    registrationFields: (parent.registration_fields as unknown as RegistrationFieldDefinition[]) ?? [],
    parentTournamentId: rootTournamentId,
    divisionName,
    isConsolation: Boolean(input.isConsolation),
    consolationSourceId: input.isConsolation ? rootTournamentId : null,
    assignedBoards,
    startsAt: parent.starts_at ?? null,
    checkInDeadline: parent.check_in_deadline ?? null,
    allowLateRegistration: parent.allow_late_registration ?? false,
    requirePasswordForRegistration: parent.require_password_for_registration ?? false,
    requiresFee: parent.requires_fee ?? true,
    entryFeeAmount: parent.entry_fee_amount ?? null,
    maxTurnsPerLeg: parent.max_turns_per_leg ?? null,
    whoStartsResolver: parent.who_starts_resolver ?? false,
  });

  if (!created.ok) return { error: created.error.message };

  // If the root tournament didn't have division_name set yet, label it 'Open'
  if (!parent.division_name && !parent.parent_tournament_id) {
    await supabase
      .from('tournaments')
      .update({ division_name: 'Open' })
      .eq('id', rootTournamentId);
  }

  // Provision boards: if specific boards assigned, provision those. Otherwise provision up to boardCount (1..boardCount)
  const boardNumbersToCreate = assignedBoards && assignedBoards.length > 0
    ? assignedBoards
    : Array.from({ length: boardCount }, (_, i) => i + 1);

  await deps.boards.create(created.value.id, boardNumbersToCreate);

  revalidatePath('/dashboard');
  revalidatePath(`/dashboard/tournaments/${rootTournamentId}`);
  revalidatePath(`/dashboard/tournaments/${parentTournamentId}`);
  revalidatePath(`/dashboard/tournaments/${created.value.id}`);

  return { success: true, divisionId: created.value.id };
}

export async function createTournamentAction(formData: FormData): Promise<CreateTournamentResult> {
  const { user, deps, supabase } = await organizerContext();
  if (!user) return { error: 'You must be logged in as an organizer to create a tournament.' };

  const divisionsJson = formData.get('divisions') as string | null;
  const enableLuckyLoserRaw = formData.get('enable_lucky_loser');
  const enableLuckyLoser = enableLuckyLoserRaw === 'true' || enableLuckyLoserRaw === 'on';

  const settings = settingsFromForm(formData);
  if ((divisionsJson || enableLuckyLoser) && !settings.divisionName) {
    settings.divisionName = 'Open';
  }

  const validated = validateTournamentSettings(settings);
  if (!validated.ok) return { error: validated.error.message };

  if (validated.value.boardNumbers && validated.value.boardNumbers.length > 0) {
    const { data: activeTournaments } = await supabase
      .from('tournaments')
      .select('id, name, boards(board_number)')
      .eq('organizer_id', user.id)
      .is('deleted_at', null)
      .in('status', ['open', 'in_progress']);

    if (activeTournaments) {
      for (const t of activeTournaments) {
        const allocated = (t.boards as Array<{ board_number: number }>)?.map((b) => b.board_number) || [];
        const conflict = validated.value.boardNumbers.find((num) => allocated.includes(num));
        if (conflict) {
          return {
            error: `Board #${conflict} is currently allocated to "${t.name}". Please select free boards only.`,
          };
        }
      }
    }
  }

  const result = await createTournament(deps, user.id, settings);
  if (!result.ok) return { error: result.error.message };

  const rootTournamentId = result.value.id;

  // Process extra divisions if passed in formData
  if (divisionsJson) {
    try {
      const extraDivisions = JSON.parse(divisionsJson);
      if (Array.isArray(extraDivisions)) {
        for (const div of extraDivisions) {
          if (!div.name || typeof div.name !== 'string') continue;
          await addTournamentDivisionAction(rootTournamentId, {
            divisionName: div.name.trim(),
            gameMode: div.gameMode || validated.value.gameMode,
            bracketType: div.bracketType || 'single_elimination',
            legsToWin: div.legsToWin || validated.value.legsToWin,
            maxPlayers: div.maxPlayers || validated.value.maxPlayers,
            assignedBoards: Array.isArray(div.assignedBoards) ? div.assignedBoards : null,
            phases: Array.isArray(div.phases) ? div.phases : undefined,
          });
        }
      }
    } catch (e) {
      console.error('Failed to parse extra divisions JSON:', e);
    }
  }

  // Process Lucky Loser consolation bracket if enabled
  if (enableLuckyLoser) {
    const luckyLoserBoardsJson = formData.get('lucky_loser_boards') as string | null;
    let luckyLoserBoards: number[] | null = null;
    if (luckyLoserBoardsJson) {
      try {
        const parsed = JSON.parse(luckyLoserBoardsJson);
        if (Array.isArray(parsed) && parsed.length > 0) luckyLoserBoards = parsed;
      } catch {
        // ignore
      }
    }

    await addTournamentDivisionAction(rootTournamentId, {
      divisionName: 'Lucky Loser',
      gameMode: '301',
      bracketType: 'single_elimination',
      legsToWin: Math.max(1, validated.value.legsToWin),
      maxPlayers: validated.value.maxPlayers,
      assignedBoards: luckyLoserBoards,
      isConsolation: true,
    });
  }

  // Update league season affiliation if present
  const leagueSeasonId = (formData.get('league_season_id') as string | null) || null;
  const roundNumberRaw = formData.get('round_number') as string | null;
  const roundNumber = roundNumberRaw ? parseInt(roundNumberRaw, 10) : null;
  if (leagueSeasonId !== undefined) {
    await supabase
      .from('tournaments')
      .update({
        league_season_id: leagueSeasonId,
        round_number: roundNumber,
      })
      .eq('id', rootTournamentId);
  }

  revalidateTournament(result.value.id, true);
  redirect(`/dashboard/tournaments/${result.value.id}`);
}

export async function updateTournamentAction(
  tournamentId: string,
  formData: FormData
): Promise<CreateTournamentResult> {
  const { user, deps, supabase } = await organizerContext();
  if (!user) return { error: 'You must be logged in as an organizer to update a tournament.' };

  const settings = settingsFromForm(formData);
  const validated = validateTournamentSettings(settings);
  if (!validated.ok) return { error: validated.error.message };

  if (validated.value.boardNumbers && validated.value.boardNumbers.length > 0) {
    // Resolve family root to allow sharing boards across divisions of the same tournament
    const { data: currentTourn } = await supabase
      .from('tournaments')
      .select('id, parent_tournament_id')
      .eq('id', tournamentId)
      .maybeSingle();

    const rootId = currentTourn?.parent_tournament_id || tournamentId;
    const { data: siblings } = await supabase
      .from('tournaments')
      .select('id')
      .eq('parent_tournament_id', rootId);
    const familyIds = new Set<string>([tournamentId, rootId, ...(siblings || []).map((s) => s.id)]);

    const { data: activeTournaments } = await supabase
      .from('tournaments')
      .select('id, name, boards(board_number)')
      .eq('organizer_id', user.id)
      .is('deleted_at', null)
      .in('status', ['open', 'in_progress']);

    if (activeTournaments) {
      for (const t of activeTournaments) {
        if (familyIds.has(t.id)) continue; // Allow sharing boards across divisions!
        const allocated = (t.boards as Array<{ board_number: number }>)?.map((b) => b.board_number) || [];
        const conflict = validated.value.boardNumbers.find((num) => allocated.includes(num));
        if (conflict) {
          return {
            error: `Board #${conflict} is currently allocated to "${t.name}". Please select free boards only.`,
          };
        }
      }
    }
  }

  const result = await updateTournament(deps, user.id, tournamentId, settings);
  if (!result.ok) return { error: result.error.message };

  // Resolve umbrella root
  const { data: currentTourn } = await supabase
    .from('tournaments')
    .select('id, parent_tournament_id')
    .eq('id', tournamentId)
    .maybeSingle();

  const rootTournamentId = currentTourn?.parent_tournament_id || tournamentId;

  // Process extra divisions if passed in formData
  const divisionsJson = formData.get('divisions') as string | null;
  if (divisionsJson) {
    try {
      const extraDivisions = JSON.parse(divisionsJson);
      if (Array.isArray(extraDivisions)) {
        const { data: existingSiblings } = await supabase
          .from('tournaments')
          .select('id, name, division_name')
          .or(`id.eq.${rootTournamentId},parent_tournament_id.eq.${rootTournamentId}`)
          .is('deleted_at', null);

        for (const div of extraDivisions) {
          if (!div.name || typeof div.name !== 'string') continue;
          const existing = existingSiblings?.find(
            (s) =>
              s.id === div.id ||
              (s.division_name && s.division_name.toLowerCase() === div.name.trim().toLowerCase())
          );
          if (!existing) {
            await addTournamentDivisionAction(rootTournamentId, {
              divisionName: div.name.trim(),
              gameMode: div.gameMode || validated.value.gameMode,
              bracketType: div.bracketType || 'single_elimination',
              legsToWin: div.legsToWin || validated.value.legsToWin,
              maxPlayers: div.maxPlayers || validated.value.maxPlayers,
              assignedBoards: Array.isArray(div.assignedBoards) ? div.assignedBoards : null,
              phases: Array.isArray(div.phases) ? div.phases : undefined,
            });
          }
        }
      }
    } catch (e) {
      console.error('Failed to parse extra divisions JSON in update:', e);
    }
  }

  // Process Lucky Loser consolation bracket if toggled
  const enableLuckyLoserRaw = formData.get('enable_lucky_loser');
  if (enableLuckyLoserRaw !== null) {
    const enableLuckyLoser = enableLuckyLoserRaw === 'true' || enableLuckyLoserRaw === 'on';
    const { data: existingConsolation } = await supabase
      .from('tournaments')
      .select('id')
      .or(`id.eq.${rootTournamentId},parent_tournament_id.eq.${rootTournamentId}`)
      .eq('is_consolation', true)
      .is('deleted_at', null)
      .maybeSingle();

    if (enableLuckyLoser) {
      const luckyLoserBoardsJson = formData.get('lucky_loser_boards') as string | null;
      let luckyLoserBoards: number[] | null = null;
      if (luckyLoserBoardsJson) {
        try {
          const parsed = JSON.parse(luckyLoserBoardsJson);
          if (Array.isArray(parsed) && parsed.length > 0) luckyLoserBoards = parsed;
        } catch {}
      }

      if (!existingConsolation) {
        await addTournamentDivisionAction(rootTournamentId, {
          divisionName: 'Lucky Loser',
          gameMode: '301',
          bracketType: 'single_elimination',
          legsToWin: Math.max(1, validated.value.legsToWin),
          maxPlayers: validated.value.maxPlayers,
          assignedBoards: luckyLoserBoards,
          isConsolation: true,
        });
      }
    } else if (existingConsolation) {
      await supabase
        .from('tournaments')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', existingConsolation.id);
    }
  }

  // Update league season affiliation if provided
  const leagueSeasonId = (formData.get('league_season_id') as string | null) || null;
  const roundNumberRaw = formData.get('round_number') as string | null;
  const roundNumber = roundNumberRaw ? parseInt(roundNumberRaw, 10) : null;
  if (formData.has('league_season_id')) {
    await supabase
      .from('tournaments')
      .update({
        league_season_id: leagueSeasonId,
        round_number: roundNumber,
      })
      .eq('id', rootTournamentId);
  }

  revalidateTournament(tournamentId, true);
  redirect(`/dashboard/tournaments/${tournamentId}`);
}

export async function startTournamentAction(tournamentId: string, options?: GenerateBracketOptions) {
  const { supabase, user } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await startTournamentWithEngine(supabase, tournamentId, user.id, options);
  if (result.error) return { error: result.error };

  revalidateTournament(tournamentId, true);
  return { success: true, dimensions: result.dimensions };
}

export async function advanceMatchWinnerAction(
  tournamentId: string,
  matchId: string,
  winnerId: string,
  scores?: { player1LegsWon?: number; player2LegsWon?: number }
) {
  const { supabase, user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };
  if (!(await deps.tournaments.findOwned(tournamentId, user.id))) return { error: UNAUTHORIZED };

  const result = await completeMatchAndAdvance(supabase, tournamentId, matchId, winnerId, {
    status: 'completed',
    player1LegsWon: scores?.player1LegsWon,
    player2LegsWon: scores?.player2LegsWon,
  });
  if (result.error) return { error: result.error };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function walkoverMatchAction(tournamentId: string, matchId: string, winnerId: string) {
  const { supabase, user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };
  if (!(await deps.tournaments.findOwned(tournamentId, user.id))) return { error: UNAUTHORIZED };

  const result = await completeMatchAndAdvance(supabase, tournamentId, matchId, winnerId, { status: 'walkover' });
  if (result.error) return { error: result.error };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function resetMatchResultAction(tournamentId: string, matchId: string) {
  const { supabase, user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };
  if (!(await deps.tournaments.findOwned(tournamentId, user.id))) return { error: UNAUTHORIZED };

  const result = await resetMatchResult(supabase, tournamentId, matchId);
  if (result.error) return { error: result.error };

  revalidateTournament(tournamentId);
  revalidatePath(`/match/${matchId}`);
  revalidatePath(`/tournaments/${tournamentId}`);
  return { success: true };
}

export async function reopenMatchResultAction(tournamentId: string, matchId: string) {
  const { supabase, user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };
  if (!(await deps.tournaments.findOwned(tournamentId, user.id))) return { error: UNAUTHORIZED };

  const result = await reopenMatchResult(supabase, tournamentId, matchId);
  if (result.error) return { error: result.error };

  revalidateTournament(tournamentId);
  revalidatePath(`/match/${matchId}`);
  revalidatePath(`/tournaments/${tournamentId}`);
  return { success: true };
}

export async function rollbackTournamentPhaseAction(tournamentId: string) {
  const { supabase, user } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await rollbackTournamentPhase(supabase, tournamentId, user.id);
  if (result.error) return { error: result.error };

  revalidateTournament(tournamentId);
  revalidatePath(`/tournaments/${tournamentId}`);
  revalidatePath(`/tv/${tournamentId}`);
  return { success: true, rolledBackFromPhaseIndex: result.rolledBackFromPhaseIndex };
}

export async function substitutePlayerAction(
  tournamentId: string,
  oldPlayerId: string,
  newNickname: string
) {
  const { supabase, user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };
  const tournament = await deps.tournaments.findOwned(tournamentId, user.id);
  if (!tournament) return { error: UNAUTHORIZED };
  if (tournament.status === 'completed') return { error: 'Tournament is already completed.' };

  const trimmed = newNickname.trim();
  if (trimmed.length < 2 || trimmed.length > 32) {
    return { error: 'Nickname must be between 2 and 32 characters.' };
  }

  // Load old player
  const { data: oldPlayer, error: oldPlayerErr } = await supabase
    .from('players')
    .select('*')
    .eq('id', oldPlayerId)
    .eq('tournament_id', tournamentId)
    .is('deleted_at', null)
    .single();

  if (oldPlayerErr || !oldPlayer) {
    return { error: 'Player not found in active roster.' };
  }

  // Check if old player has already thrown any darts in this tournament
  const { data: throwsRecord } = await supabase
    .from('throws')
    .select('id, matches!inner(tournament_id)')
    .eq('player_id', oldPlayerId)
    .eq('matches.tournament_id', tournamentId)
    .limit(1);

  if (throwsRecord && throwsRecord.length > 0) {
    return { error: 'Cannot substitute player: Player has already thrown darts in this tournament.' };
  }

  // Check if old player was part of any completed or walkover match
  const { data: completedMatches } = await supabase
    .from('matches')
    .select('id')
    .eq('tournament_id', tournamentId)
    .in('status', ['completed', 'walkover'])
    .or(`player1_id.eq.${oldPlayerId},player2_id.eq.${oldPlayerId}`)
    .limit(1);

  if (completedMatches && completedMatches.length > 0) {
    return { error: 'Cannot substitute player: Player was part of a finished match.' };
  }

  // Check if new nickname is already taken by another active player in this tournament
  const { data: existingPlayer } = await supabase
    .from('players')
    .select('id')
    .eq('tournament_id', tournamentId)
    .is('deleted_at', null)
    .ilike('nickname', trimmed)
    .maybeSingle();

  if (existingPlayer) {
    return { error: `Nickname "${trimmed}" is already taken.` };
  }

  // Insert substitute player
  const { data: newPlayer, error: insertErr } = await supabase
    .from('players')
    .insert({
      tournament_id: tournamentId,
      nickname: trimmed,
      seed_number: oldPlayer.seed_number,
      check_in_status: 'confirmed',
      checked_in: true,
      fee_paid: oldPlayer.fee_paid,
    })
    .select()
    .single();

  if (insertErr || !newPlayer) {
    return { error: 'Failed to create substitute player record.' };
  }

  // Soft-delete old player
  await supabase
    .from('players')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', oldPlayerId);

  // Update participant slots across all matches in this tournament
  await supabase
    .from('matches')
    .update({ player1_id: newPlayer.id })
    .eq('tournament_id', tournamentId)
    .eq('player1_id', oldPlayerId);

  await supabase
    .from('matches')
    .update({ player2_id: newPlayer.id })
    .eq('tournament_id', tournamentId)
    .eq('player2_id', oldPlayerId);

  await supabase
    .from('matches')
    .update({ current_turn_player_id: newPlayer.id })
    .eq('tournament_id', tournamentId)
    .eq('current_turn_player_id', oldPlayerId);

  revalidateTournament(tournamentId);
  return { success: true, newPlayerId: newPlayer.id };
}

export async function reassignMatchBoardAction(
  tournamentId: string,
  matchId: string,
  targetBoardId: string | null
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await reassignMatchBoard(deps, user.id, tournamentId, matchId, targetBoardId);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function addPlayerAction(tournamentId: string, nickname: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await addPlayer(deps, user.id, tournamentId, nickname);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true, player: result.value };
}

export async function bulkAddPlayersAction(tournamentId: string, rawText: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await bulkAddPlayers(deps, user.id, tournamentId, rawText);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true, count: result.value.count };
}

export async function removePlayerAction(tournamentId: string, playerId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await removePlayer(deps, user.id, tournamentId, playerId);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function restorePlayerAction(tournamentId: string, playerId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await restorePlayer(deps, user.id, tournamentId, playerId);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function updatePlayerCheckInAction(
  tournamentId: string,
  playerId: string,
  checkInStatus: string,
  feePaid?: boolean
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await updatePlayerCheckIn(deps, user.id, tournamentId, playerId, checkInStatus, feePaid);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function updatePlayerFeePaidAction(
  tournamentId: string,
  playerId: string,
  feePaid: boolean
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await updatePlayerFeePaid(deps, user.id, tournamentId, playerId, feePaid);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function confirmAllPlayersAction(tournamentId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await confirmAllPlayers(deps, user.id, tournamentId);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true, count: result.value.count };
}

export async function markAllFeePaidAction(tournamentId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await markAllPlayersFeePaid(deps, user.id, tournamentId);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true, count: result.value.count };
}

export async function updatePlayerDetailsAction(
  tournamentId: string,
  playerId: string,
  data: {
    nickname?: string;
    registrationData?: Record<string, string | number | boolean>;
    feePaid?: boolean;
    checkInStatus?: string;
    seedNumber?: number | null;
  }
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await updatePlayerDetails(deps, user.id, tournamentId, playerId, data);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function updateTournamentSeedingAction(
  tournamentId: string,
  orderedPlayerIds: string[]
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await updateTournamentSeeding(deps, user.id, tournamentId, orderedPlayerIds);
  if (!result.ok) return { error: result.error.message };

  return { success: true };
}

export async function resetTournamentAction(tournamentId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await resetTournament(deps, user.id, tournamentId);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId, true);
  return { success: true, snapshot: result.value.snapshot };
}

export async function restoreTournamentSnapshotAction(
  tournamentId: string,
  snapshot: TournamentResetSnapshot
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await restoreTournamentSnapshot(deps, user.id, tournamentId, snapshot);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId, true);
  return { success: true };
}

export async function deleteTournamentAction(tournamentId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await deleteTournament(deps, user.id, tournamentId);
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/dashboard');
  redirect('/dashboard');
}

export async function restoreTournamentAction(tournamentId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await restoreTournament(deps, user.id, tournamentId);
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/dashboard');
  return { success: true };
}

export async function permanentDeleteTournamentAction(tournamentId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await permanentDeleteTournament(deps, user.id, tournamentId);
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/dashboard');
  return { success: true };
}

export async function cloneTournamentAction(
  sourceTournamentId: string,
  customName?: string
): Promise<CreateTournamentResult> {
  const { user, deps } = await organizerContext();
  if (!user) return { error: 'You must be logged in as an organizer to clone a tournament.' };

  const result = await cloneTournament(deps, user.id, sourceTournamentId, customName);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(result.value.id, true);
  return { success: true, tournamentId: result.value.id, slug: result.value.slug };
}

export async function updateBoardDispatchSettingsAction(
  tournamentId: string,
  settings: {
    autoAssignBoards?: boolean;
    boardDispatchMode?: 'dynamic' | 'group_pinned' | 'manual';
  }
) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const updates: TournamentUpdate = { updated_at: new Date().toISOString() };
  if (settings.autoAssignBoards !== undefined) updates.auto_assign_boards = settings.autoAssignBoards;
  if (settings.boardDispatchMode !== undefined) updates.board_dispatch_mode = settings.boardDispatchMode;

  const { error } = await supabase
    .from('tournaments')
    .update(updates)
    .eq('id', tournamentId)
    .eq('organizer_id', user.id);

  if (error) return { error: error.message };

  if (settings.autoAssignBoards !== false && settings.boardDispatchMode !== 'manual') {
    await assignIdleBoardsToQueuedMatches(supabase, tournamentId);
  }

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function dispatchReadyMatchesAction(
  tournamentId: string,
  dispatchMode?: BoardDispatchMode
) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await assignIdleBoardsToQueuedMatches(supabase, tournamentId, {
    forceDispatch: true,
    dispatchMode,
  });
  revalidateTournament(tournamentId);
  return { success: true, assignedCount: result.assigned, allocations: result.allocations ?? [] };
}

export async function recallCallingMatchAction(
  tournamentId: string,
  matchId: string,
  boardId: string
) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const now = new Date().toISOString();
  await supabase
    .from('matches')
    .update({ board_id: null, status: 'pending', updated_at: now })
    .eq('id', matchId)
    .eq('tournament_id', tournamentId);

  await supabase
    .from('boards')
    .update({ current_match_id: null, status: 'idle', updated_at: now })
    .eq('id', boardId)
    .eq('tournament_id', tournamentId);

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function callMatchToBoardAction(
  tournamentId: string,
  matchId: string,
  boardId: string
) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const now = new Date().toISOString();
  const { error: matchError } = await supabase
    .from('matches')
    .update({ board_id: boardId, status: 'calling', updated_at: now })
    .eq('id', matchId)
    .eq('tournament_id', tournamentId);
  if (matchError) return { error: matchError.message };

  const { error: boardError } = await supabase
    .from('boards')
    .update({ current_match_id: matchId, status: 'calling', updated_at: now })
    .eq('id', boardId)
    .eq('tournament_id', tournamentId);
  if (boardError) return { error: boardError.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function updateTournamentPasswordAction(
  tournamentId: string,
  newPassword: string
): Promise<{ success: boolean; newPassword?: string; error?: string }> {
  const { user, supabase } = await organizerContext();
  if (!user) return { success: false, error: 'Organizer authentication required.' };

  const trimmed = newPassword.trim();
  if (!isValidTournamentPassword(trimmed)) {
    return { success: false, error: 'Password must be between 2 and 64 characters.' };
  }

  // Ensure user is the organizer of the tournament
  const { data: tournament, error: fetchErr } = await supabase
    .from('tournaments')
    .select('id, organizer_id')
    .eq('id', tournamentId)
    .single();

  if (fetchErr || !tournament || tournament.organizer_id !== user.id) {
    return { success: false, error: 'Unauthorized to modify tournament password.' };
  }

  const normalized = trimmed.toUpperCase();
  const { error: updateErr } = await supabase
    .from('tournaments')
    .update({ password: normalized })
    .eq('id', tournamentId);

  if (updateErr) {
    return { success: false, error: updateErr.message };
  }

  try {
    const token = createTournamentAuthToken(tournamentId, normalized);
    cookies().set(tournamentAuthCookie(tournamentId), token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
  } catch (err) {
    console.error('Failed to set organizer tournament auth cookie:', err);
  }

  revalidateTournament(tournamentId, false);
  revalidatePath(`/tv/${tournamentId}`);
  revalidatePath(`/board/[id]`, 'page');
  revalidatePath(`/match/[id]`, 'page');
  return { success: true, newPassword: normalized };
}

export async function addLiveBoardAction(tournamentId: string) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const { data: tournament, error: tErr } = await supabase
    .from('tournaments')
    .select('id, name, organizer_id, status, boards_count, assigned_boards, parent_tournament_id')
    .eq('id', tournamentId)
    .eq('organizer_id', user.id)
    .single();

  if (tErr || !tournament) return { error: 'Tournament not found or unauthorized.' };
  if (tournament.status === 'completed' || tournament.status === 'cancelled') {
    return { error: 'Cannot add boards to a completed or cancelled tournament.' };
  }

  const { data: boards } = await supabase
    .from('boards')
    .select('board_number')
    .eq('tournament_id', tournamentId);

  const existingNumbers = (boards || []).map((b) => b.board_number);

  const rootId = tournament.parent_tournament_id || tournament.id;
  const { data: siblings } = await supabase
    .from('tournaments')
    .select('id')
    .eq('parent_tournament_id', rootId);
  const familyIds = new Set<string>([tournamentId, rootId, ...(siblings || []).map((s) => s.id)]);

  const { data: otherActive } = await supabase
    .from('tournaments')
    .select('id, name, boards(board_number)')
    .eq('organizer_id', user.id)
    .is('deleted_at', null)
    .in('status', ['open', 'in_progress']);

  const otherAllocated = new Set<number>();
  if (otherActive) {
    for (const t of otherActive) {
      if (familyIds.has(t.id)) continue;
      for (const b of (t.boards as Array<{ board_number: number }>) || []) {
        otherAllocated.add(b.board_number);
      }
    }
  }

  let candidate = 1;
  while (existingNumbers.includes(candidate) || otherAllocated.has(candidate)) {
    candidate++;
  }

  const pin = generatePin();
  const { data: newBoard, error: insertError } = await supabase
    .from('boards')
    .insert({
      tournament_id: tournamentId,
      board_number: candidate,
      status: 'idle',
      pin,
    })
    .select()
    .single();

  if (insertError) return { error: insertError.message };

  const updatedAssigned = Array.isArray(tournament.assigned_boards)
    ? [...tournament.assigned_boards, candidate]
    : null;

  await supabase
    .from('tournaments')
    .update({
      boards_count: existingNumbers.length + 1,
      assigned_boards: updatedAssigned,
      updated_at: new Date().toISOString(),
    })
    .eq('id', tournamentId);

  // Automatically assign queued matches to the newly added board immediately
  await assignIdleBoardsToQueuedMatches(supabase, tournamentId);

  revalidateTournament(tournamentId, true);
  return { success: true, board: newBoard };
}

export async function pauseLiveBoardAction(tournamentId: string, boardId: string) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const { data: board, error: bErr } = await supabase
    .from('boards')
    .select('id, status, current_match_id')
    .eq('id', boardId)
    .eq('tournament_id', tournamentId)
    .single();

  if (bErr || !board) return { error: 'Board not found.' };
  if (board.status === 'active' || board.status === 'calling' || board.current_match_id) {
    return { error: 'Cannot pause board with an active or calling match. Please recall or settle the match first.' };
  }

  const { error: updateError } = await supabase
    .from('boards')
    .update({ status: 'paused', updated_at: new Date().toISOString() })
    .eq('id', boardId)
    .eq('tournament_id', tournamentId);

  if (updateError) return { error: updateError.message };

  revalidateTournament(tournamentId, true);
  return { success: true };
}

export async function resumeLiveBoardAction(tournamentId: string, boardId: string) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const { error: updateError } = await supabase
    .from('boards')
    .update({ status: 'idle', updated_at: new Date().toISOString() })
    .eq('id', boardId)
    .eq('tournament_id', tournamentId);

  if (updateError) return { error: updateError.message };

  revalidateTournament(tournamentId, true);
  return { success: true };
}

export async function removeLiveBoardAction(tournamentId: string, boardId: string) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const { data: board, error: bErr } = await supabase
    .from('boards')
    .select('id, status, current_match_id, board_number')
    .eq('id', boardId)
    .eq('tournament_id', tournamentId)
    .single();

  if (bErr || !board) return { error: 'Board not found.' };
  if (board.status === 'active' || board.status === 'calling' || board.current_match_id) {
    return { error: 'Cannot remove board with an active or calling match. Please recall or settle the match first.' };
  }

  const { data: allBoards } = await supabase
    .from('boards')
    .select('id')
    .eq('tournament_id', tournamentId);

  if ((allBoards || []).length <= 1) {
    return { error: 'A tournament must have at least 1 board.' };
  }

  const { error: deleteError } = await supabase
    .from('boards')
    .delete()
    .eq('id', boardId);

  if (deleteError) return { error: deleteError.message };

  const { data: currentTourn } = await supabase
    .from('tournaments')
    .select('assigned_boards')
    .eq('id', tournamentId)
    .single();

  const updatedAssigned = Array.isArray(currentTourn?.assigned_boards)
    ? currentTourn.assigned_boards.filter((num: number) => num !== board.board_number)
    : null;

  await supabase
    .from('tournaments')
    .update({
      boards_count: Math.max(1, (allBoards || []).length - 1),
      assigned_boards: updatedAssigned,
      updated_at: new Date().toISOString(),
    })
    .eq('id', tournamentId);

  revalidateTournament(tournamentId, true);
  return { success: true };
}

export async function updateMatchLegsAction(
  tournamentId: string,
  matchId: string,
  legsToWin: number,
  applyToAllPending = false
) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  if (legsToWin < 1 || legsToWin > 21) {
    return { error: 'Legs to win must be between 1 and 21.' };
  }

  const now = new Date().toISOString();

  const { error: mErr } = await supabase
    .from('matches')
    .update({ legs_to_win: legsToWin, updated_at: now })
    .eq('id', matchId)
    .eq('tournament_id', tournamentId);

  if (mErr) return { error: mErr.message };

  if (applyToAllPending) {
    await supabase
      .from('matches')
      .update({ legs_to_win: legsToWin, updated_at: now })
      .eq('tournament_id', tournamentId)
      .eq('status', 'pending');

    await supabase
      .from('tournaments')
      .update({ legs_to_win: legsToWin, updated_at: now })
      .eq('id', tournamentId);
  }

  revalidateTournament(tournamentId, true);
  return { success: true };
}

export async function updateLiveTournamentSettingsAction(
  tournamentId: string,
  data: {
    name?: string;
    legsToWin?: number;
    password?: string | null;
    autoAssignBoards?: boolean;
    boardDispatchMode?: BoardDispatchMode;
  }
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await updateLiveTournament(deps, user.id, tournamentId, data);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId, true);
  return { success: true };
}

export async function updateLiveTournamentComprehensiveAction(
  tournamentId: string,
  data: {
    name: string;
    gameMode: string;
    bracketType: string;
    maxPlayers: number;
    legsToWin: number;
    isPrivate: boolean;
    password?: string | null;
    hasGroupReferees: boolean;
    phases: TournamentPhase[];
    requirePasswordForRegistration?: boolean;
    requiresFee?: boolean;
    entryFeeAmount?: string | null;
    maxTurnsPerLeg?: number | null;
    whoStartsResolver?: boolean;
    resetActivePhaseMatches?: boolean;
  }
) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const { data: tournament, error: tErr } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', tournamentId)
    .single();

  if (tErr || !tournament) return { error: 'Tournament not found' };
  if (tournament.organizer_id !== user.id) return { error: UNAUTHORIZED };

  const now = new Date().toISOString();
  const serializedPhases = serializeTournamentPhases(data.phases);

  const effectiveRequiresFee = data.requiresFee ?? tournament.requires_fee ?? true;
  const effectiveEntryFeeAmount = effectiveRequiresFee
    ? (data.entryFeeAmount !== undefined ? (data.entryFeeAmount?.trim() || null) : tournament.entry_fee_amount)
    : null;
  const effectiveMaxTurnsPerLeg = data.maxTurnsPerLeg !== undefined ? data.maxTurnsPerLeg : tournament.max_turns_per_leg;
  const effectiveWhoStartsResolver = data.whoStartsResolver !== undefined ? data.whoStartsResolver : tournament.who_starts_resolver;

  const { error: updateErr } = await supabase
    .from('tournaments')
    .update({
      name: data.name.trim(),
      game_mode: data.gameMode,
      bracket_type: data.bracketType,
      max_players: data.maxPlayers,
      legs_to_win: data.legsToWin,
      is_private: data.isPrivate,
      password: data.isPrivate && data.password?.trim() ? data.password.trim() : null,
      has_group_referees: data.hasGroupReferees,
      phases: serializedPhases,
      require_password_for_registration: data.requirePasswordForRegistration ?? tournament.require_password_for_registration ?? false,
      requires_fee: effectiveRequiresFee,
      entry_fee_amount: effectiveEntryFeeAmount,
      max_turns_per_leg: effectiveMaxTurnsPerLeg,
      who_starts_resolver: effectiveWhoStartsResolver,
      updated_at: now,
    })
    .eq('id', tournamentId);

  if (updateErr) return { error: updateErr.message };

  if (data.resetActivePhaseMatches) {
    const startResult = await startTournamentWithEngine(supabase, tournamentId, user.id);
    if (startResult.error) return { error: startResult.error };
  } else {
    // Update pending matches with any new round legs/modes or phase legs/modes
    const { data: pendingMatches } = await supabase
      .from('matches')
      .select('id, phase_index, round')
      .eq('tournament_id', tournamentId)
      .eq('status', 'pending');

    if (pendingMatches && pendingMatches.length > 0) {
      for (const m of pendingMatches) {
        const pIndex = m.phase_index ?? 0;
        const phase = data.phases[pIndex] || data.phases[0];
        const mMode = phase?.roundGameModes?.[m.round] || phase?.gameMode || data.gameMode;
        const mLegs = phase?.roundLegsToWin?.[m.round] || phase?.legsToWin || data.legsToWin;

        await supabase
          .from('matches')
          .update({
            game_mode: mMode,
            legs_to_win: mLegs,
            updated_at: now,
          })
          .eq('id', m.id);
      }
    }
  }

  revalidateTournament(tournamentId, true);
  return { success: true };
}

