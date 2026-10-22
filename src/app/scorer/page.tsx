import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { resolveStationBinding, validateBoardNumber } from '@/domain/board/station';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import {
  loadStationByBoardNumber,
  loadScorerHubContext,
  listActiveVenues,
  loadVenueProfile,
} from '@/infrastructure/supabase/read-models/scorer-views';
import { BoardPanelClient } from '@/features/board-station/BoardPanelClient';
import { VenueStationWaitingScreen } from '@/features/board-station/VenueStationWaitingScreen';
import { StationConnectScreen } from '@/features/board-station/StationConnectScreen';
import { StationVenueSync } from '@/features/board-station/StationVenueSync';
import { STATION_VENUE_KEY } from '@/lib/browser/station-storage';
import { ScorerHubClient } from './ScorerHubClient';

interface ScorerPageProps {
  searchParams?: {
    board?: string;
    venue?: string;
    tournament?: string;
    slug?: string;
  };
}

export default async function ScorerPage({ searchParams }: ScorerPageProps) {
  const supabase = createClient();
  const boardNumber = validateBoardNumber(searchParams?.board);

  // Retrieve current user and profile for organizer venue detection
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const userVenue = user ? await loadVenueProfile(supabase, user.id) : null;

  // Retrieve station device cookie if previously bound
  const cookieStore = cookies();
  const savedVenueId = cookieStore.get(STATION_VENUE_KEY)?.value || null;

  // Mode A: Physical Venue Board Station / Kiosk (e.g. /scorer?board=2)
  if (boardNumber !== null) {
    // Resolve binding context in strict precedence order with zero global guessing
    const binding = resolveStationBinding({
      queryTournament: searchParams?.tournament,
      querySlug: searchParams?.slug,
      queryVenue: searchParams?.venue,
      cookieVenue: savedVenueId,
      userVenueId: userVenue?.id,
    });

    const stationResult = await loadStationByBoardNumber(supabase, boardNumber, {
      tournamentId: binding.tournamentId ?? undefined,
      venueId: binding.venueId ?? undefined,
      slug: binding.slug ?? undefined,
    });

    // 1. Board station online and active match or waiting in an active tournament
    if (
      stationResult.tournament &&
      stationResult.boardView &&
      stationResult.boardView.status === 'ok'
    ) {
      const tournament = stationResult.tournament;
      const isOrganizer = Boolean(user && user.id === tournament.organizer_id);

      const expectedToken = createTournamentAuthToken(tournament.id, tournament.password);
      const tournAuthCookie = cookieStore.get(`dartify_tourn_auth_${tournament.id}`)?.value;
      const isInitiallyAuthorized =
        !tournament.password || isOrganizer || (Boolean(tournAuthCookie) && tournAuthCookie === expectedToken);

      const sanitizedBoard = {
        ...stationResult.boardView.board,
        pin: null,
        pin_session_token: null,
      };

      return (
        <>
          <StationVenueSync venueId={searchParams?.venue || stationResult.organizerId} />
          <BoardPanelClient
            initialBoard={sanitizedBoard}
            tournament={tournament}
            initialMatch={stationResult.boardView.match}
            initialPlayer1={stationResult.boardView.player1}
            initialPlayer2={stationResult.boardView.player2}
            initialReferee={stationResult.boardView.referee}
            initialThrows={stationResult.boardView.throws}
            tournamentMatches={stationResult.boardView.tournamentMatches}
            tournamentPlayers={stationResult.boardView.tournamentPlayers}
            tournamentBoards={stationResult.boardView.tournamentBoards}
            isInitiallyAuthorized={isInitiallyAuthorized}
            isOrganizer={isOrganizer}
          />
        </>
      );
    }

    // 2. Venue is known (via query, device cookie, or organizer), but tournament is idle or board unassigned
    if (stationResult.organizerId) {
      return (
        <>
          <StationVenueSync venueId={searchParams?.venue} />
          <VenueStationWaitingScreen
            boardNumber={boardNumber}
            venueName={stationResult.venueName}
            organizerId={stationResult.organizerId}
          />
        </>
      );
    }

    // 3. ZERO GUESSING: No tournament or venue specified or remembered.
    // Display StationConnectScreen so the user links to their venue or tournament.
    const activeVenues = await listActiveVenues(supabase);

    return (
      <StationConnectScreen
        boardNumber={boardNumber}
        activeVenues={activeVenues}
        userVenue={userVenue}
      />
    );
  }

  // Modes B & C: Personal Referee BYOD & General Visitor Hub
  const t = await getTranslations('ScorerHub');
  const hubContext = await loadScorerHubContext(supabase, user?.id);

  const savedVenue = savedVenueId ? await loadVenueProfile(supabase, savedVenueId) : userVenue;

  const activeVenues = await listActiveVenues(supabase);

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader context={t('pageTitle')} />

      <PageContainer>
        <PageHeading
          title={t('pageTitle')}
          description={t('pageSubtitle')}
        />

        <ScorerHubClient
          refereeMatches={hubContext.refereeMatches}
          organizerTournament={hubContext.organizerTournament}
          isOrganizer={hubContext.isOrganizer}
          savedVenue={savedVenue}
          activeVenues={activeVenues}
        />
      </PageContainer>
    </AppFrame>
  );
}
