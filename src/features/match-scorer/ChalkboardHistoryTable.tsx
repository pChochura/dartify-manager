'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import type { ThrowRow } from '@/app/match/actions';
import type { PlayerRow } from '@/types/rows';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

import type { ScoreInputMode } from '@/domain/match/scorer-expression';

interface ChalkboardHistoryTableProps {
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  startingScore: number;
  throws: ThrowRow[];
  currentLeg: number;
  selectedLeg: number;
  onSelectLeg?: (leg: number) => void;
  isP1Active: boolean;
  inputScore: string;
  inputColumn?: ScoreInputMode;
  onSelectInputColumn?: (col: ScoreInputMode) => void;
  previewCalculation?: {
    isValid?: boolean;
    isBust: boolean;
    isWinningCheckout: boolean;
    scoreAfter: number;
    mode?: ScoreInputMode;
    pointsScored?: number | null;
    targetRemaining?: number;
  } | null;
  canEdit?: boolean;
  onEditThrow?: (throwId: string, points: number) => Promise<boolean>;
  canChangeStarter?: boolean;
  onSelectStarter?: (playerId: string) => void;
  maxTurnsPerLeg?: number | null;
  isViewerMode?: boolean;
}

function sortThrows(throws: ThrowRow[], leg: number, playerId?: string) {
  if (!playerId) return [];
  return throws
    .filter((th) => th.leg_number === leg && th.player_id === playerId)
    .slice()
    .sort((a, b) => {
      if (a.round_number !== b.round_number) return a.round_number - b.round_number;
      const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
      const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
      return aTime - bTime;
    });
}

interface EditableScoredCellProps {
  th?: ThrowRow;
  editable: boolean;
  isEditing: boolean;
  onStartEdit: () => void;
  onCommit: (points: number) => Promise<boolean>;
  onCancel: () => void;
}

function getInputTextSize(value: string): string {
  if (value.length >= 8) {
    return 'text-base sm:text-lg lg:text-xl font-bold tracking-tight';
  }
  if (value.length >= 5) {
    return 'text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight';
  }
  return 'text-3xl sm:text-4xl lg:text-5xl font-black';
}

function EditableScoredCell({
  th,
  editable,
  isEditing,
  onStartEdit,
  onCommit,
  onCancel,
}: EditableScoredCellProps) {
  const t = useTranslations('MatchScorer');
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isEditing && th) setDraft(String(th.points_scored));
  }, [isEditing, th]);

  if (!th) return <span />;

  if (isEditing) {
    const commit = async () => {
      if (saving || draft === '') return;
      const points = Number(draft);
      if (points === th.points_scored && !th.is_bust) {
        onCancel();
        return;
      }
      setSaving(true);
      const ok = await onCommit(points);
      setSaving(false);
      if (ok) onCancel();
    };

    return (
      <Input
        autoFocus
        inputMode="numeric"
        value={draft}
        disabled={saving}
        aria-label={t('editScore')}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 3))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void commit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
          }
        }}
        onBlur={() => {
          if (!saving) onCancel();
        }}
        className="h-14 sm:h-16 lg:h-18 w-28 sm:w-36 mx-auto rounded-xl border-2 border-primary bg-card text-center font-mono font-black text-3xl sm:text-4xl lg:text-5xl text-foreground p-0 shadow-sm focus-visible:ring-0"
      />
    );
  }

  const content = th.is_bust ? (
    <span className="text-muted-foreground font-black text-3xl sm:text-4xl lg:text-5xl font-mono">{t('bustShort')}</span>
  ) : (
    <span className={cn('font-black text-3xl sm:text-4xl lg:text-5xl font-mono', th.points_scored === 180 ? 'text-primary' : 'text-foreground')}>
      {th.points_scored}
    </span>
  );

  if (!editable) return content;

  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onStartEdit}
      aria-label={t('editScore')}
      className="px-2 py-0.5 h-auto rounded hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors font-mono"
    >
      {content}
    </Button>
  );
}

