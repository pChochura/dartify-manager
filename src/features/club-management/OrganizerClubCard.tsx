'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { TournamentCard } from '@/components/TournamentCard';
import { StatusBadge } from '@/components/StatusBadge';
import { TooltipGuide } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import {
  Users,
  Clock,
  ExternalLink,
  Edit3,
  ArrowRight,
} from '@/components/icons';
import type { Club } from '@/domain/club/types';

interface OrganizerClubCardProps {
  club: Club;
  memberCount: number;
  pendingCount?: number;
}

export function OrganizerClubCard({
  club,
  memberCount,
  pendingCount = 0,
}: OrganizerClubCardProps) {
  const t = useTranslations('Clubs');
  const initial = club.name.charAt(0).toUpperCase();

  return (
    <TournamentCard
      key={club.id}
      href={`/dashboard/clubs/${club.id}`}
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
      venueName={club.city || undefined}
      venueAddress={club.address || undefined}
      status={
        Number(pendingCount) > 0 ? (
          <StatusBadge tone="attention">
            <Clock className="size-3 shrink-0" />
            <span>{t('pendingCount', { count: pendingCount })}</span>
          </StatusBadge>
        ) : undefined
      }
      metadata={
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
          <Users className="size-3.5 text-muted-foreground/70 shrink-0" />
          <span>{t('membersCount', { count: memberCount })}</span>
        </span>
      }
      actions={
        <>
          <div className="flex items-center gap-1.5">
            <TooltipGuide content={t('viewClub')}>
              <Button
                asChild
                size="icon"
                variant="outline"
                className="size-8 rounded-xl border-border/60 bg-card hover:bg-card hover:border-border text-foreground/80 hover:text-foreground shadow-xs enabled:active:scale-[0.96]"
                aria-label={t('viewClub')}
              >
                <Link href={`/clubs/${club.slug}`} target="_blank">
                  <ExternalLink className="size-3.5" />
                </Link>
              </Button>
            </TooltipGuide>
            <TooltipGuide content={t('editClub')}>
              <Button
                asChild
                size="icon"
                variant="outline"
                className="size-8 rounded-xl border-border/60 bg-card hover:bg-card hover:border-border text-foreground/80 hover:text-foreground shadow-xs enabled:active:scale-[0.96]"
                aria-label={t('editClub')}
              >
                <Link href={`/dashboard/clubs/${club.id}?tab=settings`}>
                  <Edit3 className="size-3.5" />
                </Link>
              </Button>
            </TooltipGuide>
          </div>

          <Button
            asChild
            size="sm"
            className="rounded-xl font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
          >
            <Link href={`/dashboard/clubs/${club.id}`}>
              <span>{t('manageClub')}</span>
              <ArrowRight className="size-3.5 rtl:-scale-x-100" />
            </Link>
          </Button>
        </>
      }
    />
  );
}
