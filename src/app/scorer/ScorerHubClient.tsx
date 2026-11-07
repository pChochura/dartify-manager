'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Play,
  Radio,
  RotateCcw,
  Search,
  Smartphone,
  Target,
  Wifi,
  X,
} from '@/components/icons';
import {
  generateStationPairingCode,
  type ActiveVenueOption,
  type StationPairingPayload,
} from '@/domain/board/station';
import {
  bindStationDeviceAction,
  lookupTournamentBySlugAction,
  unbindStationDeviceAction,
} from './actions';
import {
  forgetStationBinding,
  rememberStationBinding,
} from '@/lib/browser/station-storage';
import { rememberTournamentDevice } from '@/lib/browser/tournament-auth-storage';
import { subscribeToStationPairing } from '@/lib/supabase/realtime';
import { useShareOrigin } from '@/features/sharing/useShareOrigin';
import type {
  RefereeAssignedMatch,
  OrganizerActiveTournamentInfo,
  NearbyWifiTournament,
} from '@/infrastructure/supabase/read-models/scorer-views';

interface ScorerHubClientProps {
  refereeMatches: RefereeAssignedMatch[];
  organizerTournament: OrganizerActiveTournamentInfo | null;
  isOrganizer: boolean;
  savedVenue?: { id: string; name: string } | null;
  savedBoardNumber?: number | null;
  savedTournamentId?: string | null;
  savedIsSticky?: boolean;
  activeVenues?: ActiveVenueOption[];
  nearbyWifiTournaments?: NearbyWifiTournament[];
  clientIp?: string | null;
}