export function ChalkboardHistoryTable({
  player1,
  player2,
  startingScore,
  throws,
  currentLeg,
  selectedLeg,
  isP1Active,
  inputScore,
  inputColumn = 'scored',
  onSelectInputColumn,
  previewCalculation,
  canEdit = false,
  onEditThrow,
  canChangeStarter = false,
  onSelectStarter,
  maxTurnsPerLeg,
  isViewerMode = false,
}: ChalkboardHistoryTableProps) {
  const t = useTranslations('MatchScorer');
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeRowRef = useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const p1Throws = useMemo(
    () => sortThrows(throws, selectedLeg, player1?.id),
    [throws, selectedLeg, player1?.id]
  );
  const p2Throws = useMemo(
    () => sortThrows(throws, selectedLeg, player2?.id),
    [throws, selectedLeg, player2?.id]
  );

  const isCurrentLeg = selectedLeg === currentLeg;
  const editable = !isViewerMode && canEdit && isCurrentLeg && Boolean(onEditThrow);

  useEffect(() => {
    setEditingId(null);
  }, [selectedLeg]);

  // Determine active pending row
  const pendingRowIndex = isCurrentLeg
    ? isP1Active
      ? p1Throws.length
      : p2Throws.length
    : -1;

  const totalTurns = Math.max(p1Throws.length, p2Throws.length, pendingRowIndex + 1, 4);
  const rows = Array.from({ length: totalTurns }, (_, i) => i);

  useEffect(() => {
    activeRowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [p1Throws.length, p2Throws.length, inputScore, selectedLeg]);

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col overflow-hidden bg-background">
      {/* 5-Column Table Header */}
      <div className="grid grid-cols-[2fr_2fr_1.5fr_2fr_2fr] border-b border-border/40 bg-muted/5 text-xs sm:text-sm uppercase font-bold tracking-wider text-muted-foreground text-center py-2 sm:py-2.5 shrink-0">
        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelectInputColumn?.('scored')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectInputColumn?.('scored');
            }
          }}
          className={cn(
            'flex items-center justify-center gap-1.5 hover:text-foreground transition-colors cursor-pointer select-none',
            inputColumn === 'scored' && 'text-primary font-black'
          )}
          title={t('switchToScored')}
        >
          <span>{t('scored')}</span>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelectInputColumn?.('toGo')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectInputColumn?.('toGo');
            }
          }}
          className={cn(
            'flex items-center justify-center gap-1.5 hover:text-foreground transition-colors cursor-pointer group select-none',
            inputColumn === 'toGo' && 'text-primary font-black'
          )}
          title={t('toGoColumnHint')}
        >
          <span>{t('toGo')}</span>
          <span
            className={cn(
              'text-[10px] lowercase font-mono font-normal px-1 py-0.5 rounded border leading-none transition-colors',
              inputColumn === 'toGo'
                ? 'border-primary/60 bg-primary/10 text-primary'
                : 'border-border/60 bg-muted/20 text-muted-foreground/80 group-hover:border-primary/50 group-hover:text-foreground'
            )}
          >
            =
          </span>
        </div>

        <div className="text-foreground/80 flex items-center justify-center">{t('dartsShort')}</div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelectInputColumn?.('scored')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectInputColumn?.('scored');
            }
          }}
          className={cn(
            'flex items-center justify-center gap-1.5 hover:text-foreground transition-colors cursor-pointer select-none',
            inputColumn === 'scored' && 'text-primary font-black'
          )}
          title={t('switchToScored')}
        >
          <span>{t('scored')}</span>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelectInputColumn?.('toGo')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectInputColumn?.('toGo');
            }
          }}
          className={cn(
            'flex items-center justify-center gap-1.5 hover:text-foreground transition-colors cursor-pointer group select-none',
            inputColumn === 'toGo' && 'text-primary font-black'
          )}
          title={t('toGoColumnHint')}
        >
          <span>{t('toGo')}</span>
          <span
            className={cn(
              'text-[10px] lowercase font-mono font-normal px-1 py-0.5 rounded border leading-none transition-colors',
              inputColumn === 'toGo'
                ? 'border-primary/60 bg-primary/10 text-primary'
                : 'border-border/60 bg-muted/20 text-muted-foreground/80 group-hover:border-primary/50 group-hover:text-foreground'
            )}
          >
            =
          </span>
        </div>
      </div>

      {/* Table Body (Scrollable) */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto stylized-scrollbar select-none divide-y divide-border/30"
      >
        {/* Row 0: Starting score (Darts column empty) */}
        <div className="grid grid-cols-[2fr_2fr_1.5fr_2fr_2fr] items-center text-center py-1 sm:py-1.5 font-mono">
          <div className="h-16 sm:h-20 lg:h-22" />
          <div className="text-3xl sm:text-4xl lg:text-5xl font-black text-foreground/80 h-16 sm:h-20 lg:h-22 flex items-center justify-center">
            {startingScore}
          </div>
          <div className="h-16 sm:h-20 lg:h-22" />
          <div className="h-16 sm:h-20 lg:h-22" />
          <div className="text-3xl sm:text-4xl lg:text-5xl font-black text-foreground/80 h-16 sm:h-20 lg:h-22 flex items-center justify-center">
            {startingScore}
          </div>
        </div>

        {/* Turn Rows */}
        {rows.map((i) => {
          const a = p1Throws[i];
          const b = p2Throws[i];
          const isP1Pending = pendingRowIndex === i && isP1Active;
          const isP2Pending = pendingRowIndex === i && !isP1Active;
          const isRowActive = isP1Pending || isP2Pending;
          const dartsCount = (i + 1) * 3;

          return (
            <div
              key={i}
              ref={isRowActive ? activeRowRef : undefined}
              className={cn(
                'grid grid-cols-[2fr_2fr_1.5fr_2fr_2fr] items-center text-center py-1 sm:py-1.5 font-mono transition-colors',
                isRowActive && 'bg-muted/15',
                maxTurnsPerLeg && i + 1 > maxTurnsPerLeg - 3 && 'bg-amber-500/10'
              )}
            >
              {/* Player 1 Scored */}
              <div className="flex items-center justify-center h-16 sm:h-20 lg:h-22">
                {isP1Pending ? (
                  inputColumn === 'toGo' ? (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectInputColumn?.('scored')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectInputColumn?.('scored');
                        }
                      }}
                      className="inline-flex items-center justify-center h-14 sm:h-16 lg:h-18 w-[94%] max-w-[280px] sm:max-w-[320px] lg:max-w-[360px] px-2 sm:px-3 rounded-xl border border-dashed border-border/80 hover:border-primary/60 hover:bg-primary/5 text-muted-foreground font-mono text-2xl sm:text-3xl lg:text-4xl font-bold cursor-pointer transition-all select-none"
                      title={t('switchToScored')}
                    >
                      {previewCalculation?.pointsScored !== null && previewCalculation?.pointsScored !== undefined
                        ? `-${previewCalculation.pointsScored}`
                        : '---'}
                    </div>
                  ) : (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectInputColumn?.('scored')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectInputColumn?.('scored');
                        }
                      }}
                      className={cn(
                        'inline-flex items-center justify-center h-14 sm:h-16 lg:h-18 w-[94%] max-w-[280px] sm:max-w-[320px] lg:max-w-[360px] px-2 sm:px-3 rounded-xl border-2 border-primary bg-card text-foreground font-mono shadow-sm cursor-text transition-all select-none overflow-hidden',
                        getInputTextSize(inputScore)
                      )}
                    >
                      {inputScore !== '' && <span className="truncate">{inputScore}</span>}
                      <span className="inline-block w-[3px] h-[1.1em] bg-primary animate-[pulse_1.2s_ease-in-out_infinite] ml-1 shrink-0" />
                    </div>
                  )
                ) : canChangeStarter && i === 0 && player1 ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onSelectStarter?.(player1.id)}
                    className="inline-flex items-center justify-center h-14 sm:h-16 lg:h-18 w-[94%] max-w-[280px] sm:max-w-[320px] lg:max-w-[360px] px-2 rounded-xl border border-dashed border-border/60 hover:border-primary/60 hover:bg-primary/5 text-muted-foreground/60 hover:text-foreground text-xs sm:text-sm font-mono font-bold transition-all cursor-pointer whitespace-normal"
                    title={t('tapToStart')}
                  >
                    {t('tapToStart')}
                  </Button>
                ) : (
                  <div className="h-16 sm:h-20 lg:h-22 flex items-center justify-center text-3xl sm:text-4xl lg:text-5xl font-mono">
                    <EditableScoredCell
                      th={a}
                      editable={editable}
                      isEditing={Boolean(a) && editingId === a?.id}
                      onStartEdit={() => a && setEditingId(a.id)}
                      onCommit={(points) => onEditThrow!(a!.id, points)}
                      onCancel={() => setEditingId(null)}
                    />
                  </div>
                )}
              </div>

              {/* Player 1 Remaining */}
              <div
                className={cn(
                  'h-16 sm:h-20 lg:h-22 flex items-center justify-center',
                  a?.score_after === 0 ? 'text-primary' : 'text-foreground/90'
                )}
              >
                {isP1Pending ? (
                  inputColumn === 'toGo' ? (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectInputColumn?.('toGo')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectInputColumn?.('toGo');
                        }
                      }}
                      className={cn(
                        'inline-flex items-center justify-center h-14 sm:h-16 lg:h-18 w-[94%] max-w-[280px] sm:max-w-[320px] lg:max-w-[360px] px-2 sm:px-3 rounded-xl border-2 border-primary bg-card text-foreground font-mono shadow-sm cursor-text transition-all select-none overflow-hidden',
                        getInputTextSize(inputScore)
                      )}
                    >
                      {inputScore !== '' && <span className="truncate">{inputScore}</span>}
                      <span className="inline-block w-[3px] h-[1.1em] bg-primary animate-[pulse_1.2s_ease-in-out_infinite] ml-1 shrink-0" />
                    </div>
                  ) : inputScore !== '' ? (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectInputColumn?.('toGo')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectInputColumn?.('toGo');
                        }
                      }}
                      className="inline-flex items-center justify-center h-14 sm:h-16 lg:h-18 w-[94%] max-w-[280px] sm:max-w-[320px] lg:max-w-[360px] px-2 sm:px-3 rounded-xl border border-dashed border-border/70 hover:border-primary/80 hover:bg-primary/5 text-muted-foreground hover:text-foreground font-mono text-3xl sm:text-4xl lg:text-5xl font-black cursor-pointer transition-all select-none"
                      title={t('switchToRemaining')}
                    >
                      {previewCalculation && !previewCalculation.isBust
                        ? previewCalculation.scoreAfter
                        : ''}
                    </div>
                  ) : (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectInputColumn?.('toGo')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectInputColumn?.('toGo');
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 h-14 sm:h-16 lg:h-18 w-[94%] max-w-[280px] sm:max-w-[320px] lg:max-w-[360px] px-2 sm:px-2.5 rounded-xl border border-dashed border-border/80 hover:border-primary/80 hover:bg-primary/5 text-muted-foreground hover:text-primary cursor-pointer transition-all group/hint select-none"
                      title={t('toGoColumnHint')}
                    >
                      <span className="font-mono text-sm sm:text-base font-bold text-primary/80 group-hover/hint:text-primary leading-none">
                        =
                      </span>
                      <span className="text-xs sm:text-sm font-semibold tracking-normal text-muted-foreground group-hover/hint:text-foreground transition-colors truncate">
                        {t('clickToEnterRemaining')}
                      </span>
                    </div>
                  )
                ) : a ? (
                  <span className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight font-mono">
                    {a.score_after}
                  </span>
                ) : (
                  ''
                )}
              </div>

              {/* Darts Count (Center) */}
              <div className="text-lg sm:text-xl lg:text-2xl font-bold text-muted-foreground h-16 sm:h-20 lg:h-22 flex items-center justify-center">
                {dartsCount}
              </div>

              {/* Player 2 Scored */}
              <div className="flex items-center justify-center h-16 sm:h-20 lg:h-22">
                {isP2Pending ? (
                  inputColumn === 'toGo' ? (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectInputColumn?.('scored')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectInputColumn?.('scored');
                        }
                      }}
                      className="inline-flex items-center justify-center h-14 sm:h-16 lg:h-18 w-[94%] max-w-[280px] sm:max-w-[320px] lg:max-w-[360px] px-2 sm:px-3 rounded-xl border border-dashed border-border/80 hover:border-primary/60 hover:bg-primary/5 text-muted-foreground font-mono text-2xl sm:text-3xl lg:text-4xl font-bold cursor-pointer transition-all select-none"
                      title={t('switchToScored')}
                    >
                      {previewCalculation?.pointsScored !== null && previewCalculation?.pointsScored !== undefined
                        ? `-${previewCalculation.pointsScored}`
                        : '---'}
                    </div>
                  ) : (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectInputColumn?.('scored')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectInputColumn?.('scored');
                        }
                      }}
                      className={cn(
                        'inline-flex items-center justify-center h-14 sm:h-16 lg:h-18 w-[94%] max-w-[280px] sm:max-w-[320px] lg:max-w-[360px] px-2 sm:px-3 rounded-xl border-2 border-primary bg-card text-foreground font-mono shadow-sm cursor-text transition-all select-none overflow-hidden',
                        getInputTextSize(inputScore)
                      )}
                    >
                      {inputScore !== '' && <span className="truncate">{inputScore}</span>}
                      <span className="inline-block w-[3px] h-[1.1em] bg-primary animate-[pulse_1.2s_ease-in-out_infinite] ml-1 shrink-0" />
                    </div>
                  )
                ) : canChangeStarter && i === 0 && player2 ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onSelectStarter?.(player2.id)}
                    className="inline-flex items-center justify-center h-14 sm:h-16 lg:h-18 w-[94%] max-w-[280px] sm:max-w-[320px] lg:max-w-[360px] px-2 rounded-xl border border-dashed border-border/60 hover:border-primary/60 hover:bg-primary/5 text-muted-foreground/60 hover:text-foreground text-xs sm:text-sm font-mono font-bold transition-all cursor-pointer whitespace-normal"
                    title={t('tapToStart')}
                  >
                    {t('tapToStart')}
                  </Button>
                ) : (
                  <div className="h-16 sm:h-20 lg:h-22 flex items-center justify-center text-3xl sm:text-4xl lg:text-5xl font-mono">
                    <EditableScoredCell
                      th={b}
                      editable={editable}
                      isEditing={Boolean(b) && editingId === b?.id}
                      onStartEdit={() => b && setEditingId(b.id)}
                      onCommit={(points) => onEditThrow!(b!.id, points)}
                      onCancel={() => setEditingId(null)}
                    />
                  </div>
                )}
              </div>

              {/* Player 2 Remaining */}
              <div
                className={cn(
                  'h-16 sm:h-20 lg:h-22 flex items-center justify-center',
                  b?.score_after === 0 ? 'text-primary' : 'text-foreground/90'
                )}
              >
                {isP2Pending ? (
                  inputColumn === 'toGo' ? (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectInputColumn?.('toGo')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectInputColumn?.('toGo');
                        }
                      }}
                      className={cn(
                        'inline-flex items-center justify-center h-14 sm:h-16 lg:h-18 w-[94%] max-w-[280px] sm:max-w-[320px] lg:max-w-[360px] px-2 sm:px-3 rounded-xl border-2 border-primary bg-card text-foreground font-mono shadow-sm cursor-text transition-all select-none overflow-hidden',
                        getInputTextSize(inputScore)
                      )}
                    >
                      {inputScore !== '' && <span className="truncate">{inputScore}</span>}
                      <span className="inline-block w-[3px] h-[1.1em] bg-primary animate-[pulse_1.2s_ease-in-out_infinite] ml-1 shrink-0" />
                    </div>
                  ) : inputScore !== '' ? (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectInputColumn?.('toGo')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectInputColumn?.('toGo');
                        }
                      }}
                      className="inline-flex items-center justify-center h-14 sm:h-16 lg:h-18 w-[94%] max-w-[280px] sm:max-w-[320px] lg:max-w-[360px] px-2 sm:px-3 rounded-xl border border-dashed border-border/70 hover:border-primary/80 hover:bg-primary/5 text-muted-foreground hover:text-foreground font-mono text-3xl sm:text-4xl lg:text-5xl font-black cursor-pointer transition-all select-none"
                      title={t('switchToRemaining')}
                    >
                      {previewCalculation && !previewCalculation.isBust
                        ? previewCalculation.scoreAfter
                        : ''}
                    </div>
                  ) : (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectInputColumn?.('toGo')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectInputColumn?.('toGo');
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 h-14 sm:h-16 lg:h-18 w-[94%] max-w-[280px] sm:max-w-[320px] lg:max-w-[360px] px-2 sm:px-2.5 rounded-xl border border-dashed border-border/80 hover:border-primary/80 hover:bg-primary/5 text-muted-foreground hover:text-primary cursor-pointer transition-all group/hint select-none"
                      title={t('toGoColumnHint')}
                    >
                      <span className="font-mono text-sm sm:text-base font-bold text-primary/80 group-hover/hint:text-primary leading-none">
                        =
                      </span>
                      <span className="text-xs sm:text-sm font-semibold tracking-normal text-muted-foreground group-hover/hint:text-foreground transition-colors truncate">
                        {t('clickToEnterRemaining')}
                      </span>
                    </div>
                  )
                ) : b ? (
                  <span className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight font-mono">
                    {b.score_after}
                  </span>
                ) : (
                  ''
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
