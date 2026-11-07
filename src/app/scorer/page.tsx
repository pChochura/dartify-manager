export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { createClient } from '@/lib/supabase/server';
import { cookies, headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeader } from '@/components/AppLayout';
import { cleanStationPairingCode, resolveStationBinding, validateBoardNumber } from '@/domain/board/station';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import { tournamentAuthCookie } from '@/app/match/actions';
import {
  findNearbyWifiTournaments,
  loadStationByBoardNumber,
  loadScorerHubContext,
  loadOrganizerTournamentsForPairing,
  listActiveVenues,
  loadVenueProfile,
} from '@/infrastructure/supabase/read-models/scorer-views';
import { BoardPanelClient } from '@/features/board-station/BoardPanelClient';
import { VenueStationWaitingScreen } from '@/features/board-station/VenueStationWaitingScreen';
import { StationConnectScreen } from '@/features/board-station/StationConnectScreen';
import { StationPairClient } from '@/features/board-station/StationPairClient';
import { StationVenueSync } from '@/features/board-station/StationVenueSync';
import {
  STATION_BOARD_KEY,
  STATION_STICKY_KEY,
  STATION_TOURNAMENT_KEY,
  STATION_VENUE_KEY,
} from '@/lib/browser/station-storage';
import { ScorerHubClient } from './ScorerHubClient';

interface ScorerPageProps {
  searchParams?: {
    board?: string;
    b?: string;
    venue?: string;
    v?: string;
    tournament?: string;
    t?: string;
    slug?: string;
    s?: string;
    key?: string;
    pair?: string;
    code?: string;
  };
}

export default async function ScorerPage({ searchParams }: ScorerPageProps) {
  const supabase = createClient();
  const cookieStore = cookies();

  // Mode P: Station Pairing via QR code scan on organizer phone (e.g. /scorer?pair=4X8K)
  const queryPairCode = searchParams?.pair || searchParams?.code;
  if (queryPairCode) {
    const t = await getTranslations('ScorerHub');
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const cleanCode = cleanStationPairingCode(queryPairCode);
    const organizerTournaments = user
      ? await loadOrganizerTournamentsForPairing(supabase, user.id)
      : [];

    return (
      <AppFrame className="overflow-x-hidden">
        <AppHeader context={t('pairScreenTitle')} backHref="/scorer" />
        <PageContainer className="max-w-xl">
          <StationPairClient
            initialCode={cleanCode}
            organizerTournaments={organizerTournaments}
            isLoggedIn={Boolean(user)}
          />
        </PageContainer>
      </AppFrame>
    );
  }

  // Retrieve station device cookies if previously bound
  const savedVenueId = cookieStore.get(STATION_VENUE_KEY)?.value || null;
  const savedBoardRaw = cookieStore.get(STATION_BOARD_KEY)?.value || null;
  const savedBoardNumber = validateBoardNumber(savedBoardRaw);
  const savedTournamentId = cookieStore.get(STATION_TOURNAMENT_KEY)?.value || null;
  const isSticky = cookieStore.get(STATION_STICKY_KEY)?.value === 'true';

  const queryBoard = searchParams?.board || searchParams?.b;
  const queryTourn = searchParams?.tournament || searchParams?.t;
  const querySlug = searchParams?.slug || searchParams?.s;
  const queryVenue = searchParams?.venue || searchParams?.v;
  const queryKey = searchParams?.key;

  // Resolve board number: explicit query param takes priority; fallback to sticky saved board
  let boardNumber = validateBoardNumber(queryBoard);
  if (boardNumber === null && isSticky && savedBoardNumber !== null && queryBoard === undefined) {
    boardNumber = savedBoardNumber;
  }

  // Retrieve current user and profile for organizer venue detection
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const userVenue = user ? await loadVenueProfile(supabase, user.id) : null;

  // Mode A: Physical Venue Board Station / Kiosk (e.g. /scorer?board=2)
  if (boardNumber !== null) {
    // Resolve binding context in strict precedence order with zero global guessing
    const binding = resolveStationBinding({
      queryTournament: queryTourn,
      querySlug: querySlug,
      queryVenue: queryVenue,
      cookieTournament: savedTournamentId,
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
      const cookieAuthToken = cookieStore.get(tournamentAuthCookie(tournament.id))?.value;
      const isCookieAuthorized = Boolean(cookieAuthToken) && cookieAuthToken === expectedToken;
      const isInitiallyAuthorized =
        !tournament.password ||
        isOrganizer ||
        (Boolean(queryKey) && queryKey === expectedToken) ||
        isCookieAuthorized;

      const sanitizedBoard = {
        ...stationResult.boardView.board,
        pin: null,
        pin_session_token: null,
      };

      return (
        <>
          <StationVenueSync venueId={queryVenue || stationResult.organizerId} />
          <BoardPanelClient
            key={`${sanitizedBoard.id}_${stationResult.boardView.match?.id || 'idle'}`}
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
          <StationVenueSync venueId={queryVenue} />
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

  const headerList = headers();
  const clientIp =
    headerList.get('x-forwarded-for')?.split(',')[0].trim() ||
    headerList.get('x-real-ip') ||
    headerList.get('cf-connecting-ip') ||
    headerList.get('true-client-ip') ||
    (process.env.NODE_ENV === 'development' ? '127.0.0.1' : null);

  const [hubContext, activeVenues, nearbyWifiTournaments] = await Promise.all([
    loadScorerHubContext(supabase, user?.id),
    listActiveVenues(supabase),
    findNearbyWifiTournaments(supabase, clientIp),
  ]);

  const savedVenue = savedVenueId ? await loadVenueProfile(supabase, savedVenueId) : userVenue;

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader context={t('pageTitle')} />

      <PageContainer>
        <PageHeader
          title={t('pageTitle')}
          description={t('pageSubtitle')}
        />

        <ScorerHubClient
          refereeMatches={hubContext.refereeMatches}
          organizerTournament={hubContext.organizerTournament}
          isOrganizer={hubContext.isOrganizer}
          savedVenue={savedVenue}
          savedBoardNumber={savedBoardNumber}
          savedTournamentId={savedTournamentId}
          savedIsSticky={isSticky}
          activeVenues={activeVenues}
          nearbyWifiTournaments={nearbyWifiTournaments}
          clientIp={clientIp}
        />
      </PageContainer>
    </AppFrame>
  );
}
