'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AlertCircle, Check, Globe, Loader2, Trophy, Users } from '@/components/icons';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  fetchNakkaTournamentAction,
  importWholeNakkaTournamentAction,
} from '@/app/actions/nakka';
import type { PlannedNakkaImport } from '@/domain/integrations/nakka/types';

interface ImportWholeNakkaTournamentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (tournamentId: string) => void;
}

export function ImportWholeNakkaTournamentDialog({
  isOpen,
  onClose,
  onSuccess,
}: ImportWholeNakkaTournamentDialogProps) {
  const t = useTranslations('Tournament.importWholeNakka');
  const tCommon = useTranslations('Common');
  const router = useRouter();

  const [inputUrl, setInputUrl] = useState('');
  const [isFetching, setIsFetching] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [preview, setPreview] = useState<PlannedNakkaImport | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successTournamentId, setSuccessTournamentId] = useState<string | null>(null);

  const handleFetchPreview = async () => {
    if (!inputUrl.trim()) {
      setErrorMessage(t('urlRequired') || 'Wprowadź link lub identyfikator turnieju Nakka (n01).');
      return;
    }

    setIsFetching(true);
    setErrorMessage(null);
    setPreview(null);
    setSuccessTournamentId(null);

    try {
      const res = await fetchNakkaTournamentAction(inputUrl);
      if (res.error) {
        setErrorMessage(res.error);
      } else if (res.data) {
        setPreview(res.data);
      }
    } catch {
      setErrorMessage(t('fetchError') || 'Nie udało się pobrać danych turnieju z Nakka.');
    } finally {
      setIsFetching(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview) return;

    setIsCreating(true);
    setErrorMessage(null);

    try {
      const res = await importWholeNakkaTournamentAction(inputUrl);
      if (res.error) {
        setErrorMessage(res.error);
      } else if (res.success && res.tournamentId) {
        setSuccessTournamentId(res.tournamentId);
        onSuccess?.(res.tournamentId);
        setTimeout(() => {
          onClose();
          router.replace(`/dashboard/tournaments/${res.tournamentId}`);
        }, 1000);
      }
    } catch {
      setErrorMessage(t('createError') || 'Wystąpił błąd podczas tworzenia turnieju.');
    } finally {
      setIsCreating(false);
    }
  };

  const resetState = () => {
    setInputUrl('');
    setPreview(null);
    setErrorMessage(null);
    setSuccessTournamentId(null);
  };

  const bracketTypeLabel = (p: PlannedNakkaImport) => {
    if (p.phases && p.phases.length > 1) {
      const gPhase = p.phases.find((ph) => ph.format === 'groups');
      const gCount = gPhase?.groupCount || 4;
      return `${t('typeGroups')} (${gCount}) + ${t('typeSingle')}`;
    }
    switch (p.bracketType) {
      case 'double_elimination':
        return t('typeDouble') || 'Podwójna eliminacja';
      case 'round_robin':
        return t('typeGroups') || 'Faza grupowa';
      default:
        return t('typeSingle') || 'Pojedyncza eliminacja';
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          resetState();
          onClose();
        }
      }}
    >
      <DialogContent size="lg">
        <DialogHeader
          icon={<Globe className="size-5 text-primary shrink-0" />}
          title={t('dialogTitle')}
          onClose={() => {
            resetState();
            onClose();
          }}
        />

        <DialogBody className="flex flex-col gap-5">
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {t('dialogDesc')}
          </p>

          {/* URL Input Row */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t('inputLabel')}
            </label>
            <div className="flex items-center gap-2">
              <Input
                value={inputUrl}
                onChange={(e) => {
                  setInputUrl(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isFetching && !isCreating) {
                    e.preventDefault();
                    handleFetchPreview();
                  }
                }}
                placeholder={t('inputPlaceholder')}
                disabled={isFetching || isCreating || Boolean(successTournamentId)}
                className="h-9 rounded-xl text-xs sm:text-sm font-mono flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleFetchPreview}
                disabled={isFetching || isCreating || !inputUrl.trim() || Boolean(successTournamentId)}
                className="h-9 rounded-xl text-xs font-semibold px-4 shrink-0 gap-1.5"
              >
                {isFetching ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>{tCommon('loading')}</span>
                  </>
                ) : (
                  <span>{t('fetchBtn')}</span>
                )}
              </Button>
            </div>
          </div>

          {/* Error Notice */}
          {errorMessage && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Success Notification */}
          {successTournamentId && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-400 flex items-center gap-2.5">
              <Check className="size-4 shrink-0 text-emerald-400" />
              <div className="flex flex-col gap-0.5">
                <span className="font-bold text-sm">{t('success')}</span>
                <span className="text-emerald-400/80">{preview?.name}</span>
              </div>
            </div>
          )}

          {/* Preview Section */}
          {preview && !successTournamentId && (
            <div className="rounded-2xl border border-border/60 bg-muted/15 p-4 flex flex-col gap-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/40 pb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Trophy className="size-4 text-primary shrink-0" />
                  <span className="font-bold text-sm text-foreground truncate">
                    {preview.name}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Badge variant="outline" className="text-[11px] font-mono">
                    {preview.format} DO
                  </Badge>
                  <Badge variant="outline" className="text-[11px]">
                    {bracketTypeLabel(preview)}
                  </Badge>
                  <Badge variant="outline" className="text-[11px] font-mono">
                    {t('legsToWinBadge', { count: preview.legsToWin })}
                  </Badge>
                  {preview.isCompleted ? (
                    <Badge variant="secondary" className="text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      {t('statusCompleted')}
                    </Badge>
                  ) : preview.status === 'in_progress' ? (
                    <Badge variant="secondary" className="text-[11px] font-semibold bg-primary/15 text-primary border border-primary/30">
                      {t('statusInProgress')}
                    </Badge>
                  ) : null}
                  {preview.importedMatches && preview.importedMatches.length > 0 && (
                    <Badge variant="outline" className="text-[11px] font-mono">
                      {t('matchesCountBadge', { count: preview.importedMatches.length })}
                    </Badge>
                  )}
                </div>
              </div>

              {/* Roster & Participant Chips */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Users className="size-3.5" />
                    <span>{t('playersHeading', { count: preview.players.length })}</span>
                  </span>
                  <span className="font-mono text-[11px]">
                    {preview.players.length} {t('playersCountUnit') || 'uczestników'}
                  </span>
                </div>

                <div className="max-h-44 overflow-y-auto stylized-scrollbar flex flex-wrap gap-1.5 p-1 border border-border/40 rounded-xl bg-background/60">
                  {preview.players.map((p, idx) => (
                    <div
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border/40 bg-card text-foreground text-xs font-medium"
                    >
                      <span className="font-mono text-[10px] text-muted-foreground">
                        #{p.seed ?? idx + 1}
                      </span>
                      <span>{p.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </DialogBody>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              resetState();
              onClose();
            }}
            disabled={isCreating}
            className="h-9 rounded-xl text-xs"
          >
            {tCommon('cancel')}
          </Button>

          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={handleConfirmImport}
            disabled={!preview || isCreating || Boolean(successTournamentId)}
            className="h-9 rounded-xl text-xs font-semibold gap-1.5"
          >
            {isCreating ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>{t('creating')}</span>
              </>
            ) : (
              <>
                <Check className="size-3.5" />
                <span>{t('confirmBtn')}</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
