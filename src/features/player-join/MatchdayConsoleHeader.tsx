'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Tv, Trophy, Info, RotateCcw } from '@/components/icons';
import { StatusBadge, getTournamentStatusTone } from '@/components/StatusBadge';
import { IconButton } from '@/components/ui/icon-button';
import { MoreMenu } from '@/components/ui/more-menu';
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { TournamentInfoDialog } from './TournamentInfoDialog';
import { resolveDivisionSemanticKey } from '@/domain/tournament/divisions';
import { cn } from '@/lib/utils';
import type { TournamentRow } from '@/types/rows';
import type { SiblingDivisionItem } from './PlayerJoinClient';

interface MatchdayConsoleHeaderProps {
  tournament: TournamentRow;
  divisions?: SiblingDivisionItem[];
  currentUser?: { id: string; nickname?: string | null } | null;
  venueName?: string | null;
  venueAddress?: string | null;
  clubName?: string | null;
  clubSlug?: string | null;
  playerCount: number;
  onRefresh?: () => void;
}

export function MatchdayConsoleHeader({
  tournament,
  divisions = [],
  currentUser,
  venueName,
  venueAddress,
  clubName,
  clubSlug,
  playerCount,
  onRefresh,
}: MatchdayConsoleHeaderProps) {
  const router = useRouter();
  const tPlay = useTranslations('PlayerInPlay');
  const tTourn = useTranslations('Tournament');
  const [showInfoDialog, setShowInfoDialog] = useState(false);

  const handleRefresh = () => {
    if (onRefresh) {
      onRefresh();
    } else if (typeof window !== 'undefined') {
      router.replace(window.location.pathname);
    }
  };

  return (
    <div className="flex flex-col gap-2.5 w-full">
      {/* Compact Top Matchday Bar */}
      <div className="flex items-center justify-between gap-3 px-3 py-2 sm:px-4 sm:py-2.5 rounded-2xl border border-border/40 bg-card/20">
        {/* Left: Live Status + Tournament Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <StatusBadge tone={getTournamentStatusTone(tournament.status)}>
            {tournament.status === 'in_progress'
              ? tTourn('status.in_progress')
              : tournament.status === 'completed'
              ? tTourn('status.completed')
              : tTourn('status.open')}
          </StatusBadge>

          <h1 className="text-sm sm:text-base font-extrabold text-foreground truncate min-w-0 tracking-tight">
            {tournament.name}
          </h1>
        </div>

        {/* Right: Utility Cluster */}
        <div className="flex items-center gap-1 shrink-0">
          {tournament.public_slug && (
            <IconButton
              asChild
              label={tPlay('bracketView')}
              size="sm"
              variant="ghost"
              className="hover:bg-muted/30"
            >
              <Link href={`/tournaments/${tournament.public_slug}`} target="_blank">
                <Trophy className="size-4 text-muted-foreground" />
              </Link>
            </IconButton>
          )}

          <IconButton
            asChild
            label={tPlay('openTvScoreboard')}
            size="sm"
            variant="ghost"
            className="hover:bg-muted/30"
          >
            <Link href={`/tv/${tournament.id}`} target="_blank">
              <Tv className="size-4 text-muted-foreground" />
            </Link>
          </IconButton>

          <MoreMenu label={tPlay('tournamentMenu')} size="sm" align="end">
            <DropdownMenuItem onClick={() => setShowInfoDialog(true)} className="gap-2 text-xs">
              <Info className="size-3.5 text-muted-foreground" />
              <span>{tPlay('tournamentDetails')}</span>
            </DropdownMenuItem>

            {currentUser && (
              <DropdownMenuItem asChild className="gap-2 text-xs">
                <Link href="/player">
                  <Trophy className="size-3.5 text-muted-foreground" />
                  <span>{tPlay('playerDashboard')}</span>
                </Link>
              </DropdownMenuItem>
            )}

            <DropdownMenuSeparator />

            <DropdownMenuItem onClick={handleRefresh} className="gap-2 text-xs">
              <RotateCcw className="size-3.5 text-muted-foreground" />
              <span>{tPlay('refreshData')}</span>
            </DropdownMenuItem>
          </MoreMenu>
        </div>
      </div>

      {/* Division Selector Strip (Tier-2 unboxed pills) */}
      {divisions && divisions.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto stylized-scrollbar py-0.5">
          {divisions.map((div) => {
            const isActive = div.id === tournament.id;
            const semanticKey = resolveDivisionSemanticKey(div.division_name);
            const displayName = div.is_consolation
              ? tTourn('divisions.divisionLuckyLoser')
              : semanticKey === 'open'
              ? tTourn('divisions.divisionOpen')
              : semanticKey === 'women'
              ? tTourn('divisions.divisionWomen')
              : semanticKey === 'juniors'
              ? tTourn('divisions.divisionJuniors')
              : semanticKey === 'lucky_loser'
              ? tTourn('divisions.divisionLuckyLoser')
              : div.division_name || div.name;

            return (
              <Link
                key={div.id}
                href={`/join/${div.public_slug}`}
                className={cn(
                  'h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0',
                  isActive
                    ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                    : 'border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                )}
              >
                <span>{displayName}</span>
              </Link>
            );
          })}
        </div>
      )}

      {/* Tournament Info Dialog */}
      <TournamentInfoDialog
        open={showInfoDialog}
        onOpenChange={setShowInfoDialog}
        tournament={tournament}
        venueName={venueName}
        venueAddress={venueAddress}
        clubName={clubName}
        clubSlug={clubSlug}
        playerCount={playerCount}
      />
    </div>
  );
}
