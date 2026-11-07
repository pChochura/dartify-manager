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
