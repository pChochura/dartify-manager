'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  ArrowRight,
  Building2,
  Loader2,
  Search,
  Smartphone,
  Target,
  X,
} from '@/components/icons';
import { validateBoardNumber, type ActiveVenueOption } from '@/domain/board/station';
import { unbindStationVenueAction } from './actions';
import { forgetStationVenue } from '@/lib/browser/station-storage';
import type {
  RefereeAssignedMatch,
  OrganizerActiveTournamentInfo,
} from '@/infrastructure/supabase/read-models/scorer-views';

interface ScorerHubClientProps {
  refereeMatches: RefereeAssignedMatch[];
  organizerTournament: OrganizerActiveTournamentInfo | null;
  isOrganizer: boolean;
  savedVenue?: { id: string; name: string } | null;
  activeVenues?: ActiveVenueOption[];
}

export function ScorerHubClient({
  refereeMatches,
  organizerTournament,
  savedVenue,
}: ScorerHubClientProps) {
  const router = useRouter();
  const t = useTranslations('ScorerHub');

  const [currentVenue, setCurrentVenue] = useState<{ id: string; name: string } | null>(
    savedVenue ?? null
  );
  const [customBoard, setCustomBoard] = useState('');
  const [slugQuery, setSlugQuery] = useState('');
  const [isDisconnecting, startTransition] = useTransition();

  const handleClearVenue = () => {
    startTransition(async () => {
      forgetStationVenue();
      await unbindStationVenueAction();
      setCurrentVenue(null);
      router.refresh();
    });
  };

  const handleLaunchCustomBoard = (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateBoardNumber(customBoard);
    if (validated) {
      const venueParam = currentVenue ? `&venue=${encodeURIComponent(currentVenue.id)}` : '';
      router.push(`/scorer?board=${validated}${venueParam}`);
    }
  };

  const handleConnectSlug = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = slugQuery.trim().replace(/^\//, '');
    if (cleaned) {
      router.push(`/tournaments/${encodeURIComponent(cleaned)}`);
    }
  };

  const presetBoards = [1, 2, 3, 4, 5, 6, 7, 8];

  return (
    <div className="flex flex-col gap-8 w-full">
      {/* 1. Mode B: Assigned Referee Matches Hero */}
      {refereeMatches.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-emerald-500" />
            <h3 className="text-base font-bold text-foreground">
              {t('refereeDutyTitle')}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {refereeMatches.map((item) => {
              const p1Name = item.player1?.nickname || 'P1';
              const p2Name = item.player2?.nickname || 'P2';
              const boardLabel = item.board
                ? t('stationBoardTitle', { number: item.board.board_number })
                : null;

              return (
                <div
                  key={item.match.id}
                  className="p-4 sm:p-5 rounded-2xl border-2 border-primary/40 bg-card/60 backdrop-blur-xs flex flex-col justify-between gap-4 shadow-sm hover:border-primary/60 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-primary truncate block">
                        {item.tournament.name}
                      </span>
                      <h4 className="text-lg font-bold text-foreground mt-0.5 truncate">
                        {t('matchVs', { p1: p1Name, p2: p2Name })}
                      </h4>
                    </div>

                    <div className="flex flex-col items-end shrink-0">
                      {boardLabel ? (
                        <span className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-mono font-bold text-xs border border-primary/20">
                          {boardLabel}
                        </span>
                      ) : null}
                      <span className="text-[11px] font-mono text-muted-foreground mt-1">
                        {item.match.status === 'calling'
                          ? t('stationStatusCalling')
                          : `Leg ${item.match.current_leg} (${item.match.player1_legs_won}-${item.match.player2_legs_won})`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground truncate">
                      {t('refereeDutySubtitle')}
                    </span>
                    <Button
                      asChild
                      size="sm"
                      className="h-9 px-4 rounded-xl font-bold gap-1.5 bg-primary text-white shadow-xs shrink-0"
                    >
                      <Link href={`/match/${item.match.id}?from=/scorer`}>
                        <span>{t('refereeScoreBtn')}</span>
                        <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Organizer Active Tournament Stations Monitor */}
      {organizerTournament && organizerTournament.boards.length > 0 && (
        <section className="flex flex-col gap-3.5">
          <div className="flex flex-col">
            <h3 className="text-base font-bold text-foreground flex items-center gap-2">
              <Target className="size-4 text-primary" />
              <span>{t('organizerBoardsTitle')}</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t('organizerBoardsSubtitle', { tournament: organizerTournament.tournament.name })}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {organizerTournament.boards.map((board) => {
              const activeMatch = organizerTournament.activeMatches.find(
                (m) => m.board_id === board.id
              );
              const p1 = activeMatch?.player1_id
                ? organizerTournament.playerMap[activeMatch.player1_id]
                : null;
              const p2 = activeMatch?.player2_id
                ? organizerTournament.playerMap[activeMatch.player2_id]
                : null;

              return (
                <div
                  key={board.id}
                  className="p-3.5 rounded-2xl border border-border/60 bg-card/40 flex flex-col justify-between gap-3 text-center"
                >
                  <div className="flex flex-col items-center gap-1.5 min-w-0">
                    <div className="size-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center font-mono font-bold text-lg text-primary">
                      #{board.board_number}
                    </div>

                    {activeMatch ? (
                      <div className="flex flex-col items-center min-w-0 w-full mt-1">
                        <span className="text-xs font-semibold truncate w-full text-foreground">
                          {p1?.nickname || 'P1'} vs {p2?.nickname || 'P2'}
                        </span>
                        <span className="text-[10px] text-emerald-500 font-mono font-medium">
                          {activeMatch.status === 'calling'
                            ? t('stationStatusCalling')
                            : t('stationStatusInPlay')}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10px] text-muted-foreground mt-1">
                        {t('stationStatusIdle')}
                      </span>
                    )}
                  </div>

                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="w-full h-8 text-xs font-semibold rounded-xl border-border/60 hover:bg-muted/30"
                  >
                    <Link
                      href={`/scorer?board=${board.board_number}&tournament=${organizerTournament.tournament.id}`}
                    >
                      {t('stationOpenBtn')}
                    </Link>
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Mode A: Launch as Venue Board Station */}
      <section className="flex flex-col gap-3.5 rounded-2xl border border-border/60 bg-card/30 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Smartphone className="size-4 text-primary" />
              <h3 className="text-base font-bold text-foreground">
                {t('launchStationTitle')}
              </h3>
            </div>
            <p className="text-xs text-muted-foreground max-w-2xl leading-relaxed">
              {t('launchStationDesc')}
            </p>
          </div>

          {currentVenue && (
            <div className="flex items-center gap-2 shrink-0">
              <Badge
                variant="outline"
                className="text-[11px] font-semibold bg-primary/10 border-primary/30 text-primary gap-1.5 py-1 px-2.5 inline-flex items-center shrink-0"
              >
                <Building2 className="size-3 shrink-0" />
                <span className="truncate max-w-[160px]">{currentVenue.name}</span>
              </Badge>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDisconnecting}
                onClick={handleClearVenue}
                className="h-8 px-2.5 rounded-xl border-border/60 bg-muted/20 hover:bg-muted/35 text-xs font-semibold gap-1.5 shrink-0"
                title={t('disconnectVenue')}
              >
                {isDisconnecting ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5 text-muted-foreground" />}
                <span>{t('changeVenue')}</span>
              </Button>
            </div>
          )}
        </div>

        {/* Board Number Buttons & Custom Input */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 pt-1">
          <div className="grid grid-cols-4 sm:flex sm:items-center gap-2">
            {presetBoards.map((num) => {
              const href = currentVenue
                ? `/scorer?board=${num}&venue=${encodeURIComponent(currentVenue.id)}`
                : `/scorer?board=${num}`;

              return (
                <Button
                  key={num}
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-9 px-3 rounded-xl border-border/60 hover:border-primary/50 hover:bg-primary/5 text-xs font-mono font-bold transition-all flex items-center justify-center text-center"
                >
                  <Link href={href}>
                    {t('launchBoardBtn', { number: num })}
                  </Link>
                </Button>
              );
            })}
          </div>

          {/* Custom Board Form */}
          <form
            onSubmit={handleLaunchCustomBoard}
            className="flex items-center gap-2 sm:ml-auto"
          >
            <Input
              type="number"
              min={1}
              max={32}
              value={customBoard}
              onChange={(e) => setCustomBoard(e.target.value)}
              placeholder={t('customBoardPlaceholder')}
              className="flex-1 sm:w-24 h-9 rounded-xl font-mono text-xs text-center bg-card/50 dark:bg-card/20 border border-border/60 hover:border-border/80 focus-visible:border-primary/60 transition-colors shadow-2xs"
            />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={!validateBoardNumber(customBoard)}
              className="h-9 px-3.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer border-border/60 hover:bg-muted/30"
            >
              {t('launchCustomBtn')}
            </Button>
          </form>
        </div>
      </section>

      {/* 4. Direct Connect by Tournament Code / Slug */}
      <section className="flex flex-col gap-3.5 rounded-2xl border border-border/60 bg-card/30 p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Search className="size-4 text-primary" />
            <h3 className="text-base font-bold text-foreground">
              {t('directConnectTitle')}
            </h3>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('directConnectDesc')}
          </p>
        </div>

        <form onSubmit={handleConnectSlug} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-md pt-1">
          <div className="relative flex-1">
            <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={slugQuery}
              onChange={(e) => setSlugQuery(e.target.value)}
              placeholder={t('slugPlaceholder')}
              aria-label={t('directConnectTitle')}
              className="pl-10 pr-9 h-11 rounded-xl bg-card/50 dark:bg-card/20 border border-border/60 hover:border-border/80 focus-visible:border-primary/60 text-sm font-medium placeholder:text-muted-foreground/60 transition-colors shadow-2xs font-mono"
            />
            {slugQuery ? (
              <button
                type="button"
                onClick={() => setSlugQuery('')}
                aria-label="Clear"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted/40 transition-colors"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </div>
          <Button
            type="submit"
            size="sm"
            disabled={!slugQuery.trim()}
            className="h-11 px-5 rounded-xl text-xs font-bold shrink-0 gap-1.5 shadow-xs enabled:active:scale-[0.97]"
          >
            <span>{t('connectBtn')}</span>
            <ArrowRight className="size-3.5 rtl:-scale-x-100" />
          </Button>
        </form>
      </section>
    </div>
  );
}
