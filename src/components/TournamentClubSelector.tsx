'use client';

import { useTranslations } from 'next-intl';
import { Building2 } from '@/components/icons';
import { Label } from '@/components/ui/label';
import type { Club } from '@/domain/club/types';

interface TournamentClubSelectorProps {
  clubs: Club[];
  clubId: string | null;
  setClubId: (value: string | null) => void;
}

export function TournamentClubSelector({ clubs, clubId, setClubId }: TournamentClubSelectorProps) {
  const t = useTranslations('Clubs');

  return (
    <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-5">
      <div className="flex items-center gap-2.5 pb-1 border-b border-border/40">
        <Building2 className="size-4 text-primary shrink-0" />
        <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
          {t('tournamentClubSectionTitle')}
        </h2>
      </div>

      {clubs.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t('tournamentClubEmpty')}</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tournament-club-select" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('tournamentClubLabel')}
          </Label>
          <select
            id="tournament-club-select"
            value={clubId || ''}
            onChange={(e) => setClubId(e.target.value || null)}
            className="h-11 px-3 rounded-xl bg-card border border-border/70 text-sm text-foreground focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 outline-none transition-colors"
          >
            <option value="">{t('tournamentClubNone')}</option>
            {clubs.map((club) => (
              <option key={club.id} value={club.id}>
                {club.name}
                {club.city ? ` (${club.city})` : ''}
              </option>
            ))}
          </select>
          <span className="text-[11px] text-muted-foreground">{t('tournamentClubDesc')}</span>
        </div>
      )}
    </div>
  );
}
