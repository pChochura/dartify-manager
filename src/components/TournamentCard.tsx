'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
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
}) {
  const router = useRouter();
  const isClickable = Boolean(href || onClick);

  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea, [data-prevent-card-click="true"]')) {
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
      if (target?.closest('button, a, input, select, textarea, [data-prevent-card-click="true"]')) {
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
        "flex min-w-0 flex-col rounded-xl border border-border/60 bg-card shadow-xs transition-all duration-150 overflow-hidden",
        isClickable
          ? "cursor-pointer hover:border-primary/50 dark:hover:border-primary/50 hover:shadow-md dark:hover:bg-card/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 select-none group/card"
          : "select-none hover:border-border/80 dark:border-border/40 dark:bg-card/10 dark:hover:border-border/70 dark:hover:bg-card/20",
        className
      )}
    >
      <div className="flex flex-col gap-3 p-4 sm:p-5 pb-3">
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

        <h3 className="min-w-0 break-words text-base font-bold tracking-tight text-foreground leading-snug">
          {title}
        </h3>

        {metadata ? (
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground font-mono font-medium">
            {metadata}
          </div>
        ) : null}
      </div>

      {children ? (
        <div className={cn("flex flex-col gap-3 px-4 pb-3 sm:px-5 sm:pb-4 pt-1", contentClassName)}>
          {children}
        </div>
      ) : null}

      {actions ? (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2.5 border-t border-border/40 px-4 py-3 sm:px-5 sm:py-3.5 bg-muted/15 dark:bg-muted/5 rounded-b-xl">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