export function ScorerHubClient({
  refereeMatches,
  organizerTournament,
  savedVenue,
  savedBoardNumber,
  savedIsSticky = false,
  nearbyWifiTournaments = [],
}: ScorerHubClientProps) {
  const router = useRouter();
  const t = useTranslations('ScorerHub');
  const { effectiveOrigin } = useShareOrigin();

  const [pairingCode, setPairingCode] = useState<string>('');
  const [pairedSuccessData, setPairedSuccessData] = useState<{
    boardNumber: number;
    tournamentName: string;
  } | null>(null);

  const [isCopiedCode, setIsCopiedCode] = useState(false);
  const [isCopiedPairUrl, setIsCopiedPairUrl] = useState(false);
  const [slugQuery, setSlugQuery] = useState('');
  const [selectedManualBoard, setSelectedManualBoard] = useState<number>(1);
  const [isPermanentStation, setIsPermanentStation] = useState(savedIsSticky);
  const [isDisconnecting, startTransition] = useTransition();

  const pairUrl = effectiveOrigin
    ? `${effectiveOrigin}/scorer?pair=${pairingCode}`
    : `/scorer?pair=${pairingCode}`;

  // Initialize station pairing code from sessionStorage or generate a fresh one
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem('dartify_station_pair_code');
      if (stored && /^[2-9A-Z]{4}$/.test(stored)) {
        setPairingCode(stored);
        return;
      }
    } catch {
      // no-op
    }
    const fresh = generateStationPairingCode();
    setPairingCode(fresh);
    try {
      sessionStorage.setItem('dartify_station_pair_code', fresh);
    } catch {
      // no-op
    }
  }, []);

  // Listen to remote pairing broadcast from organizer phone/dashboard
  useEffect(() => {
    if (!pairingCode) return;

    const unsubscribe = subscribeToStationPairing(pairingCode, async (payload: StationPairingPayload) => {
      setPairedSuccessData({
        boardNumber: payload.boardNumber,
        tournamentName: payload.tournamentName,
      });

      // Persist local browser storage and cookie
      rememberStationBinding({
        venueId: payload.organizerId,
        boardNumber: payload.boardNumber,
        tournamentId: payload.tournamentId,
        isSticky: isPermanentStation,
      });

      if (payload.authToken) {
        rememberTournamentDevice(payload.tournamentId, payload.authToken);
      }

      await bindStationDeviceAction({
        venueId: payload.organizerId,
        boardNumber: payload.boardNumber,
        tournamentId: payload.tournamentId,
        authToken: payload.authToken,
        isSticky: isPermanentStation,
      });

      // Launch board station
      setTimeout(() => {
        router.replace(`/scorer?board=${payload.boardNumber}&tournament=${encodeURIComponent(payload.tournamentId)}`);
        router.refresh();
      }, 1000);
    });

    return () => {
      unsubscribe();
    };
  }, [pairingCode, isPermanentStation, router]);

  const handleRegeneratePairingCode = () => {
    const fresh = generateStationPairingCode();
    setPairingCode(fresh);
    try {
      sessionStorage.setItem('dartify_station_pair_code', fresh);
    } catch {
      // no-op
    }
  };

  const handleCopyCode = async () => {
    if (!pairingCode) return;
    try {
      await navigator.clipboard.writeText(pairingCode);
      setIsCopiedCode(true);
      setTimeout(() => setIsCopiedCode(false), 2000);
    } catch {
      // no-op
    }
  };

  const handleCopyPairUrl = async () => {
    if (!pairUrl) return;
    try {
      await navigator.clipboard.writeText(pairUrl);
      setIsCopiedPairUrl(true);
      setTimeout(() => setIsCopiedPairUrl(false), 2000);
    } catch {
      // no-op
    }
  };

  const handleClearStation = () => {
    startTransition(async () => {
      forgetStationBinding();
      await unbindStationDeviceAction();
      router.refresh();
    });
  };

  const handleConnectWifiBoard = (tournament: NearbyWifiTournament, boardNum: number) => {
    startTransition(async () => {
      rememberStationBinding({
        venueId: tournament.organizerId,
        boardNumber: boardNum,
        tournamentId: tournament.id,
        isSticky: isPermanentStation,
      });

      await bindStationDeviceAction({
        venueId: tournament.organizerId,
        boardNumber: boardNum,
        tournamentId: tournament.id,
        isSticky: isPermanentStation,
      });

      router.replace(`/scorer?board=${boardNum}&tournament=${encodeURIComponent(tournament.id)}`);
      router.refresh();
    });
  };

  const handleConnectManual = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = slugQuery.trim().replace(/^\//, '');
    if (!clean) return;

    startTransition(async () => {
      const lookup = await lookupTournamentBySlugAction(clean);
      if (lookup.found && lookup.tournamentId) {
        rememberStationBinding({
          venueId: lookup.organizerId,
          boardNumber: selectedManualBoard,
          tournamentId: lookup.tournamentId,
          isSticky: isPermanentStation,
        });

        await bindStationDeviceAction({
          venueId: lookup.organizerId,
          boardNumber: selectedManualBoard,
          tournamentId: lookup.tournamentId,
          isSticky: isPermanentStation,
        });

        router.replace(`/scorer?board=${selectedManualBoard}&tournament=${encodeURIComponent(lookup.tournamentId)}`);
      } else {
        router.push(`/tournaments/${encodeURIComponent(clean)}`);
      }
      router.refresh();
    });
  };

  const presetBoards = [1, 2, 3, 4, 5, 6, 7, 8];

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* 1. Mode B: Assigned Referee Matches Hero (If Logged-in Referee) */}
      {refereeMatches.length > 0 && (
        <section className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] overflow-hidden flex flex-col w-full">
          <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="size-2 rounded-full bg-emerald-500 shrink-0" />
              <div className="flex flex-col gap-0.5 min-w-0">
                <h3 className="text-base font-bold text-foreground truncate">
                  {t('refereeDutyTitle')}
                </h3>
                <p className="text-xs text-muted-foreground truncate">
                  {t('refereeDutySubtitle')}
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y divide-border/40">
            {refereeMatches.map((item) => {
              const p1Name = item.player1?.nickname || 'P1';
              const p2Name = item.player2?.nickname || 'P2';
              const boardLabel = item.board
                ? t('stationBoardTitle', { number: item.board.board_number })
                : null;

              return (
                <div
                  key={item.match.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/10 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-primary truncate">
                        {item.tournament.name}
                      </span>
                      {boardLabel && (
                        <span className="px-2 py-0.5 rounded-md bg-muted/20 text-foreground font-mono font-bold text-xs border border-border/40 shrink-0">
                          {boardLabel}
                        </span>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-foreground mt-0.5 truncate">
                      {t('matchVs', { p1: p1Name, p2: p2Name })}
                    </h4>
                    <span className="text-[11px] font-mono text-muted-foreground mt-0.5 block">
                      {item.match.status === 'calling'
                        ? t('stationStatusCalling')
                        : `Leg ${item.match.current_leg} (${item.match.player1_legs_won}-${item.match.player2_legs_won})`}
                    </span>
                  </div>

                  <Button
                    asChild
                    size="sm"
                    className="h-9 px-4 rounded-xl font-bold gap-1.5 bg-primary text-primary-foreground shrink-0 self-start sm:self-auto"
                  >
                    <Link href={`/match/${item.match.id}?from=/scorer`}>
                      <span>{t('refereeScoreBtn')}</span>
                      <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                    </Link>
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Organizer Active Tournament Stations Monitor (If Logged-in Organizer) */}
      {organizerTournament && organizerTournament.boards.length > 0 && (
        <section className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] overflow-hidden flex flex-col w-full">
          <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Target className="size-5 text-primary shrink-0" />
              <div className="flex flex-col gap-0.5 min-w-0">
                <h3 className="text-base font-bold text-foreground truncate">
                  {t('organizerBoardsTitle')}
                </h3>
                <p className="text-xs text-muted-foreground truncate">
                  {t('organizerBoardsSubtitle', { tournament: organizerTournament.tournament.name })}
                </p>
              </div>
            </div>

            <Button
              asChild
              size="sm"
              variant="outline"
              className="h-8 px-3 rounded-xl border-border/60 text-xs font-semibold gap-1.5 shrink-0"
            >
              <Link href={`/tournaments/${organizerTournament.tournament.id}`}>
                <span>{t('viewBoardMonitor')}</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>

          <div className="p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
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
              const ref = activeMatch?.referee_id
                ? organizerTournament.playerMap[activeMatch.referee_id]
                : null;

              return (
                <div
                  key={board.id}
                  className="p-3.5 rounded-2xl border border-border/40 bg-card/40 flex flex-col justify-between gap-3 text-center"
                >
                  <div className="flex flex-col items-center gap-1 min-w-0">
                    <span className="font-mono font-black text-xl text-foreground">
                      #{board.board_number}
                    </span>

                    {activeMatch ? (
                      <div className="flex flex-col items-center min-w-0 w-full mt-1">
                        <span className="text-xs font-semibold truncate w-full text-foreground">
                          {p1?.nickname || 'P1'} vs {p2?.nickname || 'P2'}
                        </span>
                        {ref && (
                          <span className="text-[10px] text-muted-foreground truncate w-full">
                            {t('refereeShort')}: {ref.nickname}
                          </span>
                        )}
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

      {/* 3. Sticky / Saved Device Quick Resume (High-Priority Direct Entry for Returning Tablets) */}
      {savedVenue && savedBoardNumber && (
        <section className="rounded-2xl border border-primary/30 bg-card/40 backdrop-blur-[2px] overflow-hidden flex flex-col w-full shadow-xs">
          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-11 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center font-mono font-bold text-primary text-base shrink-0">
                #{savedBoardNumber}
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <h3 className="text-base font-bold text-foreground truncate">
                  {t('resumeSavedBoard', { number: savedBoardNumber, venue: savedVenue.name })}
                </h3>
                <p className="text-xs text-muted-foreground truncate">
                  {t('stickyDeviceLabel', { number: savedBoardNumber })}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
              <Button
                asChild
                size="sm"
                className="h-9 px-4 rounded-xl text-xs font-bold gap-1.5 bg-primary text-primary-foreground"
              >
                <Link href={`/scorer?board=${savedBoardNumber}&venue=${encodeURIComponent(savedVenue.id)}`}>
                  <span>{t('launchStationBtn')}</span>
                  <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                </Link>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDisconnecting}
                onClick={handleClearStation}
                className="h-9 px-2.5 rounded-xl border-border/60 text-xs font-semibold text-muted-foreground hover:text-destructive"
                title={t('forgetDevice')}
                aria-label={t('forgetDevice')}
              >
                {isDisconnecting ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* 4. Wi-Fi Proximity Detected Tournaments (Auto-Discovered from Shared IP) */}
      {nearbyWifiTournaments.length > 0 && (
        <section className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] overflow-hidden flex flex-col w-full">
          <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Wifi className="size-5 text-primary shrink-0" />
              <div className="flex flex-col gap-0.5 min-w-0">
                <h3 className="text-base font-bold text-foreground truncate">
                  {t('wifiDetectedTitle')}
                </h3>
                <p className="text-xs text-muted-foreground truncate">
                  {t('wifiDetectedDesc')}
                </p>
              </div>
            </div>

            <Badge
              variant="outline"
              className="text-[10px] font-mono font-bold border-border/40 bg-muted/20 text-muted-foreground shrink-0"
            >
              {t('wifiBadge')}
            </Badge>
          </div>

          <div className="divide-y divide-border/40">
            {nearbyWifiTournaments.map((tourn) => (
              <div
                key={tourn.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/10 transition-colors"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block truncate">
                    {tourn.venueName || t('venueFallback')}
                  </span>
                  <h4 className="text-base font-bold text-foreground truncate">
                    {tourn.name}
                  </h4>
                </div>

                {/* Available Board Buttons */}
                <div className="flex items-center flex-wrap gap-1.5 shrink-0">
                  {tourn.availableBoards.map((bNum) => (
                    <Button
                      key={bNum}
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isDisconnecting}
                      onClick={() => handleConnectWifiBoard(tourn, bNum)}
                      className="h-8 px-3 rounded-xl border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60 text-xs font-mono font-bold transition-all"
                    >
                      {t('wifiLaunchBoard', { number: bNum })}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Match / Ad-Hoc Match Launcher Card */}
      <section className="rounded-2xl border border-border/40 bg-card/25 backdrop-blur-[2px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Target className="size-6 text-primary shrink-0" />
          <div className="flex flex-col min-w-0">
            <h4 className="text-sm font-bold text-foreground">
              {t('quickMatchCardTitle')}
            </h4>
            <p className="text-xs text-muted-foreground">
              {t('quickMatchCardDesc')}
            </p>
          </div>
        </div>

        <Button asChild size="sm" className="h-8 px-4 rounded-xl font-bold text-xs gap-1.5 shrink-0 bg-primary-solid text-primary-foreground hover:bg-primary-solid/90">
          <Link href="/play">
            <Play className="size-3.5" />
            <span>{t('quickMatchCTA')}</span>
          </Link>
        </Button>
      </section>

      {/* 5. Station Connect Mode Switcher (Tier 2 Tabs: Wireless Pair vs Manual Connect) */}
      <Tabs defaultValue="pair" className="w-full flex flex-col gap-3">
        <div className="flex items-center justify-center w-full">
          <TabsList variant="default" className="grid grid-cols-2 w-full sm:w-auto">
            <TabsTrigger value="pair" className="gap-2">
              <Radio className="size-3.5" />
              <span>{t('tabWirelessPair')}</span>
            </TabsTrigger>
            <TabsTrigger value="manual" className="gap-2">
              <Search className="size-3.5" />
              <span>{t('tabManualConnect')}</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Zero-Typing Remote Station Pairing */}
        <TabsContent value="pair" className="mt-0 w-full">
          <section className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] overflow-hidden flex flex-col w-full">
            {/* Unified Card Header */}
            <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Radio className="size-5 text-primary shrink-0" />
                <div className="flex flex-col gap-0.5 min-w-0">
                  <h3 className="text-base font-bold text-foreground truncate">
                    {t('stationPairTitle')}
                  </h3>
                  <p className="text-xs text-muted-foreground truncate">
                    {t('stationPairDesc')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/20 border border-border/40 text-[11px] font-mono text-muted-foreground shrink-0">
                <Loader2 className="size-3 text-primary animate-spin shrink-0" />
                <span>{t('listeningPairing')}</span>
              </div>
            </div>

            {pairedSuccessData ? (
              <div className="p-8 sm:p-12 flex flex-col items-center justify-center text-center gap-3 animate-in fade-in zoom-in-95 duration-200">
                <CheckCircle2 className="size-10 text-primary" />
                <h3 className="text-xl font-bold text-foreground">
                  {t('pairedSuccess', { number: pairedSuccessData.boardNumber })}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {pairedSuccessData.tournamentName}
                </p>
              </div>
            ) : (
              <div className="flex flex-col">
                {/* Two-Column Pairing Code & QR Hero (Using Hairline Dividers, Never Nested Boxes) */}
                <div className="flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-border/40">
                  {/* Column 1: Pairing Code & Actions */}
                  <div className="p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4 flex-1">
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        {t('pairingCodeLabel')}
                      </span>
                      <div className="font-mono text-4xl sm:text-5xl font-black tracking-widest text-foreground select-all py-1">
                        {pairingCode || '••••'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleCopyCode}
                        className="h-9 px-4 rounded-xl border-border/60 hover:bg-muted/30 text-xs font-semibold gap-1.5"
                      >
                        {isCopiedCode ? (
                          <>
                            <Check className="size-3.5 text-emerald-400" />
                            <span className="text-emerald-400 font-semibold">{t('copiedCode')}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="size-3.5 text-muted-foreground" />
                            <span>{t('copyCode')}</span>
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleRegeneratePairingCode}
                        className="h-9 px-3 rounded-xl border-border/60 hover:bg-muted/30 text-xs font-semibold gap-1.5"
                        title={t('regenerateCode')}
                      >
                        <RotateCcw className="size-3.5 text-muted-foreground" />
                        <span>{t('regenerateCode')}</span>
                      </Button>
                    </div>

                    <p className="text-xs text-muted-foreground text-center leading-relaxed max-w-xs">
                      {t('pairCodeHelper')}
                    </p>
                  </div>

                  {/* Column 2: Crisp QR Code Section */}
                  <div className="p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-3.5 flex-1">
                    <div className="p-3 rounded-2xl bg-white border border-border/40 flex items-center justify-center shrink-0">
                      <QRCodeSVG
                        value={pairUrl}
                        size={144}
                        level="H"
                        includeMargin={true}
                        bgColor="#ffffff"
                        fgColor="#09090b"
                        className="max-w-full h-auto"
                      />
                    </div>

                    <p className="text-xs text-muted-foreground text-center leading-relaxed max-w-xs">
                      {t('pairFromPhoneHint')}
                    </p>
                  </div>
                </div>

                {/* Bottom URL Strip */}
                <div className="w-full flex items-center justify-between gap-2 px-4 sm:px-5 py-2.5 border-t border-border/40 bg-muted/5 min-w-0">
                  <span className="font-mono text-xs text-muted-foreground truncate select-all px-1 min-w-0">
                    {pairUrl}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCopyPairUrl}
                    className="rounded-lg shrink-0 gap-1 text-xs h-7 px-2.5 enabled:active:scale-[0.96]"
                  >
                    {isCopiedPairUrl ? (
                      <>
                        <Check className="size-3.5 text-emerald-400" />
                        <span className="text-emerald-400 font-semibold">{t('linkCopied')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" />
                        <span>{t('copyLink')}</span>
                      </>
                    )}
                  </Button>
                </div>

                {/* Sticky Device Checkbox for Wireless Mode */}
                <div className="flex items-center justify-center gap-2 px-4 py-3 border-t border-border/40 bg-muted/5">
                  <Checkbox
                    id="sticky-checkbox-pair"
                    checked={isPermanentStation}
                    onCheckedChange={(checked) => setIsPermanentStation(Boolean(checked))}
                    className="rounded-full"
                  />
                  <Label
                    htmlFor="sticky-checkbox-pair"
                    className="text-xs text-muted-foreground cursor-pointer select-none"
                  >
                    {t('rememberPermanently')}
                  </Label>
                </div>
              </div>
            )}
          </section>
        </TabsContent>

        {/* Tab 2: Manual Setup Fallback: Slug / Code + Board Selector */}
        <TabsContent value="manual" className="mt-0 w-full">
          <section className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] overflow-hidden flex flex-col w-full">
            {/* Unified Card Header */}
            <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Smartphone className="size-5 text-primary shrink-0" />
                <div className="flex flex-col gap-0.5 min-w-0">
                  <h3 className="text-base font-bold text-foreground truncate">
                    {t('directLaunchTitle')}
                  </h3>
                  <p className="text-xs text-muted-foreground truncate">
                    {t('directConnectDesc')}
                  </p>
                </div>
              </div>
            </div>

            {/* Body with Hairline Dividers */}
            <form onSubmit={handleConnectManual} className="p-5 flex flex-col gap-5">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    type="text"
                    value={slugQuery}
                    onChange={(e) => setSlugQuery(e.target.value)}
                    placeholder={t('slugPlaceholder')}
                    className="pl-10 pr-9 h-11 rounded-xl bg-card/50 border border-border/60 hover:border-border/80 focus-visible:border-border text-sm font-medium font-mono"
                  />
                  {slugQuery && (
                    <IconButton
                      label={t('clear')}
                      size="sm"
                      onClick={() => setSlugQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </IconButton>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={!slugQuery.trim() || isDisconnecting}
                  className="h-11 px-5 rounded-xl text-xs font-bold shrink-0 gap-1.5"
                >
                  <span>{t('connectBtn')}</span>
                  <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                </Button>
              </div>

              {/* Board Selector Pills with Divider */}
              <div className="flex flex-col gap-2.5 pt-4 border-t border-border/40">
                <span className="text-xs font-semibold text-muted-foreground">
                  {t('orManualBoard')}
                </span>
                <div className="grid grid-cols-4 sm:flex sm:items-center gap-1.5">
                  {presetBoards.map((bNum) => {
                    const isSelected = selectedManualBoard === bNum;
                    return (
                      <Button
                        key={bNum}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedManualBoard(bNum)}
                        className={`h-8 px-3.5 rounded-xl font-mono text-xs font-bold transition-all ${
                          isSelected
                            ? 'bg-card text-foreground font-semibold border-border/60 shadow-xs'
                            : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                        }`}
                      >
                        #{bNum}
                      </Button>
                    );
                  })}
                </div>
              </div>

              {/* Sticky Device Checkbox with Divider */}
              <div className="flex items-center gap-2 pt-4 border-t border-border/40">
                <Checkbox
                  id="sticky-checkbox-manual"
                  checked={isPermanentStation}
                  onCheckedChange={(checked) => setIsPermanentStation(Boolean(checked))}
                  className="rounded-full"
                />
                <Label
                  htmlFor="sticky-checkbox-manual"
                  className="text-xs text-muted-foreground cursor-pointer select-none"
                >
                  {t('rememberPermanently')}
                </Label>
              </div>
            </form>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
