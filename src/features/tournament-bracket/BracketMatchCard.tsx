import Link from 'next/link';
import { Trophy, Target, ChevronRight } from '@/components/icons';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { getEffectiveMatchLegs } from '@/domain/tournament/match-resolution';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';
import type { Translator } from './model';
import { cn } from '@/lib/utils';
import { PlayerNameLink } from '@/components/PlayerNameLink';

interface Props {
  match: MatchRow;
  playerMap: Map<string, PlayerRow>;
  boardMap: Map<string, BoardRow>;
  activePhaseIndex: number;
  t: Translator;
  onSelect: (match: MatchRow) => void;
  mode?: 'organizer' | 'public';
}

/** One match tile inside a bracket round column. */
export function BracketMatchCard({
  match,
  playerMap,
  boardMap,
  activePhaseIndex,
  t: tBracket,
  onSelect,
  mode = 'organizer',
}: Props) {
  const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
  const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
  const referee = match.referee_id ? playerMap.get(match.referee_id) : null;
  const board = match.board_id ? boardMap.get(match.board_id) : null;

  const isBye = match.status === 'bye';
  const isCalling = match.status === 'calling';
  const isInProgress = match.status === 'in_progress';
  const isWalkover = match.status === 'walkover';
  const isCompleted = match.status === 'completed' || isWalkover;
  const isCancelled = match.status === 'cancelled';
  const isPlayable = Boolean(p1 && p2 && !isBye && !isCancelled && (match.phase_index ?? 0) === activePhaseIndex);
  const { player1Legs, player2Legs } = getEffectiveMatchLegs(match);

  const isProjected = match.id.startsWith('projected-');
  const isSelectable =
    mode === 'public'
      ? !isProjected && Boolean(p1 || p2) && !isBye && !isCancelled
      : isPlayable || (!isProjected && isCompleted && Boolean(p1 && p2));

  const p1IsWinner = match.winner_id === match.player1_id && (isCompleted || isBye);
  const p2IsWinner = match.winner_id === match.player2_id && isCompleted;

  return (
    <div
      onClick={() => isSelectable && onSelect(match)}
      className={`rounded-2xl border transition-all duration-200 overflow-hidden relative backdrop-blur-[2px] shadow-xs ${
        isSelectable ? 'cursor-pointer hover:border-primary/60 hover:shadow-md' : ''
      } ${
        isCalling
          ? 'border-amber-500/60 bg-amber-500/[0.08] shadow-amber-500/5 ring-1 ring-amber-500/30'
          : isInProgress
          ? 'border-emerald-500/50 bg-emerald-500/[0.04] shadow-emerald-500/5'
          : isCompleted
          ? 'border-border/60 bg-card/15'
          : isBye
          ? 'border-border/40 bg-muted/10 opacity-70'
          : isCancelled
          ? 'border-border/40 bg-muted/5 opacity-50'
          : 'border-border/40 bg-card/10'
      }`}
    >
      {/* Top Match Tag / Board Indicator */}
      <div className="px-3 py-1.5 sm:px-3.5 sm:py-2 border-b border-border/40 bg-muted/5 flex items-center justify-between gap-1.5 text-[11px]">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span className="font-semibold text-muted-foreground shrink-0">
            {tBracket('match', { order: match.match_order })}
          </span>
          {match.group_number ? (
            <span className="text-[10px] text-muted-foreground/80 font-mono truncate">
              • {tBracket('groupLetter', { letter: formatGroupLetter(match.group_number) })}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {board && (
            <span
              className={cn(
                "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-bold font-mono shrink-0",
                isCalling
                  ? "bg-amber-500/20 border-amber-500/40 text-amber-800 dark:text-amber-300"
                  : "bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
              )}
            >
              <Target className="w-2.5 h-2.5" />
              <span>T{board.board_number}</span>
            </span>
          )}

          <span
            className={cn(
              "text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md border shrink-0",
              isCalling
                ? "bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/40"
                : isInProgress
                ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                : isWalkover
                ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/25"
                : isCompleted
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
                : isBye
                ? "bg-muted/40 text-muted-foreground border-border/40"
                : "bg-muted/30 text-muted-foreground border-border/40"
            )}
          >
            {isCalling
              ? tBracket('matchStatus.calling')
              : isInProgress
              ? tBracket('matchStatus.in_progress')
              : isWalkover
              ? tBracket('matchStatus.walkover')
              : isCompleted
              ? tBracket('matchStatus.completed')
              : isBye
              ? tBracket('matchStatus.bye')
              : isCancelled
              ? tBracket('matchStatus.cancelled')
              : tBracket('matchStatus.pending')}
          </span>
        </div>
      </div>

      {/* Players Block - Divided Rows */}
      <div className="divide-y divide-border/40">
        {/* Player 1 Row */}
        <div
          className={`flex items-center justify-between px-3 py-2 sm:px-3.5 sm:py-2 text-xs transition-colors ${
            p1IsWinner
              ? 'bg-primary/10 text-primary font-bold'
              : 'text-foreground hover:bg-card/20'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1 mr-2">
            {p1 ? (
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  {!p1.team_name && p1.team_player1_name && p1.team_player2_name ? (
                    <div className="flex items-center gap-1 min-w-0 font-medium truncate">
                      <Link
                        href={`/player/${p1.team_player1_user_id || p1.user_id || p1.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="truncate hover:underline hover:text-primary transition-colors"
                      >
                        {p1.team_player1_name}
                      </Link>
                      <span className="text-muted-foreground shrink-0">/</span>
                      <Link
                        href={`/player/${p1.team_player2_user_id || p1.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="truncate hover:underline hover:text-primary transition-colors"
                      >
                        {p1.team_player2_name}
                      </Link>
                    </div>
                  ) : (
                    <PlayerNameLink
                      name={p1.team_name || p1.nickname}
                      fallbackId={p1.user_id || p1.id}
                      onClick={(e) => e.stopPropagation()}
                      className="font-medium truncate"
                      linkClassName="truncate hover:underline hover:text-primary transition-colors font-medium"
                    />
                  )}
                </div>
                {p1.team_name && p1.team_player1_name && p1.team_player2_name && (
                  <div className="text-[10px] text-muted-foreground truncate flex items-center gap-1">
                    <Link
                      href={`/player/${p1.team_player1_user_id || p1.user_id || p1.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="hover:underline hover:text-primary transition-colors truncate"
                    >
                      {p1.team_player1_name}
                    </Link>
                    <span className="shrink-0">&</span>
                    <Link
                      href={`/player/${p1.team_player2_user_id || p1.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="hover:underline hover:text-primary transition-colors truncate"
                    >
                      {p1.team_player2_name}
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate text-muted-foreground italic">{tBracket('tbd')}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 font-mono shrink-0">
            {isCompleted && (
              <span className="font-bold">{player1Legs}</span>
            )}
            {p1IsWinner && (
              <Trophy className="w-3.5 h-3.5 text-primary shrink-0" />
            )}
          </div>
        </div>

        {/* Player 2 Row */}
        <div
          className={`flex items-center justify-between px-3 py-2 sm:px-3.5 sm:py-2 text-xs transition-colors ${
            p2IsWinner
              ? 'bg-primary/10 text-primary font-bold'
              : 'text-foreground hover:bg-card/20'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1 mr-2">
            {isBye ? (
              <span className="truncate italic text-muted-foreground">
                {tBracket('bye')}
              </span>
            ) : p2 ? (
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  {!p2.team_name && p2.team_player1_name && p2.team_player2_name ? (
                    <div className="flex items-center gap-1 min-w-0 font-medium truncate">
                      <Link
                        href={`/player/${p2.team_player1_user_id || p2.user_id || p2.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="truncate hover:underline hover:text-primary transition-colors"
                      >
                        {p2.team_player1_name}
                      </Link>
                      <span className="text-muted-foreground shrink-0">/</span>
                      <Link
                        href={`/player/${p2.team_player2_user_id || p2.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="truncate hover:underline hover:text-primary transition-colors"
                      >
                        {p2.team_player2_name}
                      </Link>
                    </div>
                  ) : (
                    <PlayerNameLink
                      name={p2.team_name || p2.nickname}
                      fallbackId={p2.user_id || p2.id}
                      onClick={(e) => e.stopPropagation()}
                      className="font-medium truncate"
                      linkClassName="truncate hover:underline hover:text-primary transition-colors font-medium"
                    />
                  )}
                </div>
                {p2.team_name && p2.team_player1_name && p2.team_player2_name && (
                  <div className="text-[10px] text-muted-foreground truncate flex items-center gap-1">
                    <Link
                      href={`/player/${p2.team_player1_user_id || p2.user_id || p2.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="hover:underline hover:text-primary transition-colors truncate"
                    >
                      {p2.team_player1_name}
                    </Link>
                    <span className="shrink-0">&</span>
                    <Link
                      href={`/player/${p2.team_player2_user_id || p2.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="hover:underline hover:text-primary transition-colors truncate"
                    >
                      {p2.team_player2_name}
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate text-muted-foreground italic">{tBracket('tbd')}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 font-mono shrink-0">
            {isCompleted && !isBye && (
              <span className="font-bold">{player2Legs}</span>
            )}
            {p2IsWinner && (
              <Trophy className="w-3.5 h-3.5 text-primary shrink-0" />
            )}
          </div>
        </div>
      </div>

      {referee && (
        <div className="px-3.5 py-1.5 bg-muted/5 border-t border-border/40 text-[10px] text-muted-foreground flex items-center justify-between">
          <span className="flex items-center gap-1.5 truncate font-medium">
            <span className="text-muted-foreground">{tBracket('refereeShort')}:</span>
            <Link
              href={`/player/${referee.user_id || referee.id}`}
              onClick={(e) => e.stopPropagation()}
              className="text-foreground font-semibold truncate hover:underline hover:text-primary transition-colors"
            >
              {referee.nickname}
            </Link>
          </span>
        </div>
      )}

      {/* Interactive Settle Hint on Hover */}
      {isPlayable && (
        <div className="px-3.5 py-1.5 bg-muted/5 border-t border-border/40 text-[10px] text-muted-foreground/80 flex items-center justify-between">
          <span>{tBracket('manageMatch')}</span>
          <ChevronRight className="w-3 h-3" />
        </div>
      )}
    </div>
  );
}
