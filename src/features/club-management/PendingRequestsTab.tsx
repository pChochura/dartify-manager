'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Clock,
  CheckCircle2,
  X,
  AlertCircle,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import type { ClubMemberView } from '@/domain/club/types';
import { isKnownClubError } from '@/domain/club/validation';
import { decideClubMembershipAction } from '@/app/clubs/actions';
import { useLocale, useTranslations } from 'next-intl';

interface PendingRequestsTabProps {
  clubId: string;
  clubSlug: string;
  requests: ClubMemberView[];
}

export function PendingRequestsTab({
  clubId,
  clubSlug,
  requests,
}: PendingRequestsTabProps) {
  const t = useTranslations('Clubs');
  const locale = useLocale();

  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleDecision = async (membershipId: string, approve: boolean) => {
    setLoadingMap((prev) => ({ ...prev, [membershipId]: true }));
    setError(null);
    try {
      const res = await decideClubMembershipAction(
        clubId,
        membershipId,
        approve,
        clubSlug
      );
      if (res?.error) {
        setError(res.error);
      }
    } catch {
      setError('unexpectedError');
    } finally {
      setLoadingMap((prev) => ({ ...prev, [membershipId]: false }));
    }
  };

  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-border/60 bg-muted/10 gap-3">
        <div className="size-12 rounded-2xl bg-muted/30 border border-border/40 flex items-center justify-center">
          <Clock className="size-6 text-muted-foreground" />
        </div>
        <div className="flex flex-col gap-1 max-w-sm">
          <h3 className="font-bold text-base text-foreground">{t('membership.emptyRequestsTitle')}</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('membership.emptyRequestsDesc')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs font-semibold">
          <AlertCircle className="size-4 shrink-0" />
          <span>{isKnownClubError(error) ? t(`errors.${error}`) : error}</span>
        </div>
      )}

      <div className="flex flex-col divide-y divide-border/40 rounded-2xl bg-card border border-border/40 overflow-hidden shadow-xs">
        {requests.map((r) => {
          const name = r.fullName || r.nickname || 'Dart Player';
          const initial = name.charAt(0).toUpperCase();
          const isLoading = Boolean(loadingMap[r.membershipId]);

          return (
            <div
              key={r.membershipId}
              className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4 hover:bg-muted/10 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {r.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={r.avatarUrl}
                    alt={name}
                    className="size-11 rounded-full object-cover border border-border/40 shrink-0"
                  />
                ) : (
                  <div className="size-11 rounded-full bg-muted/40 border border-border/40 flex items-center justify-center text-sm font-bold text-foreground shrink-0">
                    {initial}
                  </div>
                )}

                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      href={`/player/${r.userId}`}
                      className="font-bold text-sm text-foreground hover:text-primary transition-colors truncate"
                    >
                      {name}
                    </Link>
                    {r.nickname && r.nickname !== r.fullName && (
                      <span className="text-xs text-muted-foreground font-mono">
                        @{r.nickname}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {dateFormatter.format(new Date(r.requestedAt))}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isLoading}
                  onClick={() => handleDecision(r.membershipId, false)}
                  className="h-8 rounded-xl px-3 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive border-border/50"
                >
                  <X className="size-3.5 mr-1" />
                  <span>{t('membership.rejectBtn')}</span>
                </Button>
                <Button
                  size="sm"
                  disabled={isLoading}
                  onClick={() => handleDecision(r.membershipId, true)}
                  className="h-8 rounded-xl px-3 text-xs font-bold shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <CheckCircle2 className="size-3.5 mr-1" />
                  <span>{t('membership.approveBtn')}</span>
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
