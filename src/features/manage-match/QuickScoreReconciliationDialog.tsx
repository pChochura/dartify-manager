'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Loader2 } from '@/components/icons';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Counter } from '@/components/ui/counter';
import { advanceMatchWinnerAction } from '@/app/dashboard/tournaments/actions';
import type { MatchRow, PlayerRow } from '@/types/rows';

interface QuickScoreReconciliationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentId: string;
  matches: MatchRow[];
  players: PlayerRow[];
  onMatchUpdated?: (updatedMatch: MatchRow) => void;
}

export function QuickScoreReconciliationDialog({
  isOpen,
  onClose,
  tournamentId,
  matches,
  players,
  onMatchUpdated,
}: QuickScoreReconciliationDialogProps) {
  const t = useTranslations('Tournament');

  const playerMap = React.useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players]
  );

  // Filter to pending, active, or ready matches with both players assigned
  const targetMatches = React.useMemo(() => {
    return matches.filter(
      (m) =>
        m.player1_id &&
        m.player2_id &&
        m.status !== 'completed' &&
        m.status !== 'walkover' &&
        m.status !== 'cancelled'
    );
  }, [matches]);

  // Form score state: matchId -> { p1: number, p2: number }
  const [scores, setScores] = useState<Record<string, { p1: number; p2: number }>>({});
  const [submittingMatchId, setSubmittingMatchId] = useState<string | null>(null);
  const [completedMatchIds, setCompletedMatchIds] = useState<Set<string>>(new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleScoreChange = (matchId: string, player: 'p1' | 'p2', val: number) => {
    setScores((prev) => {
      const current = prev[matchId] ?? { p1: 0, p2: 0 };
      return {
        ...prev,
        [matchId]: {
          ...current,
          [player]: val,
        },
      };
    });
  };

  const handleSaveMatchScore = async (match: MatchRow) => {
    const matchScores = scores[match.id] ?? {
      p1: match.player1_legs_won ?? 0,
      p2: match.player2_legs_won ?? 0,
    };

    const p1Legs = matchScores.p1;
    const p2Legs = matchScores.p2;

    if (p1Legs === 0 && p2Legs === 0) {
      setErrorMessage(t('quickScoreDialog.enterScorePrompt'));
      return;
    }

    if (p1Legs === p2Legs) {
      setErrorMessage(t('quickScoreDialog.drawNotAllowed'));
      return;
    }

    const winnerId = p1Legs > p2Legs ? match.player1_id! : match.player2_id!;

    setSubmittingMatchId(match.id);
    setErrorMessage(null);

    try {
      const res = await advanceMatchWinnerAction(tournamentId, match.id, winnerId, {
        player1LegsWon: p1Legs,
        player2LegsWon: p2Legs,
      });

      if (res?.error) {
        setErrorMessage(res.error);
      } else {
        setCompletedMatchIds((prev) => new Set(prev).add(match.id));
        onMatchUpdated?.({
          ...match,
          winner_id: winnerId,
          status: 'completed',
          player1_legs_won: p1Legs,
          player2_legs_won: p2Legs,
        });
      }
    } catch {
      setErrorMessage(t('quickScoreDialog.saveError'));
    } finally {
      setSubmittingMatchId(null);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader
          title={t('quickScoreDialog.title')}
          description={t('quickScoreDialog.description')}
        />

        <DialogBody className="space-y-4 max-h-[60vh] overflow-y-auto">
          {errorMessage && (
            <div className="p-3 text-xs bg-destructive/10 text-destructive border border-destructive/20 rounded-xl">
              {errorMessage}
            </div>
          )}

          {targetMatches.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t('quickScoreDialog.noMatches')}
            </div>
          ) : (
            <div className="divide-y divide-border/40 border border-border/60 rounded-xl overflow-hidden bg-card/40">
              {targetMatches.map((match) => {
                const p1 = playerMap.get(match.player1_id!);
                const p2 = playerMap.get(match.player2_id!);
                const isCompleted = completedMatchIds.has(match.id);
                const isSubmitting = submittingMatchId === match.id;
                const matchScores = scores[match.id] ?? {
                  p1: match.player1_legs_won ?? 0,
                  p2: match.player2_legs_won ?? 0,
                };
                const maxLegs = match.legs_to_win ? match.legs_to_win : 21;
                const canSave =
                  !isSubmitting &&
                  (matchScores.p1 > 0 || matchScores.p2 > 0) &&
                  matchScores.p1 !== matchScores.p2;

                return (
                  <div
                    key={match.id}
                    className={`p-3 flex flex-wrap items-center justify-between gap-3 ${
                      isCompleted ? 'bg-muted/30 opacity-70' : ''
                    }`}
                  >
                    <div className="flex flex-col min-w-44 flex-1">
                      <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                        {t('quickScoreDialog.match', { order: match.match_order || '—' })}
                        {match.group_number
                          ? ` • ${t('quickScoreDialog.group', { group: match.group_number })}`
                          : ''}
                      </div>
                      <div className="text-xs font-semibold mt-0.5 truncate">
                        <span>{p1?.nickname || 'Gracz 1'}</span>
                        <span className="text-muted-foreground mx-1.5">vs</span>
                        <span>{p2?.nickname || 'Gracz 2'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Counter
                        size="sm"
                        min={0}
                        max={maxLegs}
                        value={matchScores.p1}
                        disabled={isCompleted || isSubmitting}
                        onChange={(val) => handleScoreChange(match.id, 'p1', val)}
                        className="w-24 sm:w-28"
                        ariaLabel={`${p1?.nickname || 'Gracz 1'} legs`}
                      />
                      <span className="text-xs font-bold text-muted-foreground">:</span>
                      <Counter
                        size="sm"
                        min={0}
                        max={maxLegs}
                        value={matchScores.p2}
                        disabled={isCompleted || isSubmitting}
                        onChange={(val) => handleScoreChange(match.id, 'p2', val)}
                        className="w-24 sm:w-28"
                        ariaLabel={`${p2?.nickname || 'Gracz 2'} legs`}
                      />

                      {isCompleted ? (
                        <div className="flex items-center gap-1 text-xs text-emerald-500 font-semibold px-2">
                          <CheckCircle2 className="size-4" />
                          <span>{t('quickScoreDialog.saved')}</span>
                        </div>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!canSave}
                          onClick={() => handleSaveMatchScore(match)}
                          className="h-8 text-xs rounded-lg px-2.5"
                        >
                          {isSubmitting ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            t('quickScoreDialog.save')
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose} className="h-9 rounded-xl">
            {t('quickScoreDialog.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
