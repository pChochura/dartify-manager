'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Download,
  Loader2,
  AlertCircle,
  Check,
} from '@/components/icons';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CheckboxField } from '@/components/ui/checkbox';
import { NakkaLeagueImportPreview } from '@/components/NakkaLeagueImportPreview';
import {
  fetchNakkaLeagueAction,
  importWholeNakkaLeagueAction,
} from '@/app/actions/nakka';
import type { PlannedNakkaLeagueImport } from '@/domain/integrations/nakka/types';

interface ImportWholeNakkaLeagueDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (leagueId: string, leagueSlug: string) => void;
  initialUrlOrId?: string;
}

export function ImportWholeNakkaLeagueDialog({
  isOpen,
  onClose,
  onSuccess,
  initialUrlOrId,
}: ImportWholeNakkaLeagueDialogProps) {
  const t = useTranslations('Leagues.importWholeNakka');
  const tCommon = useTranslations('Common');
  const router = useRouter();

  const [inputUrl, setInputUrl] = useState(initialUrlOrId || '');
  const [isFetching, setIsFetching] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [importTournaments, setImportTournaments] = useState(true);
  const [preview, setPreview] = useState<PlannedNakkaLeagueImport | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{ id: string; slug: string; name: string } | null>(null);

  useEffect(() => {
    if (isOpen && initialUrlOrId) {
      setInputUrl(initialUrlOrId);
      setIsFetching(true);
      setErrorMessage(null);
      setPreview(null);
      setSuccessInfo(null);
      fetchNakkaLeagueAction(initialUrlOrId)
        .then((res) => {
          if (res.error) {
            setErrorMessage(res.error);
          } else if (res.data) {
            setPreview(res.data);
          }
        })
        .catch(() => {
          setErrorMessage(t('fetchError') || 'Nie udało się pobrać danych ligi z Nakka.');
        })
        .finally(() => {
          setIsFetching(false);
        });
    }
  }, [isOpen, initialUrlOrId, t]);

  const handleFetchPreview = async () => {
    if (!inputUrl.trim()) {
      setErrorMessage(t('urlRequired') || 'Wprowadź link lub identyfikator ligi Nakka (n01).');
      return;
    }

    setIsFetching(true);
    setErrorMessage(null);
    setPreview(null);
    setSuccessInfo(null);

    try {
      const res = await fetchNakkaLeagueAction(inputUrl);
      if (res.error) {
        setErrorMessage(res.error);
      } else if (res.data) {
        setPreview(res.data);
      }
    } catch {
      setErrorMessage(t('fetchError') || 'Nie udało się pobrać danych ligi z Nakka.');
    } finally {
      setIsFetching(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview) return;

    setIsCreating(true);
    setErrorMessage(null);

    try {
      const res = await importWholeNakkaLeagueAction(inputUrl, {
        importTournaments,
      });

      if (res.error) {
        setErrorMessage(res.error);
      } else if (res.success && res.leagueId && res.leagueSlug) {
        setSuccessInfo({
          id: res.leagueId,
          slug: res.leagueSlug,
          name: res.leagueName || preview.name,
        });
        onSuccess?.(res.leagueId, res.leagueSlug);
        setTimeout(() => {
          onClose();
          router.replace(`/leagues/${res.leagueSlug}`);
        }, 1200);
      }
    } catch {
      setErrorMessage(t('createError') || 'Wystąpił błąd podczas tworzenia ligi.');
    } finally {
      setIsCreating(false);
    }
  };

  const resetState = () => {
    setInputUrl('');
    setPreview(null);
    setErrorMessage(null);
    setSuccessInfo(null);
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
                disabled={isFetching || isCreating || Boolean(successInfo)}
                className="h-9 rounded-xl text-xs sm:text-sm font-mono flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleFetchPreview}
                disabled={isFetching || isCreating || !inputUrl.trim() || Boolean(successInfo)}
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
          {successInfo && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-400 flex items-center gap-2.5">
              <Check className="size-4 shrink-0 text-emerald-400" />
              <div className="flex flex-col gap-0.5">
                <span className="font-bold text-sm">{t('success')}</span>
                <span className="text-emerald-400/80">{successInfo.name}</span>
              </div>
            </div>
          )}

          {/* Preview Section - Canonical hairline design matching tournament import preview */}
          {preview && !successInfo && (
            <div className="flex flex-col gap-4">
              <NakkaLeagueImportPreview preview={preview} />

              <div className="pt-2 border-t border-border/40">
                <CheckboxField
                  id="import-connected-tournaments"
                  checked={importTournaments}
                  onCheckedChange={(checked) => setImportTournaments(Boolean(checked))}
                  label={t('importTournamentsCheckboxLabel')}
                  description={t('importTournamentsCheckboxDesc')}
                />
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
            disabled={!preview || isCreating || Boolean(successInfo)}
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
