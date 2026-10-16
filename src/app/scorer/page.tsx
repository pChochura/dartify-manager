import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { validateBoardNumber } from '@/domain/board/station';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import {
  loadStationByBoardNumber,
  loadScorerHubContext,
} from '@/infrastructure/supabase/read-models/scorer-views';
import { BoardPanelClient } from '@/features/board-station/BoardPanelClient';
import { VenueStationWaitingScreen } from '@/features/board-station/VenueStationWaitingScreen';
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

  // Mode A: Physical Venue Board Station / Kiosk (e.g. /scorer?board=2)
  if (boardNumber !== null) {
    const stationResult = await loadStationByBoardNumber(supabase, boardNumber, {
      tournamentId: searchParams?.tournament,
      venueId: searchParams?.venue,
      slug: searchParams?.slug,
    });

    if (
      stationResult.tournament &&
      stationResult.boardView &&
      stationResult.boardView.status === 'ok'
    ) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const tournament = stationResult.tournament;
      const isOrganizer = Boolean(user && user.id === tournament.organizer_id);

      const expectedToken = createTournamentAuthToken(tournament.id, tournament.password);
      const tournAuthCookie = cookies().get(`dartify_tourn_auth_${tournament.id}`)?.value;
      const isInitiallyAuthorized =
        !tournament.password || isOrganizer || (Boolean(tournAuthCookie) && tournAuthCookie === expectedToken);

      const sanitizedBoard = {
        ...stationResult.boardView.board,
        pin: null,
        pin_session_token: null,
      };

      return (
        <BoardPanelClient
          initialBoard={sanitizedBoard}
          tournament={tournament}
          initialMatch={stationResult.boardView.match}
          initialPlayer1={stationResult.boardView.player1}
          initialPlayer2={stationResult.boardView.player2}
          initialReferee={stationResult.boardView.referee}
          initialThrows={stationResult.boardView.throws}
          isInitiallyAuthorized={isInitiallyAuthorized}
          isOrganizer={isOrganizer}
        />
      );
    }

    // Board station online and waiting for active tournament or match assignment
    return (
      <VenueStationWaitingScreen
        boardNumber={boardNumber}
        venueName={stationResult.venueName}
        organizerId={stationResult.organizerId}
      />
    );
  }

  // Modes B & C: Personal Referee BYOD & General Visitor Hub
  const t = await getTranslations('ScorerHub');
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const hubContext = await loadScorerHubContext(supabase, user?.id);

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
          recentActiveTournaments={hubContext.recentActiveTournaments}
          isOrganizer={hubContext.isOrganizer}
        />
      </PageContainer>
    </AppFrame>
  );
}
