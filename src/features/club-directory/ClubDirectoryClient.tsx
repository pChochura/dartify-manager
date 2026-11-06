'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Search, Shield, Globe, X, Plus } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Tabs, TabsList, TabsTrigger, TabsCount } from '@/components/ui/tabs';
import { EmptyState } from '@/components/EmptyState';
import { useTabQueryState } from '@/hooks/useTabQueryState';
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
  const [tab, setTab] = useTabQueryState<'all' | 'mine'>({
    defaultValue: 'all',
    validTabs: ['all', 'mine'],
  });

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
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
            className="pl-10 pr-9 h-11 rounded-xl bg-card/50 dark:bg-card/20 border border-border/60 hover:border-border/80 focus-visible:border-primary/60 text-sm font-medium placeholder:text-muted-foreground/60 transition-colors shadow-2xs"
          />
          {search ? (
            <IconButton
              label={t('emptySearchTitle')}
              size="sm"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 size-7 text-muted-foreground hover:text-foreground [&_svg]:size-4"
            >
              <X />
            </IconButton>
          ) : null}
        </div>

        {isAuthenticated && userClubs.length > 0 && (
          <Tabs
            value={tab}
            onValueChange={(v) => setTab(v as 'all' | 'mine')}
            className="w-full sm:w-auto"
          >
            <TabsList size="sm" className="w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar flex items-center justify-start sm:justify-end">
              <TabsTrigger value="all">
                <Globe className="size-3.5" />
                <span>{t('allClubs')}</span>
                <TabsCount>{initialClubs.length}</TabsCount>
              </TabsTrigger>
              <TabsTrigger value="mine">
                <Shield className="size-3.5" />
                <span>{t('myClubs')}</span>
                <TabsCount>{userClubs.length}</TabsCount>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}
      </div>

      {/* Clubs Grid */}
      {filteredClubs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredClubs.map((item) => (
            <ClubCard key={item.club.id} item={item} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Shield />}
          title={t('emptySearchTitle')}
          description={t('emptySearchDesc')}
          action={
            search ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSearch('')}
                className="h-9 rounded-xl font-semibold text-xs border-border/60 hover:bg-muted/30"
              >
                {t('clearSearch')}
              </Button>
            ) : isAuthenticated ? (
              <Button asChild size="sm" className="h-9 rounded-xl font-bold text-xs gap-1.5 shadow-xs">
                <Link href="/dashboard/clubs/new">
                  <Plus className="size-3.5" />
                  <span>{t('createClub')}</span>
                </Link>
              </Button>
            ) : null
          }
        />
      )}
    </div>
  );
}
