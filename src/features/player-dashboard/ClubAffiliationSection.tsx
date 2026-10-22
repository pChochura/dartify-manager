'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Shield, CheckCircle2, Clock, LogOut, ArrowRight, X } from '@/components/icons';
import { Button } from '@/components/ui/button';
import type { PlayerClubAffiliation } from '@/domain/player/stats';
import { leaveClubAction } from '@/app/clubs/actions';
import { useTranslations } from 'next-intl';

interface ClubAffiliationSectionProps {
  affiliation?: PlayerClubAffiliation | null;
}

export function ClubAffiliationSection({ affiliation }: ClubAffiliationSectionProps) {
  const t = useTranslations('PlayerDashboard');
  const tClubs = useTranslations('Clubs');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLeave = async (clubId: string, clubSlug: string) => {
    if (!confirm(t('settings.leaveClubBtn') + '?')) return;
    setLoading(true);
    setError(null);
    try {
      const res = await leaveClubAction(clubId, clubSlug);
      if (res?.error) {
        setError(res.error);
      }
    } catch {
      setError('unexpectedError');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 p-4 rounded-2xl bg-muted/20 border border-border/40">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-xs font-semibold text-foreground">
            {t('settings.clubAffiliationLabel')}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {t('settings.clubAffiliationDesc')}
          </span>
        </div>

        {affiliation && affiliation.status === 'approved' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
            <CheckCircle2 className="size-3.5" />
            <span>{tClubs('status.approved')}</span>
          </span>
        )}

        {affiliation && affiliation.status === 'pending' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30 shrink-0">
            <Clock className="size-3.5" />
            <span>{tClubs('status.pending')}</span>
          </span>
        )}
      </div>

      {affiliation && (affiliation.status === 'approved' || affiliation.status === 'pending') ? (
        <div className="flex items-center justify-between pt-2 mt-2 border-t border-border/40 gap-3">
          <Link
            href={`/clubs/${affiliation.clubSlug}`}
            className="flex items-center gap-2 font-bold text-sm text-foreground hover:text-primary transition-colors truncate"
          >
            <Shield className="size-4 text-primary shrink-0" />
            <span className="truncate">{affiliation.clubName}</span>
          </Link>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={loading}
            onClick={() => handleLeave(affiliation.clubId, affiliation.clubSlug)}
            className="h-8 rounded-xl text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
          >
            <LogOut className="size-3.5 mr-1" />
            <span>
              {affiliation.status === 'approved'
                ? t('settings.leaveClubBtn')
                : t('settings.cancelRequestBtn')}
            </span>
          </Button>
        </div>
      ) : affiliation && affiliation.status === 'rejected' ? (
        <div className="flex items-center justify-between pt-2 mt-2 border-t border-border/40 gap-3">
          <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
            <X className="size-4 shrink-0" />
            <span>{tClubs('membership.requestRejected')} ({affiliation.clubName})</span>
          </div>
          <Button asChild variant="outline" size="sm" className="h-8 rounded-xl text-xs">
            <Link href="/clubs">
              <span>{t('settings.findClub')}</span>
              <ArrowRight className="size-3 ml-1" />
            </Link>
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-between pt-2 mt-2 border-t border-border/40 gap-3">
          <span className="text-xs text-muted-foreground">
            {t('settings.noClubAffiliation')}
          </span>
          <Button asChild variant="outline" size="sm" className="h-8 rounded-xl text-xs font-semibold">
            <Link href="/clubs">
              <span>{t('settings.findClub')}</span>
              <ArrowRight className="size-3 ml-1" />
            </Link>
          </Button>
        </div>
      )}

      {error && (
        <span className="text-xs text-destructive font-medium mt-1">
          {error}
        </span>
      )}
    </div>
  );
}
