import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { loadScorerView } from '@/infrastructure/supabase/read-models/match-views';
import { MatchScorerClient } from '@/features/match-scorer/MatchScorerClient';
import { AdHocMatchPageClient } from '@/features/ad-hoc-match/AdHocMatchPageClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface PlayMatchPageProps {
  params: {
    id: string;
  };
}

export default async function PlayMatchPage({ params }: PlayMatchPageProps) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const result = await loadScorerView(supabase, params.id);

  if (result.status === 'ok') {
    const { tournament, player1, player2 } = result.context;
    const isOrganizer = Boolean(user && user.id === tournament.organizer_id);
    const isParticipant = Boolean(
      user &&
        (user.id === player1?.user_id ||
          user.id === player2?.user_id ||
          user.id === player1?.team_player1_user_id ||
          user.id === player1?.team_player2_user_id ||
          user.id === player2?.team_player1_user_id ||
          user.id === player2?.team_player2_user_id)
    );
    const resolvedParticipantPlayerId =
      (user && (user.id === player1?.user_id || user.id === player1?.team_player1_user_id || user.id === player1?.team_player2_user_id) && player1?.id) ||
      (user && (user.id === player2?.user_id || user.id === player2?.team_player1_user_id || user.id === player2?.team_player2_user_id) && player2?.id) ||
      null;

    return (
      <MatchScorerClient
        initialMatch={result.context.match}
        tournament={result.context.tournament}
        player1={result.context.player1}
        player2={result.context.player2}
        board={null}
        initialThrows={result.context.throws}
        backHref="/play"
        returnHref="/play"
        isOrganizer={isOrganizer}
        isParticipant={isParticipant}
        participantPlayerId={resolvedParticipantPlayerId}
      />
    );
  }

  return (
    <AdHocMatchPageClient
      matchId={params.id}
      currentUserId={user?.id || null}
    />
  );
}
