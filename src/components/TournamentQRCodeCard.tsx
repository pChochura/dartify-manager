'use client';

import { useState, useRef, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Copy, Check, Download, QrCode, ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';

interface TournamentQRCodeCardProps {
  slug: string;
  tournamentName: string;
}

export function TournamentQRCodeCard({ slug, tournamentName }: TournamentQRCodeCardProps) {
  const t = useTranslations('Tournament.qrCode');
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState('');
  const [lanIp, setLanIp] = useState<string | null>(null);
  const qrRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
      fetch('/api/hub/status')
        .then((r) => r.json())
        .then((data) => {
          if (data?.config?.primaryIp && data.config.primaryIp !== '127.0.0.1') {
            setLanIp(data.config.primaryIp);
          }
        })
        .catch(() => {});
    }
  }, []);

  const effectiveOrigin = origin
    ? (origin.includes('localhost') || origin.includes('127.0.0.1')) && lanIp
      ? origin.replace(/localhost|127\.0\.0\.1/, lanIp)
      : origin
    : '';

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
    ctx.fillText('🎯 DARTIFY', canvas.width / 2, 140);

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
    <Card className="border border-border/70 bg-card/50 backdrop-blur-sm overflow-hidden flex flex-col justify-between rounded-3xl shadow-sm">
      <CardHeader className="p-6 pb-4 gap-1.5">
        <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
          <QrCode className="w-4 h-4" />
          <span>{t('title')}</span>
        </div>
        <CardTitle className="text-xl font-extrabold tracking-tight">
          {tournamentName}
        </CardTitle>
        <CardDescription className="text-xs leading-relaxed">
          {t('subtitle')}
        </CardDescription>
      </CardHeader>

      <CardContent className="p-6 pt-2 flex flex-col items-center gap-5">
        {/* Crisp QR Code Container */}
        <div 
          ref={qrRef} 
          className="p-4 rounded-2xl bg-white border border-border/80 shadow-md flex items-center justify-center transition-transform hover:scale-[1.02]"
        >
          <QRCodeSVG
            value={joinUrl}
            size={200}
            level="H"
            includeMargin={true}
            bgColor="#ffffff"
            fgColor="#09090b"
          />
        </div>

        {/* Local Hub Network Status Badge */}
        {lanIp && (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Wi-Fi LAN: {lanIp}</span>
          </div>
        )}

        {/* Formatted Join URL Pill */}
        <div className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-muted/30 border border-border/50">
          <span className="font-mono text-xs text-muted-foreground truncate select-all px-1">
            {joinUrl}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            className="rounded-lg shrink-0 gap-1 text-xs h-7 px-2.5"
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

        <p className="text-xs text-muted-foreground text-center leading-relaxed">
          {t('instruction')}
        </p>
      </CardContent>

      <CardFooter className="p-6 pt-0 flex flex-col sm:flex-row items-center gap-2.5 border-t border-border/40 pt-4 mt-1">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleDownloadPoster}
          className="w-full sm:flex-1 rounded-xl text-xs font-semibold gap-1.5 h-9"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t('downloadPng')}</span>
        </Button>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="w-full sm:w-auto rounded-xl text-xs gap-1.5 h-9 border-border/70"
        >
          <a href={joinUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
            <span>{t('joinPreview')}</span>
          </a>
        </Button>
      </CardFooter>
    </Card>
  );
}
