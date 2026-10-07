'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { 
  Target, 
  CheckCircle2, 
  Clock 
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Database } from '@/types/database';
import { ManageMatchModal } from '@/components/ManageMatchModal';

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
  const tMonitor = useTranslations('Tournament.boardMonitor');
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [localBoards, setLocalBoards] = useState<BoardRow[]>(initialBoards);
  const [localMatches, setLocalMatches] = useState<MatchRow[]>(matches);

  // Settlement and manage match dialog state
  const [selectedMatch, setSelectedMatch] = useState<MatchRow | null>(null);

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
    </div>
  );
}
