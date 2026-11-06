'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Shield, Trophy, Check } from '@/components/icons';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import type { League, LeagueSeason } from '@/domain/league/types';

export interface LeagueWithSeasonsOption {
  league: League;
  seasons: LeagueSeason[];
}

interface TournamentLeagueSelectorProps {
  leaguesWithSeasons: LeagueWithSeasonsOption[];
  leagueSeasonId: string | null;
  setLeagueSeasonId: (val: string | null) => void;
  roundNumber: number | null;
  setRoundNumber: (val: number | null) => void;
  isTournamentPrivate?: boolean;
}

export function TournamentLeagueSelector({
  leaguesWithSeasons,
  leagueSeasonId,
  setLeagueSeasonId,
  roundNumber,
  setRoundNumber,
  isTournamentPrivate = false,
}: TournamentLeagueSelectorProps) {
  const t = useTranslations('Leagues');
  const tCommon = useTranslations('Common');
  const isLinked = Boolean(leagueSeasonId);

  const [pendingSelection, setPendingSelection] = useState<{
    seasonId: string;
    roundNumber: number;
    league: League;
  } | null>(null);

  // Flatten all seasons with their parent league
  const flattenedSeasons = leaguesWithSeasons.flatMap(({ league, seasons }) =>
    seasons.map((season) => ({
      league,
      season,
      key: season.id,
      label: `${league.name} — ${season.name}`,
    }))
  );

  const selectedOption = flattenedSeasons.find((item) => item.season.id === leagueSeasonId);
  const totalRounds = selectedOption?.season.totalRounds || 10;

  const handleToggle = () => {
    if (isLinked) {
      setLeagueSeasonId(null);
      setRoundNumber(null);
    } else {
      const defaultOption = flattenedSeasons[0];
      if (defaultOption) {
        const isMismatch = Boolean(defaultOption.league.isPrivate) !== Boolean(isTournamentPrivate);
        if (isMismatch) {
          setPendingSelection({
            seasonId: defaultOption.season.id,
            roundNumber: 1,
            league: defaultOption.league,
          });
        } else {
          setLeagueSeasonId(defaultOption.season.id);
          setRoundNumber(1);
        }
      }
    }
  };

  const handleSeasonChange = (seasonId: string) => {
    if (!seasonId) {
      setLeagueSeasonId(null);
      setRoundNumber(null);
      return;
    }
    const targetOption = flattenedSeasons.find((item) => item.season.id === seasonId);
    if (targetOption) {
      const isMismatch = Boolean(targetOption.league.isPrivate) !== Boolean(isTournamentPrivate);
      if (isMismatch) {
        setPendingSelection({
          seasonId,
          roundNumber: roundNumber || 1,
          league: targetOption.league,
        });
        return;
      }
    }
    setLeagueSeasonId(seasonId);
    if (!roundNumber) {
      setRoundNumber(1);
    }
  };

  return (
    <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-5">
      {/* Hidden inputs for form actions */}
      <input type="hidden" name="league_season_id" value={leagueSeasonId || ''} />
      <input type="hidden" name="round_number" value={roundNumber ?? ''} />

      <div className="flex items-center gap-2.5 pb-1 border-b border-border/40">
        <Shield className="size-4 text-primary shrink-0" />
        <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
          {t('tournamentLeagueSectionTitle')}
        </h2>
      </div>

      {flattenedSeasons.length === 0 ? (
        <div className="flex flex-col gap-1 p-4 rounded-xl border border-border/40 bg-muted/15 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">{t('noLeaguesAvailableTitle')}</p>
          <p>{t('noLeaguesAvailableDesc')}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Toggle card */}
          <div
            onClick={handleToggle}
            className="flex items-center justify-between p-3.5 sm:p-4 rounded-xl border border-border/40 bg-card/50 hover:bg-muted/20 hover:border-border/60 transition-colors cursor-pointer select-none"
          >
            <div className="flex items-center gap-3 min-w-0 pr-3">
              <Trophy className="size-4 text-primary shrink-0" />
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm font-semibold text-foreground">
                  {t('linkToLeagueLabel')}
                </span>
                <span className="text-[11px] sm:text-xs text-muted-foreground">
                  {t('linkToLeagueDesc')}
                </span>
              </div>
            </div>
            <Checkbox
              checked={isLinked}
              onCheckedChange={handleToggle}
              onClick={(e) => e.stopPropagation()}
              className="size-5 rounded-full shrink-0"
              aria-label={t('linkToLeagueLabel')}
            />
          </div>

          {/* Conditional League & Round Selectors */}
          {isLinked && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-1 animate-in fade-in-50 duration-200">
              <div className="sm:col-span-8 flex flex-col gap-1.5">
                <Label htmlFor="league-season-select" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('selectSeasonLabel')}
                </Label>
                <Select
                  id="league-season-select"
                  value={leagueSeasonId || ''}
                  onChange={(e) => handleSeasonChange(e.target.value)}
                >
                  {flattenedSeasons.map((item) => (
                    <option key={item.season.id} value={item.season.id}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="sm:col-span-4 flex flex-col gap-1.5">
                <Label htmlFor="round-number-select" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('roundNumberLabel')}
                </Label>
                <Select
                  id="round-number-select"
                  value={roundNumber ?? 1}
                  onChange={(e) => setRoundNumber(parseInt(e.target.value, 10) || 1)}
                  className="font-mono"
                >
                  {Array.from({ length: totalRounds }, (_, i) => i + 1).map((num) => {
                    const proposed = selectedOption?.season.proposedRounds?.find((r) => r.roundNumber === num);
                    return (
                      <option key={num} value={num}>
                        {t('roundOption', { number: num })}{proposed?.name && proposed.name !== `Round ${num}` ? ` — ${proposed.name}` : ''}
                      </option>
                    );
                  })}
                </Select>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Privacy Mismatch Confirmation Dialog */}
      {pendingSelection && (
        <Dialog open={true} onOpenChange={(open) => !open && setPendingSelection(null)}>
          <DialogContent size="md" className="p-0 overflow-hidden">
            <DialogHeader
              icon={<Shield className="size-5 text-primary shrink-0" />}
              title={t('privacyMismatchModalTitle')}
              description={
                isTournamentPrivate
                  ? t('privateTournInPublicLeagueTitle')
                  : t('publicTournInPrivateLeagueTitle')
              }
              onClose={() => setPendingSelection(null)}
            />
            <DialogBody className="p-5 text-xs text-foreground/90 whitespace-pre-line leading-relaxed">
              {isTournamentPrivate
                ? t('privateTournInPublicLeagueDesc')
                : t('publicTournInPrivateLeagueDesc')}
            </DialogBody>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 rounded-xl font-medium"
                onClick={() => setPendingSelection(null)}
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                className="h-9 rounded-xl font-bold gap-1.5"
                onClick={() => {
                  setLeagueSeasonId(pendingSelection.seasonId);
                  setRoundNumber(pendingSelection.roundNumber);
                  setPendingSelection(null);
                }}
              >
                <Check className="size-4" />
                <span>{t('proceedWithLink')}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
