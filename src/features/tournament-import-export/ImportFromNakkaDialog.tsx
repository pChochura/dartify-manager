'use client';

import React, { useState } from 'react';
import { AlertCircle, Check, Loader2 } from '@/components/icons';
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
  importNakkaPlayersAction,
} from '@/app/actions/nakka';
import type { PlannedNakkaImport } from '@/domain/integrations/nakka/types';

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
  const [inputUrl, setInputUrl] = useState('');
  const [isFetching, setIsFetching] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [preview, setPreview] = useState<PlannedNakkaImport | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successCount, setSuccessCount] = useState<number | null>(null);

  const handleFetchPreview = async () => {
    if (!inputUrl.trim()) {
      setErrorMessage('Wprowadź link lub identyfikator turnieju Nakka (n01).');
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
      setErrorMessage('Nie udało się pobrać danych turnieju z Nakka.');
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
      setErrorMessage('Wystąpił błąd podczas importowania graczy do turnieju.');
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
      <DialogContent className="max-w-md">
        <DialogHeader
          title="Import z Nakka (n01)"
        />

        <DialogBody className="space-y-4">
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Wklej link do turnieju w Nakka, aby szybko przenieść graczy i rozstawienia.
          </p>
          {errorMessage && (
            <div className="p-3 text-xs bg-destructive/10 text-destructive border border-destructive/20 rounded-xl flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successCount !== null ? (
            <div className="py-6 text-center space-y-2">
              <div className="size-12 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto">
                <Check className="size-6" />
              </div>
              <h3 className="text-sm font-bold">Pomyślnie zaimportowano graczy!</h3>
              <p className="text-xs text-muted-foreground">
                Dodano {successCount} graczy z turnieju {preview?.name}.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">
                  Link lub ID turnieju Nakka (n01)
                </label>
                <div className="flex gap-2">
                  <Input
                    value={inputUrl}
                    onChange={(e) => setInputUrl(e.target.value)}
                    placeholder="np. n01darts.com/.../comp.php?id=t_Ab1c_2345"
                    className="h-9 text-xs rounded-xl flex-1"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleFetchPreview();
                      }
                    }}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isFetching || !inputUrl.trim()}
                    onClick={handleFetchPreview}
                    className="h-9 rounded-xl text-xs px-3 shrink-0"
                  >
                    {isFetching ? <Loader2 className="size-3.5 animate-spin" /> : 'Pobierz'}
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Obsługiwane są linki z <code className="font-mono text-[10px]">n01darts.com</code>, <code className="font-mono text-[10px]">nakka.com</code> oraz bezpośrednie ID turnieju.
                </p>
              </div>

              {preview && (
                <div className="border border-border/60 rounded-xl p-3 bg-muted/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                      Podgląd turnieju
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {preview.format} • {preview.bracketType}
                    </Badge>
                  </div>

                  <div className="text-sm font-bold tracking-tight">{preview.name}</div>

                  <div className="text-xs text-muted-foreground">
                    Liczba uczestników: <strong className="text-foreground">{preview.players.length}</strong>
                  </div>

                  {preview.players.length > 0 && (
                    <div className="pt-1">
                      <div className="text-[10px] text-muted-foreground mb-1">Pierwsi gracze:</div>
                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                        {preview.players.slice(0, 12).map((p, idx) => (
                          <span
                            key={idx}
                            className="text-[11px] bg-card border border-border/60 px-1.5 py-0.5 rounded-md"
                          >
                            {p.seed && <span className="font-mono text-muted-foreground mr-1">#{p.seed}</span>}
                            {p.name}
                          </span>
                        ))}
                        {preview.players.length > 12 && (
                          <span className="text-[10px] text-muted-foreground self-center px-1">
                            +{preview.players.length - 12} więcej...
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </DialogBody>

        <DialogFooter>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              resetState();
              onClose();
            }}
            className="h-9 rounded-xl"
          >
            Anuluj
          </Button>

          {preview && successCount === null && (
            <Button
              variant="default"
              size="sm"
              disabled={isImporting}
              onClick={handleConfirmImport}
              className="h-9 rounded-xl gap-2"
            >
              {isImporting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Importowanie...</span>
                </>
              ) : (
                <span>Dodaj {preview.players.length} graczy</span>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
