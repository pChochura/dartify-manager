'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { broadcastTVPairing } from '@/lib/supabase/realtime';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusBadge, getTournamentStatusTone } from '@/components/StatusBadge';
import {
  Tv,
  CheckCircle2,
  ArrowRight,
  Trophy,
  ExternalLink,
  Radio,
} from '@/components/icons';
import type { ActiveTournamentSummary } from './TVConnectClient';

interface TVPairClientProps {
  initialCode: string;
  organizerTournaments?: ActiveTournamentSummary[];
  isLoggedIn?: boolean;
}

export function TVPairClient({
  initialCode,
  organizerTournaments = [],
  isLoggedIn = false,
}: TVPairClientProps) {
  const t = useTranslations('TV');
  const tTourn = useTranslations('Tournament');

  const [code, setCode] = useState(initialCode);
  const [manualSlug, setManualSlug] = useState('');
  const [broadcastingSlug, setBroadcastingSlug] = useState<string | null>(null);
  const [successSlug, setSuccessSlug] = useState<string | null>(null);

  const handleCast = async (targetSlug: string) => {
    if (!code.trim() || !targetSlug.trim()) return;
    setBroadcastingSlug(targetSlug);
    try {
      const ok = await broadcastTVPairing(code, targetSlug);
      if (ok) {
        setSuccessSlug(targetSlug);
      }
    } finally {
      setBroadcastingSlug(null);
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'in_progress':
        return tTourn('status.in_progress');
      case 'completed':
        return tTourn('status.completed');
      case 'open':
      default:
        return tTourn('status.open');
    }
  };

  if (successSlug) {
    return (
      <div className="max-w-md mx-auto w-full p-6 sm:p-8 rounded-3xl border border-border/50 bg-card/60 backdrop-blur-md shadow-2xl flex flex-col items-center text-center gap-6 my-auto">
        <div className="size-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
          <CheckCircle2 className="size-8" />
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
            {t('pair.successTitle')}
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {t('pair.successDesc', { code: code.toUpperCase() })}
          </p>
        </div>

        <div className="w-full flex flex-col gap-2.5 pt-2">
          <Button asChild className="w-full h-11 rounded-xl font-bold bg-primary hover:bg-primary/90 shadow-xs">
            <Link href="/dashboard">
              <span>{t('pair.openDashboard')}</span>
              <ArrowRight className="size-4 ml-2" />
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            className="w-full h-11 rounded-xl border-border/60 hover:bg-muted/30 font-semibold text-xs"
          >
            <Link href={`/tv/${encodeURIComponent(successSlug)}`}>
              <ExternalLink className="size-3.5 mr-2" />
              <span>{t('pair.viewOnPhone')}</span>
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto w-full flex flex-col gap-6 py-4">
      {/* Screen Target Badge */}
      <div className="p-4 rounded-2xl border border-border/50 bg-card/40 backdrop-blur-md flex items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
            <Tv className="size-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t('connect.pairingCodeLabel')}
            </span>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="TV-XXXX"
              className="font-mono text-xl font-extrabold tracking-widest text-primary bg-transparent border-0 p-0 focus:outline-none focus:ring-0 uppercase w-32"
            />
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>{t('connect.standbyBadge')}</span>
        </div>
      </div>

      {/* Active Organizer Tournaments */}
      {isLoggedIn && organizerTournaments.length > 0 ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Trophy className="size-4 text-primary" />
              <h3 className="font-bold text-sm text-foreground">
                {t('pair.selectTournament')}
              </h3>
            </div>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-muted/40 text-muted-foreground font-semibold">
              {organizerTournaments.length}
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {organizerTournaments.map((tourn) => {
              const target = tourn.public_slug || tourn.id;
              const isBroadcastingThis = broadcastingSlug === target;

              return (
                <div
                  key={tourn.id}
                  className="p-4 rounded-2xl border border-border/40 bg-card/40 hover:bg-card/70 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-xs"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-bold text-base text-foreground truncate">
                      {tourn.name}
                    </span>
                    <div className="flex items-center gap-2 mt-1.5">
                      <StatusBadge
                        tone={getTournamentStatusTone(tourn.status)}
                        live={tourn.status === 'in_progress'}
                      >
                        {getStatusLabel(tourn.status)}
                      </StatusBadge>
                      <span className="text-xs text-muted-foreground font-mono">
                        {tourn.boards_count} {t('boardsCount', { count: tourn.boards_count })}
                      </span>
                    </div>
                  </div>

                  <Button
                    type="button"
                    disabled={!!broadcastingSlug}
                    onClick={() => handleCast(target)}
                    className="h-10 px-4 rounded-xl font-bold bg-primary text-primary-foreground shadow-xs gap-2 shrink-0 enabled:active:scale-[0.97]"
                  >
                    {isBroadcastingThis ? (
                      <>
                        <Radio className="size-4 animate-spin" />
                        <span>{t('pair.broadcasting')}</span>
                      </>
                    ) : (
                      <>
                        <Tv className="size-4" />
                        <span>{t('pair.castButton')}</span>
                      </>
                    )}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Manual Tournament Slug Entry fallback */}
      <div className="p-5 rounded-2xl border border-border/40 bg-card/30 flex flex-col gap-3">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          {t('pair.manualSlugTitle')}
        </span>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manualSlug.trim()) handleCast(manualSlug.trim());
          }}
          className="flex items-center gap-2"
        >
          <Input
            type="text"
            value={manualSlug}
            onChange={(e) => setManualSlug(e.target.value)}
            placeholder={t('pair.manualSlugPlaceholder')}
            className="h-10 text-sm font-mono bg-background/50 border-border/60 rounded-xl"
          />
          <Button
            type="submit"
            disabled={!manualSlug.trim() || !!broadcastingSlug}
            className="h-10 px-4 rounded-xl font-bold bg-primary text-primary-foreground shrink-0 shadow-xs enabled:active:scale-[0.97]"
          >
            {broadcastingSlug === manualSlug.trim() ? (
              <Radio className="size-4 animate-spin" />
            ) : (
              <span>{t('pair.castManualButton')}</span>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
