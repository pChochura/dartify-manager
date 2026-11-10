'use client';

import React, { useState } from 'react';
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
  importNakkaPlayersAction,
} from '@/app/actions/nakka';
import type { PlannedNakkaImport } from '@/domain/integrations/nakka/types';
import { NakkaImportPreview } from '@/components/NakkaImportPreview';

interface ImportFromNakkaDialogProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentId: string;
  onSuccess?: (count: number) => void;
}

export function ImportFromNakkaDialog({
  isOpen,
  onClose,
  tournamentId,
  onSuccess,
}: ImportFromNakkaDialogProps) {
  const t = useTranslations('Tournament.importWholeNakka');
  const tCommon = useTranslations('Common');

  const [inputUrl, setInputUrl] = useState('');
  const [isFetching, setIsFetching] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [preview, setPreview] = useState<PlannedNakkaImport | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successCount, setSuccessCount] = useState<number | null>(null);

  const handleFetchPreview = async () => {
    if (!inputUrl.trim()) {
      setErrorMessage(t('urlRequired'));
      return;
    }

    setIsFetching(true);
    setErrorMessage(null);
    setPreview(null);
    setSuccessCount(null);

    try {
      const res = await fetchNakkaTournamentAction(inputUrl);
      if (res.error) {
        setErrorMessage(res.error);
      } else if (res.data) {
        setPreview(res.data);
      }
    } catch {
      setErrorMessage(t('fetchError'));
    } finally {
      setIsFetching(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview) return;

    setIsImporting(true);
    setErrorMessage(null);

    try {
      const res = await importNakkaPlayersAction(tournamentId, inputUrl);
      if (res.error) {
        setErrorMessage(res.error);
      } else if (res.success) {
        setSuccessCount(res.count ?? preview.players.length);
        onSuccess?.(res.count ?? preview.players.length);
        setTimeout(() => {
          onClose();
        }, 1200);
      }
    } catch {
      setErrorMessage(t('createError'));
    } finally {
      setIsImporting(false);
    }
  };

  const resetState = () => {
    setInputUrl('');
    setPreview(null);
    setErrorMessage(null);
    setSuccessCount(null);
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
          title={t('button')}
          onClose={() => {
            resetState();
            onClose();
          }}
        />

        <DialogBody className="flex flex-col gap-4">
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {t('dialogDesc')}
          </p>

          {/* URL Input Row */}
          <div className="flex flex-col gap-1.5">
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
                  if (e.key === 'Enter' && !isFetching && !isImporting) {
                    e.preventDefault();
                    handleFetchPreview();
                  }
                }}
                placeholder={t('inputPlaceholder')}
                disabled={isFetching || isImporting || Boolean(successCount)}
                className="h-9 rounded-xl text-xs sm:text-sm font-mono flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleFetchPreview}
                disabled={isFetching || isImporting || !inputUrl.trim() || Boolean(successCount)}
                className="h-9 rounded-xl text-xs font-semibold px-3.5 shrink-0"
              >
                {isFetching ? (
                  <Loader2 className="size-3.5 animate-spin" />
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

          {/* Success Notice */}
          {successCount !== null && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-400 flex items-center gap-2.5">
              <Check className="size-4 shrink-0 text-emerald-400" />
              <div className="flex flex-col gap-0.5">
                <span className="font-bold text-sm">{t('success')}</span>
                <span className="text-emerald-400/80">
                  {t('playersHeading', { count: successCount })}
                </span>
              </div>
            </div>
          )}

          {/* Roster Preview (No nested boxes) */}
          {preview && successCount === null && (
            <NakkaImportPreview preview={preview} mode="roster" />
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
            disabled={isImporting}
            className="h-9 rounded-xl text-xs"
          >
            {tCommon('cancel')}
          </Button>

          {preview && successCount === null && (
            <Button
              type="button"
              variant="default"
              size="sm"
              disabled={isImporting}
              onClick={handleConfirmImport}
              className="h-9 rounded-xl text-xs font-semibold gap-1.5"
            >
              {isImporting ? (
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
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
