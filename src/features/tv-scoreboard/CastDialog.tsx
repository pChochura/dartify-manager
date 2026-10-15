'use client';

import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  Cast,
  Check,
  Copy,
  ExternalLink,
  Info,
  Tv,
  Wifi,
  X,
} from '@/components/icons';

interface CastDialogProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentName: string;
  isCasting: boolean;
  deviceName: string | null;
  castUrl: string;
  lanIp?: string | null;
  platform?: 'android' | 'ios' | 'desktop';
  isCastSupported?: boolean;
  onStartCast: () => void;
  onStopCast: () => void;
}

export function CastDialog({
  isOpen,
  onClose,
  tournamentName,
  isCasting,
  deviceName,
  castUrl,
  lanIp,
  platform = 'desktop',
  onStartCast,
  onStopCast,
}: CastDialogProps) {
  const t = useTranslations('TV.castDialog');
  const tCommon = useTranslations('Common');
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopy = async () => {
    if (!castUrl) return;
    try {
      await navigator.clipboard.writeText(castUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // no-op
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-w-md w-full rounded-2xl sm:rounded-3xl border border-border/50 bg-card/40 backdrop-blur-xl shadow-2xl p-0 overflow-hidden flex flex-col min-h-0"
      >
        {/* Divided Header with Single Close Button */}
        <div className="px-5 py-4 border-b border-border/40 bg-muted/5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <Cast className="size-5 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <DialogTitle className="font-extrabold text-base text-foreground tracking-tight truncate">
                {t('title')}
              </DialogTitle>
              <p className="text-[11px] text-muted-foreground truncate max-w-[260px]">
                {tournamentName}
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label={tCommon('cancel')}
            className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
          >
            <X className="size-4" />
          </Button>
        </div>

        {/* Content Flow Divided by Hairlines (No Nested Boxes) */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y stylized-scrollbar divide-y divide-border/30">
          {/* Section 1: Active Connection or Platform-Specific Trigger */}
          {isCasting ? (
            <div className="py-3.5 px-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                </span>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-foreground block truncate">
                    {t('connectedTo', { device: deviceName || 'Chromecast' })}
                  </span>
                  <span className="text-[11px] text-emerald-400 block font-medium">
                    {t('liveBroadcasting')}
                  </span>
                </div>
              </div>

              <Button
                size="sm"
                variant="destructive"
                onClick={onStopCast}
                className="h-8 px-3 text-xs font-bold rounded-xl shrink-0"
              >
                {t('stopCasting')}
              </Button>
            </div>
          ) : platform === 'android' ? (
            <div className="py-3.5 px-5 flex flex-col gap-2">
              <Button
                onClick={() => {
                  onStartCast();
                }}
                className="h-9 w-full rounded-xl text-xs font-bold gap-2 bg-primary text-primary-foreground hover:bg-primary/90 enabled:active:scale-[0.98]"
              >
                <Cast className="size-4" />
                <span>{t('searchDevices')}</span>
              </Button>
              <p className="text-[11px] text-muted-foreground text-center">
                {t('searchHint')}
              </p>
            </div>
          ) : platform === 'ios' ? (
            <div className="py-3.5 px-5 flex items-start gap-3 text-[11px] text-muted-foreground leading-relaxed">
              <Info className="size-4 text-muted-foreground shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-foreground block mb-0.5">
                  {t('mobileIosNoticeTitle')}
                </span>
                {t('mobileIosNoticeDesc')}
              </div>
            </div>
          ) : (
            <div className="py-3.5 px-5 flex items-start gap-3 text-[11px] text-muted-foreground leading-relaxed">
              <Info className="size-4 text-primary shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-foreground block mb-0.5">
                  {t('browserCastTitle')}
                </span>
                {t('browserCastDesc')}
              </div>
            </div>
          )}

          {/* Section 2: Smart TV / Google TV Direct Browser Display */}
          <div className="py-4 px-5 flex items-center gap-4">
            <div className="p-2 bg-white rounded-xl shadow-xs shrink-0">
              {castUrl ? (
                <QRCodeSVG value={castUrl} size={80} level="M" />
              ) : (
                <div className="w-[80px] h-[80px] bg-muted/20 rounded-md" />
              )}
            </div>

            <div className="flex flex-col gap-1.5 min-w-0 flex-1">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Tv className="size-3.5 text-primary shrink-0" />
                {t('smartTvScan')}
              </span>
              <p className="text-[11px] text-muted-foreground leading-snug">
                {t('smartTvScanDesc')}
              </p>

              <div className="flex items-center gap-1.5 pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopy}
                  className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 border-border/60 hover:bg-muted/30"
                >
                  {copiedLink ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                  <span>{copiedLink ? t('copied') : t('copyLink')}</span>
                </Button>

                {castUrl && (
                  <Button
                    asChild
                    size="sm"
                    variant="ghost"
                    className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 hover:bg-muted/30"
                  >
                    <a href={castUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="size-3.5" />
                      <span>{t('openTab')}</span>
                    </a>
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Local Pub Hub & LAN Network status */}
          {lanIp && (
            <div className="py-2.5 px-5 bg-muted/5 flex items-center gap-1.5 text-[11px] font-mono text-emerald-400 font-medium">
              <Wifi className="size-3.5 shrink-0" />
              <span>{t('lanStatus', { ip: lanIp })}</span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
