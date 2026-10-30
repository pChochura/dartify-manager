'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import type { ThrowRow } from '@/app/match/actions';
import type { PlayerRow } from '@/types/rows';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Loader2, RotateCcw } from '@/components/icons';

interface SimpleScorerViewProps {
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  p1Score: number;
  p2Score: number;
  p1LegsWon: number;
  p2LegsWon: number;
  isP1Active: boolean;
  throws: ThrowRow[];
  currentLeg: number;
  selectedLeg: number;
  onSelectLeg: (leg: number) => void;
  inputScore: string;
  previewCalculation?: {
    isBust: boolean;
    isWinningCheckout: boolean;
    scoreAfter: number;
  } | null;
  p1Checkout: string | null;
  p2Checkout: string | null;
  maxTurnsPerLeg?: number | null;
  canEdit?: boolean;
  onEditThrow?: (throwId: string, points: number) => Promise<boolean>;
  isUndoing: boolean;
  canUndo: boolean;
  onUndo: () => void;
  onManualBust: () => void;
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

interface ScoredCellProps {
  th?: ThrowRow;
  editable: boolean;
  isEditing: boolean;
  onStartEdit: () => void;
  onCommit: (points: number) => Promise<boolean>;
  onCancel: () => void;
}

function ScoredCell({ th, editable, isEditing, onStartEdit, onCommit, onCancel }: ScoredCellProps) {
  const t = useTranslations('MatchScorer');
  const [draft, setDraft] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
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
        className="h-auto w-[4.5ch] min-w-0 mx-auto rounded-xl border-primary bg-card px-1 py-0 text-center font-mono font-bold text-5xl xl:text-6xl sm:text-5xl xl:text-6xl text-foreground"
      />
    );
  }

  const content = th.is_bust ? (
    <span className="text-destructive font-bold">{t('bustShort')}</span>
  ) : (
    <span className={cn('text-foreground font-bold', th.points_scored === 180 && 'text-primary')}>
      {th.points_scored}
    </span>
  );

  if (!editable) return content;

  return (
    <button
      type="button"
      onClick={onStartEdit}
      aria-label={t('editScore')}
      title={t('editScore')}
      className="px-3 rounded-xl hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors cursor-text"
    >
      {content}
    </button>
  );
}

