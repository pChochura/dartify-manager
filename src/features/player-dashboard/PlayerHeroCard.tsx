'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Trophy, Target, Flame, Shield, Share2, Check, Globe } from '@/components/icons';
import { Button } from '@/components/ui/button';
import type { PlayerCareerStats, PlayerLeagueSeasonSummary, PlayerProfile } from '@/domain/player/stats';
import { useLocale, useTranslations } from 'next-intl';

interface Props {
  profile: PlayerProfile;
  careerStats: PlayerCareerStats;
  activeLeague?: PlayerLeagueSeasonSummary | null;
  isOwner?: boolean;
}

export function PlayerHeroCard({ profile, careerStats, activeLeague, isOwner = true }: Props) {
  const t = useTranslations('PlayerDashboard');
  const locale = useLocale();
  const [copied, setCopied] = useState(false);

  const displayName = profile.fullName || profile.nickname || t('defaultPlayerName');
  const initial = displayName.charAt(0).toUpperCase();

  const memberSinceFormatted = profile.createdAt
    ? new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(profile.createdAt))
    : null;

  const handleShare = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareUrl = `${origin}/player/${profile.id}`;

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <section className="relative flex flex-col gap-6 sm:gap-8">
      {/* Subtle ambient brand glow */}
      <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-primary/10 blur-3xl" />

      {/* User Identity */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          {profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatarUrl}
              alt={displayName}
              className="size-14 sm:size-16 shrink-0 rounded-full object-cover border border-primary/30 shadow-inner"
            />
          ) : (
            <div className="flex size-14 sm:size-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/30 text-xl sm:text-2xl font-black text-primary font-mono shadow-inner">
              {initial}
            </div>
          )}

          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground truncate">
                {displayName}
              </h1>
              {!isOwner && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 shrink-0">
                  <Globe className="size-3 shrink-0" />
                  <span>{t('publicProfile')}</span>
                </span>
              )}
              {profile.clubAffiliation && profile.clubAffiliation.status === 'approved' && (
                <Link
                  href={`/clubs/${profile.clubAffiliation.clubSlug}`}
                  className="inline-flex items-center gap-1 rounded-full bg-muted/30 border border-border/40 px-2.5 py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0"
                >
                  <Shield className="size-3 text-muted-foreground" />
                  <span className="truncate">{profile.clubAffiliation.clubName}</span>
                </Link>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-muted-foreground">
              {profile.nickname && profile.nickname !== profile.fullName && (
                <span className="font-medium text-foreground/80 font-mono">@{profile.nickname}</span>
              )}
              {memberSinceFormatted && (
                <span>
                  {profile.nickname && profile.nickname !== profile.fullName && '• '}
                  {t('memberSince', { date: memberSinceFormatted })}
                </span>
              )}
            </div>

            {activeLeague && (
              <div className="pt-1">
                <Link
                  href={`/leagues/${activeLeague.leagueSlug}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/25 hover:border-primary/50 px-2.5 py-0.5 text-xs font-semibold text-primary transition-colors"
                >
                  <Shield className="size-3 text-primary shrink-0" />
                  <span>
                    #{activeLeague.rank} • {activeLeague.leagueName} ({activeLeague.effectivePoints} pkt)
                  </span>
                                  </Link>
              </div>
            )}
          </div>
        </div>

        {/* Actions / Share Button */}
        <div className="flex items-center gap-2 self-start sm:self-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleShare}
            className="h-9 rounded-xl border-border/60 hover:bg-muted/30 text-xs font-semibold gap-1.5 shadow-xs"
          >
            {copied ? (
              <>
                <Check className="size-3.5 text-emerald-500" />
                <span>{t('profileCopied')}</span>
              </>
            ) : (
              <>
                <Share2 className="size-3.5 text-muted-foreground" />
                <span>{t('shareProfile')}</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* 3 Most Important Stats - Horizontal Strip Separated by Dividers */}
      <div className="flex flex-col min-[480px]:flex-row divide-y min-[480px]:divide-y-0 min-[480px]:divide-x divide-border/40 rounded-xl border border-border/40 bg-card/10 overflow-hidden">
        {/* Stat 1: Tournaments Won */}
        <div className="flex-1 flex flex-col items-center justify-center gap-1 p-3.5 sm:p-5 text-center">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Trophy className="size-5 sm:size-6 shrink-0" />
            <span className="font-mono tabular-nums text-2xl sm:text-3xl md:text-4xl font-black text-foreground">
              {careerStats.tournamentsWon}
            </span>
          </div>
          <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('stats.tournamentsWon')}
          </span>
        </div>

        {/* Stat 2: Match Win Rate */}
        <div className="flex-1 flex flex-col items-center justify-center gap-1 p-3.5 sm:p-5 text-center">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Target className="size-5 sm:size-6 shrink-0" />
            <span className="font-mono tabular-nums text-2xl sm:text-3xl md:text-4xl font-black text-foreground">
              {careerStats.matchWinRate}%
            </span>
          </div>
          <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('stats.winRate')}
          </span>
        </div>

        {/* Stat 3: Overall 3-Dart Average */}
        <div className="flex-1 flex flex-col items-center justify-center gap-1 p-3.5 sm:p-5 text-center">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Flame className="size-5 sm:size-6 shrink-0" />
            <span className="font-mono tabular-nums text-2xl sm:text-3xl md:text-4xl font-black text-foreground">
              {careerStats.overallThreeDartAvg}
            </span>
          </div>
          <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('stats.overallAvg')}
          </span>
        </div>
      </div>
    </section>
  );
}
