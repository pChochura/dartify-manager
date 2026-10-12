'use client';

import React from 'react';
import type { Database } from '@/types/database';
import type { Translator } from './model';

type TournamentRow = Database['public']['Tables']['tournaments']['Row'];
type AdRow = Database['public']['Tables']['ads']['Row'];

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
    <footer className="border-t border-slate-800/80 bg-slate-950/90 px-6 py-2 flex items-center justify-between gap-4 shrink-0 z-30">
      {/* Left: Sponsor / Venue Banner Content */}
      <div className="flex items-center gap-3 min-w-0">
        {ads.length > 0 && ads[currentAdIndex] ? (
          <div className="flex items-center gap-3 min-w-0 animate-in fade-in duration-500">
            {ads[currentAdIndex].image_url && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={ads[currentAdIndex].image_url}
                alt={ads[currentAdIndex].title || 'Sponsor'}
                className="h-5 max-w-[100px] object-contain rounded shrink-0"
              />
            )}
            <span className="font-extrabold text-xs text-slate-200 truncate">
              {ads[currentAdIndex].title || t('defaultSponsorText')}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-extrabold text-xs text-slate-200 truncate">
              {t('defaultSponsorText')}
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline truncate">
              • {t('defaultSponsorSubtext')}
            </span>
          </div>
        )}
      </div>

      {/* Right: Quick Join Slug */}
      <span className="px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-white font-mono font-bold text-xs shrink-0">
        /{tournament.public_slug}
      </span>
    </footer>
  );
}
