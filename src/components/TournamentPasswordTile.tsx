'use client';

import { useState } from 'react';
import { KeyRound, Copy, Check, Eye, EyeOff } from '@/components/icons';
import { Button } from '@/components/ui/button';

interface TournamentPasswordTileProps {
  password: string;
  label: string;
  copyLabel: string;
  copiedLabel: string;
  className?: string;
}

export function TournamentPasswordTile({
  password,
  label,
  copyLabel,
  copiedLabel,
  className,
}: TournamentPasswordTileProps) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className={`p-3.5 rounded-2xl bg-muted/20 border border-border/40 flex flex-col justify-between gap-1.5 min-h-[76px] transition-colors hover:border-border/80 ${
        className ?? ''
      }`}
    >
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium min-w-0">
        <KeyRound className="size-3.5 text-muted-foreground shrink-0" />
        <span className="truncate">{label}</span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="font-mono font-bold text-sm text-foreground tracking-wider select-all truncate">
          {revealed ? password : '••••••••'}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground shrink-0"
            onClick={() => setRevealed(!revealed)}
            aria-label={revealed ? 'Hide' : 'Reveal'}
          >
            {revealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground shrink-0"
            onClick={handleCopy}
            title={copied ? copiedLabel : copyLabel}
            aria-label={copyLabel}
          >
            {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
          </Button>
        </div>
      </div>
    </div>
  );
}
