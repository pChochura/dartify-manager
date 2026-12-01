'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  AlertCircle,
  RotateCcw,
  Loader2,
  ArrowLeftRight,
  Target,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Counter } from '@/components/ui/counter';
import {
  Select,
  SelectRoot,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { TooltipGuide } from '@/components/ui/tooltip';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { isMatchSettled, hasPlayerPlayedMatches } from '@/domain/tournament/manage-match';
import { getGroupedRefereeCandidates } from '@/domain/tournament/referee-selection';
import { substitutePlayerAction } from '@/app/dashboard/tournaments/actions';
import { SubstitutePlayerDialog } from '@/features/roster-manager/SubstitutePlayerDialog';
import type { Translator } from './model';
import { useManageMatch } from './useManageMatch';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';
import { cn } from '@/lib/utils';

interface ManageMatchModalProps {
  tournamentId: string;
  match: MatchRow | null;
  isOpen: boolean;
  onClose: () => void;
  legsToWin: number;
  players: PlayerRow[];
  boards: BoardRow[];
  allMatches: MatchRow[];
  onMatchUpdated?: (updated: MatchRow) => void;
}

export function ManageMatchModal({
  tournamentId,
  match,
  isOpen,
  onClose,
  legsToWin,
  players,
  boards,
  allMatches = [],
  onMatchUpdated,
}: ManageMatchModalProps) {
  const tBracket = useTranslations('Tournament.bracket') as unknown as Translator;
  const tModal = useTranslations('Tournament.manageMatchModal') as unknown as Translator;
  const tCommon = useTranslations('Common');
  const state = useManageMatch({ tournamentId, match, legsToWin, onClose, onMatchUpdated });
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [substitutingPlayer, setSubstitutingPlayer] = useState<PlayerRow | null>(null);
  const [substituteError, setSubstituteError] = useState<string | null>(null);
  const [isSubstituting, setIsSubstituting] = useState(false);

  const groupedReferees = useMemo(() => {
    if (!match) return { recommended: [], others: [] };
    return getGroupedRefereeCandidates({
      match,
      allMatches,
      players,
      boards,
    });
  }, [match, allMatches, players, boards]);

  if (!match) return null;

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
  const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
  const p1HasPlayed = p1 ? hasPlayerPlayedMatches(p1.id, allMatches, match.id) : false;
  const p2HasPlayed = p2 ? hasPlayerPlayedMatches(p2.id, allMatches, match.id) : false;
  const currentReferee = state.selectedRefereeId ? playerMap.get(state.selectedRefereeId) : null;
  const isCompleted = isMatchSettled(match);
  const currentAssignedBoard = boards.find((b) => b.id === state.selectedBoardId);

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && !state.isSavingAll && onClose()}>
        <DialogContent size="md">
          {/* Clean Top Bar: Direct Title & Subtitle without any boxed icons */}
          <DialogHeader
            icon={<RotateCcw className="size-5 text-muted-foreground shrink-0" />}
            title={
              match.group_number !== null
                ? `${tBracket('groupLetter', { letter: formatGroupLetter(match.group_number) })} • ${tBracket('match', { order: match.match_order })}`
                : tModal('subtitle', { round: match.round, order: match.match_order })
            }
            description={
              isCompleted
                ? tModal('completedMatchBadge')
                : match.status === 'calling'
                ? tModal('callingMatchBadge')
                : match.status === 'in_progress'
                ? tModal('inProgressMatchBadge')
                : tModal('title')
            }
            onClose={state.isSavingAll ? undefined : onClose}
          />

          {/* Uniform Settings Form */}
          <DialogBody className="p-3.5 sm:p-5 gap-3 sm:gap-4">
            {state.actionError && (
              <div className="px-3.5 py-2 rounded-control bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span className="font-medium">{state.actionError}</span>
              </div>
            )}

            <div className="divide-y divide-border/40">
              {/* Setting 1: Mode (Score vs Walkover) */}
              <div className="py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <span className="text-xs font-semibold text-foreground block">
                    {tModal('scoreSection')}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {state.settlement.mode === 'score' ? tModal('modeScore') : tModal('modeWalkover')}
                  </span>
                </div>

                {/* Segmented Control for Mode Selection */}
                <div className="p-1 rounded-xl bg-muted/20 border border-border/40 grid grid-cols-2 gap-1.5 w-full sm:w-auto sm:min-w-[280px]">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => state.setMode('score')}
                    className={cn(
                      'min-h-[2.75rem] sm:min-h-[2.5rem] h-auto py-2.5 px-3.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center text-center leading-snug active:scale-[0.98]',
                      state.settlement.mode === 'score'
                        ? 'bg-card text-foreground border border-border/70 font-black shadow-xs hover:bg-card hover:text-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/30 font-semibold'
                    )}
                  >
                    {tModal('modeScore')}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => state.setMode('walkover')}
                    className={cn(
                      'min-h-[2.75rem] sm:min-h-[2.5rem] h-auto py-2.5 px-3.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center text-center leading-snug active:scale-[0.98]',
                      state.settlement.mode === 'walkover'
                        ? 'bg-card text-foreground border border-border/70 font-black shadow-xs hover:bg-card hover:text-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/30 font-semibold'
                    )}
                  >
                    {tModal('modeWalkover')}
                  </Button>
                </div>
              </div>

              {/* Setting 2: Score or Walkover Winner */}
              {state.settlement.mode === 'score' ? (
                <div className="py-3 sm:py-4 flex flex-col gap-3">
                  {/* Quick VS Score Overview with editable counters */}
                  <div className="flex items-center justify-center gap-2 sm:gap-3 py-2 px-3 rounded-xl bg-muted/15 border border-border/30">
                    <Counter
                      size="sm"
                      min={0}
                      max={state.currentLegsToWin}
                      value={state.settlement.p1Legs}
                      onChange={(val) => state.setLegs('p1', val)}
                      ariaLabel={`${p1?.nickname || tModal('player1')} score`}
                    />
                    <span className="text-muted-foreground font-mono font-bold text-base select-none">:</span>
                    <Counter
                      size="sm"
                      min={0}
                      max={state.currentLegsToWin}
                      value={state.settlement.p2Legs}
                      onChange={(val) => state.setLegs('p2', val)}
                      ariaLabel={`${p2?.nickname || tModal('player2')} score`}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                    {/* Player 1 Score Setting */}
                    <div className={cn(
                      "p-3 sm:p-3.5 rounded-xl border transition-all flex flex-col gap-2.5",
                      state.settlement.p1Legs === state.currentLegsToWin
                        ? "bg-primary/[0.04] border-primary/40 shadow-xs"
                        : "bg-card/30 border-border/40"
                    )}>
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <span className="font-bold text-xs sm:text-sm text-foreground truncate">
                            {p1?.nickname || tModal('player1')}
                          </span>
                          {match.player1_average != null && Number(match.player1_average) > 0 && (
                            <span className="text-[11px] font-mono text-muted-foreground shrink-0 tabular-nums">
                              ({Number(match.player1_average).toFixed(1)})
                            </span>
                          )}
                          {state.settlement.p1Legs === state.currentLegsToWin && (
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-primary/20 text-primary border border-primary/30 shrink-0">
                              {tModal('winnerBadge')}
                            </span>
                          )}
                        </div>
                        {!isCompleted && p1 && (
                          <TooltipGuide
                            content={
                              p1HasPlayed
                                ? tModal('substituteDisabledPlayedMatch')
                                : tModal('substitutePlayerDesc')
                            }
                          >
                            <span>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={p1HasPlayed}
                                onClick={() => {
                                  setSubstituteError(null);
                                  setSubstitutingPlayer(p1);
                                }}
                                className="h-7 px-2 rounded-lg bg-muted/20 border-border/40 hover:bg-muted/40 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                <ArrowLeftRight className="size-3" />
                                <span className="hidden xs:inline sm:inline">{tModal('substitutePlayer')}</span>
                              </Button>
                            </span>
                          </TooltipGuide>
                        )}
                      </div>

                      <div className="pt-1">
                        <Counter
                          min={0}
                          max={state.currentLegsToWin}
                          value={state.settlement.p1Legs}
                          onChange={(val) => state.setLegs('p1', val)}
                          ariaLabel={p1?.nickname || tModal('player1')}
                          className="w-full justify-between"
                        />
                      </div>
                    </div>

                    {/* Player 2 Score Setting */}
                    <div className={cn(
                      "p-3 sm:p-3.5 rounded-xl border transition-all flex flex-col gap-2.5",
                      state.settlement.p2Legs === state.currentLegsToWin
                        ? "bg-primary/[0.04] border-primary/40 shadow-xs"
                        : "bg-card/30 border-border/40"
                    )}>
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <span className="font-bold text-xs sm:text-sm text-foreground truncate">
                            {p2?.nickname || tModal('player2')}
                          </span>
                          {match.player2_average != null && Number(match.player2_average) > 0 && (
                            <span className="text-[11px] font-mono text-muted-foreground shrink-0 tabular-nums">
                              ({Number(match.player2_average).toFixed(1)})
                            </span>
                          )}
                          {state.settlement.p2Legs === state.currentLegsToWin && (
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-primary/20 text-primary border border-primary/30 shrink-0">
                              {tModal('winnerBadge')}
                            </span>
                          )}
                        </div>
                        {!isCompleted && p2 && (
                          <TooltipGuide
                            content={
                              p2HasPlayed
                                ? tModal('substituteDisabledPlayedMatch')
                                : tModal('substitutePlayerDesc')
                            }
                          >
                            <span>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={p2HasPlayed}
                                onClick={() => {
                                  setSubstituteError(null);
                                  setSubstitutingPlayer(p2);
                                }}
                                className="h-7 px-2 rounded-lg bg-muted/20 border-border/40 hover:bg-muted/40 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                <ArrowLeftRight className="size-3" />
                                <span className="hidden xs:inline sm:inline">{tModal('substitutePlayer')}</span>
                              </Button>
                            </span>
                          </TooltipGuide>
                        )}
                      </div>

                      <div className="pt-1">
                        <Counter
                          min={0}
                          max={state.currentLegsToWin}
                          value={state.settlement.p2Legs}
                          onChange={(val) => state.setLegs('p2', val)}
                          ariaLabel={p2?.nickname || tModal('player2')}
                          className="w-full justify-between"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Walkover Winner Selection */
                <div className="py-3 sm:py-4 flex flex-col gap-2.5">
                  <span className="text-xs font-semibold text-foreground">
                    {tModal('walkoverPrompt')}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => state.setWinner(match.player1_id || null)}
                      className={cn(
                        'h-11 sm:h-12 px-3.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-2 cursor-pointer border w-full',
                        state.settlement.winnerId === match.player1_id
                          ? 'bg-card text-foreground border-primary/80 shadow-xs ring-1 ring-primary/30 hover:bg-card hover:text-foreground'
                          : 'bg-card/40 border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted/30'
                      )}
                    >
                      <span className="truncate">{p1?.nickname || tModal('player1')}</span>
                      {state.settlement.winnerId === match.player1_id && (
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-primary text-primary-foreground shrink-0">
                          {tModal('winnerBadge')}
                        </span>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => state.setWinner(match.player2_id || null)}
                      className={cn(
                        'h-11 sm:h-12 px-3.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-between gap-2 cursor-pointer border w-full',
                        state.settlement.winnerId === match.player2_id
                          ? 'bg-card text-foreground border-primary/80 shadow-xs ring-1 ring-primary/30 hover:bg-card hover:text-foreground'
                          : 'bg-card/40 border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted/30'
                      )}
                    >
                      <span className="truncate">{p2?.nickname || tModal('player2')}</span>
                      {state.settlement.winnerId === match.player2_id && (
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-primary text-primary-foreground shrink-0">
                          {tModal('winnerBadge')}
                        </span>
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {/* Setting 3: Assigned Dartboard */}
              <div className="py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <label htmlFor="board-setting-select" className="text-xs font-semibold text-foreground block">
                    {tModal('boardSection')}
                  </label>
                  <span className="text-[11px] text-muted-foreground">
                    {currentAssignedBoard
                      ? tBracket('boardBadge', { number: currentAssignedBoard.board_number })
                      : tBracket('waitingBoard')}
                  </span>
                </div>

                <Select
                  id="board-setting-select"
                  value={state.selectedBoardId}
                  onChange={(e) => state.selectBoard(e.target.value)}
                  className="w-full sm:w-[220px] text-xs sm:text-sm font-medium h-9"
                >
                  <option value="">{tModal('noBoard')}</option>
                  {boards.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.id === match.board_id
                        ? tModal('boardCurrent', { number: b.board_number })
                        : tModal('boardIdle', { number: b.board_number })}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Setting 4: Match Referee */}
              <div className="py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <label htmlFor="referee-setting-select" className="text-xs font-semibold text-foreground block">
                    {tModal('refereeSection')}
                  </label>
                  <span className="text-[11px] text-muted-foreground">
                    {currentReferee
                      ? tModal('refereeAssigned', { name: currentReferee.nickname })
                      : tModal('noRefereeDesc')}
                  </span>
                </div>

                <SelectRoot
                  value={state.selectedRefereeId ?? '__none__'}
                  onValueChange={(val) => state.selectReferee(val === '__none__' ? null : val)}
                >
                  <SelectTrigger
                    id="referee-setting-select"
                    className="w-full sm:w-[260px] text-xs sm:text-sm font-medium h-9"
                  >
                    <SelectValue placeholder={tModal('noReferee')}>
                      {currentReferee ? currentReferee.nickname : tModal('noReferee')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    <SelectItem value="__none__">
                      <span className="text-muted-foreground">{tModal('noReferee')}</span>
                    </SelectItem>

                    {groupedReferees.recommended.length > 0 && (
                      <SelectGroup>
                        <SelectSeparator />
                        <SelectLabel>
                          {match.group_number !== null && match.group_number !== undefined
                            ? tModal('recommendedFromGroup', { group: formatGroupLetter(match.group_number) })
                            : tModal('recommendedReferees')}
                        </SelectLabel>
                        {groupedReferees.recommended.map((c) => (
                          <SelectItem key={c.playerId} value={c.playerId} disabled={c.isCurrentlyPlaying}>
                            <div className="flex items-center justify-between w-full gap-2">
                              <span className="font-medium truncate">{c.nickname}</span>
                              <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                                {c.isCurrentlyPlaying
                                  ? c.currentBoardNumber
                                    ? tModal('refereePlayingOnBoard', { number: c.currentBoardNumber })
                                    : tModal('refereePlaying')
                                  : c.isRecentlyFinished
                                  ? tModal('refereeFinished')
                                  : tModal('refereeDutiesCount', { count: c.dutyCount })}
                              </span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    )}

                    {groupedReferees.others.length > 0 && (
                      <SelectGroup>
                        <SelectSeparator />
                        <SelectLabel>{tModal('otherTournamentPlayers')}</SelectLabel>
                        {groupedReferees.others.map((c) => (
                          <SelectItem key={c.playerId} value={c.playerId} disabled={c.isCurrentlyPlaying}>
                            <div className="flex items-center justify-between w-full gap-2">
                              <span className="truncate">{c.nickname}</span>
                              <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                                {c.isCurrentlyPlaying
                                  ? c.currentBoardNumber
                                    ? tModal('refereePlayingOnBoard', { number: c.currentBoardNumber })
                                    : tModal('refereePlaying')
                                  : c.isRecentlyFinished
                                  ? tModal('refereeFinished')
                                  : tModal('refereeDutiesCount', { count: c.dutyCount })}
                              </span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    )}
                  </SelectContent>
                </SelectRoot>
              </div>

              {/* Setting 5: Match Format (Legs to Win) */}
              <div className="py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <span className="text-xs font-semibold text-foreground block">
                    {tModal('formatSection')}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {tModal('legsToWinLabel', { bestOf: state.currentLegsToWin * 2 - 1 })}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                  <Counter
                    min={1}
                    max={21}
                    value={state.currentLegsToWin}
                    onChange={(val) => state.setCurrentLegsToWin(val)}
                    ariaLabel={tModal('legsToWinLabel', { bestOf: state.currentLegsToWin * 2 - 1 })}
                  />

                  {match.status === 'pending' && (
                    <label className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer select-none py-0.5">
                      <Checkbox
                        checked={state.applyToAllPending}
                        onCheckedChange={(checked) => state.setApplyToAllPending(Boolean(checked))}
                        className="rounded-full shrink-0"
                      />
                      <span className="text-[11px] leading-tight">{tModal('applyToAllPendingLabel')}</span>
                    </label>
                  )}
                </div>
              </div>

              {/* Match Scorer Link */}
              {!isCompleted && match.player1_id && match.player2_id && match.status !== 'bye' && match.status !== 'cancelled' && (
                <div className="py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <span className="text-xs font-semibold text-foreground block">
                      {tModal('openScorerTitle')}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {tModal('openScorerDesc')}
                    </span>
                  </div>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-9 gap-1.5 w-full sm:w-auto justify-center"
                  >
                    <Link
                      href={`/match/${match.id}?scorer=true&from=${encodeURIComponent(`/dashboard/tournaments/${tournamentId}`)}`}
                      onClick={onClose}
                    >
                      <Target className="size-3.5 text-primary" />
                      <span>{tModal('openScorer')}</span>
                    </Link>
                  </Button>
                </div>
              )}

              {/* Setting 5: Match state actions (Reopen / Reset) */}
              {(isCompleted || match.status === 'in_progress') && (
                <div className="py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <span className="text-xs font-semibold text-foreground block">
                      {isCompleted ? tModal('reopenMatch') : tModal('resetMatch')}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {isCompleted ? tModal('reopeningMatch') : tModal('resetMatchDesc')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:flex items-center gap-2 w-full sm:w-auto">
                    {isCompleted && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={state.isSavingAll || state.isReopeningMatch}
                        onClick={state.reopenMatch}
                        className="h-9 gap-1.5 w-full sm:w-auto justify-center"
                      >
                        <RotateCcw className="size-3.5" />
                        <span>{tModal('reopenMatch')}</span>
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={state.isSavingAll || state.isResettingMatch}
                      onClick={() => setShowResetConfirm(true)}
                      className="h-9 text-destructive hover:bg-destructive/10 gap-1.5 w-full sm:w-auto justify-center"
                    >
                      <RotateCcw className="size-3.5" />
                      <span>{tModal('resetMatch')}</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </DialogBody>

          {/* Footer: Exactly 2 buttons (Cancel on left, Save on right) */}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={state.isSavingAll}
              onClick={onClose}
              className="w-full sm:w-auto"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={state.isSavingAll}
              onClick={state.saveAll}
              celebrateOnClick
              className="gap-2 w-full sm:w-auto"
            >
              {state.isSavingAll ? (
                <>
                  <Loader2 className="size-4 animate-spin shrink-0" />
                  <span>{tCommon('saving')}</span>
                </>
              ) : (
                <span>{tCommon('save')}</span>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Match Confirmation Dialog */}
      <Dialog open={showResetConfirm} onOpenChange={setShowResetConfirm}>
        <DialogContent size="sm">
          <DialogHeader
            icon={<RotateCcw className="size-5 text-destructive shrink-0" />}
            title={tModal('resetMatchModalTitle')}
            onClose={() => setShowResetConfirm(false)}
          />

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {tModal('resetMatchModalDesc')}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={state.isResettingMatch}
              onClick={() => setShowResetConfirm(false)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={state.isResettingMatch}
              onClick={async () => {
                await state.resetMatch();
                setShowResetConfirm(false);
              }}
              className="gap-1.5"
            >
              {state.isResettingMatch ? (
                <>
                  <Loader2 className="size-4 animate-spin shrink-0" />
                  <span>{tModal('resettingMatch')}</span>
                </>
              ) : (
                <>
                  <RotateCcw className="size-4 shrink-0" />
                  <span>{tModal('resetMatch')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Standalone Substitute Player Dialog */}
      <SubstitutePlayerDialog
        open={Boolean(substitutingPlayer)}
        onOpenChange={(open) => {
          if (!open) {
            setSubstitutingPlayer(null);
            setSubstituteError(null);
          }
        }}
        player={substitutingPlayer}
        isSubstituting={isSubstituting}
        error={substituteError}
        onSubstitute={async (oldPlayerId, newNickname) => {
          setIsSubstituting(true);
          setSubstituteError(null);
          try {
            const res = await substitutePlayerAction(tournamentId, oldPlayerId, newNickname);
            if (res.error) {
              setSubstituteError(res.error);
              return false;
            }
            if (res.newPlayer && match) {
              const updatedMatch: MatchRow = {
                ...match,
                player1_id: match.player1_id === oldPlayerId ? res.newPlayer.id : match.player1_id,
                player2_id: match.player2_id === oldPlayerId ? res.newPlayer.id : match.player2_id,
                current_turn_player_id:
                  match.current_turn_player_id === oldPlayerId ? res.newPlayer.id : match.current_turn_player_id,
              };
              onMatchUpdated?.(updatedMatch);
            }
            setSubstitutingPlayer(null);
            onClose();
            return true;
          } catch {
            setSubstituteError(tCommon('errorGeneric') || 'Failed to substitute player.');
            return false;
          } finally {
            setIsSubstituting(false);
          }
        }}
      />
    </>
  );
}
