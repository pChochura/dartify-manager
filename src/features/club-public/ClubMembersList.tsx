'use client';

import Link from 'next/link';
import { Users } from '@/components/icons';
import type { ClubMemberView } from '@/domain/club/types';
import { useLocale, useTranslations } from 'next-intl';

interface ClubMembersListProps {
  members: ClubMemberView[];
}

export function ClubMembersList({ members }: ClubMembersListProps) {
  const t = useTranslations('Clubs');
  const locale = useLocale();

  if (members.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-border/60 bg-muted/10 gap-3">
        <div className="size-12 rounded-2xl bg-muted/30 border border-border/40 flex items-center justify-center">
          <Users className="size-6 text-muted-foreground" />
        </div>
        <div className="flex flex-col gap-1 max-w-sm">
          <h3 className="font-bold text-base text-foreground">{t('membership.emptyMembersTitle')}</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('membership.emptyMembersDesc')}
          </p>
        </div>
      </div>
    );
  }

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {members.map((m) => {
        const name = m.fullName || m.nickname || 'Dart Player';
        const initial = name.charAt(0).toUpperCase();
        const joinedDate = m.decidedAt || m.requestedAt;

        return (
          <Link
            key={m.membershipId}
            href={`/player/${m.userId}`}
            className="flex items-center justify-between p-3.5 rounded-xl bg-card border border-border/40 hover:border-border/70 hover:shadow-xs transition-all group"
          >
            <div className="flex items-center gap-3 min-w-0">
              {m.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={m.avatarUrl}
                  alt={name}
                  className="size-10 rounded-full object-cover border border-border/40 shrink-0"
                />
              ) : (
                <div className="size-10 rounded-full bg-muted/40 border border-border/40 flex items-center justify-center text-sm font-bold text-foreground shrink-0 group-hover:border-primary/40 transition-colors">
                  {initial}
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-foreground group-hover:text-primary transition-colors truncate">
                  {name}
                </span>
                {m.nickname && m.nickname !== m.fullName && (
                  <span className="text-xs text-muted-foreground font-mono truncate">
                    @{m.nickname}
                  </span>
                )}
              </div>
            </div>

            {joinedDate && (
              <span className="text-[11px] text-muted-foreground shrink-0">
                {dateFormatter.format(new Date(joinedDate))}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
