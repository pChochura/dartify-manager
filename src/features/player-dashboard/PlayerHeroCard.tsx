'use client';

import { Trophy, Target, Flame, Shield } from 'lucide-react';
import type { PlayerCareerStats, PlayerProfile } from '@/domain/player/stats';
import { useLocale, useTranslations } from 'next-intl';

interface Props {
  profile: PlayerProfile;
  careerStats: PlayerCareerStats;
}

export function PlayerHeroCard({ profile, careerStats }: Props) {
  const t = useTranslations('PlayerDashboard');
  const locale = useLocale();

  const displayName = profile.nickname || profile.fullName || t('defaultPlayerName');
  const initial = displayName.charAt(0).toUpperCase();

  const memberSinceFormatted = profile.createdAt
    ? new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(profile.createdAt))
    : null;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card/25 p-5 sm:p-7 shadow-sm backdrop-blur-[2px]">
      {/* Subtle ambient brand glow */}
      <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-primary/10 blur-3xl" />

      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        {/* User Identity */}
        <div className="flex items-center gap-4">
          <div className="flex size-14 sm:size-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/30 text-xl sm:text-2xl font-black text-primary font-mono shadow-inner">
            {initial}
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground truncate">
                {displayName}
              </h1>
              {profile.club && (
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-muted/30 border border-border/40 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                  <Shield className="size-3 text-primary" />
                  <span className="truncate">{profile.club}</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {profile.fullName && profile.fullName !== profile.nickname && (
                <span>{profile.fullName}</span>
              )}
              {profile.club && (
                <span className="sm:hidden flex items-center gap-1">
                  <Shield className="size-3 text-primary" />
                  <span>{profile.club}</span>
                </span>
              )}
              {memberSinceFormatted && (
                <span>
                  • {t('memberSince', { date: memberSinceFormatted })}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Quick Highlights Strip */}
        <div className="grid grid-cols-1 min-[420px]:grid-cols-3 sm:flex sm:items-center gap-2 sm:gap-2.5">
          <div className="flex sm:flex-col items-center justify-between sm:justify-center rounded-2xl border border-border/40 bg-muted/15 px-3.5 py-2 text-center">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Trophy className="size-3 text-amber-400 shrink-0" />
              <span>{t('stats.tournamentsWon')}</span>
            </span>
            <span className="font-mono tabular-nums text-base sm:text-lg font-black text-foreground sm:mt-0.5">
              {careerStats.tournamentsWon}
            </span>
          </div>

          <div className="flex sm:flex-col items-center justify-between sm:justify-center rounded-2xl border border-border/40 bg-muted/15 px-3.5 py-2 text-center">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Target className="size-3 text-primary shrink-0" />
              <span>{t('stats.winRate')}</span>
            </span>
            <span className="font-mono tabular-nums text-base sm:text-lg font-black text-primary sm:mt-0.5">
              {careerStats.matchWinRate}%
            </span>
          </div>

          <div className="flex sm:flex-col items-center justify-between sm:justify-center rounded-2xl border border-border/40 bg-muted/15 px-3.5 py-2 text-center">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Flame className="size-3 text-rose-500 shrink-0" />
              <span>{t('stats.overallAvg')}</span>
            </span>
            <span className="font-mono tabular-nums text-base sm:text-lg font-black text-foreground sm:mt-0.5">
              {careerStats.overallThreeDartAvg}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
