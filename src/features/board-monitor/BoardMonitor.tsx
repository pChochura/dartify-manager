'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useLiveBoardsAndMatches } from '@/features/tournament-live/useLiveBoardsAndMatches';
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
import { ManageMatchModal } from '@/features/manage-match/ManageMatchModal';
import { BoardQRCodeModal } from '@/features/sharing/BoardQRCodeModal';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';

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

  const { boards: localBoards, matches: localMatches, updateBoard } = useLiveBoardsAndMatches(tournamentId, initialBoards, matches);

  // Settlement and manage match dialog state
  const [selectedMatch, setSelectedMatch] = useState<MatchRow | null>(null);
  // QR Code and PIN modal state
  const [qrModalBoard, setQrModalBoard] = useState<BoardRow | null>(null);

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
              className={`rounded-2xl border transition-all duration-200 overflow-hidden flex flex-col justify-between backdrop-blur-[2px] shadow-xs ${
                isCalling
                  ? 'border-amber-500/60 bg-amber-500/[0.08] shadow-amber-500/5'
                  : isActive
                  ? 'border-emerald-500/40 bg-emerald-500/[0.04] shadow-emerald-500/5'
                  : 'border-border/40 bg-card/10'
              }`}
            >
              <div className="flex flex-col">
                {/* Board Top Header */}
                <div className="px-4 py-3 sm:px-5 border-b border-border/40 bg-muted/5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`font-mono font-black text-xs px-2 py-0.5 rounded-md border ${
                      isCalling
                        ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                        : isActive 
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' 
                        : 'bg-muted/30 text-muted-foreground border-border/40'
                    }`}>
                      #{board.board_number}
                    </span>
                    <span className="font-bold text-sm tracking-tight text-foreground truncate">
                      {tMonitor('board', { number: board.board_number })}
                    </span>
                  </div>

                  {isCalling ? (
                    <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 rounded-full border bg-amber-500/20 text-amber-300 border-amber-500/40 flex items-center gap-1.5 motion-safe:animate-pulse shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      {tMonitor('callingBadge')}
                    </span>
                  ) : !isActive ? (
                    <span className="text-[9px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-full border bg-muted/40 text-muted-foreground border-border/40 shrink-0">
                      {tMonitor('idle')}
                    </span>
                  ) : (
                    <span className="text-[9px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-full border bg-emerald-500/20 text-emerald-400 border-emerald-500/30 flex items-center gap-1.5 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      {t('boardStatus.active')}
                    </span>
                  )}
                </div>

                {/* Match Information / Active Players or Idle State */}
                {isActive && currentMatch ? (
                  <div className="flex flex-col">
                    {/* Match Round Bar */}
                    <div className="px-4 py-2 sm:px-5 border-b border-border/40 bg-card/20 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        <span>{tMonitor('roundMatch', {
                          round: currentMatch.round,
                          order: currentMatch.match_order,
                        })}</span>
                      </span>
                    </div>

                    {/* Divided Players Rows */}
                    <div className="divide-y divide-border/40">
                      <div className="px-4 py-2.5 sm:px-5 flex items-center justify-between text-xs sm:text-sm hover:bg-card/20 transition-colors">
                        {p1 ? (
                          <Link
                            href={`/player/${p1.user_id || p1.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-foreground truncate max-w-[140px] hover:underline hover:text-primary transition-colors"
                          >
                            {p1.nickname}
                          </Link>
                        ) : (
                          <span className="font-semibold text-foreground truncate max-w-[140px]">
                            P1
                          </span>
                        )}
                        <span className={`font-mono font-black text-sm sm:text-base ${isCalling ? 'text-amber-400' : 'text-primary'}`}>
                          {currentMatch.player1_legs_won}
                        </span>
                      </div>

                      <div className="px-4 py-2.5 sm:px-5 flex items-center justify-between text-xs sm:text-sm hover:bg-card/20 transition-colors">
                        {p2 ? (
                          <Link
                            href={`/player/${p2.user_id || p2.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-foreground truncate max-w-[140px] hover:underline hover:text-primary transition-colors"
                          >
                            {p2.nickname}
                          </Link>
                        ) : (
                          <span className="font-semibold text-foreground truncate max-w-[140px]">
                            P2
                          </span>
                        )}
                        <span className={`font-mono font-black text-sm sm:text-base ${isCalling ? 'text-amber-400' : 'text-primary'}`}>
                          {currentMatch.player2_legs_won}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="py-10 text-center flex flex-col items-center justify-center gap-2 text-muted-foreground/60">
                    <Target className="w-6 h-6 stroke-1" />
                    <span className="text-xs font-medium">{tMonitor('idleDesc')}</span>
                  </div>
                )}
              </div>

              {/* Station PIN & QR Code Strip */}
              <div className="flex flex-col">
                <div className="px-4 py-2 sm:px-5 border-t border-border/40 bg-muted/5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 font-mono">
                    <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-[10px] font-bold text-muted-foreground uppercase">{tMonitor('pinLabel')}</span>
                    <span className="font-black text-amber-400 tracking-wider font-mono text-xs">
                      {board.pin || '----'}
                    </span>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setQrModalBoard(board)}
                    className="h-6 px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground gap-1 rounded-md hover:bg-muted/30"
                    title={tMonitor('qrButtonTitle')}
                  >
                    <QrCode className="w-3 h-3 text-amber-400" />
                    <span>QR & PIN</span>
                  </Button>
                </div>

                {isActive && currentMatch ? (
                  <div className="p-3.5 sm:p-4 border-t border-border/40 bg-muted/5 flex flex-col gap-2">
                    <Button
                      asChild
                      size="sm"
                      className={`w-full text-xs sm:text-sm font-bold rounded-xl h-10 gap-2 text-white shadow-xs enabled:active:scale-[0.96] ${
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
                      className="w-full text-xs sm:text-sm font-semibold rounded-xl h-9.5 gap-2 border-border/40 hover:bg-muted/40 text-muted-foreground hover:text-foreground enabled:active:scale-[0.96]"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{tMonitor('settleMatch')}</span>
                    </Button>
                  </div>
                ) : null}
              </div>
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
        legsToWin={selectedMatch?.legs_to_win ?? legsToWin}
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
          updateBoard(bId, (b) => ({
            ...b,
            pin: newPin,
            pin_version: newPinVersion ?? ((b.pin_version || 1) + 1),
          }));
        }}
      />
    </div>
  );
}
