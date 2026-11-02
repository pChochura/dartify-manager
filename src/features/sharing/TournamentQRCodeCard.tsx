'use client';

import { useState, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '@/components/ui/button';
import { Copy, Check, Download, Share2, ExternalLink } from '@/components/icons';
import { useTranslations } from 'next-intl';
import { useShareOrigin } from '@/features/sharing/useShareOrigin';
import { cn } from '@/lib/utils';

interface TournamentQRCodeCardProps {
  slug: string;
  tournamentName: string;
  className?: string;
}

export function TournamentQRCodeCard({ slug, tournamentName, className }: TournamentQRCodeCardProps) {
  const t = useTranslations('Tournament.qrCode');
  const [copied, setCopied] = useState(false);
  const { effectiveOrigin, lanIp } = useShareOrigin();
  const qrRef = useRef<HTMLDivElement>(null);

  const joinUrl = effectiveOrigin ? `${effectiveOrigin}/join/${slug}` : `/join/${slug}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy join link:', err);
    }
  };

  const handleDownloadPoster = () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // High-resolution canvas for A4 / poster print
    canvas.width = 1200;
    canvas.height = 1500;

    // Background: Crisp white for clean printing in venue
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Decorative top header bar
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
    gradient.addColorStop(0, '#e11d48'); // Rose
    gradient.addColorStop(1, '#f43f5e');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, 40);

    // Header Logo & App Name
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DARTIFY', canvas.width / 2, 140);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.fillText(t('posterOfficialTitle'), canvas.width / 2, 190);

    // Tournament Title Box
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(tournamentName, canvas.width / 2, 290);

    // Draw QR Code
    const svgElement = qrRef.current?.querySelector('svg');
    if (svgElement) {
      const svgString = new XMLSerializer().serializeToString(svgElement);
      const img = new Image();
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const URL = window.URL || window.webkitURL || window;
      const blobURL = URL.createObjectURL(svgBlob);

      img.onload = () => {
        const qrSize = 650;
        const qrX = (canvas.width - qrSize) / 2;
        const qrY = 360;

        // Draw soft border frame around QR
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 4;
        ctx.strokeRect(qrX - 20, qrY - 20, qrSize + 40, qrSize + 40);

        ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
        URL.revokeObjectURL(blobURL);

        // Instructions below QR
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 36px system-ui, sans-serif';
        ctx.fillText(t('posterScanInstruction'), canvas.width / 2, 1100);

        ctx.fillStyle = '#475569';
        ctx.font = 'normal 30px system-ui, sans-serif';
        ctx.fillText(t('posterNicknameInstruction'), canvas.width / 2, 1160);

        // Direct URL footer
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'mono 26px system-ui, monospace';
        ctx.fillText(joinUrl, canvas.width / 2, 1340);

        // Download image
        const pngUrl = canvas.toDataURL('image/png');
        const downloadLink = document.createElement('a');
        downloadLink.href = pngUrl;
        downloadLink.download = `${slug}-dartify-poster.png`;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
      };
      img.src = blobURL;
    }
  };

  return (
    <div
      className={cn(
        'rounded-2xl border border-border/40 bg-card/10 backdrop-blur-[2px] overflow-hidden shadow-xs flex flex-col w-full max-w-full min-w-0',
        className
      )}
    >
      {/* Hidden QR code container for generating printable poster canvas */}
      <div ref={qrRef} className="hidden" aria-hidden="true">
        <QRCodeSVG
          value={joinUrl}
          size={650}
          level="H"
          includeMargin={true}
          bgColor="#ffffff"
          fgColor="#09090b"
        />
      </div>

      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-border/40 bg-muted/5 flex flex-col gap-1.5 min-w-0">
        <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
          <Share2 className="w-4 h-4 shrink-0" />
          <span className="truncate">{t('title')}</span>
        </div>
        <h3 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
          {tournamentName}
        </h3>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {t('subtitle')}
        </p>
      </div>

      {/* Formatted Join URL Strip (Moved to the top) */}
      <div className="w-full flex items-center justify-between gap-2 px-3.5 sm:px-4 py-2.5 border-b border-border/40 bg-muted/10 min-w-0">
        <span className="font-mono text-xs text-foreground truncate select-all px-1 min-w-0 font-medium">
          {joinUrl}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCopy}
          className="rounded-xl shrink-0 gap-1.5 text-xs h-8 px-3 border-border/60 bg-card hover:bg-card hover:border-border enabled:active:scale-[0.96]"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400 font-semibold">{t('copied')}</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>{t('copyLink')}</span>
            </>
          )}
        </Button>
      </div>

      {/* Information & Actions */}
      <div className="p-4 sm:p-5 flex flex-col gap-3 min-w-0">
        {/* Local Hub Network Status Badge */}
        {lanIp && (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold max-w-full w-fit">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span className="truncate">Wi-Fi LAN: {lanIp}</span>
          </div>
        )}

        <p className="text-xs text-muted-foreground leading-relaxed">
          {t('instruction')}
        </p>
      </div>

      {/* Bottom Actions Bar */}
      <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row items-center gap-2.5 border-t border-border/40 bg-muted/5">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleDownloadPoster}
          className="w-full sm:flex-1 rounded-xl text-xs font-semibold gap-1.5 h-9 enabled:active:scale-[0.96]"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t('downloadPng')}</span>
        </Button>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="w-full sm:w-auto rounded-xl text-xs gap-1.5 h-9 border-border/70 enabled:active:scale-[0.96]"
        >
          <a href={joinUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
            <span>{t('joinPreview')}</span>
          </a>
        </Button>
      </div>
    </div>
  );
}
