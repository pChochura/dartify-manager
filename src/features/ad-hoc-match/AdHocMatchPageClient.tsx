'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { ArrowLeft, Target } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { AppFrame, AppHeader } from '@/components/AppLayout';
import { MatchScorerClient } from '@/features/match-scorer/MatchScorerClient';
import { loadAdHocMatch, type StoredAdHocMatch } from '@/lib/browser/adhoc-match-storage';
import { sessionStateToMatchRow, sessionThrowToRow } from '@/domain/match/session-engine';
import type { MatchRow, PlayerRow, ThrowRow, TournamentRow } from '@/types/rows';

interface AdHocMatchPageClientProps {
  matchId: string;
  currentUserId?: string | null;
}

export function AdHocMatchPageClient({
  matchId,
}: AdHocMatchPageClientProps) {
  const t = useTranslations('AdHocMatch');
  const [data, setData] = useState<StoredAdHocMatch | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const loaded = loadAdHocMatch(matchId);
    setData(loaded);
    setIsLoaded(true);
  }, [matchId]);

  const viewData = useMemo(() => {
    if (!data) return null;

    const initialMatch: MatchRow = sessionStateToMatchRow(data.session);

    const tournament: TournamentRow = {
      id: 'adhoc',
      name: t('title'),
      public_slug: 'adhoc',
      organizer_id: '',
      status: 'in_progress',
      game_mode: data.session.gameMode || '501',
      legs_to_win: data.session.legsToWin,
      bracket_type: 'single_elimination',
      auto_assign_boards: false,
      board_dispatch_mode: 'manual',
      board_group_assignments: null,
      boards_count: 0,
      created_at: data.session.lastModifiedAt,
      deleted_at: null,
      has_group_referees: false,
      is_private: true,
      max_players: 2,
      password: null,
      phases: null,
      registration_fields: null,
      updated_at: data.session.lastModifiedAt,
      parent_tournament_id: null,
      division_name: null,
      is_consolation: false,
      consolation_source_id: null,
      assigned_boards: null,
      starts_at: null,
      check_in_deadline: null,
      allow_late_registration: false,
      require_password_for_registration: false,
      requires_fee: false,
      entry_fee_amount: null,
      max_turns_per_leg: null,
      who_starts_resolver: false,
      league_season_id: null,
      club_id: null,
      round_number: null,
      team_format: 'singles',
      doubles_registration_mode: 'individual',
      doubles_rotation_mode: 'leg_reset',
      cloned_from_id: null,
      is_draft: false,
    };

    const player1: PlayerRow = {
      id: data.config.player1.id,
      nickname: data.config.player1.name,
      tournament_id: 'adhoc',
      check_in_status: 'checked_in',
      checked_in: true,
      checked_in_at: data.session.lastModifiedAt,
      created_at: data.session.lastModifiedAt,
      deleted_at: null,
      fee_paid: true,
      registration_data: null,
      seed_number: null,
      user_id: data.config.player1.registeredUserId ?? null,
    };

    const player2: PlayerRow = {
      id: data.config.player2.id,
      nickname: data.config.player2.name,
      tournament_id: 'adhoc',
      check_in_status: 'checked_in',
      checked_in: true,
      checked_in_at: data.session.lastModifiedAt,
      created_at: data.session.lastModifiedAt,
      deleted_at: null,
      fee_paid: true,
      registration_data: null,
      seed_number: null,
      user_id: data.config.player2.registeredUserId ?? null,
    };

    const initialThrows: ThrowRow[] = data.session.throws.map(sessionThrowToRow);

    return { initialMatch, tournament, player1, player2, initialThrows };
  }, [data, t]);

  if (!isLoaded) {
    return (
      <AppFrame className="min-h-screen flex items-center justify-center">
        <div className="size-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </AppFrame>
    );
  }

  if (!data || !viewData) {
    return (
      <AppFrame className="min-h-screen flex flex-col">
        <AppHeader context={t('title')} backHref="/play" />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl border border-border/60 bg-card/40 p-8 text-center flex flex-col items-center gap-4 shadow-sm backdrop-blur-sm">
            <Target className="size-10 text-muted-foreground" />

            <div className="flex flex-col gap-1">
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                {t('matchNotFoundTitle')}
              </h2>
              <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
                {t('matchNotFoundDesc')}
              </p>
            </div>

            <Button asChild className="h-10 px-5 rounded-xl font-semibold gap-2 mt-2 bg-primary-solid text-primary-foreground hover:bg-primary-solid/90">
              <Link href="/play">
                <ArrowLeft className="size-4 rtl:-scale-x-100" />
                <span>{t('returnToPlayHub')}</span>
              </Link>
            </Button>
          </div>
        </main>
      </AppFrame>
    );
  }

  return (
    <MatchScorerClient
      initialMatch={viewData.initialMatch}
      tournament={viewData.tournament}
      player1={viewData.player1}
      player2={viewData.player2}
      board={null}
      initialThrows={viewData.initialThrows}
      backHref="/play"
      returnHref="/play"
    />
  );
}
