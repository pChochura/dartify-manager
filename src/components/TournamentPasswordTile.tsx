'use client';

import { useState } from 'react';
import { KeyRound, Copy, Check, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface TournamentPasswordTileProps {
  password: string;
  label: string;
  copyLabel: string;
  copiedLabel: string;
}

export function TournamentPasswordTile({
  password,
  label,
  copyLabel,
  copiedLabel,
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
    <div className="p-3.5 rounded-2xl bg-muted/20 border border-border/40 flex flex-col justify-between gap-2">
      <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5">
        <KeyRound className="w-3.5 h-3.5 text-amber-400" />
        {label}
      </span>
      <div className="flex items-center justify-between gap-1">
        <span className="font-mono font-bold text-sm text-foreground tracking-wider select-all">
          {revealed ? password : '••••••••'}
        </span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground"
            onClick={() => setRevealed(!revealed)}
            aria-label={revealed ? 'Hide' : 'Reveal'}
          >
            {revealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground"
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
