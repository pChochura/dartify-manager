'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Target,
  Tv,
  Share2,
  Check,
  Radio,
  Layers,
  Users,
  Swords,
  UserCheck,
} from 'lucide-react';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { Badge } from '@/components/ui/badge';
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
                <UserCheck className="w-3.5 h-3.5 mr-1.5" />
                <span>{t('openLobbyLink')}</span>
              </Link>
            </Button>
          )}

          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 rounded-xl text-xs font-semibold border-border/60 hover:bg-muted/30"
          >
            <Link href={`/tv/${tournament.public_slug || tournament.id}`} target="_blank">
              <Tv className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
              <span>{t('tvLink')}</span>
            </Link>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleShare}
            className="h-9 px-3 rounded-xl text-xs font-semibold border-border/60 hover:bg-muted/30"
            title={t('copyShareLink')}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 mr-1.5 text-emerald-400" />
                <span className="text-emerald-400">{t('linkCopied')}</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
                <span>{t('copyShareLink')}</span>
              </>
            )}
          </Button>
        </div>
      </AppHeader>

      <PageContainer width="max-w-6xl" className="py-6 sm:py-8 gap-8">
        {/* Tournament Hero Card */}
        <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-gradient-to-b from-card/60 via-card/30 to-card/20 p-5 sm:p-7 backdrop-blur-md shadow-xs flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <StatusBadge tone={getTournamentStatusTone(tournament.status)} live={isInProgress}>
                  {isOpen
                    ? tTourn('status.open')
                    : isInProgress
                    ? tTourn('status.in_progress')
                    : tTourn('status.completed')}
                </StatusBadge>

                {isInProgress && (
                  <Badge className="bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-mono text-[10px] font-bold px-2 py-0.5 gap-1.5 shadow-xs">
                    <Radio className="w-2.5 h-2.5 motion-safe:animate-pulse" />
                    <span>{t('liveUpdatesActive')}</span>
                  </Badge>
                )}

                <Badge variant="outline" className="border-border/60 text-muted-foreground text-[10px] font-semibold">
                  {t('spectatorBadge')}
                </Badge>
              </div>

              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
                {tournament.name}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-2xl">
                {t('subtitle')}
              </p>
            </div>

            {/* Quick Summary Pill Bar */}
            <div className="flex items-center flex-wrap gap-2 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/40 bg-muted/10 font-mono">
                <Target className="w-3.5 h-3.5 text-primary" />
                <span>{tournament.game_mode} Double Out</span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/40 bg-muted/10 font-mono">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                <span>{initialPlayers.length} / {tournament.max_players}</span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/40 bg-muted/10 font-mono">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>{boards.length} {tTourn('boardsCountLabel')}</span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/40 bg-muted/10 font-mono">
                <Swords className="w-3.5 h-3.5 text-emerald-400" />
                <span>{tTourn('firstToLegs', { count: tournament.legs_to_win })}</span>
              </span>
            </div>
          </div>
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
