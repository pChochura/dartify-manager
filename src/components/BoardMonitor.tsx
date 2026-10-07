'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { 
  Trophy, 
  Target, 
  Swords, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  Loader2 
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Database } from '@/types/database';
import { advanceMatchWinnerAction, walkoverMatchAction } from '@/app/dashboard/tournaments/actions';

type BoardRow = Database['public']['Tables']['boards']['Row'];
type MatchRow = Database['public']['Tables']['matches']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];

interface BoardMonitorProps {
  tournamentId: string;
  initialBoards: BoardRow[];
  matches: MatchRow[];
  players: PlayerRow[];
  legsToWin: number;
}

export function BoardMonitor({
  tournamentId,
  initialBoards,
  matches,
  players,
  legsToWin,
}: BoardMonitorProps) {
  const t = useTranslations('Tournament');
  const tBracket = useTranslations('Tournament.bracket');
  const tMonitor = useTranslations('Tournament.boardMonitor');
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [localBoards, setLocalBoards] = useState<BoardRow[]>(initialBoards);
  const [localMatches, setLocalMatches] = useState<MatchRow[]>(matches);

  // Settlement dialog state
  const [selectedMatch, setSelectedMatch] = useState<MatchRow | null>(null);
  const [p1Legs, setP1Legs] = useState<number>(legsToWin);
  const [p2Legs, setP2Legs] = useState<number>(0);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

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

  // Open settlement dialog for a match
  const handleOpenSettle = (match: MatchRow) => {
    setSelectedMatch(match);
    setActionError(null);
    setWinnerId(match.player1_id);
    setP1Legs(legsToWin);
    setP2Legs(Math.max(0, legsToWin - 1));
  };

  const handleConfirmWinner = async () => {
    if (!selectedMatch || !winnerId) return;
    setIsSubmitting(true);
    setActionError(null);

    try {
      const res = await advanceMatchWinnerAction(
        tournamentId,
        selectedMatch.id,
        winnerId,
        {
          player1LegsWon: p1Legs,
          player2LegsWon: p2Legs,
        }
      );

      if (res?.error) {
        setActionError(res.error);
      } else {
        setSelectedMatch(null);
        startTransition(() => {
          router.refresh();
        });
      }
    } catch {
      setActionError('Failed to record match result.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWalkover = async (awardedWinnerId: string) => {
    if (!selectedMatch) return;
    setIsSubmitting(true);
    setActionError(null);

    try {
      const res = await walkoverMatchAction(
        tournamentId,
        selectedMatch.id,
        awardedWinnerId
      );

      if (res?.error) {
        setActionError(res.error);
      } else {
        setSelectedMatch(null);
        startTransition(() => {
          router.refresh();
        });
      }
    } catch {
      setActionError('Failed to award walkover.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeBoardsCount = localBoards.filter((b) => b.status === 'active').length;

  return (
    <div className="flex flex-col gap-4">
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
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>
            {activeBoardsCount} / {localBoards.length} {t('boardsActiveBadge', { count: activeBoardsCount })}
          </span>
        </Badge>
      </div>

      {/* Grid of Board Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {localBoards.map((board) => {
          const currentMatch = localMatches.find(
            (m) => m.id === board.current_match_id || m.board_id === board.id
          );
          const p1 = currentMatch?.player1_id ? playerMap.get(currentMatch.player1_id) : null;
          const p2 = currentMatch?.player2_id ? playerMap.get(currentMatch.player2_id) : null;
          const isActive = board.status === 'active' && currentMatch;

          return (
            <Card
              key={board.id}
              className={`border transition-all duration-200 overflow-hidden ${
                isActive
                  ? 'border-amber-500/30 bg-amber-500/[0.03] shadow-sm'
                  : 'border-border/60 bg-card/60'
              }`}
            >
              <CardContent className="p-4 flex flex-col justify-between h-full gap-3">
                {/* Board Top Tag */}
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm tracking-tight flex items-center gap-1.5">
                    <span className="text-xs text-primary font-mono">#{board.board_number}</span>
                    <span>{tMonitor('board', { number: board.board_number })}</span>
                  </span>

                  <span
                    className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border ${
                      isActive
                        ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                        : 'bg-muted text-muted-foreground border-border/50'
                    }`}
                  >
                    {isActive ? tMonitor('active') : tMonitor('idle')}
                  </span>
                </div>

                {/* Match Information */}
                {isActive && currentMatch ? (
                  <div className="flex flex-col gap-2.5 pt-1 border-t border-border/40">
                    <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-400" />
                      {tMonitor('roundMatch', {
                        round: currentMatch.round,
                        order: currentMatch.match_order,
                      })}
                    </span>

                    {/* Players Comparison */}
                    <div className="p-2.5 rounded-xl bg-background/80 border border-border/60 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold truncate max-w-[120px]">
                          {p1 ? p1.nickname : 'P1'}
                        </span>
                        <span className="font-mono font-bold text-primary">
                          {currentMatch.player1_legs_won}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold truncate max-w-[120px]">
                          {p2 ? p2.nickname : 'P2'}
                        </span>
                        <span className="font-mono font-bold text-primary">
                          {currentMatch.player2_legs_won}
                        </span>
                      </div>
                    </div>

                    {/* Action Button */}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenSettle(currentMatch)}
                      className="w-full text-xs font-semibold rounded-xl h-8 gap-1.5 border-amber-500/30 hover:bg-amber-500/10 text-amber-400"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{tMonitor('settleMatch')}</span>
                    </Button>
                  </div>
                ) : (
                  <div className="py-5 text-center flex flex-col items-center justify-center gap-1.5 text-muted-foreground/70">
                    <Target className="w-6 h-6 stroke-1" />
                    <span className="text-xs">{tMonitor('idleDesc')}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Match Settlement Dialog */}
      <Dialog open={Boolean(selectedMatch)} onOpenChange={(open) => !open && setSelectedMatch(null)}>
        <DialogContent className="max-w-md w-full">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Swords className="w-5 h-5 text-primary" />
              {tBracket('scoreDialogTitle')}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed mt-1 text-muted-foreground">
              {tBracket('scoreDialogDesc')}
            </DialogDescription>
          </DialogHeader>

          {selectedMatch && (
            <div className="flex flex-col gap-4 py-2">
              {actionError && (
                <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* Pick Winner Buttons */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  {tBracket('pickWinner')}
                </span>

                <div className="grid grid-cols-2 gap-2.5">
                  {selectedMatch.player1_id && (
                    <button
                      type="button"
                      onClick={() => {
                        setWinnerId(selectedMatch.player1_id);
                        setP1Legs(legsToWin);
                        setP2Legs(Math.min(p2Legs, legsToWin - 1));
                      }}
                      className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all ${
                        winnerId === selectedMatch.player1_id
                          ? 'border-primary bg-primary/10 shadow-sm ring-1 ring-primary'
                          : 'border-border/60 hover:bg-muted/40'
                      }`}
                    >
                      <span className="text-[10px] text-muted-foreground uppercase font-bold">
                        Player 1
                      </span>
                      <span className="font-bold text-sm truncate">
                        {playerMap.get(selectedMatch.player1_id)?.nickname || 'Player 1'}
                      </span>
                      {winnerId === selectedMatch.player1_id && (
                        <span className="text-[11px] text-primary font-semibold flex items-center gap-1 mt-1">
                          <Trophy className="w-3 h-3" />
                          {tBracket('champion')}
                        </span>
                      )}
                    </button>
                  )}

                  {selectedMatch.player2_id && (
                    <button
                      type="button"
                      onClick={() => {
                        setWinnerId(selectedMatch.player2_id);
                        setP2Legs(legsToWin);
                        setP1Legs(Math.min(p1Legs, legsToWin - 1));
                      }}
                      className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all ${
                        winnerId === selectedMatch.player2_id
                          ? 'border-primary bg-primary/10 shadow-sm ring-1 ring-primary'
                          : 'border-border/60 hover:bg-muted/40'
                      }`}
                    >
                      <span className="text-[10px] text-muted-foreground uppercase font-bold">
                        Player 2
                      </span>
                      <span className="font-bold text-sm truncate">
                        {playerMap.get(selectedMatch.player2_id)?.nickname || 'Player 2'}
                      </span>
                      {winnerId === selectedMatch.player2_id && (
                        <span className="text-[11px] text-primary font-semibold flex items-center gap-1 mt-1">
                          <Trophy className="w-3 h-3" />
                          {tBracket('champion')}
                        </span>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Legs Score Counter */}
              <div className="p-3.5 rounded-xl bg-muted/30 border border-border/50 flex flex-col gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  {t('matchLength')} ({t('firstToLegs', { count: legsToWin })})
                </span>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] text-muted-foreground truncate">
                      {playerMap.get(selectedMatch.player1_id || '')?.nickname}:
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={legsToWin}
                      value={p1Legs}
                      onChange={(e) => setP1Legs(parseInt(e.target.value, 10) || 0)}
                      className="px-3 py-1.5 rounded-lg border border-border bg-background text-sm font-mono font-bold"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] text-muted-foreground truncate">
                      {playerMap.get(selectedMatch.player2_id || '')?.nickname}:
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={legsToWin}
                      value={p2Legs}
                      onChange={(e) => setP2Legs(parseInt(e.target.value, 10) || 0)}
                      className="px-3 py-1.5 rounded-lg border border-border bg-background text-sm font-mono font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Walkover Quick Actions */}
              <div className="pt-2 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
                <span>{tBracket('walkover')}:</span>
                <div className="flex gap-2">
                  {selectedMatch.player1_id && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isSubmitting}
                      onClick={() => handleWalkover(selectedMatch.player1_id!)}
                      className="h-7 text-[11px] rounded-lg px-2 text-destructive hover:bg-destructive/10"
                    >
                      {tBracket('player1Wins', { name: playerMap.get(selectedMatch.player1_id)?.nickname || 'P1' })}
                    </Button>
                  )}
                  {selectedMatch.player2_id && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isSubmitting}
                      onClick={() => handleWalkover(selectedMatch.player2_id!)}
                      className="h-7 text-[11px] rounded-lg px-2 text-destructive hover:bg-destructive/10"
                    >
                      {tBracket('player2Wins', { name: playerMap.get(selectedMatch.player2_id)?.nickname || 'P2' })}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={() => setSelectedMatch(null)}
              className="rounded-xl text-xs"
            >
              Cancel
            </Button>

            <Button
              type="button"
              size="sm"
              disabled={isSubmitting || !winnerId}
              onClick={handleConfirmWinner}
              className="rounded-xl text-xs font-semibold gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{tBracket('savingResult')}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{tBracket('confirmResult')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
