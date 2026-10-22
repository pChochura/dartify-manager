'use client';

import Link from 'next/link';
import { Users, MapPin, Shield, CheckCircle2 } from '@/components/icons';
import type { ClubWithStats } from '@/domain/club/types';
import { useTranslations } from 'next-intl';

interface ClubCardProps {
  item: ClubWithStats;
}

export function ClubCard({ item }: ClubCardProps) {
  const t = useTranslations('Clubs');
  const { club, memberCount } = item;

  const initial = club.name.charAt(0).toUpperCase();

  return (
    <div className="flex flex-col justify-between p-5 rounded-2xl bg-card border border-border/40 hover:border-border/70 transition-all hover:shadow-xs group">
      <div className="flex flex-col gap-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {club.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={club.logoUrl}
                alt={club.name}
                className="size-12 rounded-xl object-cover bg-muted/20 border border-border/40 shrink-0"
              />
            ) : (
              <div className="size-12 rounded-xl bg-muted/30 border border-border/40 flex items-center justify-center font-bold text-lg text-foreground shrink-0 group-hover:border-primary/40 transition-colors">
                {initial}
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <Link
                href={`/clubs/${club.slug}`}
                className="font-bold text-base text-foreground group-hover:text-primary transition-colors truncate"
              >
                {club.name}
              </Link>
              {club.city && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                  <MapPin className="size-3 shrink-0 text-muted-foreground/70" />
                  <span className="truncate">{club.city}</span>
                </div>
              )}
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 border ${
              club.requiresApproval
                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
            }`}
          >
            {club.requiresApproval ? (
              <Shield className="size-3" />
            ) : (
              <CheckCircle2 className="size-3" />
            )}
            <span>{club.requiresApproval ? t('status.pending') : t('status.approved')}</span>
          </span>
        </div>

        {club.description && (
          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {club.description}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between pt-4 mt-4 border-t border-border/40">
        <div className="flex items-center gap-1.5 text-xs font-mono font-medium text-muted-foreground">
          <Users className="size-3.5 text-muted-foreground" />
          <span>{t('membersCount', { count: memberCount })}</span>
        </div>

        <Link
          href={`/clubs/${club.slug}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0"
        >
          <span>{t('viewClub')}</span>
          <span aria-hidden="true">&rarr;</span>
        </Link>
      </div>
    </div>
  );
}
