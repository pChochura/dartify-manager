'use client';

import React from 'react';
import { Trophy } from 'lucide-react';

export function VictoryToast({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="fixed top-16 right-6 z-50 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-4 duration-300 pointer-events-none">
      <div className="p-4 rounded-2xl bg-card/90 border border-amber-500/40 shadow-2xl backdrop-blur-xl flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
          <Trophy className="w-5 h-5" />
        </div>
        <div className="flex flex-col">
          <span className="text-base font-black text-foreground">{title}</span>
          <span className="text-xs text-muted-foreground">{subtitle}</span>
        </div>
      </div>
    </div>
  );
}
