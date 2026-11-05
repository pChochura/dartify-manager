'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { StatusBadge, getTournamentStatusTone } from '@/components/StatusBadge';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Radio,
  RotateCcw,
  Trophy,
} from '@/components/icons';
import { pairStationAction } from '@/app/scorer/actions';
import {
  cleanStationPairingCode,
  isStationPairingCodeValid,
  type PairingActiveTournament,
} from '@/domain/board/station';

interface StationPairClientProps {
  initialCode: string;
  organizerTournaments: PairingActiveTournament[];
  isLoggedIn: boolean;
}

export function StationPairClient({
  initialCode,
  organizerTournaments,
  isLoggedIn,
}: StationPairClientProps) {
  const t = useTranslations('ScorerHub');
  const tTourn = useTranslations('Tournament');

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

  const cleanInitial = cleanStationPairingCode(initialCode);
  const [pairingCode, setPairingCode] = useState(cleanInitial);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>(
    organizerTournaments[0]?.id || ''
  );
  const [isPermanent, setIsPermanent] = useState(false);
  const [pairingBoardNumber, setPairingBoardNumber] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{
    boardNumber: number;
    tournamentId: string;
    tournamentName: string;
    code: string;
  } | null>(null);

  const [isPending, startTransition] = useTransition();

  const activeTournament =
    organizerTournaments.find((t) => t.id === selectedTournamentId) ||
    organizerTournaments[0] ||
    null;

  const handlePair = (boardNumber: number) => {
    if (!activeTournament || isPending) return;

    const canonicalCode = cleanStationPairingCode(pairingCode);
    if (!isStationPairingCodeValid(canonicalCode)) {
      setError(t('pairStationCodePlaceholder'));
      return;
    }

    setError(null);
    setPairingBoardNumber(boardNumber);

    startTransition(async () => {
      try {
        const res = await pairStationAction({
          pairingCode: canonicalCode,
          tournamentId: activeTournament.id,
          boardNumber,
        });

        if (res.success) {
          setSuccessData({
            boardNumber,
            tournamentId: activeTournament.id,
            tournamentName: activeTournament.name,
            code: canonicalCode,
          });
        } else {
          setError(res.error || t('pairStationFailed'));
        }
      } catch (err) {
        console.error('Failed to pair station:', err);
        setError(t('pairStationConnectionError'));
      } finally {
        setPairingBoardNumber(null);
      }
    });
  };

  // State 1: Paired Successfully
  if (successData) {
    return (
      <div className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] overflow-hidden flex flex-col w-full max-w-lg mx-auto">
        <div className="p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-4">
          <CheckCircle2 className="size-14 text-primary shrink-0" />

          <div className="flex flex-col gap-1.5">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              {t('pairSuccessTitle', { number: successData.boardNumber })}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-sm">
              {t('pairSuccessDesc', {
                code: successData.code,
                number: successData.boardNumber,
              })}
            </p>
          </div>

          <div className="w-full flex flex-col gap-2.5 pt-4">
            <Button
              asChild
              className="w-full h-10 rounded-xl font-bold bg-primary text-primary-foreground gap-1.5"
            >
              <Link href={`/tournaments/${successData.tournamentId}`}>
                <span>{t('backToTournament')}</span>
                <ArrowRight className="size-4 rtl:-scale-x-100" />
              </Link>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSuccessData(null);
                setPairingCode('');
              }}
              className="w-full h-10 rounded-xl border-border/60 text-xs font-semibold hover:bg-muted/30 gap-1.5"
            >
              <RotateCcw className="size-3.5 text-muted-foreground" />
              <span>{t('pairAnotherStation')}</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // State 2: Not logged in
  if (!isLoggedIn) {
    return (
      <div className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] overflow-hidden flex flex-col w-full max-w-lg mx-auto">
        <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Radio className="size-5 text-primary shrink-0" />
            <div className="flex flex-col gap-0.5 min-w-0">
              <h3 className="text-base font-bold text-foreground truncate">
                {t('pairScreenTitle')}
              </h3>
              <p className="text-xs text-muted-foreground truncate">
                {t('targetStationLabel')}: {cleanInitial || '••••'}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4">
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {t('signInToPairDesc')}
          </p>

          <Button
            asChild
            className="w-full h-10 rounded-xl font-bold bg-primary text-primary-foreground gap-1.5"
          >
            <Link href={`/auth/login?redirectTo=${encodeURIComponent(`/scorer?pair=${cleanInitial}`)}`}>
              <span>{t('signInToPair')}</span>
              <ArrowRight className="size-4 rtl:-scale-x-100" />
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  // State 3: Logged in, but no active tournaments
  if (organizerTournaments.length === 0) {
    return (
      <div className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] overflow-hidden flex flex-col w-full max-w-lg mx-auto">
        <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Radio className="size-5 text-primary shrink-0" />
            <div className="flex flex-col gap-0.5 min-w-0">
              <h3 className="text-base font-bold text-foreground truncate">
                {t('pairScreenTitle')}
              </h3>
              <p className="text-xs text-muted-foreground truncate">
                {t('targetStationLabel')}: {cleanInitial || '••••'}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4">
          <Trophy className="size-10 text-muted-foreground stroke-1" />

          <div className="flex flex-col gap-1">
            <h4 className="text-base font-bold text-foreground">
              {t('noTournamentsFound')}
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed max-w-xs">
              {t('noTournamentsDesc')}
            </p>
          </div>

          <Button
            asChild
            variant="outline"
            className="h-9 px-4 rounded-xl border-border/60 text-xs font-semibold gap-1.5"
          >
            <Link href="/dashboard/tournaments/new">
              <span>{t('viewBoardMonitor')}</span>
              <ExternalLink className="size-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  // State 4: Ready to pair — 1-Tap Board Picker
  return (
    <div className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] overflow-hidden flex flex-col w-full max-w-lg mx-auto">
      {/* Header */}
      <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Radio className="size-5 text-primary shrink-0" />
          <div className="flex flex-col gap-0.5 min-w-0">
            <h3 className="text-base font-bold text-foreground truncate">
              {t('pairScreenTitle')}
            </h3>
            <p className="text-xs text-muted-foreground truncate">
              {t('pairScreenSubtitle', { code: cleanInitial || '••••' })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/20 border border-border/40 text-[11px] font-mono font-bold text-foreground shrink-0">
          <span>{cleanInitial || '••••'}</span>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-5">
        {/* Tournament Switcher (if multiple active tournaments) */}
        {organizerTournaments.length > 1 ? (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-muted-foreground">
              {t('switchTournament')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {organizerTournaments.map((tourn) => {
                const isSelected = tourn.id === selectedTournamentId;
                return (
                  <Button
                    key={tourn.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedTournamentId(tourn.id)}
                    className={`h-8 px-3 rounded-xl text-xs font-semibold transition-all border ${
                      isSelected
                        ? 'bg-card text-foreground font-semibold border-border/60 hover:bg-card hover:text-foreground'
                        : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                    }`}
                  >
                    {tourn.name}
                  </Button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between p-3 rounded-xl border border-border/40 bg-muted/10 gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Trophy className="size-4 text-primary shrink-0" />
              <span className="text-sm font-bold text-foreground truncate">
                {activeTournament?.name}
              </span>
            </div>
            {activeTournament && (
              <StatusBadge tone={getTournamentStatusTone(activeTournament.status)}>
                {getStatusLabel(activeTournament.status)}
              </StatusBadge>
            )}
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 flex items-center gap-2 text-xs text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Board Buttons Grid */}
        <div className="flex flex-col gap-2.5">
          <span className="text-xs font-semibold text-foreground">
            {t('selectBoardToLaunch')}
          </span>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {activeTournament?.boards.map((board) => {
              const isThisPairing = isPending && pairingBoardNumber === board.board_number;
              const activeMatch = activeTournament.activeMatches.find(
                (m) => m.board_id === board.id
              );

              return (
                <Button
                  key={board.id}
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => handlePair(board.board_number)}
                  className="p-3.5 rounded-xl border border-border/40 bg-card/40 hover:bg-card/70 hover:border-border/60 transition-all flex flex-col items-center justify-center gap-1.5 text-center min-h-[84px] h-auto whitespace-normal disabled:opacity-50"
                >
                  {isThisPairing ? (
                    <Loader2 className="size-5 animate-spin text-primary" />
                  ) : (
                    <span className="font-mono font-black text-xl text-foreground">
                      #{board.board_number}
                    </span>
                  )}

                  <span className="text-[11px] font-medium truncate w-full text-muted-foreground">
                    {activeMatch ? (
                      activeMatch.player1_name && activeMatch.player2_name ? (
                        `${activeMatch.player1_name} vs ${activeMatch.player2_name}`
                      ) : (
                        t('stationStatusInPlay')
                      )
                    ) : (
                      t('stationStatusIdle')
                    )}
                  </span>
                </Button>
              );
            })}
          </div>
        </div>

        {/* Permanent Device Checkbox */}
        <div className="flex items-center gap-2 pt-3 border-t border-border/40">
          <Checkbox
            id="sticky-pair-device"
            checked={isPermanent}
            onCheckedChange={(checked) => setIsPermanent(Boolean(checked))}
            className="rounded-full"
          />
          <Label
            htmlFor="sticky-pair-device"
            className="text-xs text-muted-foreground cursor-pointer select-none"
          >
            {t('permanentBindingNote')}
          </Label>
        </div>
      </div>
    </div>
  );
}
