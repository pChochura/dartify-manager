'use client';

import Link from 'next/link';
import { Trophy } from '@/components/icons';
import { Button } from '@/components/ui/button';
import type { MatchSide, SettlementState } from '@/domain/tournament/manage-match';
import type { Translator } from './model';
import type { MatchRow, PlayerRow } from '@/types/rows';

interface Props {
  t: Translator;
  tModal: Translator;
  match: MatchRow;
  legsToWin: number;
  playerMap: Map<string, PlayerRow>;
  settlement: SettlementState;
  isSubmitting: boolean;
  onSetLegs: (side: MatchSide, legs: number) => void;
  onSetWinner: (winnerId: string | null) => void;
  onWalkover: (winnerId: string) => void;
}

/** Score entry, winner selection and walkover controls. */
export function ScoreSettlementSection({
  t,
  tModal,
  match,
  legsToWin,
  playerMap,
  settlement,
  isSubmitting: isSubmittingResult,
  onSetLegs,
  onSetWinner,
  onWalkover: handleWalkover,
}: Props) {
  const { p1Legs, p2Legs, winnerId } = settlement;
  const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
  const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
  const scoreOptions = Array.from({ length: legsToWin + 1 }, (_, i) => i);
  const handleSetP1Legs = (val: number) => onSetLegs('p1', val);
  const handleSetP2Legs = (val: number) => onSetLegs('p2', val);

  return (
    <div className="px-5 py-4 flex flex-col gap-3.5 min-w-0 w-full">
      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 min-w-0 truncate">
        <Trophy className="size-3.5 text-primary shrink-0" />
        <span className="truncate">{tModal('scoreSection')} ({t('firstToLegs', { count: legsToWin })})</span>
      </span>

        {/* Players Comparison & Score Inputs - Unified Divided Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border/40 rounded-xl border border-border/40 bg-card/10 overflow-hidden min-w-0 w-full">
          {/* Player 1 Cell */}
          <div className="p-3 flex flex-col gap-1.5 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between min-w-0 gap-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground truncate">
                Player 1
              </span>
              {p1?.seed_number && (
                <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                  #{p1.seed_number}
                </span>
              )}
            </div>

            {p1 ? (
              <Link
                href={`/player/${p1.user_id || p1.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-xs sm:text-sm truncate hover:underline hover:text-primary transition-colors"
                title={p1.nickname}
              >
                {p1.nickname}
              </Link>
            ) : (
              <span className="font-bold text-xs sm:text-sm truncate">Player 1</span>
            )}

            <div className="flex items-center gap-2 mt-1 min-w-0 flex-wrap">
              <input
                type="number"
                min={0}
                max={legsToWin}
                value={p1Legs}
                onChange={(e) => handleSetP1Legs(parseInt(e.target.value, 10) || 0)}
                className="w-12 h-9 sm:h-10 px-1.5 py-0.5 rounded-xl border border-border/70 bg-background text-base font-mono font-bold text-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                {scoreOptions.map((num) => (
                  <Button
                    key={num}
                    type="button"
                    size="sm"
                    variant={p1Legs === num ? 'default' : 'outline'}
                    onClick={() => handleSetP1Legs(num)}
                    className={`h-8 w-8 sm:h-9 sm:w-9 p-0 text-xs sm:text-sm font-mono font-bold rounded-lg shrink-0 enabled:active:scale-[0.96] ${
                      p1Legs === num ? 'bg-primary text-primary-foreground shadow-xs' : ''
                    }`}
                  >
                    {num}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Player 2 Cell */}
          <div className="p-3 flex flex-col gap-1.5 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between min-w-0 gap-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground truncate">
                Player 2
              </span>
              {p2?.seed_number && (
                <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                  #{p2.seed_number}
                </span>
              )}
            </div>

            {p2 ? (
              <Link
                href={`/player/${p2.user_id || p2.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-xs sm:text-sm truncate hover:underline hover:text-primary transition-colors"
                title={p2.nickname}
              >
                {p2.nickname}
              </Link>
            ) : (
              <span className="font-bold text-xs sm:text-sm truncate">Player 2</span>
            )}

            <div className="flex items-center gap-2 mt-1 min-w-0 flex-wrap">
              <input
                type="number"
                min={0}
                max={legsToWin}
                value={p2Legs}
                onChange={(e) => handleSetP2Legs(parseInt(e.target.value, 10) || 0)}
                className="w-12 h-9 sm:h-10 px-1.5 py-0.5 rounded-xl border border-border/70 bg-background text-base font-mono font-bold text-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                {scoreOptions.map((num) => (
                  <Button
                    key={num}
                    type="button"
                    size="sm"
                    variant={p2Legs === num ? 'default' : 'outline'}
                    onClick={() => handleSetP2Legs(num)}
                    className={`h-8 w-8 sm:h-9 sm:w-9 p-0 text-xs sm:text-sm font-mono font-bold rounded-lg shrink-0 enabled:active:scale-[0.96] ${
                      p2Legs === num ? 'bg-primary text-primary-foreground shadow-xs' : ''
                    }`}
                  >
                    {num}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Select Winner Card Selector */}
        <div className="flex flex-col gap-1.5 pt-0.5 min-w-0">
          <span className="text-xs font-semibold text-muted-foreground">
            {tModal('pickWinner')}:
          </span>

          <div className="grid grid-cols-2 divide-x divide-border/40 rounded-xl border border-border/40 bg-card/10 overflow-hidden min-w-0 w-full">
            {match.player1_id && (
              <button
                type="button"
                onClick={() => onSetWinner(match.player1_id)}
                className={`p-2.5 sm:p-3 text-left flex items-center justify-between transition-colors min-w-0 overflow-hidden ${
                  winnerId === match.player1_id
                    ? 'bg-primary/15 text-primary font-bold'
                    : 'hover:bg-card/20'
                }`}
              >
                <div className="flex flex-col min-w-0 mr-1 truncate">
                  <span className="text-[10px] text-muted-foreground uppercase font-bold">
                    Player 1
                  </span>
                  <span className="font-bold text-xs sm:text-sm truncate">
                    {p1?.nickname || 'Player 1'}
                  </span>
                </div>
                {winnerId === match.player1_id && (
                  <Trophy className="w-4 h-4 text-primary shrink-0" />
                )}
              </button>
            )}

            {match.player2_id && (
              <button
                type="button"
                onClick={() => onSetWinner(match.player2_id)}
                className={`p-2.5 sm:p-3 text-left flex items-center justify-between transition-colors min-w-0 overflow-hidden ${
                  winnerId === match.player2_id
                    ? 'bg-primary/15 text-primary font-bold'
                    : 'hover:bg-card/20'
                }`}
              >
                <div className="flex flex-col min-w-0 mr-1 truncate">
                  <span className="text-[10px] text-muted-foreground uppercase font-bold">
                    Player 2
                  </span>
                  <span className="font-bold text-xs sm:text-sm truncate">
                    {p2?.nickname || 'Player 2'}
                  </span>
                </div>
                {winnerId === match.player2_id && (
                  <Trophy className="w-4 h-4 text-primary shrink-0" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Walkover Quick Actions */}
        <div className="pt-2 border-t border-border/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground min-w-0">
          <span className="shrink-0 font-medium">{tModal('walkover')}:</span>
          <div className="flex gap-2 flex-wrap min-w-0">
            {match.player1_id && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSubmittingResult}
                onClick={() => handleWalkover(match.player1_id!)}
                className="h-7.5 sm:h-8 text-xs rounded-lg px-2.5 font-semibold text-destructive hover:bg-destructive/10 max-w-[150px] truncate enabled:active:scale-[0.96]"
              >
                <span className="truncate">{tModal('player1Wins', { name: p1?.nickname || 'P1' })}</span>
              </Button>
            )}
            {match.player2_id && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSubmittingResult}
                onClick={() => handleWalkover(match.player2_id!)}
                className="h-7.5 sm:h-8 text-xs rounded-lg px-2.5 font-semibold text-destructive hover:bg-destructive/10 max-w-[150px] truncate enabled:active:scale-[0.96]"
              >
                <span className="truncate">{tModal('player2Wins', { name: p2?.nickname || 'P2' })}</span>
              </Button>
            )}
          </div>
        </div>
      </div>
  );
}
