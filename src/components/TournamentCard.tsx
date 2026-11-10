'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { TournamentVenueInfo } from '@/components/TournamentVenueInfo';
import { cn } from '@/lib/utils';

export function TournamentCard({
  title,
  status,
  identifier,
  slug,
  metadata,
  children,
  actions,
  className,
  contentClassName,
  href,
  onClick,
  image,
  venueName,
  venueAddress,
  clubName,
  clubSlug,
}: {
  title: ReactNode;
  status?: ReactNode;
  identifier?: ReactNode;
  slug?: ReactNode;
  metadata?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
  contentClassName?: string;
  href?: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  image?: string | null;
  venueName?: string | null;
  venueAddress?: string | null;
  clubName?: string | null;
  clubSlug?: string | null;
}) {
  const router = useRouter();
  const isClickable = Boolean(href || onClick);

  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    // Prevent card navigation if click was fired from a portal outside this card or on interactive elements
    if (
      !target ||
      !e.currentTarget.contains(target) ||
      target.closest(
        'button, a, input, select, textarea, [role="dialog"], [data-slot^="dialog"], [data-prevent-card-click="true"]'
      )
    ) {
      return;
    }

    if (onClick) {
      onClick(e);
    } else if (href) {
      router.push(href);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.key === 'Enter' || e.key === ' ') && isClickable) {
      const target = e.target as HTMLElement | null;
      if (
        !target ||
        !e.currentTarget.contains(target) ||
        target.closest(
          'button, a, input, select, textarea, [role="dialog"], [data-slot^="dialog"], [data-prevent-card-click="true"]'
        )
      ) {
        return;
      }
      e.preventDefault();
      if (onClick) {
        onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
      } else if (href) {
        router.push(href);
      }
    }
  };

  return (
    <div
      onClick={isClickable ? handleCardClick : undefined}
      onKeyDown={isClickable ? handleKeyDown : undefined}
      role={isClickable ? 'link' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      className={cn(
        "flex min-w-0 flex-col h-full rounded-xl border border-border/60 bg-card shadow-xs transition-all duration-150 overflow-hidden",
        isClickable
          ? "cursor-pointer hover:border-primary/50 dark:hover:border-primary/50 hover:shadow-md dark:hover:bg-card/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 select-none group/card active:scale-[0.99] transition-transform"
          : "select-none hover:border-border/80 dark:border-border/40 dark:bg-card/10 dark:hover:border-border/70 dark:hover:bg-card/20",
        className
      )}
    >
      {/* Optional Venue Image Banner */}
      {image ? (
        <div className="relative w-full h-32 sm:h-36 overflow-hidden bg-muted/20 border-b border-border/40 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image}
            alt=""
            className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent" />
        </div>
      ) : null}

      <div className="flex flex-col gap-3 p-4 sm:p-5 pb-3.5 flex-1">
        {status || identifier || slug ? (
          <div className="flex flex-col gap-1.5">
            {status || identifier ? (
              <div className="flex items-center justify-between gap-2">
                {status}
                {identifier ? (
                  <div className="min-w-0 truncate font-mono text-xs text-muted-foreground text-right">
                    {identifier}
                  </div>
                ) : null}
              </div>
            ) : null}
            {slug ? (
              <div className="font-mono text-xs text-muted-foreground truncate">
                {slug}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-2 min-w-0 flex-1">
          <h3 className="min-w-0 break-words text-base font-bold tracking-tight text-foreground leading-snug line-clamp-2 min-h-[2.75rem]">
            {title}
          </h3>

          <TournamentVenueInfo
            venueName={venueName}
            venueAddress={venueAddress}
            clubName={clubName}
            clubSlug={clubSlug}
          />

          {metadata ? (
            <div className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground font-mono font-medium">
              {metadata}
            </div>
          ) : null}
        </div>
      </div>

      {children ? (
        <div className={cn("flex flex-col gap-3 px-4 pb-3 sm:px-5 sm:pb-4 pt-1 mt-auto", contentClassName)}>
          {children}
        </div>
      ) : null}

      {actions ? (
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border/40 px-4 sm:px-5 min-h-14 py-2 bg-muted/15 dark:bg-muted/5 rounded-b-xl">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
