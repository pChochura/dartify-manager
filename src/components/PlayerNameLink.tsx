'use client';

import React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export interface PlayerNameLinkProps {
  name: string;
  fallbackId?: string | null;
  className?: string;
  linkClassName?: string;
  teamPlayer1Id?: string | null;
  teamPlayer2Id?: string | null;
  teamPlayer1Name?: string | null;
  teamPlayer2Name?: string | null;
  onClick?: (e: React.MouseEvent) => void;
}

/**
 * Renders player display names, automatically splitting multiple names ("name1 / name2")
 * into distinct, independently clickable profile links.
 */
export function PlayerNameLink({
  name,
  fallbackId,
  className,
  linkClassName,
  teamPlayer1Id,
  teamPlayer2Id,
  teamPlayer1Name,
  teamPlayer2Name,
  onClick,
}: PlayerNameLinkProps) {
  // 1. Explicit doubles player names provided
  if (teamPlayer1Name && teamPlayer2Name) {
    const p1Target = teamPlayer1Id || encodeURIComponent(teamPlayer1Name.trim());
    const p2Target = teamPlayer2Id || encodeURIComponent(teamPlayer2Name.trim());

    return (
      <span className={cn('inline-flex items-center gap-1 min-w-0 max-w-full truncate', className)}>
        <Link
          href={`/player/${p1Target}`}
          onClick={onClick}
          className={cn('hover:text-primary hover:underline transition-colors truncate', linkClassName)}
        >
          {teamPlayer1Name.trim()}
        </Link>
        <span className="text-muted-foreground shrink-0 select-none">/</span>
        <Link
          href={`/player/${p2Target}`}
          onClick={onClick}
          className={cn('hover:text-primary hover:underline transition-colors truncate', linkClassName)}
        >
          {teamPlayer2Name.trim()}
        </Link>
      </span>
    );
  }

  // 2. String contains slash separator ("name1 / name2")
  const parts = name ? name.split(/\s+\/\s+/) : [];
  if (parts.length > 1) {
    return (
      <span className={cn('inline-flex items-center gap-1 min-w-0 max-w-full truncate', className)}>
        {parts.map((part, idx) => {
          const trimmed = part.trim();
          const target =
            idx === 0 && teamPlayer1Id
              ? teamPlayer1Id
              : idx === 1 && teamPlayer2Id
              ? teamPlayer2Id
              : encodeURIComponent(trimmed);

          return (
            <React.Fragment key={idx}>
              {idx > 0 && <span className="text-muted-foreground shrink-0 select-none">/</span>}
              <Link
                href={`/player/${target}`}
                onClick={onClick}
                className={cn('hover:text-primary hover:underline transition-colors truncate', linkClassName)}
              >
                {trimmed}
              </Link>
            </React.Fragment>
          );
        })}
      </span>
    );
  }

  // 3. Single player name
  const target = fallbackId || encodeURIComponent((name || '').trim());
  return (
    <Link
      href={`/player/${target}`}
      onClick={onClick}
      className={cn('hover:text-primary hover:underline transition-colors truncate block max-w-full', linkClassName || className)}
    >
      {name}
    </Link>
  );
}
