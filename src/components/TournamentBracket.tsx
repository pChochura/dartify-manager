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
  AlertCircle,
  Loader2,
  Crown,
  ChevronRight
} from 'lucide-react';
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

interface TournamentBracketProps {
  tournamentId: string;
  tournamentStatus: string;
  legsToWin: number;
  gameMode: string;
  initialMatches: MatchRow[];
  players: PlayerRow[];
  boards: BoardRow[];
}

export function TournamentBracket({
  tournamentId,
  legsToWin,
  initialMatches,
  players,
  boards,
}: TournamentBracketProps) {
  const t = useTranslations('Tournament');
  const tBracket = useTranslations('Tournament.bracket');
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [localMatches, setLocalMatches] = useState<MatchRow[]>(initialMatches);
  const [localBoards, setLocalBoards] = useState<BoardRow[]>(boards);

  // Settlement dialog state
  const [selectedMatch, setSelectedMatch] = useState<MatchRow | null>(null);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [p1Legs, setP1Legs] = useState<number>(legsToWin);
  const [p2Legs, setP2Legs] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setLocalMatches(initialMatches);
  }, [initialMatches]);

  useEffect(() => {
    setLocalBoards(boards);
  }, [boards]);

  // Real-time listener for matches and boards
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`bracket_realtime_${tournamentId}_${Date.now()}`)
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
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tournamentId, router]);

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const boardMap = new Map(localBoards.map((b) => [b.id, b]));

  // Find max round
  const totalRounds = localMatches.reduce((max, m) => Math.max(max, m.round), 1);

  // Group matches by round
  const matchesByRound: MatchRow[][] = [];
  for (let r = 1; r <= totalRounds; r++) {
    const roundMatches = localMatches
      .filter((m) => m.round === r)
      .sort((a, b) => a.match_order - b.match_order);
    matchesByRound.push(roundMatches);
  }

  // Find champion if tournament complete
  const finalMatch = localMatches.find((m) => m.round === totalRounds && m.match_order === 1);
  const championPlayer = finalMatch?.winner_id ? playerMap.get(finalMatch.winner_id) : null;

  const getRoundTitle = (round: number, total: number) => {
    if (round === total) return tBracket('final');
    if (round === total - 1) return tBracket('semifinals');
    if (round === total - 2) return tBracket('quarterfinals');
    if (round === 1) return tBracket('round1');
    return tBracket('round', { round });
  };

  const handleOpenSettle = (match: MatchRow) => {
    // Only allow settlement for matches where both players are determined
    if (!match.player1_id || !match.player2_id || match.status === 'bye') return;
    setSelectedMatch(match);
    setActionError(null);
    setWinnerId(match.winner_id || match.player1_id);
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

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
            <Swords className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight">
              {tBracket('title')}
            </h2>
            <p className="text-xs text-muted-foreground">
              {tBracket('subtitle')}
            </p>
          </div>
        </div>

        {championPlayer && (
          <Badge className="bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold px-3 py-1 gap-1.5 text-xs">
            <Crown className="w-3.5 h-3.5" />
            <span>{tBracket('champion')}: {championPlayer.nickname}</span>
          </Badge>
        )}
      </div>

      {/* Horizontal Scrollable Bracket Canvas */}
      <div className="overflow-x-auto pb-6 pt-2">
        <div className="flex items-stretch gap-8 min-w-max">
          {matchesByRound.map((roundMatches, roundIdx) => {
            const currentRound = roundIdx + 1;
            const roundTitle = getRoundTitle(currentRound, totalRounds);

            return (
              <div key={currentRound} className="flex flex-col w-[260px] sm:w-[280px]">
                {/* Round Header */}
                <div className="mb-4 pb-2 border-b border-border/60 flex items-center justify-between">
                  <span className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                    {roundTitle}
                  </span>
                  <Badge variant="outline" className="text-[10px] font-mono">
                    {roundMatches.length} {roundMatches.length === 1 ? 'mecz' : 'mecze'}
                  </Badge>
                </div>

                {/* Match Cards Stack */}
                <div className="flex flex-col justify-around flex-1 gap-5">
                  {roundMatches.map((match) => {
                    const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
                    const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
                    const board = match.board_id ? boardMap.get(match.board_id) : null;

                    const isBye = match.status === 'bye';
                    const isInProgress = match.status === 'in_progress';
                    const isCompleted = match.status === 'completed' || match.status === 'walkover';
                    const isPlayable = Boolean(p1 && p2 && !isBye);

                    const p1IsWinner = match.winner_id === match.player1_id && (isCompleted || isBye);
                    const p2IsWinner = match.winner_id === match.player2_id && isCompleted;

                    return (
                      <div
                        key={match.id}
                        onClick={() => isPlayable && handleOpenSettle(match)}
                        className={`rounded-2xl border transition-all duration-200 overflow-hidden relative ${
                          isPlayable ? 'cursor-pointer hover:border-primary/60 hover:shadow-md' : ''
                        } ${
                          isInProgress
                            ? 'border-amber-500/50 bg-amber-500/[0.04] shadow-sm'
                            : isCompleted
                            ? 'border-border/80 bg-card/60'
                            : isBye
                            ? 'border-border/40 bg-muted/20 opacity-80'
                            : 'border-border/60 bg-card/40'
                        }`}
                      >
                        {/* Top Match Tag / Board Indicator */}
                        <div className="px-3.5 py-1.5 border-b border-border/40 bg-muted/20 flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-muted-foreground">
                            {tBracket('match', { order: match.match_order })}
                          </span>

                          <div className="flex items-center gap-1.5">
                            {board && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold text-amber-400">
                                <Target className="w-2.5 h-2.5" />
                                {tBracket('boardBadge', { number: board.board_number })}
                              </span>
                            )}

                            <span
                              className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md border ${
                                isInProgress
                                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                                  : isCompleted
                                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                                  : isBye
                                  ? 'bg-muted text-muted-foreground border-border/40'
                                  : 'bg-muted/50 text-muted-foreground border-border/40'
                              }`}
                            >
                              {isInProgress
                                ? tBracket('matchStatus.in_progress')
                                : isCompleted
                                ? tBracket('matchStatus.completed')
                                : isBye
                                ? tBracket('matchStatus.bye')
                                : tBracket('matchStatus.pending')}
                            </span>
                          </div>
                        </div>

                        {/* Players Block */}
                        <div className="p-3 flex flex-col gap-2">
                          {/* Player 1 Row */}
                          <div
                            className={`flex items-center justify-between p-2 rounded-xl text-xs transition-colors ${
                              p1IsWinner
                                ? 'bg-primary/10 border border-primary/20 font-bold'
                                : 'bg-muted/30 border border-border/30'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {p1?.seed_number && (
                                <span className="text-[10px] font-mono text-muted-foreground">
                                  #{p1.seed_number}
                                </span>
                              )}
                              <span className="truncate">
                                {p1 ? p1.nickname : tBracket('tbd')}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 font-mono shrink-0">
                              {isCompleted && (
                                <span className="font-bold">{match.player1_legs_won}</span>
                              )}
                              {p1IsWinner && (
                                <Trophy className="w-3.5 h-3.5 text-primary shrink-0" />
                              )}
                            </div>
                          </div>

                          {/* Player 2 Row */}
                          <div
                            className={`flex items-center justify-between p-2 rounded-xl text-xs transition-colors ${
                              p2IsWinner
                                ? 'bg-primary/10 border border-primary/20 font-bold'
                                : 'bg-muted/30 border border-border/30'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {p2?.seed_number && (
                                <span className="text-[10px] font-mono text-muted-foreground">
                                  #{p2.seed_number}
                                </span>
                              )}
                              <span
                                className={`truncate ${
                                  isBye ? 'italic text-muted-foreground' : ''
                                }`}
                              >
                                {isBye
                                  ? tBracket('bye')
                                  : p2
                                  ? p2.nickname
                                  : tBracket('tbd')}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 font-mono shrink-0">
                              {isCompleted && !isBye && (
                                <span className="font-bold">{match.player2_legs_won}</span>
                              )}
                              {p2IsWinner && (
                                <Trophy className="w-3.5 h-3.5 text-primary shrink-0" />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Interactive Settle Hint on Hover */}
                        {isPlayable && (
                          <div className="px-3 py-1 bg-muted/10 border-t border-border/20 text-[10px] text-muted-foreground/80 flex items-center justify-between">
                            <span>{tBracket('manageMatch')}</span>
                            <ChevronRight className="w-3 h-3" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Champion Podium Column */}
          {championPlayer && (
            <div className="flex flex-col w-[220px] justify-center items-center">
              <div className="p-6 rounded-3xl border-2 border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-amber-500/5 to-transparent flex flex-col items-center text-center gap-3 shadow-lg shadow-amber-500/5">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                  <Crown className="w-8 h-8 animate-bounce" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs uppercase font-extrabold tracking-wider text-amber-400">
                    {tBracket('champion')}
                  </span>
                  <span className="text-lg font-black tracking-tight">
                    {championPlayer.nickname}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Settlement Modal */}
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
