'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { QRCodeSVG } from 'qrcode.react';
import { useShareOrigin } from '@/features/sharing/useShareOrigin';
import { subscribeToTVPairing } from '@/lib/supabase/realtime';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusBadge, getTournamentStatusTone } from '@/components/StatusBadge';
import {
  Tv,
  Smartphone,
  Maximize,
  Minimize,
  ArrowRight,
  Sparkles,
  Radio,
  Search,
  Trophy,
} from '@/components/icons';

export interface ActiveTournamentSummary {
  id: string;
  name: string;
  public_slug: string | null;
  status: string;
  boards_count: number;
}

interface TVConnectClientProps {
  organizerTournaments?: ActiveTournamentSummary[];
  isOrganizerLoggedIn?: boolean;
}

function generatePairingCode(): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let random = '';
  for (let i = 0; i < 4; i++) {
    random += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `TV-${random}`;
}

export function TVConnectClient({
  organizerTournaments = [],
  isOrganizerLoggedIn = false,
}: TVConnectClientProps) {
  const t = useTranslations('TV');
  const tTourn = useTranslations('Tournament');
  const router = useRouter();
  const { effectiveOrigin } = useShareOrigin();

  const [pairingCode, setPairingCode] = useState<string>('');
  const [slugInput, setSlugInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [connectingSlug, setConnectingSlug] = useState<string | null>(null);

  // Initialize pairing code on client mount (sessionStorage-persisted)
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem('dartify_tv_pair_code');
      if (stored && /^TV-[A-Z0-9]{4}$/.test(stored)) {
        setPairingCode(stored);
        return;
      }
    } catch {
      // no-op
    }
    const newCode = generatePairingCode();
    setPairingCode(newCode);
    try {
      sessionStorage.setItem('dartify_tv_pair_code', newCode);
    } catch {
      // no-op
    }
  }, []);

  // Listen for fullscreen state changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  // Subscribe to Realtime broadcast pairing
  useEffect(() => {
    if (!pairingCode) return;

    const unsubscribe = subscribeToTVPairing(pairingCode, (slug) => {
      setConnectingSlug(slug);
      router.push(`/tv/${encodeURIComponent(slug)}`);
    });

    return () => {
      unsubscribe();
    };
  }, [pairingCode, router]);

  const handleLaunch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = slugInput.trim().replace(/^\/tv\//, '').replace(/^\//, '');
    if (!clean) return;
    router.push(`/tv/${encodeURIComponent(clean)}`);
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

  const originUrl = effectiveOrigin || (typeof window !== 'undefined' ? window.location.origin : '');
  const pairUrl = `${originUrl}/tv/pair?code=${encodeURIComponent(pairingCode)}`;

  return (
    <div className="min-h-[82vh] flex flex-col justify-between max-w-5xl mx-auto w-full gap-8 py-2">
      {/* Top Standby Bar */}
      <div className="flex items-center justify-between gap-4 pb-2 border-b border-border/40 shrink-0">
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
            <Tv className="size-5" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-bold text-base text-foreground tracking-tight">
                {t('connect.title')}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>{t('connect.standbyBadge')}</span>
              </span>
            </div>
            <span className="text-xs text-muted-foreground hidden sm:inline">
              {t('connect.subtitle')}
            </span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={toggleFullscreen}
          className="h-9 px-3.5 rounded-xl border-border/60 hover:bg-muted/30 font-semibold gap-2 shadow-xs text-xs"
        >
          {isFullscreen ? <Minimize className="size-3.5" /> : <Maximize className="size-3.5" />}
          <span>{isFullscreen ? t('exitFullscreen') : t('fullscreen')}</span>
        </Button>
      </div>

      {/* Connecting Overlay Banner if triggered */}
      {connectingSlug && (
        <div className="p-4 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center gap-3 text-primary animate-pulse">
          <Radio className="size-5 animate-spin" />
          <span className="font-bold text-sm sm:text-base">
            {t('connect.connectingStatus', { name: connectingSlug })}
          </span>
        </div>
      )}

      {/* Main 2-Column TV Connect Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-stretch flex-1">
        {/* Method 1: Scan to Cast from Phone */}
        <div className="rounded-3xl border border-border/50 bg-card/40 backdrop-blur-md p-6 sm:p-8 flex flex-col items-center justify-between text-center gap-6 shadow-xl relative overflow-hidden group">
          <div className="flex flex-col items-center gap-2">
            <div className="size-10 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-1">
              <Smartphone className="size-5" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
              {t('connect.scanTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-sm leading-relaxed">
              {t('connect.scanDesc', { url: '/tv/pair' })}
            </p>
          </div>

          {/* High-Contrast QR Code */}
          <div className="p-4 bg-white rounded-2xl shadow-md border border-white/20 transition-transform duration-300 group-hover:scale-[1.02]">
            {pairingCode ? (
              <QRCodeSVG value={pairUrl} size={180} level="M" />
            ) : (
              <div className="size-[180px] bg-muted/20 animate-pulse rounded-lg" />
            )}
          </div>

          {/* Screen Pairing Code & Listener Indicator */}
          <div className="flex flex-col items-center gap-2 w-full">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t('connect.pairingCodeLabel')}
            </span>
            <div className="px-5 py-2 rounded-2xl bg-muted/30 border border-border/40 font-mono text-3xl sm:text-4xl font-extrabold tracking-widest text-primary shadow-inner">
              {pairingCode || '••••'}
            </div>

            <div className="inline-flex items-center gap-2 mt-2 text-xs text-muted-foreground font-medium">
              <span className="relative flex size-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full size-2 bg-emerald-500" />
              </span>
              <span>{t('connect.waitingStatus')}</span>
            </div>
          </div>
        </div>

        {/* Method 2: Direct Entry or Quick Launch from Account */}
        <div className="rounded-3xl border border-border/50 bg-card/40 backdrop-blur-md p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-xl">
          {/* Direct Input */}
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-2xl bg-muted/40 border border-border/50 flex items-center justify-center text-foreground">
                <Search className="size-5 text-muted-foreground" />
              </div>
              <div className="flex flex-col">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
                  {t('connect.directTitle')}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t('connect.directDesc')}
                </p>
              </div>
            </div>

            <form onSubmit={handleLaunch} className="flex flex-col sm:flex-row gap-2.5 mt-2">
              <div className="relative flex-1">
                <Search className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input
                  type="text"
                  value={slugInput}
                  onChange={(e) => setSlugInput(e.target.value)}
                  placeholder={t('connect.slugPlaceholder')}
                  className="pl-10 h-11 sm:h-12 text-sm sm:text-base font-mono bg-background/50 border-border/60 rounded-xl placeholder:text-muted-foreground focus-visible:border-primary"
                />
              </div>
              <Button
                type="submit"
                disabled={!slugInput.trim()}
                className="h-11 sm:h-12 px-5 rounded-xl font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs shrink-0 gap-1.5 enabled:active:scale-[0.97]"
              >
                <span>{t('connect.launchButton')}</span>
                <ArrowRight className="size-4" />
              </Button>
            </form>
          </div>

          {/* Active Organizer Tournaments (if logged in on this device) */}
          {isOrganizerLoggedIn && organizerTournaments.length > 0 ? (
            <div className="border-t border-border/40 pt-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="size-4 text-primary" />
                  <span className="text-xs font-bold text-foreground uppercase tracking-wider">
                    {t('connect.myTournaments')}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-primary/10 text-primary">
                  {organizerTournaments.length}
                </span>
              </div>

              <div className="flex flex-col gap-2 max-h-56 overflow-y-auto stylized-scrollbar pr-1">
                {organizerTournaments.map((tourn) => {
                  const target = tourn.public_slug || tourn.id;
                  return (
                    <div
                      key={tourn.id}
                      className="p-3 rounded-xl border border-border/40 bg-muted/10 hover:bg-muted/20 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-bold text-sm text-foreground truncate">
                          {tourn.name}
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                          <StatusBadge
                            tone={getTournamentStatusTone(tourn.status)}
                            live={tourn.status === 'in_progress'}
                          >
                            {getStatusLabel(tourn.status)}
                          </StatusBadge>
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {tourn.boards_count} {t('boardsCount', { count: tourn.boards_count })}
                          </span>
                        </div>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        onClick={() => router.push(`/tv/${encodeURIComponent(target)}`)}
                        className="h-8 px-3 rounded-lg font-bold gap-1 text-xs shrink-0 shadow-xs enabled:active:scale-[0.96]"
                      >
                        <Tv className="size-3.5" />
                        <span>{t('connect.launchOnThisScreen')}</span>
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="border-t border-border/40 pt-5 flex items-center gap-3 text-xs text-muted-foreground">
              <Sparkles className="size-4 text-primary shrink-0" />
              <span>{t('connect.organizerTip')}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