export function SimpleScorerView({
  player1,
  player2,
  p1Score,
  p2Score,
  p1LegsWon,
  p2LegsWon,
  isP1Active,
  throws,
  currentLeg,
  selectedLeg,
  onSelectLeg,
  inputScore,
  previewCalculation,
  p1Checkout,
  p2Checkout,
  maxTurnsPerLeg,
  canEdit = false,
  onEditThrow,
  isUndoing,
  canUndo,
  onUndo,
  onManualBust,
  isViewerMode = false,
}: SimpleScorerViewProps) {
  const t = useTranslations('MatchScorer');
  const endRef = React.useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);

  const p1Throws = React.useMemo(() => sortThrows(throws, selectedLeg, player1?.id), [throws, selectedLeg, player1?.id]);
  const p2Throws = React.useMemo(() => sortThrows(throws, selectedLeg, player2?.id), [throws, selectedLeg, player2?.id]);

  const isCurrentLeg = selectedLeg === currentLeg;
  const editable = !isViewerMode && canEdit && isCurrentLeg && Boolean(onEditThrow);
  React.useEffect(() => setEditingId(null), [selectedLeg]);
  const pendingRow = isCurrentLeg ? (isP1Active ? p1Throws.length : p2Throws.length) : -1;
  const rowCount = Math.max(p1Throws.length, p2Throws.length, pendingRow + 1);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [p1Throws.length, p2Throws.length, inputScore, selectedLeg]);

  const rows = Array.from({ length: rowCount }, (_, i) => i);

  const renderPanel = (
    player: PlayerRow | null,
    fallback: string,
    score: number,
    legsWon: number,
    isActive: boolean,
    checkout: string | null,
    side: 'left' | 'right',
  ) => (
    <Card
      className={cn(
        'relative flex flex-col items-center justify-center min-w-0 px-3 py-2 sm:py-4 transition-colors',
        isActive && 'bg-primary/10',
      )}
    >
      <span
        aria-label={t('legsWon', { count: legsWon })}
        className={cn(
          'absolute top-2 font-mono font-black leading-none text-5xl sm:text-6xl xl:text-7xl text-primary',
          side === 'left' ? 'left-[12%]' : 'right-[12%]',
        )}
      >
        {legsWon}
      </span>
      <div className="max-w-[60%] truncate text-sm sm:text-base font-semibold text-foreground/80">
        {player?.nickname || fallback}
      </div>
      <div
        className={cn(
          'font-mono font-black leading-none tracking-tight text-7xl sm:text-8xl xl:text-9xl py-2',
          isActive ? 'text-foreground' : 'text-foreground/70',
        )}
      >
        {score}
      </div>
      <div className="h-6 flex items-center">
        {checkout && (
          <span className="px-2.5 py-0.5 rounded-md bg-primary/15 border border-primary/30 text-primary font-mono text-xs sm:text-sm font-bold">
            {checkout}
          </span>
        )}
      </div>
    </Card>
  );

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col gap-2 overflow-hidden p-2">
      {/* Throw history: player 1 | darts | player 2 */}
      <Card className="flex-1 min-h-0 overflow-y-auto stylized-scrollbar font-mono text-5xl xl:text-6xl">
        {currentLeg > 1 && (
          <div className="sticky top-0 z-10 flex items-center justify-center gap-1.5 px-3 py-2 bg-card border-b border-border/60 overflow-x-auto stylized-scrollbar">
            {Array.from({ length: currentLeg }, (_, i) => i + 1).map((legNum) => (
              <Button
                key={legNum}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSelectLeg(legNum)}
                className={cn(
                  'h-8 px-3 rounded-xl text-xs font-mono shrink-0',
                  selectedLeg === legNum ? 'bg-card text-foreground font-bold border-primary' : 'text-muted-foreground',
                )}
              >
                {t('leg', { current: legNum })}
                {legNum === currentLeg && <span className="ml-1 text-primary">•</span>}
              </Button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-[2fr_1fr_5rem_2fr_1fr] min-h-full content-start">
          {/* Rows are rendered as sub-grids so the center column stays aligned */}
          <div className="col-span-5 grid grid-cols-subgrid">
            <div className="col-span-5 grid grid-cols-subgrid items-center text-xs uppercase text-muted-foreground border-b border-border/60 py-1.5 text-center">
              <span>{t('scored')}</span>
              <span>{t('toGo')}</span>
              <span className="">{t('dartsShort')}</span>
              <span>{t('scored')}</span>
              <span>{t('toGo')}</span>
            </div>

            {rows.map((i) => {
              const a = p1Throws[i];
              const b = p2Throws[i];
              const p1Pending = pendingRow === i && isP1Active;
              const p2Pending = pendingRow === i && !isP1Active;
              return (
                <div
                  key={i}
                  className={cn(
                    'col-span-5 grid grid-cols-subgrid items-center text-center py-2 border-b border-border/40',
                    maxTurnsPerLeg && i + 1 > maxTurnsPerLeg - 3 && 'bg-amber-500/10',
                  )}
                >
                  <span className={cn(p1Pending && 'text-primary font-bold')}>
                    {p1Pending ? inputScore || <span className="text-muted-foreground/50">_</span> : (
                      <ScoredCell
                        th={a}
                        editable={editable}
                        isEditing={Boolean(a) && editingId === a?.id}
                        onStartEdit={() => a && setEditingId(a.id)}
                        onCommit={(points) => onEditThrow!(a!.id, points)}
                        onCancel={() => setEditingId(null)}
                      />
                    )}
                  </span>
                  <span className={cn('text-xl xl:text-2xl text-muted-foreground', a?.score_after === 0 && 'text-primary font-bold')}>
                    {p1Pending && previewCalculation && !previewCalculation.isBust ? (
                      <span className="text-muted-foreground/60">{previewCalculation.scoreAfter}</span>
                    ) : (
                      a?.score_after
                    )}
                  </span>
                  <span className="text-2xl xl:text-3xl font-semibold text-foreground/70">{(i + 1) * 3}</span>
                  <span className={cn(p2Pending && 'text-primary font-bold')}>
                    {p2Pending ? inputScore || <span className="text-muted-foreground/50">_</span> : (
                      <ScoredCell
                        th={b}
                        editable={editable}
                        isEditing={Boolean(b) && editingId === b?.id}
                        onStartEdit={() => b && setEditingId(b.id)}
                        onCommit={(points) => onEditThrow!(b!.id, points)}
                        onCancel={() => setEditingId(null)}
                      />
                    )}
                  </span>
                  <span className={cn('text-xl xl:text-2xl text-muted-foreground', b?.score_after === 0 && 'text-primary font-bold')}>
                    {p2Pending && previewCalculation && !previewCalculation.isBust ? (
                      <span className="text-muted-foreground/60">{previewCalculation.scoreAfter}</span>
                    ) : (
                      b?.score_after
                    )}
                  </span>
                </div>
              );
            })}
            <div ref={endRef} className="col-span-5" />
          </div>
        </div>
      </Card>

      {/* Big remaining scores */}
      <div className="grid grid-cols-2 gap-3 shrink-0">
        {renderPanel(player1, 'Player 1', p1Score, p1LegsWon, isP1Active, p1Checkout, 'right')}
        {renderPanel(player2, 'Player 2', p2Score, p2LegsWon, !isP1Active, p2Checkout, 'left')}
      </div>

      {/* Minimal actions: input happens via the physical keyboard */}
      <div className="flex items-center justify-between gap-3 px-1 shrink-0 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isUndoing || !canUndo}
          onClick={onUndo}
          title={`${t('undo')} (U / Ctrl+Z)`}
          className="h-9 px-3 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground gap-1.5"
        >
          {isUndoing ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
          {t('undoShort')}
        </Button>

        <span
          className={cn(
            'text-xs font-mono truncate',
            previewCalculation?.isBust
              ? 'text-destructive font-bold'
              : previewCalculation?.isWinningCheckout
                ? 'text-primary font-bold'
                : isViewerMode
                  ? 'text-amber-500 font-semibold'
                  : 'text-muted-foreground',
          )}
        >
          {previewCalculation?.isBust
            ? t('bustTitle')
            : previewCalculation?.isWinningCheckout
              ? 'Checkout!'
              : isViewerMode
                ? t('viewerModeShort')
                : t('keyboardHint')}
        </span>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onManualBust}
          title={`${t('manualBust')} (B)`}
          className="h-9 px-3 rounded-xl text-xs font-semibold text-destructive hover:text-destructive hover:bg-destructive/10"
        >
          {t('bustShort')}
        </Button>
      </div>
    </div>
  );
}
