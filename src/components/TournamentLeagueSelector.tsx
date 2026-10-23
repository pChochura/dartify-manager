'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Shield, Trophy } from '@/components/icons';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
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
}

export function TournamentLeagueSelector({
  leaguesWithSeasons,
  leagueSeasonId,
  setLeagueSeasonId,
  roundNumber,
  setRoundNumber,
}: TournamentLeagueSelectorProps) {
  const t = useTranslations('Leagues');
  const isLinked = Boolean(leagueSeasonId);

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
      const defaultSeason = flattenedSeasons[0]?.season;
      if (defaultSeason) {
        setLeagueSeasonId(defaultSeason.id);
        setRoundNumber(1);
      }
    }
  };

  const handleSeasonChange = (seasonId: string) => {
    if (!seasonId) {
      setLeagueSeasonId(null);
      setRoundNumber(null);
      return;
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
            <button
              type="button"
              role="switch"
              aria-checked={isLinked}
              onClick={(e) => {
                e.stopPropagation();
                handleToggle();
              }}
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none',
                isLinked ? 'bg-primary' : 'bg-muted/50 border-border/60'
              )}
            >
              <span
                className={cn(
                  'pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out',
                  isLinked ? 'translate-x-5' : 'translate-x-0'
                )}
              />
            </button>
          </div>

          {/* Conditional League & Round Selectors */}
          {isLinked && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-1 animate-in fade-in-50 duration-200">
              <div className="sm:col-span-8 flex flex-col gap-1.5">
                <Label htmlFor="league-season-select" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('selectSeasonLabel')}
                </Label>
                <select
                  id="league-season-select"
                  value={leagueSeasonId || ''}
                  onChange={(e) => handleSeasonChange(e.target.value)}
                  className="h-11 px-3 rounded-xl bg-card border border-border/70 text-sm text-foreground focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 outline-none transition-colors"
                >
                  {flattenedSeasons.map((item) => (
                    <option key={item.season.id} value={item.season.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-4 flex flex-col gap-1.5">
                <Label htmlFor="round-number-select" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('roundNumberLabel')}
                </Label>
                <select
                  id="round-number-select"
                  value={roundNumber ?? 1}
                  onChange={(e) => setRoundNumber(parseInt(e.target.value, 10) || 1)}
                  className="h-11 px-3 rounded-xl bg-card border border-border/70 text-sm font-mono text-foreground focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 outline-none transition-colors"
                >
                  {Array.from({ length: totalRounds }, (_, i) => i + 1).map((num) => {
                    const proposed = selectedOption?.season.proposedRounds?.find((r) => r.roundNumber === num);
                    return (
                      <option key={num} value={num}>
                        {t('roundOption', { number: num })}{proposed?.name && proposed.name !== `Round ${num}` ? ` — ${proposed.name}` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
