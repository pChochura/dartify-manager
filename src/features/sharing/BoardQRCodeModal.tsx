'use client';

import React, { useState, useRef, useEffect, useTransition } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslations } from 'next-intl';
import { useShareOrigin } from '@/features/sharing/useShareOrigin';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
} from 'lucide-react';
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
      <DialogContent className="max-w-md w-full bg-card border-border/80 p-0 overflow-hidden rounded-3xl shadow-2xl">
        <DialogHeader className="p-6 pb-4 bg-muted/20 border-b border-border/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Target className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">
                  {t('title', { number: board.board_number })}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  {t('subtitle')}
                </DialogDescription>
              </div>
            </div>

            <Badge
              variant="outline"
              className="font-mono text-xs font-semibold px-2.5 py-0.5 border-amber-500/30 text-amber-400 bg-amber-500/10"
            >
              #{board.board_number}
            </Badge>
          </div>
        </DialogHeader>

        <div className="p-6 flex flex-col items-center gap-5">
          {/* QR Code Container */}
          <div
            ref={qrRef}
            className="p-4 rounded-2xl bg-white border border-border/70 shadow-md flex items-center justify-center transition-transform hover:scale-[1.02]"
          >
            <QRCodeSVG
              value={boardUrl}
              size={190}
              level="H"
              includeMargin={true}
              bgColor="#ffffff"
              fgColor="#09090b"
            />
          </div>

          {/* Wi-Fi LAN status if detected */}
          {lanIp && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-medium">
              <Wifi className="w-3.5 h-3.5" />
              <span>{t('lanStatus', { ip: lanIp })}</span>
            </div>
          )}

          {/* Board PIN Container */}
          <div className="w-full rounded-2xl border border-border/40 bg-card/10 overflow-hidden shadow-xs">
            <div className="px-4 py-2.5 border-b border-border/40 bg-muted/5 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                {t('pinSectionTitle')}
              </span>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRegeneratePin}
                disabled={isPending}
                className="h-6 text-xs text-muted-foreground hover:text-foreground px-2 gap-1.5"
                title={t('newPinTitle')}
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isPending ? 'animate-spin' : ''}`} />
                <span>{t('newPinBtn')}</span>
              </Button>
            </div>

            <div className="flex items-center justify-between p-4 gap-3">
              <div className="flex items-center gap-2">
                {currentPin.split('').map((char, index) => (
                  <span
                    key={index}
                    className="w-8 h-10 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center font-mono text-xl font-black text-amber-400 shadow-inner"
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
                className="rounded-xl h-9 px-3 gap-1.5 border-border/70 text-xs font-semibold"
              >
                {copiedPin ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{t('pinCopied')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t('copyPin')}</span>
                  </>
                )}
              </Button>
            </div>

            {pinError && (
              <p className="text-xs text-destructive text-center pb-2">{pinError}</p>
            )}

            <div className="px-4 py-2 border-t border-border/40 bg-muted/5">
              <p className="text-[11px] text-muted-foreground/80 leading-relaxed text-center">
                {t('pinExplanation')}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="w-full flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleCopyLink}
                className="flex-1 rounded-xl h-10 text-xs font-semibold gap-1.5 border-border/70"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>{t('linkCopied')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>{t('copyLink')}</span>
                  </>
                )}
              </Button>

              <Button
                asChild
                variant="outline"
                className="rounded-xl h-10 px-3 text-xs font-semibold gap-1.5 border-border/70"
              >
                <a href={`/board/${board.id}`} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="w-4 h-4" />
                  <span>{t('openPanel')}</span>
                </a>
              </Button>
            </div>

            <Button
              type="button"
              onClick={handleDownloadSticker}
              className="w-full rounded-xl h-11 text-xs sm:text-sm font-bold bg-amber-600 hover:bg-amber-500 text-white shadow-md shadow-amber-600/20 gap-2"
            >
              <Download className="w-4 h-4" />
              <span>{t('downloadSticker')}</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
