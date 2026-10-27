'use client';

import React from 'react';
import { Trophy } from '@/components/icons';
import { cn } from '@/lib/utils';

interface VictoryToastPlayer {
  name: string;
  legs: number;
  average: number | null;
  isWinner: boolean;
}

interface VictoryToastProps {
  title: string;
  subtitle: string;
  players: VictoryToastPlayer[];
  avgLabel: string;
}

export function VictoryToast({ title, subtitle, players, avgLabel }: VictoryToastProps) {
  return (
    <div className="fixed top-16 right-6 z-50 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-4 duration-300 pointer-events-none">
      <div className="min-w-72 max-w-sm rounded-2xl bg-card/90 border border-amber-500/40 backdrop-blur-xl overflow-hidden">
        <div className="p-4 flex items-center gap-3.5">
          <Trophy className="size-6 text-amber-600 dark:text-amber-400 shrink-0" />
          <div className="flex flex-col min-w-0">
            <span className="text-base font-black text-foreground truncate">{title}</span>
            <span className="text-xs text-muted-foreground">{subtitle}</span>
          </div>
        </div>
        {players.length > 0 && (
          <div className="border-t border-border/40 divide-y divide-border/40">
            {players.map((player, i) => (
              <div key={i} className="px-4 py-2 flex items-center gap-3">
                <span
                  className={cn(
                    'flex-1 min-w-0 truncate text-sm',
                    player.isWinner ? 'font-extrabold text-foreground' : 'font-semibold text-muted-foreground'
                  )}
                >
                  {player.name}
                  {player.average != null && (
                    <span className="ml-1.5 font-mono font-semibold text-muted-foreground">
                      ({avgLabel} {player.average.toFixed(1)})
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    'font-mono tabular-nums font-black text-lg shrink-0',
                    player.isWinner ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'
                  )}
                >
                  {player.legs}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
