'use client';

import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  Cast,
  Check,
  Copy,
  ExternalLink,
  Info,
  Tv,
  X,
} from 'lucide-react';

interface CastDialogProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentName: string;
  isCasting: boolean;
  deviceName: string | null;
  castUrl: string;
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
      <DialogContent className="max-w-md p-0 overflow-hidden bg-card border-border/50 text-foreground shadow-2xl rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border/40">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-primary/10 border border-primary/20 text-primary">
              <Cast className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight text-foreground">
                {t('title')}
              </h2>
              <p className="text-[11px] text-muted-foreground truncate max-w-[260px]">
                {tournamentName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={tCommon('cancel')}
            className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 flex flex-col gap-4">
          {/* Active Connection Banner */}
          {isCasting ? (
            <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                </span>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-foreground block truncate">
                    {t('connectedTo', { device: deviceName || 'Chromecast' })}
                  </span>
                  <span className="text-[10px] text-emerald-400 block">
                    {t('liveBroadcasting')}
                  </span>
                </div>
              </div>

              <Button
                size="sm"
                variant="destructive"
                onClick={onStopCast}
                className="h-8 text-xs font-bold rounded-lg shrink-0"
              >
                {t('stopCasting')}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Button
                onClick={() => {
                  onStartCast();
                }}
                className="h-9 w-full rounded-xl text-xs font-bold gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <Cast className="w-4 h-4" />
                <span>{t('searchDevices')}</span>
              </Button>
              <p className="text-[11px] text-muted-foreground text-center">
                {t('searchHint')}
              </p>
            </div>
          )}

          {/* QR Code & Direct Link */}
          <div className="flex flex-col gap-3 pt-3 border-t border-border/40">
            <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
              {t('directTvUrl')}
            </span>

            <div className="flex items-center gap-3.5 p-3 rounded-xl bg-background/50 border border-border/40">
              <div className="p-2 bg-white rounded-lg shrink-0 shadow-xs">
                {castUrl ? (
                  <QRCodeSVG value={castUrl} size={84} level="M" />
                ) : (
                  <div className="w-[84px] h-[84px] bg-muted/20 rounded-md" />
                )}
              </div>

              <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Tv className="w-3.5 h-3.5 text-primary" />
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
                    className="h-7 px-2.5 rounded-lg text-[11px] font-semibold gap-1.5 border-border/60 hover:bg-muted/30"
                  >
                    {copiedLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedLink ? t('copied') : t('copyLink')}</span>
                  </Button>

                  {castUrl && (
                    <Button
                      asChild
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2.5 rounded-lg text-[11px] font-semibold gap-1.5 hover:bg-muted/30"
                    >
                      <a href={castUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="w-3 h-3" />
                        <span>{t('openTab')}</span>
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Tips / Instructions */}
          <div className="p-3 rounded-xl bg-muted/15 border border-border/40 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <div className="text-[11px] text-muted-foreground leading-relaxed">
              <span className="font-bold text-foreground block mb-0.5">{t('howItWorksTitle')}</span>
              {t('howItWorksDesc')}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
