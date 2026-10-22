'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Search, Plus, Shield, X } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ClubCard } from './ClubCard';
import type { ClubWithStats } from '@/domain/club/types';
import { useTranslations } from 'next-intl';

interface ClubDirectoryClientProps {
  initialClubs: ClubWithStats[];
  userClubs?: ClubWithStats[];
  isAuthenticated?: boolean;
}

export function ClubDirectoryClient({
  initialClubs,
  userClubs = [],
  isAuthenticated = false,
}: ClubDirectoryClientProps) {
  const t = useTranslations('Clubs');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'all' | 'mine'>('all');

  const filteredClubs = useMemo(() => {
    const list = tab === 'mine' ? userClubs : initialClubs;
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(
      (c) =>
        c.club.name.toLowerCase().includes(q) ||
        c.club.city?.toLowerCase().includes(q) ||
        c.club.description?.toLowerCase().includes(q)
    );
  }, [tab, userClubs, initialClubs, search]);

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Top action & filter bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="pl-9 pr-9 h-10 rounded-xl bg-card border-border/50 text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground rounded-full"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAuthenticated && userClubs.length > 0 && (
            <div className="flex items-center p-0.5 rounded-xl border border-border/40 bg-muted/20">
              <button
                type="button"
                onClick={() => setTab('all')}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-all ${
                  tab === 'all'
                    ? 'bg-card text-foreground shadow-xs border border-border/50'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t('allClubs')} ({initialClubs.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('mine')}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-all ${
                  tab === 'mine'
                    ? 'bg-card text-foreground shadow-xs border border-border/50'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t('myClubs')} ({userClubs.length})
              </button>
            </div>
          )}

          {isAuthenticated ? (
            <Button asChild className="h-9 rounded-xl font-bold gap-1.5 shadow-xs">
              <Link href="/dashboard/clubs/new">
                <Plus className="size-4" />
                <span>{t('createClub')}</span>
              </Link>
            </Button>
          ) : (
            <Button asChild variant="outline" className="h-9 rounded-xl font-semibold gap-1.5">
              <Link href="/auth/login?next=/dashboard/clubs/new">
                <Plus className="size-4" />
                <span>{t('createClub')}</span>
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Clubs Grid */}
      {filteredClubs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredClubs.map((item) => (
            <ClubCard key={item.club.id} item={item} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-border/60 bg-muted/10 gap-3">
          <div className="size-12 rounded-2xl bg-muted/30 border border-border/40 flex items-center justify-center">
            <Shield className="size-6 text-muted-foreground" />
          </div>
          <div className="flex flex-col gap-1 max-w-sm">
            <h3 className="font-bold text-base text-foreground">{t('emptySearchTitle')}</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">{t('emptySearchDesc')}</p>
          </div>
        </div>
      )}
    </div>
  );
}
