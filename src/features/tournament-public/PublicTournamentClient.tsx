'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Tv,
  Share2,
  Check,
  UserCheck,
} from '@/components/icons';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { StatusBadge, getTournamentStatusTone } from '@/components/StatusBadge';
import { TournamentBracket } from '@/features/tournament-bracket/TournamentBracket';
import { useLiveBoardsAndMatches } from '@/features/tournament-live/useLiveBoardsAndMatches';
import { parseTournamentPhases, createDefaultTournamentPhases } from '@/domain/tournament/phases';
import type { AdRow, BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

interface PublicTournamentClientProps {
  tournament: TournamentRow;
  initialPlayers: PlayerRow[];
  initialBoards: BoardRow[];
  initialMatches: MatchRow[];
  initialAds?: AdRow[];
}

export function PublicTournamentClient({
  tournament,
  initialPlayers,
  initialBoards,
  initialMatches,
}: PublicTournamentClientProps) {
  const t = useTranslations('Tournament.publicView');
  const tTourn = useTranslations('Tournament');
  const [copied, setCopied] = useState(false);

  const { boards, matches } = useLiveBoardsAndMatches(
    tournament.id,
    initialBoards,
    initialMatches
  );

  const configuredPhases = useMemo(() => {
    const parsed = parseTournamentPhases(tournament.phases);
    if (parsed.length > 0) return parsed;
    const format =
      tournament.bracket_type === 'double_elimination'
        ? 'double_elimination'
        : tournament.bracket_type === 'round_robin'
        ? 'round_robin'
        : tournament.bracket_type === 'groups_playoffs' || tournament.bracket_type === 'groups'
        ? 'groups'
        : 'single_elimination';
    return createDefaultTournamentPhases(format, tournament.max_players);
  }, [tournament.phases, tournament.bracket_type, tournament.max_players]);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const isOpen = tournament.status === 'open';
  const isInProgress = tournament.status === 'in_progress';

  return (
    <AppFrame>
      <AppHeader context={tournament.name}>
        <div className="flex items-center gap-2">
          {tournament.public_slug && isOpen && (
            <Button
              asChild
              size="sm"
              className="h-9 rounded-xl font-bold text-xs bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm"
            >
              <Link href={`/join/${tournament.public_slug}`}>
                <UserCheck className="size-3.5 mr-1.5" />
                <span>{t('openLobbyLink')}</span>
              </Link>
            </Button>
          )}

          {/* Quick Option 2: Dartify TV */}
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 rounded-xl text-xs font-semibold border-border/60 hover:bg-muted/30 px-2.5 sm:px-3"
          >
            <Link href={`/tv/${tournament.public_slug || tournament.id}`} target="_blank">
              <Tv className="size-3.5 sm:mr-1.5 text-muted-foreground" />
              <span className="hidden sm:inline">{t('tvLink')}</span>
            </Link>
          </Button>

          {/* Quick Option 2 (fallback): Share Link when Join Lobby is absent */}
          {(!tournament.public_slug || !isOpen) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleShare}
              className="h-9 px-2.5 sm:px-3 rounded-xl text-xs font-semibold border-border/60 hover:bg-muted/30"
              title={t('copyShareLink')}
            >
              {copied ? (
                <>
                  <Check className="size-3.5 sm:mr-1.5 text-emerald-400" />
                  <span className="text-emerald-400 hidden sm:inline">{t('linkCopied')}</span>
                </>
              ) : (
                <>
                  <Share2 className="size-3.5 sm:mr-1.5 text-muted-foreground" />
                  <span className="hidden sm:inline">{t('copyShareLink')}</span>
                </>
              )}
            </Button>
          )}
        </div>
      </AppHeader>

      <PageContainer width="max-w-6xl" className="py-6 sm:py-8 gap-8">
        {/* Tournament Hero Card */}
        <div className="rounded-2xl sm:rounded-3xl border border-border/40 bg-card/20 p-5 sm:p-6 flex flex-col gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <StatusBadge tone={getTournamentStatusTone(tournament.status)} live={isInProgress}>
              {isOpen
                ? tTourn('status.open')
                : isInProgress
                ? tTourn('status.in_progress')
                : tTourn('status.completed')}
            </StatusBadge>
            {tournament.public_slug && (
              <span className="font-mono text-xs text-muted-foreground">/{tournament.public_slug}</span>
            )}
          </div>

          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
            {tournament.name}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-2xl">
            {t('subtitle')}
          </p>
        </div>

        {/* Live Standings & Bracket Area */}
        <div className="flex flex-col gap-6">
          <TournamentBracket
            tournamentId={tournament.id}
            tournamentStatus={tournament.status}
            legsToWin={tournament.legs_to_win}
            gameMode={tournament.game_mode}
            initialMatches={matches}
            phases={configuredPhases}
            players={initialPlayers}
            boards={boards}
            mode="public"
          />
        </div>
      </PageContainer>
    </AppFrame>
  );
}
