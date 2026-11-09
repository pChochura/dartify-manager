'use client';

import React from 'react';
import { Crown, Trophy, Medal } from '@/components/icons';
import { cn } from '@/lib/utils';

interface TVPlayerAvatarProps {
  photoUrl?: string | null;
  nickname: string;
  rank: 1 | 2 | 3 | 4;
  size?: 'hero' | 'standard';
  className?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'P';
}

export function TVPlayerAvatar({
  photoUrl,
  nickname,
  rank,
  size = 'standard',
  className,
}: TVPlayerAvatarProps) {
  const isHero = size === 'hero';
  const initials = getInitials(nickname);

  const ringStyles = {
    1: 'border-4 border-amber-400 bg-card',
    2: 'border-4 border-slate-300 dark:border-slate-400 bg-card',
    3: 'border-4 border-amber-700/80 bg-card',
    4: 'border-4 border-border bg-card',
  }[rank];

  const badgeStyles = {
    1: 'bg-amber-400 text-amber-950 border border-amber-300',
    2: 'bg-slate-300 dark:bg-slate-200 text-slate-950 border border-slate-200',
    3: 'bg-amber-700 text-amber-100 border border-amber-600',
    4: 'bg-muted text-muted-foreground border border-border',
  }[rank];

  return (
    <div className={cn('relative inline-flex items-center justify-center shrink-0', className)}>
      <div
        className={cn(
          'rounded-full flex items-center justify-center overflow-hidden',
          isHero ? 'size-28 sm:size-36' : 'size-24 sm:size-28',
          ringStyles
        )}
      >
        {photoUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={photoUrl}
            alt={nickname}
            className="size-full object-cover"
            onError={(e) => {
              // Gracefully fall back to initials if photo fails to load
              (e.currentTarget as HTMLElement).style.display = 'none';
            }}
          />
        ) : (
          <span
            className={cn(
              'font-black font-mono tracking-tight text-foreground select-none',
              isHero ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl',
              rank === 1 && 'text-amber-500 dark:text-amber-300',
              rank === 2 && 'text-slate-700 dark:text-slate-200',
              rank === 3 && 'text-amber-700 dark:text-amber-400',
              rank === 4 && 'text-muted-foreground'
            )}
          >
            {initials}
          </span>
        )}
      </div>

      {/* Floating Medal/Crown Badge - Flat design */}
      <div
        className={cn(
          'absolute -bottom-1 -right-1 rounded-full p-1.5 flex items-center justify-center',
          badgeStyles
        )}
        title={`Rank #${rank}`}
      >
        {rank === 1 ? (
          <Crown className={cn(isHero ? 'size-5 sm:size-6' : 'size-4 sm:size-5')} />
        ) : rank === 2 ? (
          <Trophy className={cn(isHero ? 'size-5 sm:size-6' : 'size-4 sm:size-5')} />
        ) : (
          <Medal className={cn(isHero ? 'size-5 sm:size-6' : 'size-4 sm:size-5')} />
        )}
      </div>
    </div>
  );
}
