'use client';

import { useState, useMemo } from 'react';
import { Search, Shield, Globe, X } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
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

        {isAuthenticated && userClubs.length > 0 && (
          <Tabs
            value={tab}
            onValueChange={(v) => setTab(v as 'all' | 'mine')}
            className="w-full sm:w-auto"
          >
            <TabsList className="w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar flex items-center justify-start sm:justify-end bg-transparent border-0 p-0 gap-1.5 sm:gap-2">
              <TabsTrigger
                value="all"
                className="shrink-0 whitespace-nowrap group rounded-xl text-xs font-semibold h-9 px-3.5 gap-2 text-muted-foreground transition-colors duration-150 border border-transparent hover:text-foreground hover:bg-muted/30 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border-border/50"
              >
                <Globe className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors shrink-0" />
                <span>{t('allClubs')}</span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-muted/40 text-muted-foreground group-data-[state=active]:bg-primary/15 group-data-[state=active]:text-primary font-semibold transition-colors shrink-0">
                  {initialClubs.length}
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="mine"
                className="shrink-0 whitespace-nowrap group rounded-xl text-xs font-semibold h-9 px-3.5 gap-2 text-muted-foreground transition-colors duration-150 border border-transparent hover:text-foreground hover:bg-muted/30 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border-border/50"
              >
                <Shield className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors shrink-0" />
                <span>{t('myClubs')}</span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-muted/40 text-muted-foreground group-data-[state=active]:bg-primary/15 group-data-[state=active]:text-primary font-semibold transition-colors shrink-0">
                  {userClubs.length}
                </span>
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
