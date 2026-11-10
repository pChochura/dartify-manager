'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AlertCircle, Check, Download, Loader2 } from '@/components/icons';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  fetchNakkaTournamentAction,
  importWholeNakkaTournamentAction,
} from '@/app/actions/nakka';
import type { PlannedNakkaImport } from '@/domain/integrations/nakka/types';
import { NakkaImportPreview } from '@/components/NakkaImportPreview';

interface ImportWholeNakkaTournamentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (tournamentId: string) => void;
  initialUrlOrId?: string;
}

export function ImportWholeNakkaTournamentDialog({
  isOpen,
  onClose,
  onSuccess,
  initialUrlOrId,
}: ImportWholeNakkaTournamentDialogProps) {
  const t = useTranslations('Tournament.importWholeNakka');
  const tCommon = useTranslations('Common');
  const router = useRouter();

  const [inputUrl, setInputUrl] = useState(initialUrlOrId || '');
  const [isFetching, setIsFetching] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [preview, setPreview] = useState<PlannedNakkaImport | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successTournamentId, setSuccessTournamentId] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen && initialUrlOrId) {
      setInputUrl(initialUrlOrId);
      setIsFetching(true);
      setErrorMessage(null);
      setPreview(null);
      setSuccessTournamentId(null);
      fetchNakkaTournamentAction(initialUrlOrId)
        .then((res) => {
          if (res.error) {
            setErrorMessage(res.error);
          } else if (res.data) {
            setPreview(res.data);
          }
        })
        .catch(() => {
          setErrorMessage(t('fetchError') || 'Nie udało się pobrać danych turnieju z Nakka.');
        })
        .finally(() => {
          setIsFetching(false);
        });
    }
  }, [isOpen, initialUrlOrId, t]);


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
      if ('error' in res && res.error) {
        setErrorMessage(res.error);
      } else if ('tournamentId' in res && res.tournamentId) {
        const tId = res.tournamentId;
        setSuccessTournamentId(tId);
        onSuccess?.(tId);
        setTimeout(() => {
          onClose();
          router.replace(`/dashboard/tournaments/${tId}`);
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
          icon={<Download className="size-5 text-primary shrink-0" />}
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

          {/* Preview Section - Canonical hairline design without nested boxes */}
          {preview && !successTournamentId && (
            <NakkaImportPreview preview={preview} mode="full" />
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
                <Download className="size-3.5" />
                <span>{t('confirmBtn')}</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
