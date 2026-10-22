'use client';

import { Users, ArrowRight } from '@/components/icons';
import type { ClubWithStats } from '@/domain/club/types';
import { useTranslations } from 'next-intl';
import { TournamentCard } from '@/components/TournamentCard';

interface ClubCardProps {
  item: ClubWithStats;
}

export function ClubCard({ item }: ClubCardProps) {
  const t = useTranslations('Clubs');
  const { club, memberCount } = item;

  const initial = club.name.charAt(0).toUpperCase();

  return (
    <TournamentCard
      href={`/clubs/${club.slug}`}
      title={
        <div className="flex items-center gap-3 min-w-0">
          {club.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={club.logoUrl}
              alt={club.name}
              className="size-10 rounded-xl object-cover bg-muted/20 border border-border/40 shrink-0"
            />
          ) : (
            <div className="size-10 rounded-xl bg-muted/30 border border-border/40 flex items-center justify-center font-bold text-base text-foreground shrink-0 group-hover/card:border-primary/40 transition-colors">
              {initial}
            </div>
          )}
          <span className="truncate">{club.name}</span>
        </div>
      }
      slug={`/clubs/${club.slug}`}
      venueName={club.city || undefined}
      venueAddress={club.address || undefined}
      metadata={
        <span className="inline-flex items-center gap-1.5">
          <Users className="size-3.5 text-muted-foreground" />
          {t('membersCount', { count: memberCount })}
        </span>
      }
      actions={
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-1.5 text-xs font-mono font-medium text-muted-foreground">
            <Users className="size-3.5 text-muted-foreground" />
            <span>{t('membersCount', { count: memberCount })}</span>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground group-hover/card:text-primary transition-colors">
            <span>{t('viewClub')}</span>
            <ArrowRight className="size-3.5 rtl:-scale-x-100 group-hover/card:translate-x-0.5 transition-transform" />
          </span>
        </div>
      }
    >
      {club.description ? (
        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
          {club.description}
        </p>
      ) : null}
    </TournamentCard>
  );
}
