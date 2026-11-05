'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Target, Trophy, Users, Settings } from '@/components/icons';
import { TooltipGuide } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type LiveNavTab = 'organizer' | 'viewer' | 'roster';

export interface LiveSideNavProps {
  currentTab: LiveNavTab;
  onSelectTab: (tab: LiveNavTab) => void;
  tournamentId: string;
  unconfirmedCount?: number;
  className?: string;
}

export function LiveSideNav({
  currentTab,
  onSelectTab,
  tournamentId,
  unconfirmedCount = 0,
  className,
}: LiveSideNavProps) {
  const t = useTranslations('Tournament.boardMonitor');

  const navItems: { id: LiveNavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'organizer',
      label: t('liveNavBoards'),
      icon: <Target className="size-5" />,
    },
    {
      id: 'viewer',
      label: t('liveNavBracket'),
      icon: <Trophy className="size-5" />,
    },
    {
      id: 'roster',
      label: t('liveNavRoster'),
      icon: <Users className="size-5" />,
      badge: unconfirmedCount > 0 ? unconfirmedCount : undefined,
    },
  ];

  return (
    <>
      {/* Desktop Side Rail */}
      <nav
        aria-label="Tournament navigation"
        className={cn(
          'hidden sm:flex flex-col items-center justify-between w-14 sm:w-16 h-[calc(100vh-7rem)] sticky top-[calc(7rem+env(safe-area-inset-top,0px))] border-r border-border/40 bg-background/50 backdrop-blur-md py-3 shrink-0 z-30 select-none',
          className
        )}
      >
        {/* Top: View Tabs */}
        <div className="flex flex-col items-center gap-2 w-full px-2">
          {navItems.map((item) => {
            const isActive = currentTab === item.id;
            return (
              <TooltipGuide key={item.id} content={item.label} side="right">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'relative size-10 rounded-xl p-0 flex flex-col items-center justify-center transition-all duration-150 cursor-pointer group',
                    isActive
                      ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                      : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                  )}
                >
                  {/* Primary active accent indicator line */}
                  {isActive && (
                    <span className="absolute -left-2 top-2 bottom-2 w-1 bg-primary rounded-r-full" />
                  )}

                  <div className={cn('transition-transform group-hover:scale-105', isActive ? 'text-primary' : '')}>
                    {item.icon}
                  </div>

                  {item.badge !== undefined && (
                    <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full text-[9px] font-mono font-bold bg-card border border-border/60 text-foreground flex items-center justify-center shadow-xs">
                      {item.badge}
                    </span>
                  )}
                </Button>
              </TooltipGuide>
            );
          })}
        </div>

        {/* Bottom: Settings / Edit Link */}
        <div className="flex flex-col items-center gap-2 w-full px-2">
          <TooltipGuide content={t('liveNavSettings')} side="right">
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="size-10 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 cursor-pointer"
            >
              <Link href={`/dashboard/tournaments/${tournamentId}/edit`}>
                <Settings className="size-5" />
              </Link>
            </Button>
          </TooltipGuide>
        </div>
      </nav>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Tournament navigation mobile"
        className="fixed bottom-0 left-0 right-0 h-[calc(3.5rem+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px)] border-t border-border/40 bg-background/95 backdrop-blur-xl flex items-center justify-around px-2 z-40 sm:hidden select-none"
      >
        {navItems.map((item) => {
          const isActive = currentTab === item.id;
          return (
            <Button
              key={item.id}
              type="button"
              variant="ghost"
              onClick={() => onSelectTab(item.id)}
              className={cn(
                'flex flex-col items-center justify-center flex-1 h-full py-1 px-0 text-[10px] font-semibold transition-colors cursor-pointer relative rounded-none hover:bg-transparent',
                isActive ? 'text-primary hover:text-primary' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {isActive && (
                <span className="absolute top-0 left-1/4 right-1/4 h-0.5 bg-primary rounded-full" />
              )}
              {item.icon}
              <span className="mt-0.5">{item.label}</span>
              {item.badge !== undefined && (
                <span className="absolute top-1.5 right-1/4 min-w-3.5 h-3.5 px-0.5 rounded-full text-[8px] font-mono font-bold bg-card border border-border/60 text-foreground flex items-center justify-center shadow-xs">
                  {item.badge}
                </span>
              )}
            </Button>
          );
        })}

        {/* Settings link */}
        <Link
          href={`/dashboard/tournaments/${tournamentId}/edit`}
          className="flex flex-col items-center justify-center flex-1 h-full py-1 text-[10px] font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <Settings className="size-5" />
          <span className="mt-0.5">{t('liveNavSettings')}</span>
        </Link>
      </nav>
    </>
  );
}
