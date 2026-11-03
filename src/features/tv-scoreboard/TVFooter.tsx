'use client';

import React from 'react';
import type { Translator } from './model';
import type { AdRow, TournamentRow } from '@/types/rows';

export function TVFooter({
  t,
  tournament,
  ads,
  currentAdIndex,
}: {
  t: Translator;
  tournament: TournamentRow;
  ads: AdRow[];
  currentAdIndex: number;
}) {
  return (
    <footer className="border-t border-border/50 bg-background/80 backdrop-blur-md px-4 sm:px-6 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] flex items-center justify-between gap-4 shrink-0 z-30">
      {/* Left: Sponsor / Venue Banner Content */}
      <div className="flex items-center gap-3 min-w-0">
        {ads.length > 0 && ads[currentAdIndex] ? (
          <div className="flex items-center gap-3 min-w-0 motion-safe:animate-in motion-safe:fade-in duration-500">
            {ads[currentAdIndex].image_url && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={ads[currentAdIndex].image_url}
                alt={ads[currentAdIndex].title || t('sponsor')}
                className="h-6 max-w-[120px] object-contain rounded outline outline-1 -outline-offset-1 outline-white/10 shrink-0"
              />
            )}
            <span className="font-black text-xs sm:text-sm text-foreground truncate">
              {ads[currentAdIndex].title || t('defaultSponsorText')}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-black text-xs sm:text-sm text-foreground truncate">
              {t('defaultSponsorText')}
            </span>
          </div>
        )}
      </div>

      {/* Right: Quick Join Slug */}
      <span className="px-3.5 py-1 rounded-xl bg-card border border-border/70 text-foreground font-mono font-black text-xs sm:text-sm shrink-0">
        /{tournament.public_slug}
      </span>
    </footer>
  );
}
