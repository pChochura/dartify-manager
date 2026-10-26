'use client';

import React, { useState, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslations } from 'next-intl';
import { useShareOrigin } from '@/features/sharing/useShareOrigin';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Copy,
  Check,
  Download,
  Target,
  Wifi,
} from '@/components/icons';
import { downloadBoardSticker } from '@/lib/browser/board-sticker';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import type { BoardRow } from '@/types/rows';

interface BoardQRCodeModalProps {
  board: BoardRow | null;
  tournamentName?: string;
  tournamentPassword?: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export function BoardQRCodeModal({
  board,
  tournamentName = 'Dartify Tournament',
  tournamentPassword,
  isOpen,
  onClose,
}: BoardQRCodeModalProps) {
  const t = useTranslations('Tournament.boardQrModal');
  const [copiedLink, setCopiedLink] = useState(false);
  const activePassword = tournamentPassword || board?.pin || '----';
  const { effectiveOrigin, lanIp } = useShareOrigin();
  const qrRef = useRef<HTMLDivElement>(null);

  if (!board) return null;

  const authKey = tournamentPassword
    ? createTournamentAuthToken(board.tournament_id, tournamentPassword)
    : null;
  const keyParam = authKey ? `?key=${encodeURIComponent(authKey)}` : '';

  const boardUrl = effectiveOrigin
    ? `${effectiveOrigin}/board/${board.id}${keyParam}`
    : `/board/${board.id}${keyParam}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(boardUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch (err) {
      console.error('Failed to copy link:', err);
    }
  };

  const handleDownloadSticker = () => {
    const qrSvg = qrRef.current?.querySelector('svg');
    if (!qrSvg) return;
    downloadBoardSticker({
      boardNumber: board.board_number,
      pin: activePassword,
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
      <DialogContent className="max-w-md">
        {/* Header */}
        <DialogHeader onClose={onClose}>
          <div className="flex items-center gap-2.5 min-w-0">
            <Target className="size-5 text-muted-foreground shrink-0" />
            <DialogTitle>
              {t('title', { number: board.board_number })}
            </DialogTitle>
            <Badge
              variant="outline"
              className="font-mono text-[10px] font-bold px-2 py-0 border-border/40 text-muted-foreground bg-muted/20 shrink-0"
            >
              #{board.board_number}
            </Badge>
          </div>
        </DialogHeader>

        {/* Body */}
        <DialogBody className="p-5 flex flex-col items-center gap-3.5">
          <div
            ref={qrRef}
            className="p-3.5 rounded-2xl bg-white border border-border/40 transition-transform hover:scale-[1.02]"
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
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-muted/20 border border-border/40 text-muted-foreground text-xs font-mono font-medium">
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
        </DialogBody>

        {/* Footer Actions */}
        <DialogFooter>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
          >
            <a href={`/board/${board.id}`} target="_blank" rel="noopener noreferrer">
              <span>{t('openPanel')}</span>
            </a>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleDownloadSticker}
            className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs gap-2 enabled:active:scale-[0.98]"
          >
            <Download className="size-4" />
            <span>{t('downloadSticker')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
