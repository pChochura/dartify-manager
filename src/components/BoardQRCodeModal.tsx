'use client';

import React, { useState, useRef, useEffect, useTransition } from 'react';
import { QRCodeSVG } from 'qrcode.react';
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
import { Database } from '@/types/database';
import { regenerateBoardPinAction } from '@/app/match/actions';

type BoardRow = Database['public']['Tables']['boards']['Row'];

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
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);
  const [currentPin, setCurrentPin] = useState<string>(board?.pin || '----');
  const [origin, setOrigin] = useState('');
  const [lanIp, setLanIp] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [pinError, setPinError] = useState<string | null>(null);
  const qrRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (board?.pin) {
      setCurrentPin(board.pin);
    }
  }, [board?.pin]);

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

  if (!board) return null;

  const effectiveOrigin = origin
    ? (origin.includes('localhost') || origin.includes('127.0.0.1')) && lanIp
      ? origin.replace(/localhost|127\.0\.0\.1/, lanIp)
      : origin
    : '';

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
        setPinError(res.error || 'Nie udało się zmienić kodu PIN.');
      }
    });
  };

  const handleDownloadSticker = () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // High resolution canvas for sticker / poster (A5 / table tent ratio)
    canvas.width = 1200;
    canvas.height = 1500;

    // Background: Clean white
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Decorative top header bar with gradient
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
    gradient.addColorStop(0, '#e11d48');
    gradient.addColorStop(1, '#f59e0b');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, 36);

    // Header Logo & Branding
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 50px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎯 DARTIFY SCOREKEEPER', canvas.width / 2, 130);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 26px system-ui, sans-serif';
    ctx.fillText(tournamentName, canvas.width / 2, 180);

    // Large Board Badge Container
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(150, 220, 900, 100, [24]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e11d48';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillText(`TARCZA #${board.board_number}`, canvas.width / 2, 290);

    // Render QR Code from SVG
    const svgElement = qrRef.current?.querySelector('svg');
    if (svgElement) {
      const svgString = new XMLSerializer().serializeToString(svgElement);
      const img = new Image();
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const URL = window.URL || window.webkitURL || window;
      const blobURL = URL.createObjectURL(svgBlob);

      img.onload = () => {
        const qrSize = 580;
        const qrX = (canvas.width - qrSize) / 2;
        const qrY = 360;

        // Rounded white box around QR with border
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(qrX - 25, qrY - 25, qrSize + 50, qrSize + 50, [32]);
        ctx.fill();
        ctx.stroke();

        ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
        URL.revokeObjectURL(blobURL);

        // Instructions text
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 36px system-ui, sans-serif';
        ctx.fillText('1. ZESKANUJ APARATEM PRZY TARCZY', canvas.width / 2, 1040);

        ctx.fillStyle = '#475569';
        ctx.font = '500 28px system-ui, sans-serif';
        ctx.fillText('Wprowadź poniższy PIN, aby odblokować panel wpisywania punktów:', canvas.width / 2, 1100);

        // Highlight PIN Card
        const pinBoxW = 600;
        const pinBoxH = 140;
        const pinBoxX = (canvas.width - pinBoxW) / 2;
        const pinBoxY = 1150;

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(pinBoxX, pinBoxY, pinBoxW, pinBoxH, [24]);
        ctx.fill();

        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 24px system-ui, monospace';
        ctx.fillText('KOD PIN STANOWISKA', canvas.width / 2, pinBoxY + 45);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 68px system-ui, monospace';
        ctx.fillText(currentPin, canvas.width / 2, pinBoxY + 115);

        // Footer URL
        ctx.fillStyle = '#94a3b8';
        ctx.font = '24px system-ui, monospace';
        ctx.fillText(boardUrl, canvas.width / 2, 1420);

        // Trigger download
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `tarcza-${board.board_number}-naklejka.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      };
      img.src = blobURL;
    }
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
                  Tarcza #{board.board_number} — Kod QR & PIN
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Dedykowany panel sędziego/zawodnika przy tarczy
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
              <span>Sieć LAN lokalu: {lanIp}</span>
            </div>
          )}

          {/* Board PIN Container */}
          <div className="w-full bg-background/90 border border-border/70 rounded-2xl p-4 flex flex-col gap-2.5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                Kod PIN stanowiska
              </span>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRegeneratePin}
                disabled={isPending}
                className="h-7 text-xs text-muted-foreground hover:text-foreground px-2 gap-1.5"
                title="Wygeneruj nowy 4-cyfrowy kod PIN"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isPending ? 'animate-spin' : ''}`} />
                <span>Nowy PIN</span>
              </Button>
            </div>

            <div className="flex items-center justify-between bg-card/80 border border-border/60 rounded-xl px-4 py-3">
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
                    <span>Skopiowano</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Kopiuj PIN</span>
                  </>
                )}
              </Button>
            </div>

            {pinError && (
              <p className="text-xs text-destructive text-center">{pinError}</p>
            )}

            <p className="text-[11px] text-muted-foreground/80 leading-relaxed text-center px-2">
              Zawodnicy lub sędzia wpisują ten PIN na telefonie po zeskanowaniu kodu QR, aby uzyskać dostęp do wprowadzania punktów. Wygenerowanie nowego PINu natychmiastowo unieważnia dotychczasowe sesje na tym stanowisku.
            </p>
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
                    <span>Skopiowano link</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Kopiuj link panelu</span>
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
                  <span>Otwórz</span>
                </a>
              </Button>
            </div>

            <Button
              type="button"
              onClick={handleDownloadSticker}
              className="w-full rounded-xl h-11 text-xs sm:text-sm font-bold bg-amber-600 hover:bg-amber-500 text-white shadow-md shadow-amber-600/20 gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Pobierz naklejkę stanowiska (PNG)</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
