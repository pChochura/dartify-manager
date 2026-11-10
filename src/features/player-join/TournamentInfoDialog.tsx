'use client';

import React from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Info, Calendar, Users, Trophy } from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { TournamentVenueInfo } from '@/components/TournamentVenueInfo';
import type { TournamentRow } from '@/types/rows';

interface TournamentInfoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tournament: TournamentRow;
  venueName?: string | null;
  venueAddress?: string | null;
  clubName?: string | null;
  clubSlug?: string | null;
  playerCount: number;
}

export function TournamentInfoDialog({
  open,
  onOpenChange,
  tournament,
  venueName,
  venueAddress,
  clubName,
  clubSlug,
  playerCount,
}: TournamentInfoDialogProps) {
  const tPlay = useTranslations('PlayerInPlay');
  const tTourn = useTranslations('Tournament');
  const locale = useLocale();

  const formattedDate = React.useMemo(() => {
    if (!tournament.starts_at) return null;
    const formatter = new Intl.DateTimeFormat(locale === 'pl' ? 'pl-PL' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    return formatter.format(new Date(tournament.starts_at));
  }, [locale, tournament.starts_at]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader
          icon={<Info className="size-5" />}
          title={tournament.name}
          description={tPlay('tournamentInfoTitle')}
          onClose={() => onOpenChange(false)}
        />

        <DialogBody className="space-y-4 py-2">
          {/* Venue & Location */}
          <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-muted/20 border border-border/40 min-w-0 overflow-hidden">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {tTourn('fields.venue')}
            </span>
            <TournamentVenueInfo
              venueName={venueName}
              venueAddress={venueAddress}
              clubName={clubName}
              clubSlug={clubSlug}
            />
          </div>

          {/* Schedule */}
          {formattedDate && (
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-muted/20 border border-border/40 text-xs text-foreground">
              <Calendar className="size-4 text-muted-foreground shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {tTourn('fields.startsAt')}
                </span>
                <span className="font-mono font-medium truncate">{formattedDate}</span>
              </div>
            </div>
          )}

          {/* Capacity & Format */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-2 p-3 rounded-xl bg-muted/20 border border-border/40 min-w-0">
              <Users className="size-4 text-muted-foreground shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {tTourn('fields.players')}
                </span>
                <span className="font-mono font-medium truncate">
                  {playerCount} / {tournament.team_format === 'doubles' ? tournament.max_players * 2 : tournament.max_players}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 p-3 rounded-xl bg-muted/20 border border-border/40 min-w-0">
              <Trophy className="size-4 text-muted-foreground shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {tTourn('fields.gameMode')}
                </span>
                <span className="font-mono font-medium truncate uppercase">
                  {tournament.game_mode}
                </span>
              </div>
            </div>
          </div>
        </DialogBody>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            {tPlay('closeDialog')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
