'use server';

import { revalidatePath } from 'next/cache';
import { redirect, RedirectType } from 'next/navigation';
import { cookies } from 'next/headers';
import { resolveTeamDisplayName } from '@/domain/match/doubles-rotation';
import type { MatchUpdate } from '@/types/rows';
import { planPairSoloPlayers, planRandomlyPairSoloPlayers } from '@/domain/tournament/roster';
import { tournamentAuthCookie } from '@/app/match/actions';
import {
  createTournamentAuthToken,
  isValidTournamentPassword,
} from '@/domain/tournament/password';
import {
  ALL_TIEBREAK_RESOLUTIONS,
  type GroupTieBreakResolution,
} from '@/domain/tournament/group-advancement';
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
  reassignMatchReferee,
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
  advanceTournamentPhaseManually,
  startTournamentWithEngine,
  assignIdleBoardsToQueuedMatches,
  type GenerateBracketOptions,
} from '@/infrastructure/supabase/tournament-engine';
import { validateTournamentSettings, type TournamentSettingsInput } from '@/domain/tournament/settings';
import { getStartingScore } from '@/domain/tournament/bracket-utils';
import { isCricketMode } from '@/domain/match/cricket-engine';
import type { BoardDispatchMode } from '@/domain/tournament/board-allocation';
import { generateTournamentSlug } from '@/lib/slug';
import { createDefaultTournamentPhases, serializeTournamentPhases, validateTournamentPhases, type TournamentPhase, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';
import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUserAccess } from '@/infrastructure/supabase/auth-guard';
import { createSubscriptionRepository } from '@/infrastructure/supabase/subscription-repository';
import {
  evaluateTournamentSettingsEntitlements,
  canAccessFeature,
} from '@/domain/entitlements/evaluator';
import type { Database } from '@/types/database';
import type { PlayerRow } from '@/types/rows';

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
  const askDartsAtDoubleRaw = formData.get('ask_darts_at_double');
  const askDartsAtDouble =
    askDartsAtDoubleRaw === 'true' || askDartsAtDoubleRaw === 'on';
  const teamFormat = text('team_format');
  const doublesRegistrationMode = text('doubles_registration_mode');
  const doublesRotationMode = text('doubles_rotation_mode');
  const isDraftRaw = formData.get('is_draft');
  const isDraft = isDraftRaw === 'true' || isDraftRaw === 'on';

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
    askDartsAtDouble,
    teamFormat,
    doublesRegistrationMode,
    doublesRotationMode,
    clubId: text('club_id'),
    isDraft,
    leagueSeasonId: text('league_season_id'),
    roundNumber: text('round_number'),
  };
}

/** Rejects a club the organizer does not own so a tournament can't be attached to someone else's club. */
async function ownedClubError(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  clubId: string | null | undefined
): Promise<string | null> {
  if (!clubId) return null;
  const { data } = await supabase.from('clubs').select('id').eq('id', clubId).eq('owner_id', userId).maybeSingle();
  return data ? null : 'Selected club was not found.';
}

/** Resolves the signed-in organizer and the dependencies bound to their session. */
async function organizerContext() {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);
  if (!access.user || !access.isApprovedOrganizer) {
    return { supabase, user: null, isApproved: false, deps: createTournamentDeps(supabase) };
  }
  return { supabase, user: access.user, isApproved: true, deps: createTournamentDeps(supabase) };
}

function revalidateTournament(
  tournamentId: string,
  options?: { slug?: string | null } | boolean,
  slug?: string | null
) {
  revalidatePath(`/tournaments/${tournamentId}`);
  revalidatePath(`/tv/${tournamentId}`);
  revalidatePath('/join');
  revalidatePath('/scorer');
  const resolvedSlug = typeof options === 'object' && options?.slug ? options.slug : slug;
  if (resolvedSlug) {
    revalidatePath(`/join/${resolvedSlug}`);
    revalidatePath(`/tournaments/${resolvedSlug}`);
  }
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
  requiresFee?: boolean;
  entryFeeAmount?: string | null;
}

