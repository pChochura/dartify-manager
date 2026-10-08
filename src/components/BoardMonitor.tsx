'use client';

import React, { useState, useEffect, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { 
  Target, 
  CheckCircle2, 
  Clock,
  Smartphone,
  QrCode,
  KeyRound,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Database } from '@/types/database';
import { ManageMatchModal } from '@/components/ManageMatchModal';
import { BoardQRCodeModal } from '@/components/BoardQRCodeModal';

type BoardRow = Database['public']['Tables']['boards']['Row'];
type MatchRow = Database['public']['Tables']['matches']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];

interface BoardMonitorProps {
  tournamentId: string;
  tournamentName?: string;
  initialBoards: BoardRow[];
  matches: MatchRow[];
  players: PlayerRow[];
  legsToWin: number;
}

export function BoardMonitor({
  tournamentId,
  tournamentName,
  initialBoards,
  matches,
  players,
  legsToWin,
}: BoardMonitorProps) {
  const t = useTranslations('Tournament');
  const tMonitor = useTranslations('Tournament.boardMonitor');
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [localBoards, setLocalBoards] = useState<BoardRow[]>(initialBoards);
  const [localMatches, setLocalMatches] = useState<MatchRow[]>(matches);

  // Settlement and manage match dialog state
  const [selectedMatch, setSelectedMatch] = useState<MatchRow | null>(null);
  // QR Code and PIN modal state
  const [qrModalBoard, setQrModalBoard] = useState<BoardRow | null>(null);

  useEffect(() => {
    setLocalBoards(initialBoards);
  }, [initialBoards]);

  useEffect(() => {
    setLocalMatches(matches);
  }, [matches]);

  // Real-time listener for boards and matches
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`board_monitor_${tournamentId}_${Date.now()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'boards',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        (payload) => {
          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as BoardRow;
            setLocalBoards((prev) =>
              prev.map((b) => (b.id === updated.id ? updated : b))
            );
          } else if (payload.eventType === 'INSERT') {
            const inserted = payload.new as BoardRow;
            setLocalBoards((prev) => {
              if (prev.some((b) => b.id === inserted.id)) return prev;
              return [...prev, inserted].sort((a, b) => a.board_number - b.board_number);
            });
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id: string };
            setLocalBoards((prev) => prev.filter((b) => b.id !== oldRow.id));
          }
          startTransition(() => {
            router.refresh();
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matches',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        (payload) => {
          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as MatchRow;
            setLocalMatches((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m))
            );
          }
          startTransition(() => {
            router.refresh();
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tournamentId, router]);

  const playerMap = new Map(players.map((p) => [p.id, p]));

  // Open settlement / manage dialog for a match
  const handleOpenSettle = (match: MatchRow) => {
    setSelectedMatch(match);
  };

  const activeBoardsCount = localBoards.filter((b) => b.status === 'active' || b.status === 'calling').length;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight">
              {tMonitor('title')}
            </h2>
            <p className="text-xs text-muted-foreground">
              {tMonitor('subtitle')}
            </p>
          </div>
        </div>

        <Badge
          variant="outline"
          className="font-mono text-xs font-semibold px-2.5 py-1 gap-1.5"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>
            {activeBoardsCount} / {localBoards.length} {t('boardsActiveBadge', { count: activeBoardsCount })}
          </span>
        </Badge>
      </div>

      {/* Grid of Board Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
        {localBoards.map((board) => {
          const currentMatch = localMatches.find(
            (m) => m.id === board.current_match_id || m.board_id === board.id
          );
          const p1 = currentMatch?.player1_id ? playerMap.get(currentMatch.player1_id) : null;
          const p2 = currentMatch?.player2_id ? playerMap.get(currentMatch.player2_id) : null;
          const isCalling = (board.status === 'calling' || currentMatch?.status === 'calling') && Boolean(currentMatch);
          const isInProgress = (board.status === 'active' || currentMatch?.status === 'in_progress') && Boolean(currentMatch);
          const isActive = isCalling || isInProgress;

          return (
            <div
              key={board.id}
              className={`rounded-2xl border transition-all duration-200 overflow-hidden flex flex-col justify-between ${
                isCalling
                  ? 'border-amber-500/60 bg-gradient-to-b from-amber-500/15 via-card/85 to-card/60 shadow-md shadow-amber-500/10'
                  : isActive
                  ? 'border-emerald-500/40 bg-gradient-to-b from-emerald-500/10 via-card/80 to-card/60 shadow-md shadow-emerald-500/5'
                  : 'border-border/60 bg-card/40'
              }`}
            >
              <div className="p-4 sm:p-5 flex flex-col gap-3.5 sm:gap-4">
                {/* Board Top Tag */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black font-mono text-xs ${
                      isCalling
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                        : isActive 
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                        : 'bg-primary/10 text-primary border border-primary/20'
                    }`}>
                      #{board.board_number}
                    </div>
                    <span className="font-bold text-sm tracking-tight">
                      {tMonitor('board', { number: board.board_number })}
                    </span>
                  </div>

                  {isCalling ? (
                    <span className="text-[10px] uppercase font-black tracking-wider px-2.5 py-1 rounded-full border bg-amber-500/20 text-amber-300 border-amber-500/40 flex items-center gap-1.5 animate-pulse">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      {tMonitor('callingBadge')}
                    </span>
                  ) : !isActive ? (
                    <span className="text-[9px] uppercase font-extrabold tracking-wider px-2.5 py-1 rounded-full border bg-muted text-muted-foreground border-border/50">
                      {tMonitor('idle')}
                    </span>
                  ) : null}
                </div>

                {/* Match Information */}
                {isActive && currentMatch ? (
                  <div className="flex flex-col gap-3 pt-3 border-t border-border/40">
                    <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                      <span>{tMonitor('roundMatch', {
                        round: currentMatch.round,
                        order: currentMatch.match_order,
                      })}</span>
                    </span>

                    {/* Players Comparison */}
                    <div className="p-3 rounded-xl bg-background/90 border border-border/60 flex flex-col gap-2 shadow-xs">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-bold truncate max-w-[130px]">
                          {p1 ? p1.nickname : 'P1'}
                        </span>
                        <span className={`font-mono font-black text-sm sm:text-base ${isCalling ? 'text-amber-400' : 'text-primary'}`}>
                          {currentMatch.player1_legs_won}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-bold truncate max-w-[130px]">
                          {p2 ? p2.nickname : 'P2'}
                        </span>
                        <span className={`font-mono font-black text-sm sm:text-base ${isCalling ? 'text-amber-400' : 'text-primary'}`}>
                          {currentMatch.player2_legs_won}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="py-7 text-center flex flex-col items-center justify-center gap-2 text-muted-foreground/60">
                    <Target className="w-6 h-6 stroke-1" />
                    <span className="text-xs font-medium">{tMonitor('idleDesc')}</span>
                  </div>
                )}

                {/* Station PIN & QR Code Strip */}
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-background/70 border border-border/60 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-mono">
                    <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-[10px] font-bold text-muted-foreground uppercase">{tMonitor('pinLabel')}</span>
                    <span className="font-black text-amber-400 tracking-wider bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 text-xs">
                      {board.pin || '----'}
                    </span>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setQrModalBoard(board)}
                    className="h-6 px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground gap-1 rounded-lg"
                    title={tMonitor('qrButtonTitle')}
                  >
                    <QrCode className="w-3 h-3 text-amber-400" />
                    <span>QR & PIN</span>
                  </Button>
                </div>
              </div>

              {isActive && currentMatch ? (
                <div className="p-4 sm:p-5 pt-0 flex flex-col gap-2.5">
                  <Button
                    asChild
                    size="sm"
                    className={`w-full text-xs sm:text-sm font-bold rounded-xl h-10 sm:h-11 gap-2 text-white shadow-xs ${
                      isCalling
                        ? 'bg-amber-600 hover:bg-amber-500'
                        : 'bg-rose-600 hover:bg-rose-500'
                    }`}
                  >
                    <Link href={`/board/${board.id}`} target="_blank">
                      <Smartphone className="w-4 h-4" />
                      <span>{isCalling ? tMonitor('startScorer') : tMonitor('openScorer')}</span>
                    </Link>
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleOpenSettle(currentMatch)}
                    className="w-full text-xs sm:text-sm font-semibold rounded-xl h-9.5 sm:h-10 gap-2 border-border/70 hover:bg-muted/40 text-muted-foreground hover:text-foreground"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{tMonitor('settleMatch')}</span>
                  </Button>
                </div>
              ) : (
                <div className="p-4 sm:p-5 pt-0 flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setQrModalBoard(board)}
                    className="w-full text-xs font-semibold rounded-xl h-9.5 gap-2 border-border/70 hover:bg-muted/50 text-muted-foreground hover:text-foreground"
                  >
                    <QrCode className="w-3.5 h-3.5 text-amber-400" />
                    <span>{tMonitor('qrButton')}</span>
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Manage Match Modal */}
      <ManageMatchModal
        tournamentId={tournamentId}
        match={selectedMatch}
        isOpen={Boolean(selectedMatch)}
        onClose={() => setSelectedMatch(null)}
        legsToWin={legsToWin}
        players={players}
        boards={localBoards}
        allMatches={localMatches}
      />

      {/* Dedicated Board QR Code & PIN Modal */}
      <BoardQRCodeModal
        board={qrModalBoard}
        isOpen={Boolean(qrModalBoard)}
        onClose={() => setQrModalBoard(null)}
        tournamentName={tournamentName}
        onPinUpdated={(bId, newPin, newPinVersion) => {
          setLocalBoards((prev) =>
            prev.map((b) =>
              b.id === bId
                ? {
                    ...b,
                    pin: newPin,
                    pin_version: newPinVersion ?? ((b.pin_version || 1) + 1),
                  }
                : b
            )
          );
        }}
      />
    </div>
  );
}
