'use client';

import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogTitle,
  DialogDescription,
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
} from '@/components/icons';
import type { CastConnectionState } from './useTvCast';

interface CastDialogProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentName: string;
  isCasting: boolean;
  connectionState?: CastConnectionState;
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
  connectionState = 'idle',
  deviceName,
  castUrl,
  lanIp,
  platform = 'desktop',
  onStartCast,
  onStopCast,
}: CastDialogProps) {
  const t = useTranslations('TV.castDialog');
  const [copiedLink, setCopiedLink] = useState(false);

  const isInsecureContext =
    typeof window !== 'undefined' &&
    window.isSecureContext === false &&
    window.location.hostname !== 'localhost';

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
      <DialogContent className="max-w-md">
        <DialogHeader onClose={onClose}>
          <div className="flex items-center gap-2.5 min-w-0">
            <Cast className="size-5 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <DialogTitle className="truncate">
                {t('title')}
              </DialogTitle>
              <DialogDescription className="truncate max-w-[260px]">
                {tournamentName}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Content Flow Divided by Hairlines (No Nested Boxes) */}
        <DialogBody className="p-0 gap-0 divide-y divide-border/30">
          {/* Section 1: Active Connection or Start Cast Action */}
          {isCasting ? (
            <div className="py-3.5 px-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="size-2.5 rounded-full bg-emerald-500 shrink-0 animate-pulse" />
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
          ) : platform === 'ios' ? (
            <div className="py-4 px-5 flex flex-col gap-2.5">
              <div className="flex items-start gap-2.5 text-xs text-muted-foreground leading-relaxed">
                <Info className="size-4 text-primary shrink-0 mt-0.5" />
                <div className="flex flex-col gap-1">
                  <span className="font-bold text-foreground">
                    {t('mobileIosNoticeTitle')}
                  </span>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {t('mobileIosNoticeDesc')}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-4 px-5 flex flex-col gap-2.5">
              <Button
                onClick={() => {
                  onStartCast();
                }}
                disabled={connectionState === 'connecting'}
                className="h-10 w-full rounded-xl text-xs font-bold gap-2 bg-primary text-primary-foreground hover:bg-primary/90 enabled:active:scale-[0.98] shadow-sm cursor-pointer disabled:opacity-70"
              >
                <Cast className={`size-4 ${connectionState === 'connecting' ? 'animate-pulse' : ''}`} />
                <span>
                  {connectionState === 'connecting' ? t('connecting') : t('searchDevices')}
                </span>
              </Button>
              <p className="text-[11px] text-muted-foreground text-center">
                {t('searchHint')}
              </p>
              {isInsecureContext ? (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] leading-relaxed">
                  {t('insecureContextHint')}
                </div>
              ) : connectionState === 'error' ? (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] leading-relaxed">
                  {t('castErrorHint')}
                </div>
              ) : null}
            </div>
          )}

          {/* Section 2: Mobile Android Quick Settings Screen Cast Note */}
          {platform === 'android' && !isCasting && (
            <div className="py-3 px-5 flex items-start gap-2.5 text-[11px] text-muted-foreground leading-relaxed bg-muted/10">
              <Info className="size-3.5 text-muted-foreground shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-foreground block mb-0.5">
                  {t('androidMirrorTitle')}
                </span>
                {t('androidMirrorDesc')}
              </div>
            </div>
          )}

          {/* Section 2: Browser Tab Cast Instructions (Chrome & Edge on Desktop) */}
          {platform === 'desktop' && !isCasting && (
            <div className="py-3 px-5 flex items-start gap-2.5 text-[11px] text-muted-foreground leading-relaxed bg-muted/10">
              <Info className="size-3.5 text-primary shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-foreground block mb-0.5">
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
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
