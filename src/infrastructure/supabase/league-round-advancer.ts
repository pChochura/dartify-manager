import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type { ProposedRound } from '@/domain/league/types';
import { createTournamentDeps } from '@/infrastructure/supabase/tournament-repositories';
import { createTournament } from '@/application/tournament/tournament-use-cases';

type Db = SupabaseClient<Database>;

export async function advanceLeagueRoundAfterCompletion(
  supabase: Db,
  tournamentId: string
): Promise<void> {
  try {
    // 1. Fetch current tournament details
    const { data: tourn } = await supabase
      .from('tournaments')
      .select('id, organizer_id, league_season_id, round_number, is_private, club_id')
      .eq('id', tournamentId)
      .maybeSingle();

    if (!tourn || !tourn.league_season_id || !tourn.round_number || !tourn.organizer_id) {
      return;
    }

    const seasonId = tourn.league_season_id;
    const currentRoundNum = tourn.round_number;
    const organizerId = tourn.organizer_id;

    // 2. Fetch league season info
    const { data: season } = await supabase
      .from('league_seasons')
      .select('id, total_rounds, proposed_rounds, league_id')
      .eq('id', seasonId)
      .maybeSingle();

    if (!season) return;

    const totalRounds = season.total_rounds || 10;
    const proposedRounds = Array.isArray(season.proposed_rounds)
      ? (season.proposed_rounds as unknown as ProposedRound[])
      : [];

    if (currentRoundNum < totalRounds) {
      const nextRoundNum = currentRoundNum + 1;

      // 3. Check if tournament for next round already exists
      const { data: existingNext } = await supabase
        .from('tournaments')
        .select('id')
        .eq('league_season_id', seasonId)
        .eq('round_number', nextRoundNum)
        .is('deleted_at', null)
        .maybeSingle();

      if (!existingNext) {
        // Fetch league name (must not be soft-deleted)
        const { data: league } = await supabase
          .from('leagues')
          .select('name, is_private, club_id')
          .eq('id', season.league_id)
          .is('deleted_at', null)
          .maybeSingle();

        if (!league) return;

        const leagueName = league.name || 'League';
        const proposed = proposedRounds.find((r) => r.roundNumber === nextRoundNum);
        const nextRoundName = proposed?.name || `${leagueName} - Round ${nextRoundNum}`;

        let nextStartsAt: string | null = null;
        if (proposed?.date) {
          const timeStr = proposed.time || '19:00';
          const cleanTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
          nextStartsAt = `${proposed.date}T${cleanTime}`;
        }

        const deps = createTournamentDeps(supabase);
        await createTournament(deps, organizerId, {
          name: nextRoundName,
          gameMode: '501',
          boardsCount: 4,
          maxPlayers: 32,
          legsToWin: 3,
          isPrivate: league?.is_private ?? tourn.is_private ?? false,
          clubId: league?.club_id ?? tourn.club_id ?? null,
          startsAt: nextStartsAt,
          leagueSeasonId: seasonId,
          roundNumber: nextRoundNum,
          isDraft: false,
        });
      }
    } else {
      // 4. If current round is the final round, check if all rounds are completed
      const { data: allTourns } = await supabase
        .from('tournaments')
        .select('id, status')
        .eq('league_season_id', seasonId)
        .is('deleted_at', null);

      const allFinished = (allTourns || []).every(
        (t) => t.status === 'completed' || t.id === tournamentId
      );

      if (allFinished) {
        await supabase
          .from('league_seasons')
          .update({ status: 'completed', updated_at: new Date().toISOString() })
          .eq('id', seasonId);
      }
    }
  } catch (err) {
    console.error('Error in advanceLeagueRoundAfterCompletion:', err);
  }
}
