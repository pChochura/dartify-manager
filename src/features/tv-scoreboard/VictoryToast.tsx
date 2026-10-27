'use client';

import React from 'react';
import { Trophy } from '@/components/icons';

export function VictoryToast({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="fixed top-16 right-6 z-50 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-4 duration-300 pointer-events-none">
      <div className="p-4 rounded-2xl bg-card/90 border border-amber-500/40 backdrop-blur-xl flex items-center gap-3.5">
        <Trophy className="size-6 text-amber-600 dark:text-amber-400 shrink-0" />
        <div className="flex flex-col">
          <span className="text-base font-black text-foreground">{title}</span>
          <span className="text-xs text-muted-foreground">{subtitle}</span>
        </div>
      </div>
    </div>
  );
}
