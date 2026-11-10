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

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidPlayerId(id?: string | null): id is string {
  if (!id) return false;
  return UUID_REGEX.test(id.trim());
}

function cleanSubNameClass(cls?: string): string | undefined {
  if (!cls) return undefined;
  return cls
    .split(/\s+/)
    .filter(
      (c) =>
        c &&
        !/^flex(-[0-9]+)?$/.test(c) &&
        !/^inline-flex$/.test(c) &&
        !/^w-full$/.test(c) &&
        !/^justify-/.test(c) &&
        !/^items-/.test(c) &&
        !/^gap-/.test(c)
    )
    .join(' ');
}

function renderNameNode(
  displayName: string,
  targetId: string | null | undefined,
  linkClass?: string,
  containerClass?: string,
  onClick?: (e: React.MouseEvent) => void
) {
  const trimmed = displayName.trim();
  if (!trimmed) return null;

  // Only render a clickable link if a valid registered player ID (UUID) is provided
  if (isValidPlayerId(targetId)) {
    return (
      <Link
        href={`/player/${targetId.trim()}`}
        onClick={onClick}
        className={cn('hover:text-primary hover:underline transition-colors truncate', linkClass || containerClass)}
      >
        {trimmed}
      </Link>
    );
  }

  // No player registered -> unclickable plain text
  return (
    <span className={cn('truncate select-text cursor-default', containerClass || linkClass?.replace(/hover:\S+/g, ''))}>
      {trimmed}
    </span>
  );
}

/**
 * Renders player display names, automatically splitting multiple names ("name1 / name2")
 * into distinct items. If a player is registered (has a valid UUID), their name is a clickable link
 * to their exact profile. If there's no player registered, their name is unclickable plain text.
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
    const subContainerClass = cleanSubNameClass(className);
    const subLinkClass = cleanSubNameClass(linkClassName);
    return (
      <span className={cn('inline-flex items-center gap-1 min-w-0 max-w-full truncate', className)}>
        {renderNameNode(teamPlayer1Name, teamPlayer1Id, subLinkClass, subContainerClass, onClick)}
        <span className="text-muted-foreground shrink-0 select-none">/</span>
        {renderNameNode(teamPlayer2Name, teamPlayer2Id, subLinkClass, subContainerClass, onClick)}
      </span>
    );
  }

  // 2. String contains slash separator ("name1 / name2" or "name1/name2")
  const parts = name ? name.split(/\s*\/\s*/) : [];
  if (parts.length > 1) {
    const subContainerClass = cleanSubNameClass(className);
    const subLinkClass = cleanSubNameClass(linkClassName);
    return (
      <span className={cn('inline-flex items-center gap-1 min-w-0 max-w-full truncate', className)}>
        {parts.map((part, idx) => {
          const targetId = idx === 0 ? teamPlayer1Id : idx === 1 ? teamPlayer2Id : undefined;
          return (
            <React.Fragment key={idx}>
              {idx > 0 && <span className="text-muted-foreground shrink-0 select-none">/</span>}
              {renderNameNode(part, targetId, subLinkClass, subContainerClass, onClick)}
            </React.Fragment>
          );
        })}
      </span>
    );
  }

  // 3. Single player name
  return (
    <span className={cn('inline-block truncate max-w-full', className)}>
      {renderNameNode(name || '', fallbackId || teamPlayer1Id, linkClassName, className, onClick)}
    </span>
  );
}