export async function addTournamentDivisionAction(
  parentTournamentId: string,
  input: AddTournamentDivisionInput
): Promise<{ error?: string; success?: boolean; divisionId?: string }> {
  const { user, deps, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const access = await getAuthenticatedUserAccess(supabase);
  const subRepo = createSubscriptionRepository(supabase);
  const subscription = await subRepo.getSubscription(user.id);
  const featureCheck = canAccessFeature(subscription, access.profile?.role, 'multi_division');
  if (!featureCheck.allowed) {
    return { error: 'FEATURE_LOCKED' };
  }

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
    requiresFee: input.requiresFee !== undefined ? input.requiresFee : (parent.requires_fee ?? true),
    entryFeeAmount: input.entryFeeAmount !== undefined ? input.entryFeeAmount : (parent.entry_fee_amount ?? null),
    maxTurnsPerLeg: parent.max_turns_per_leg ?? null,
    whoStartsResolver: parent.who_starts_resolver ?? false,
    askDartsAtDouble: parent.ask_darts_at_double ?? false,
    teamFormat: (parent.team_format as 'singles' | 'doubles') ?? 'singles',
    doublesRegistrationMode:
      (parent.doubles_registration_mode as 'pairs_only' | 'open_individuals') ?? 'pairs_only',
    doublesRotationMode:
      (parent.doubles_rotation_mode as 'leg_reset' | 'continuous') ?? 'leg_reset',
    clubId: parent.club_id ?? null,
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

  revalidatePath(`/dashboard/tournaments/${rootTournamentId}`);
  revalidatePath(`/dashboard/tournaments/${parentTournamentId}`);
  revalidatePath(`/dashboard/tournaments/${created.value.id}`);

  return { success: true, divisionId: created.value.id };
}

export async function createTournamentAction(formData: FormData): Promise<CreateTournamentResult> {
  const { user, deps, supabase } = await organizerContext();
  if (!user) return { error: 'You must be an approved organizer to create a tournament.' };

  const divisionsJson = formData.get('divisions') as string | null;
  const enableLuckyLoserRaw = formData.get('enable_lucky_loser');
  const enableLuckyLoser = enableLuckyLoserRaw === 'true' || enableLuckyLoserRaw === 'on';

  const settings = settingsFromForm(formData);
  if ((divisionsJson || enableLuckyLoser) && !settings.divisionName) {
    settings.divisionName = 'Open';
  }

  const validated = validateTournamentSettings(settings);
  if (!validated.ok) return { error: validated.error.message };

  const access = await getAuthenticatedUserAccess(supabase);
  const subRepo = createSubscriptionRepository(supabase);
  const subscription = await subRepo.getSubscription(user.id);

  const entitlementRes = evaluateTournamentSettingsEntitlements(
    subscription,
    access.profile?.role,
    {
      parentTournamentId: settings.parentTournamentId || (divisionsJson || enableLuckyLoser ? 'has_divisions' : null),
      registrationFieldsCount: validated.value.registrationFields.length,
      hasGroupReferees: validated.value.hasGroupReferees,
      requiresFee: validated.value.requiresFee,
    }
  );

  if (!entitlementRes.allowed) {
    return { error: entitlementRes.rejection?.code || 'FEATURE_LOCKED' };
  }

  const clubError = await ownedClubError(supabase, user.id, validated.value.clubId);
  if (clubError) return { error: clubError };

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

    const luckyLoserRequiresFeeRaw = formData.get('lucky_loser_requires_fee');
    const luckyLoserRequiresFee = luckyLoserRequiresFeeRaw === 'true' || luckyLoserRequiresFeeRaw === 'on';
    const luckyLoserEntryFeeAmount = luckyLoserRequiresFee
      ? (formData.get('lucky_loser_entry_fee_amount') as string | null)?.trim() || null
      : null;

    await addTournamentDivisionAction(rootTournamentId, {
      divisionName: 'Lucky Loser',
      gameMode: '301',
      bracketType: 'single_elimination',
      legsToWin: Math.max(1, validated.value.legsToWin),
      maxPlayers: validated.value.maxPlayers,
      assignedBoards: luckyLoserBoards,
      isConsolation: true,
      requiresFee: luckyLoserRequiresFee,
      entryFeeAmount: luckyLoserEntryFeeAmount,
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
  redirect(`/dashboard/tournaments/${result.value.id}`, RedirectType.replace);
}

export async function updateTournamentAction(
  tournamentId: string,
  formData: FormData
): Promise<CreateTournamentResult> {
  const { user, deps, supabase } = await organizerContext();
  if (!user) return { error: 'You must be logged in as an organizer to update a tournament.' };

  const divisionsJson = formData.get('divisions') as string | null;
  const enableLuckyLoserRaw = formData.get('enable_lucky_loser');
  const enableLuckyLoser = enableLuckyLoserRaw === 'true' || enableLuckyLoserRaw === 'on';

  const settings = settingsFromForm(formData);
  const validated = validateTournamentSettings(settings);
  if (!validated.ok) return { error: validated.error.message };

  const access = await getAuthenticatedUserAccess(supabase);
  const subRepo = createSubscriptionRepository(supabase);
  const subscription = await subRepo.getSubscription(user.id);

  const entitlementRes = evaluateTournamentSettingsEntitlements(
    subscription,
    access.profile?.role,
    {
      parentTournamentId: settings.parentTournamentId || (divisionsJson || enableLuckyLoser ? 'has_divisions' : null),
      registrationFieldsCount: validated.value.registrationFields.length,
      hasGroupReferees: validated.value.hasGroupReferees,
      requiresFee: validated.value.requiresFee,
    }
  );

  if (!entitlementRes.allowed) {
    return { error: entitlementRes.rejection?.code || 'FEATURE_LOCKED' };
  }

  const clubError = await ownedClubError(supabase, user.id, validated.value.clubId);
  if (clubError) return { error: clubError };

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

      const luckyLoserRequiresFeeRaw = formData.get('lucky_loser_requires_fee');
      const luckyLoserRequiresFee = luckyLoserRequiresFeeRaw !== null
        ? (luckyLoserRequiresFeeRaw === 'true' || luckyLoserRequiresFeeRaw === 'on')
        : undefined;
      const luckyLoserEntryFeeAmount = luckyLoserRequiresFee
        ? (formData.get('lucky_loser_entry_fee_amount') as string | null)?.trim() || null
        : null;

      if (!existingConsolation) {
        await addTournamentDivisionAction(rootTournamentId, {
          divisionName: 'Lucky Loser',
          gameMode: '301',
          bracketType: 'single_elimination',
          legsToWin: Math.max(1, validated.value.legsToWin),
          maxPlayers: validated.value.maxPlayers,
          assignedBoards: luckyLoserBoards,
          isConsolation: true,
          requiresFee: Boolean(luckyLoserRequiresFee),
          entryFeeAmount: luckyLoserEntryFeeAmount,
        });
      } else {
        await supabase
          .from('tournaments')
          .update({
            assigned_boards: luckyLoserBoards,
            ...(luckyLoserRequiresFee !== undefined ? { requires_fee: luckyLoserRequiresFee, entry_fee_amount: luckyLoserEntryFeeAmount } : {}),
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingConsolation.id);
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

  await supabase
    .from('tournaments')
    .update({ club_id: validated.value.clubId ?? null })
    .or(`id.eq.${rootTournamentId},parent_tournament_id.eq.${rootTournamentId}`);

  // Propagate updated mode and legs to any unplayed matches in this tournament
  const { data: unplayedMatches } = await supabase
    .from('matches')
    .select('id')
    .eq('tournament_id', tournamentId)
    .in('status', ['pending', 'calling', 'in_progress']);

  if (unplayedMatches && unplayedMatches.length > 0) {
    const matchIds = unplayedMatches.map((m) => m.id);
    const { data: existingThrows } = await supabase
      .from('throws')
      .select('match_id')
      .in('match_id', matchIds)
      .limit(1000);

    const matchesWithThrows = new Set((existingThrows || []).map((t) => t.match_id));
    const isCricket = isCricketMode(validated.value.gameMode);
    const startScore = isCricket ? 0 : getStartingScore(validated.value.gameMode);

    for (const m of unplayedMatches) {
      if (matchesWithThrows.has(m.id)) continue;
      await supabase
        .from('matches')
        .update({
          game_mode: validated.value.gameMode,
          legs_to_win: validated.value.legsToWin,
          player1_score: startScore,
          player2_score: startScore,
          updated_at: new Date().toISOString(),
        })
        .eq('id', m.id);
    }
  }

  revalidateTournament(tournamentId, true);
  redirect(`/dashboard/tournaments/${tournamentId}`, RedirectType.replace);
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

export async function advanceTournamentPhaseAction(
  tournamentId: string,
  qualifierPlayerIds?: string[]
) {
  const { supabase, user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };
  const tournament = await deps.tournaments.findOwned(tournamentId, user.id);
  if (!tournament) return { error: UNAUTHORIZED };

  const result = await advanceTournamentPhaseManually(supabase, tournamentId, {
    qualifierPlayerIds,
  });
  if (result.error) return { error: result.error };

  const { data: tRow } = await supabase
    .from('tournaments')
    .select('public_slug')
    .eq('id', tournamentId)
    .maybeSingle();

  revalidateTournament(tournamentId, { slug: tRow?.public_slug });
  if (tRow?.public_slug) {
    revalidatePath(`/join/${tRow.public_slug}`);
  }
  return { success: true };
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
  if (tournament.status === 'completed') {
    return { error: 'Tournament is already completed.', code: 'substituteErrorTournamentCompleted' };
  }

  const trimmed = newNickname.trim();
  if (trimmed.length < 2 || trimmed.length > 32) {
    return { error: 'Nickname must be between 2 and 32 characters.', code: 'substituteErrorNicknameLength' };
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
    return { error: 'Player not found in active roster.', code: 'substituteErrorPlayerNotFound' };
  }

  // Check if old player has already thrown any darts in this tournament
  const { data: throwsRecord } = await supabase
    .from('throws')
    .select('id, matches!inner(tournament_id)')
    .eq('player_id', oldPlayerId)
    .eq('matches.tournament_id', tournamentId)
    .limit(1);

  if (throwsRecord && throwsRecord.length > 0) {
    return {
      error: 'Cannot substitute player: Player has already thrown darts in this tournament.',
      code: 'substituteErrorDartsThrown',
    };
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
    return {
      error: 'Cannot substitute player: Player was part of a finished match.',
      code: 'substituteErrorFinishedMatch',
    };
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
    return {
      error: `Nickname "${trimmed}" is already taken.`,
      code: 'substituteErrorNicknameTaken',
    };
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
  return { success: true, newPlayerId: newPlayer.id, newPlayer };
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

export async function reassignMatchRefereeAction(
  tournamentId: string,
  matchId: string,
  targetRefereeId: string | null
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await reassignMatchReferee(deps, user.id, tournamentId, matchId, targetRefereeId);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function addPlayerAction(
  tournamentId: string,
  nickname: string,
  extra?: {
    teamName?: string;
    teamPlayer1Name?: string;
    teamPlayer2Name?: string;
    isUnpaired?: boolean;
  }
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const effectiveNickname =
    extra?.teamPlayer1Name && extra?.teamPlayer2Name && !extra.isUnpaired
      ? resolveTeamDisplayName(extra.teamName, extra.teamPlayer1Name, extra.teamPlayer2Name)
      : extra?.isUnpaired && extra?.teamPlayer1Name
      ? extra.teamPlayer1Name.trim()
      : nickname;

  const result = await addPlayer(deps, user.id, tournamentId, effectiveNickname, extra);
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
    teamName?: string | null;
    teamPlayer1Name?: string | null;
    teamPlayer2Name?: string | null;
    isUnpaired?: boolean | null;
  }
) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  let effectiveNickname = data.nickname;
  if (data.teamPlayer1Name && data.teamPlayer2Name && !data.isUnpaired) {
    effectiveNickname = resolveTeamDisplayName(data.teamName, data.teamPlayer1Name, data.teamPlayer2Name);
  } else if (data.isUnpaired && data.teamPlayer1Name) {
    effectiveNickname = data.teamPlayer1Name.trim();
  }

  const result = await updatePlayerDetails(deps, user.id, tournamentId, playerId, {
    ...data,
    ...(effectiveNickname ? { nickname: effectiveNickname } : {}),
  });
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(tournamentId);
  return { success: true };
}

export async function pairSoloPlayersAction(
  tournamentId: string,
  soloPlayer1Id: string,
  soloPlayer2Id: string,
  customTeamName?: string
) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const { data: players, error } = await supabase
    .from('players')
    .select('id, nickname, seed_number, tournament_id, team_name, team_player1_name, team_player2_name, team_player1_user_id, team_player2_user_id, is_unpaired, user_id, check_in_status, checked_in, fee_paid')
    .in('id', [soloPlayer1Id, soloPlayer2Id])
    .eq('tournament_id', tournamentId)
    .is('deleted_at', null);

  if (error || !players || players.length !== 2) {
    return { error: 'Could not find both players to pair.' };
  }

  const solo1 = players.find((p) => p.id === soloPlayer1Id)!;
  const solo2 = players.find((p) => p.id === soloPlayer2Id)!;

  const plan = planPairSoloPlayers(solo1, solo2, customTeamName);
  if (!plan.ok) return { error: plan.error.message };

  const { data: updatedRow, error: updateError } = await supabase
    .from('players')
    .update({
      nickname: plan.value.mergedRow.nickname,
      team_name: plan.value.mergedRow.team_name,
      team_player1_name: plan.value.mergedRow.team_player1_name,
      team_player2_name: plan.value.mergedRow.team_player2_name,
      team_player1_user_id: plan.value.mergedRow.team_player1_user_id,
      team_player2_user_id: plan.value.mergedRow.team_player2_user_id,
      is_unpaired: false,
    })
    .eq('id', solo1.id)
    .select('*')
    .single();

  if (updateError) return { error: updateError.message };

  const { error: deleteError } = await supabase
    .from('players')
    .delete()
    .eq('id', solo2.id);

  if (deleteError) {
    await supabase
      .from('players')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', solo2.id);
  }

  revalidateTournament(tournamentId);
  return { success: true, updatedPlayer: updatedRow, removedPlayerId: solo2.id };
}

export async function blindDrawSoloPlayersAction(tournamentId: string) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const { data: tournament } = await supabase
    .from('tournaments')
    .select('id, max_players, team_format, doubles_registration_mode')
    .eq('id', tournamentId)
    .single();

  const { data: allPlayers, error } = await supabase
    .from('players')
    .select('id, nickname, seed_number, tournament_id, team_name, team_player1_name, team_player2_name, team_player1_user_id, team_player2_user_id, is_unpaired, check_in_status, checked_in, fee_paid, user_id')
    .eq('tournament_id', tournamentId)
    .is('deleted_at', null);

  if (error || !allPlayers) {
    return { error: 'Failed to load players for blind draw.' };
  }

  const isPairsOnly = tournament?.doubles_registration_mode === 'pairs_only';
  const completeTeams = allPlayers.filter((p) => !p.is_unpaired);
  const maxTeams = tournament?.max_players || 16;
  const missingTeams = isPairsOnly ? Math.max(0, maxTeams - completeTeams.length) : undefined;

  if (isPairsOnly && missingTeams === 0) {
    return {
      error: 'The teams limit has already been reached by full teams. Solo players can only be drawn when teams are missing.',
    };
  }

  const unpaired = allPlayers.filter((p) => p.is_unpaired);
  if (unpaired.length < 2) {
    return { error: 'At least 2 unpaired solo players are required for blind draw.' };
  }

  // Prioritize checked-in solo players
  const checkedInSolo = unpaired.filter(
    (p) => p.check_in_status === 'confirmed' || (p.checked_in && p.check_in_status !== 'absent')
  );
  const poolToDraw = checkedInSolo.length >= 2 ? checkedInSolo : unpaired;

  const { pairsToMerge } = planRandomlyPairSoloPlayers(poolToDraw, Math.random, missingTeams);

  if (pairsToMerge.length === 0) {
    return { error: 'No pairs could be formed.' };
  }

  const updatedRows: PlayerRow[] = [];
  const removedIds: string[] = [];

  for (const { targetPlayer, partnerPlayer, nickname } of pairsToMerge) {
    const p1Name = targetPlayer.team_player1_name || targetPlayer.nickname;
    const p2Name = partnerPlayer.team_player1_name || partnerPlayer.nickname;

    const { data: updated, error: updErr } = await supabase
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
      .eq('id', targetPlayer.id)
      .select('*')
      .single();

    if (!updErr && updated) {
      updatedRows.push(updated);
    }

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
    removedIds.push(partnerPlayer.id);
  }

  revalidateTournament(tournamentId);
  return { success: true, pairedCount: pairsToMerge.length, updatedPlayers: updatedRows, removedPlayerIds: removedIds };
}

export async function unpairPlayersAction(tournamentId: string, pairPlayerId: string) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const { data: pair, error } = await supabase
    .from('players')
    .select('*')
    .eq('id', pairPlayerId)
    .eq('tournament_id', tournamentId)
    .is('deleted_at', null)
    .single();

  if (error || !pair) return { error: 'Pair not found.' };

  const p1Name = pair.team_player1_name || pair.nickname;
  const p2Name = pair.team_player2_name || `${p1Name} (Partner)`;

  const { data: updatedP1, error: updErr } = await supabase
    .from('players')
    .update({
      nickname: p1Name,
      team_name: null,
      team_player1_name: p1Name,
      team_player2_name: null,
      team_player2_user_id: null,
      is_unpaired: true,
    })
    .eq('id', pair.id)
    .select('*')
    .single();

  if (updErr) return { error: updErr.message };

  const { data: insertedP2, error: insErr } = await supabase
    .from('players')
    .insert({
      tournament_id: tournamentId,
      nickname: p2Name,
      team_name: null,
      team_player1_name: p2Name,
      team_player1_user_id: pair.team_player2_user_id,
      is_unpaired: true,
      check_in_status: pair.check_in_status,
      checked_in: pair.checked_in,
      fee_paid: pair.fee_paid,
      seed_number: null,
    })
    .select('*')
    .single();

  if (insErr) return { error: insErr.message };

  revalidateTournament(tournamentId);
  return { success: true, updatedPlayer: updatedP1, newPlayer: insertedP2 };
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

  return { success: true };
}

export async function restoreTournamentAction(tournamentId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await restoreTournament(deps, user.id, tournamentId);
  if (!result.ok) return { error: result.error.message };

  return { success: true };
}

export async function permanentDeleteTournamentAction(tournamentId: string) {
  const { user, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const result = await permanentDeleteTournament(deps, user.id, tournamentId);
  if (!result.ok) return { error: result.error.message };

  return { success: true };
}

export async function cloneTournamentAction(
  sourceTournamentId: string,
  options?: string | { name?: string; startsAt?: string | null; checkInDeadline?: string | null }
): Promise<CreateTournamentResult & { sourceTournamentName?: string }> {
  const { user, deps } = await organizerContext();
  if (!user) return { error: 'You must be logged in as an organizer to clone a tournament.' };

  const result = await cloneTournament(deps, user.id, sourceTournamentId, options);
  if (!result.ok) return { error: result.error.message };

  revalidateTournament(result.value.id, true);
  return {
    success: true,
    tournamentId: result.value.id,
    slug: result.value.slug,
    sourceTournamentName: result.value.sourceTournamentName,
  };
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

export async function updateBoardGroupAssignmentsAction(
  tournamentId: string,
  assignments: Record<number, number>
) {
  const { user, supabase } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };

  const clean: Record<string, number> = {};
  for (const [board, group] of Object.entries(assignments)) {
    const boardNumber = Number(board);
    if (Number.isInteger(boardNumber) && boardNumber > 0 && Number.isInteger(group) && group > 0) {
      clean[String(boardNumber)] = group;
    }
  }

  const { error } = await supabase
    .from('tournaments')
    .update({ board_group_assignments: clean, updated_at: new Date().toISOString() })
    .eq('id', tournamentId)
    .eq('organizer_id', user.id);
  if (error) return { error: error.message };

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

export async function replaceBoardMatchAction(
  tournamentId: string,
  boardId: string,
  currentMatchId: string,
  replacementMatchId: string
) {
  const { user, supabase, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };
  if (!(await deps.tournaments.findOwned(tournamentId, user.id))) return { error: UNAUTHORIZED };

  if (currentMatchId === replacementMatchId) {
    return { error: 'Cannot replace match with itself.' };
  }

  const resetResult = await resetMatchResult(supabase, tournamentId, currentMatchId);
  if (resetResult.error) return { error: resetResult.error };

  const now = new Date().toISOString();
  const { error: matchError } = await supabase
    .from('matches')
    .update({ board_id: boardId, status: 'calling', updated_at: now })
    .eq('id', replacementMatchId)
    .eq('tournament_id', tournamentId);
  if (matchError) return { error: matchError.message };

  const { error: boardError } = await supabase
    .from('boards')
    .update({ current_match_id: replacementMatchId, status: 'calling', updated_at: now })
    .eq('id', boardId)
    .eq('tournament_id', tournamentId);
  if (boardError) return { error: boardError.message };

  revalidateTournament(tournamentId);
  revalidatePath(`/match/${currentMatchId}`);
  revalidatePath(`/match/${replacementMatchId}`);
  revalidatePath(`/tournaments/${tournamentId}`);
  return { success: true };
}

export async function updateTournamentVisibilityAction(
  tournamentId: string,
  isPrivate: boolean
): Promise<{ success: boolean; isPrivate?: boolean; error?: string }> {
  const { user, supabase } = await organizerContext();
  if (!user) return { success: false, error: UNAUTHORIZED };

  const { data, error } = await supabase
    .from('tournaments')
    .update({ is_private: isPrivate })
    .eq('id', tournamentId)
    .eq('organizer_id', user.id)
    .select('id')
    .maybeSingle();

  if (error) return { success: false, error: error.message };
  if (!data) return { success: false, error: 'Unauthorized to modify tournament visibility.' };

  revalidateTournament(tournamentId, true);
  revalidatePath(`/dashboard/tournaments/${tournamentId}`);
  return { success: true, isPrivate };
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
  askDartsAtDouble?: boolean;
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
  const effectiveAskDartsAtDouble = data.askDartsAtDouble !== undefined ? data.askDartsAtDouble : (tournament.ask_darts_at_double ?? false);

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
      ask_darts_at_double: effectiveAskDartsAtDouble,
      updated_at: now,
    })
    .eq('id', tournamentId);

  if (updateErr) return { error: updateErr.message };

  if (data.resetActivePhaseMatches) {
    const startResult = await startTournamentWithEngine(supabase, tournamentId, user.id);
    if (startResult.error) return { error: startResult.error };
  } else {
    // Update non-completed matches with any new round legs/modes or phase legs/modes
    const { data: nonCompletedMatches } = await supabase
      .from('matches')
      .select('id, phase_index, round, status')
      .eq('tournament_id', tournamentId)
      .in('status', ['pending', 'calling', 'in_progress']);

    if (nonCompletedMatches && nonCompletedMatches.length > 0) {
      const matchIds = nonCompletedMatches.map((m) => m.id);
      const { data: existingThrows } = await supabase
        .from('throws')
        .select('match_id')
        .in('match_id', matchIds)
        .limit(1000);

      const matchesWithThrows = new Set((existingThrows || []).map((t) => t.match_id));

      for (const m of nonCompletedMatches) {
        if (matchesWithThrows.has(m.id)) continue;

        const pIndex = m.phase_index ?? 0;
        const phase = data.phases[pIndex] || data.phases[0];
        const mMode = phase?.roundGameModes?.[m.round] || phase?.gameMode || data.gameMode;
        const mLegs = phase?.roundLegsToWin?.[m.round] || phase?.legsToWin || data.legsToWin;
        const isCricket = isCricketMode(mMode);
        const startScore = isCricket ? 0 : getStartingScore(mMode);

        await supabase
          .from('matches')
          .update({
            game_mode: mMode,
            legs_to_win: mLegs,
            player1_score: startScore,
            player2_score: startScore,
            updated_at: now,
          })
          .eq('id', m.id);
      }
    }
  }

  revalidateTournament(tournamentId, true);
  return { success: true };
}

export async function allowGroupTieBreakerAction(
  tournamentId: string,
  groupNumber: number,
  player1Id: string,
  player2Id: string,
  allowedForms?: GroupTieBreakResolution[]
) {
  const { user, supabase, deps } = await organizerContext();
  if (!user) return { error: UNAUTHORIZED };
  if (!(await deps.tournaments.findOwned(tournamentId, user.id))) return { error: UNAUTHORIZED };

  const { data: tournament, error: tErr } = await supabase
    .from('tournaments')
    .select('id, game_mode')
    .eq('id', tournamentId)
    .single();

  if (tErr || !tournament) return { error: 'Tournament not found.' };

  const validForms: GroupTieBreakResolution[] =
    Array.isArray(allowedForms) && allowedForms.length > 0
      ? (allowedForms.filter((f) => ALL_TIEBREAK_RESOLUTIONS.includes(f)) as GroupTieBreakResolution[])
      : [...ALL_TIEBREAK_RESOLUTIONS];

  if (validForms.length === 0) {
    return { error: 'At least one resolution form must be selected.' };
  }

  const { data: matches, error: mErr } = await supabase
    .from('matches')
    .select('id, phase_index, round, match_order, status, group_number, player1_id, player2_id, is_tiebreaker, legs_to_win, selected_tiebreaker_form')
    .eq('tournament_id', tournamentId);

  if (mErr || !matches) return { error: 'Failed to load tournament matches.' };

  // Check if an existing tiebreaker match exists between these players in this group
  const existing = matches.find(
    (m) =>
      m.group_number === groupNumber &&
      (Boolean(m.is_tiebreaker) || m.legs_to_win === 1) &&
      ((m.player1_id === player1Id && m.player2_id === player2Id) ||
       (m.player1_id === player2Id && m.player2_id === player1Id)) &&
      m.status !== 'cancelled'
  );

  if (existing) {
    if (existing.status === 'completed' || existing.status === 'walkover') {
      return { error: 'Tie-breaker has already been resolved.' };
    }
    await supabase
      .from('matches')
      .update({
        tiebreaker_forms: validForms,
        selected_tiebreaker_form: validForms.length === 1 ? validForms[0] : existing.selected_tiebreaker_form,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id);

    revalidateTournament(tournamentId, true);
    return { success: true, matchId: existing.id };
  }

  const groupMatches = matches.filter((m) => m.group_number === groupNumber);
  const maxRound = Math.max(0, ...groupMatches.map((m) => m.round || 0));
  const maxOrder = Math.max(0, ...matches.map((m) => m.match_order || 0));
  const currentPhaseIndex = Math.max(0, ...matches.map((m) => m.phase_index || 0));

  const initialSelectedForm = validForms.length === 1 ? validForms[0] : null;
  const now = new Date().toISOString();

  const { data: newMatch, error: insertErr } = await supabase
    .from('matches')
    .insert({
      tournament_id: tournamentId,
      phase_index: currentPhaseIndex,
      group_number: groupNumber,
      round: maxRound + 1,
      match_order: maxOrder + 1,
      player1_id: player1Id,
      player2_id: player2Id,
      starter_player_id: player1Id,
      current_turn_player_id: player1Id,
      game_mode: tournament.game_mode || '501',
      legs_to_win: 1,
      status: 'pending',
      is_tiebreaker: true,
      tiebreaker_forms: validForms,
      selected_tiebreaker_form: initialSelectedForm,
      player1_legs_won: 0,
      player2_legs_won: 0,
      player1_score: 501,
      player2_score: 501,
      updated_at: now,
    })
    .select('id')
    .single();

  if (insertErr || !newMatch) {
    return { error: insertErr?.message || 'Failed to create tie-breaker match.' };
  }

  if (initialSelectedForm === 'golden_leg' || (initialSelectedForm as string) === 'single_leg') {
    await assignIdleBoardsToQueuedMatches(supabase, tournamentId);
  }
  revalidateTournament(tournamentId, true);
  return { success: true, matchId: newMatch.id };
}

export async function selectTieBreakerFormAction(
  tournamentId: string,
  matchId: string,
  form: GroupTieBreakResolution
) {
  if (!ALL_TIEBREAK_RESOLUTIONS.includes(form)) {
    return { error: 'Invalid tie-breaker form.' };
  }

  const supabase = createClient();
  const { data: match, error: mErr } = await supabase
    .from('matches')
    .select('id, tournament_id, status, is_tiebreaker, tiebreaker_forms, board_id')
    .eq('id', matchId)
    .single();

  if (mErr || !match) return { error: 'Match not found.' };
  if (match.status === 'completed' || match.status === 'walkover') {
    return { error: 'Match is already completed.' };
  }

  const allowedForms: string[] =
    Array.isArray(match.tiebreaker_forms) && match.tiebreaker_forms.length > 0
      ? match.tiebreaker_forms
      : [...ALL_TIEBREAK_RESOLUTIONS];

  if (!allowedForms.includes(form)) {
    return { error: 'Selected form is not allowed for this tie-breaker.' };
  }

  const isBoardForm = form === 'golden_leg' || (form as string) === 'single_leg';
  const matchUpdates: MatchUpdate = {
    selected_tiebreaker_form: form,
    updated_at: new Date().toISOString(),
  };

  if (!isBoardForm && match.board_id) {
    // Release the assigned board so it does not occupy a board for 9-dart shootout, bull-off, etc.
    await supabase.from('boards').update({ current_match_id: null, status: 'idle' }).eq('id', match.board_id);
    matchUpdates.board_id = null;
  }

  const { error: updateErr } = await supabase
    .from('matches')
    .update(matchUpdates)
    .eq('id', matchId);

  if (updateErr) return { error: updateErr.message };

  if (isBoardForm) {
    await assignIdleBoardsToQueuedMatches(supabase, tournamentId);
  }

  revalidateTournament(tournamentId, true);
  return { success: true };
}

export async function resolveTieBreakerResultAction(
  tournamentId: string,
  matchId: string,
  winnerId: string,
  details?: {
    form?: GroupTieBreakResolution;
    p1Score?: number;
    p2Score?: number;
  }
) {
  const supabase = createClient();
  const { data: match, error: mErr } = await supabase
    .from('matches')
    .select('*')
    .eq('id', matchId)
    .single();

  if (mErr || !match) return { error: 'Match not found.' };
  if (match.status === 'completed' || match.status === 'walkover') {
    return { error: 'Match is already completed.' };
  }

  if (winnerId !== match.player1_id && winnerId !== match.player2_id) {
    return { error: 'Winner must be one of the match participants.' };
  }

  const form = details?.form || (match.selected_tiebreaker_form as GroupTieBreakResolution) || 'golden_leg';
  const now = new Date().toISOString();
  const p1LegsWon = winnerId === match.player1_id ? 1 : 0;
  const p2LegsWon = winnerId === match.player2_id ? 1 : 0;

  const res = await completeMatchAndAdvance(supabase, tournamentId, matchId, winnerId, {
    status: 'completed',
    player1LegsWon: p1LegsWon,
    player2LegsWon: p2LegsWon,
  });

  if (res.error) return { error: res.error };

  await supabase
    .from('matches')
    .update({
      selected_tiebreaker_form: form,
      player1_score: details?.p1Score ?? match.player1_score,
      player2_score: details?.p2Score ?? match.player2_score,
      updated_at: now,
    })
    .eq('id', matchId);

  revalidateTournament(tournamentId, true);
  return { success: true };
}

