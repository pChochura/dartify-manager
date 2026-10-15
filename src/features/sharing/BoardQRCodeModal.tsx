'use client';

import React, { useState, useRef, useEffect, useTransition } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslations } from 'next-intl';
import { useShareOrigin } from '@/features/sharing/useShareOrigin';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Copy,
  Check,
  Download,
  KeyRound,
  ExternalLink,
  RotateCcw,
  Target,
  Wifi,
  X,
} from '@/components/icons';
import { downloadBoardSticker } from '@/lib/browser/board-sticker';
import { regenerateBoardPinAction } from '@/app/match/actions';
import type { BoardRow } from '@/types/rows';

interface BoardQRCodeModalProps {
  board: BoardRow | null;
  tournamentName?: string;
  isOpen: boolean;
  onClose: () => void;
  onPinUpdated?: (boardId: string, newPin: string, newPinVersion?: number) => void;
}

export function BoardQRCodeModal({
  board,
  tournamentName = 'Dartify Tournament',
  isOpen,
  onClose,
  onPinUpdated,
}: BoardQRCodeModalProps) {
  const t = useTranslations('Tournament.boardQrModal');
  const tCommon = useTranslations('Common');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);
  const [currentPin, setCurrentPin] = useState<string>(board?.pin || '----');
  const { effectiveOrigin, lanIp } = useShareOrigin();
  const [isPending, startTransition] = useTransition();
  const [pinError, setPinError] = useState<string | null>(null);
  const qrRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (board?.pin) {
      setCurrentPin(board.pin);
    }
  }, [board?.pin]);

  if (!board) return null;

  const boardUrl = effectiveOrigin
    ? `${effectiveOrigin}/board/${board.id}`
    : `/board/${board.id}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(boardUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch (err) {
      console.error('Failed to copy link:', err);
    }
  };

  const handleCopyPin = async () => {
    try {
      await navigator.clipboard.writeText(currentPin);
      setCopiedPin(true);
      setTimeout(() => setCopiedPin(false), 2000);
    } catch (err) {
      console.error('Failed to copy PIN:', err);
    }
  };

  const handleRegeneratePin = () => {
    setPinError(null);
    startTransition(async () => {
      const res = await regenerateBoardPinAction(board.id);
      if (res.success && res.newPin) {
        setCurrentPin(res.newPin);
        if (onPinUpdated) {
          onPinUpdated(board.id, res.newPin, res.newPinVersion);
        }
      } else {
        setPinError(res.error || t('pinRegenerateError'));
      }
    });
  };

  const handleDownloadSticker = () => {
    const qrSvg = qrRef.current?.querySelector('svg');
    if (!qrSvg) return;
    downloadBoardSticker({
      boardNumber: board.board_number,
      pin: currentPin,
      url: boardUrl,
      qrSvg,
      labels: {
        title: t('stickerTitle'),
        tournamentName,
        boardLabel: t('stickerBoard', { number: board.board_number }),
        instruction1: t('stickerInstruction1'),
        instruction2: t('stickerInstruction2'),
        pinHeader: t('stickerPinHeader'),
      },
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-w-md w-full rounded-2xl sm:rounded-3xl border border-border/50 bg-card/40 backdrop-blur-xl shadow-2xl p-0 overflow-hidden flex flex-col min-h-0"
      >
        {/* Header matching overlay style */}
        <div className="px-5 py-4 border-b border-border/40 bg-muted/5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <Target className="size-5 text-muted-foreground shrink-0" />
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base sm:text-lg text-foreground tracking-tight truncate">
                  {t('title', { number: board.board_number })}
                </h3>
                <Badge
                  variant="outline"
                  className="font-mono text-[10px] font-bold px-2 py-0 border-amber-500/30 text-amber-400 bg-amber-500/10 shrink-0"
                >
                  #{board.board_number}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {t('subtitle')}
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label={tCommon('close')}
            className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
          >
            <X className="size-4" />
          </Button>
        </div>

        {/* Body with clean divided sections */}
        <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-border/40 stylized-scrollbar">
          {/* Section 1: QR Code & Direct URL */}
          <div className="p-5 flex flex-col items-center gap-3.5">
            <div
              ref={qrRef}
              className="p-3.5 rounded-2xl bg-white border border-border/40 shadow-sm transition-transform hover:scale-[1.02]"
            >
              <QRCodeSVG
                value={boardUrl}
                size={180}
                level="H"
                includeMargin={true}
                bgColor="#ffffff"
                fgColor="#09090b"
              />
            </div>

            {lanIp && (
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono font-medium">
                <Wifi className="size-3.5" />
                <span>{t('lanStatus', { ip: lanIp })}</span>
              </div>
            )}

            {/* Direct Link Strip */}
            <div className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl border border-border/40 bg-card/20 text-xs font-mono">
              <span className="truncate text-muted-foreground select-all">{boardUrl}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCopyLink}
                className="h-7 px-2.5 text-xs font-semibold shrink-0 gap-1 rounded-lg hover:bg-card/40"
              >
                {copiedLink ? (
                  <>
                    <Check className="size-3.5 text-emerald-400" />
                    <span className="text-emerald-400 font-sans">{t('linkCopied')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    <span className="font-sans">{t('copyLink')}</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Section 2: PIN Station Strip */}
          <div className="flex flex-col">
            <div className="px-5 py-2.5 bg-muted/5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <KeyRound className="size-3.5 text-muted-foreground" />
                <span>{t('pinSectionTitle')}</span>
              </span>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRegeneratePin}
                disabled={isPending}
                className="h-6 text-xs text-muted-foreground hover:text-foreground px-2 gap-1.5 rounded-md"
                title={t('newPinTitle')}
              >
                <RotateCcw className={`size-3 ${isPending ? 'animate-spin' : ''}`} />
                <span className="font-semibold">{t('newPinBtn')}</span>
              </Button>
            </div>

            <div className="px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {currentPin.split('').map((char, index) => (
                  <span
                    key={index}
                    className="w-10 h-12 rounded-xl bg-muted/20 border border-border/60 flex items-center justify-center font-mono text-2xl font-black text-foreground shadow-inner"
                  >
                    {char}
                  </span>
                ))}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyPin}
                className="rounded-xl h-10 px-3.5 gap-1.5 border-border/40 text-xs font-semibold hover:bg-card/30"
              >
                {copiedPin ? (
                  <>
                    <Check className="size-3.5 text-emerald-400" />
                    <span>{t('pinCopied')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    <span>{t('copyPin')}</span>
                  </>
                )}
              </Button>
            </div>

            {pinError && (
              <p className="text-xs text-destructive text-center pb-2 px-5">{pinError}</p>
            )}

            <div className="px-5 py-2.5 bg-muted/5 border-t border-border/40">
              <p className="text-[11px] text-muted-foreground/75 leading-relaxed text-center">
                {t('pinExplanation')}
              </p>
            </div>
          </div>
        </div>

        {/* Section 3: Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-border/40 bg-muted/5 flex items-center gap-2.5 shrink-0">
          <Button
            asChild
            variant="outline"
            className="rounded-xl h-10 px-3.5 text-xs font-semibold gap-1.5 border-border/40"
          >
            <a href={`/board/${board.id}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="size-3.5" />
              <span>{t('openPanel')}</span>
            </a>
          </Button>

          <Button
            type="button"
            onClick={handleDownloadSticker}
            className="flex-1 rounded-xl h-10 text-xs sm:text-sm font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs gap-2 enabled:active:scale-[0.98]"
          >
            <Download className="size-4" />
            <span>{t('downloadSticker')}</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
