'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Target, Trophy, Users, Settings, ChevronLeft, ChevronRight } from '@/components/icons';
import { TooltipGuide } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

export type LiveNavTab = 'organizer' | 'viewer' | 'roster';

export interface LiveSideNavProps {
  currentTab: LiveNavTab;
  onSelectTab: (tab: LiveNavTab) => void;
  tournamentId: string;
  unconfirmedCount?: number;
  className?: string;
  isSettingsLocked?: boolean;
}

export function LiveSideNav({
  currentTab,
  onSelectTab,
  tournamentId,
  unconfirmedCount = 0,
  className,
  isSettingsLocked = false,
}: LiveSideNavProps) {
  const t = useTranslations('Tournament.boardMonitor');
  const [isPinned, setIsPinned] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('dartify_live_nav_pinned');
      if (saved !== null) {
        setIsPinned(saved === 'true');
      }
    } catch {}
  }, []);

  const togglePinned = () => {
    setIsPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('dartify_live_nav_pinned', String(next));
      } catch {}
      return next;
    });
  };

  const navItems: { id: LiveNavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'organizer',
      label: t('liveNavBoards'),
      icon: <Target className="size-5 shrink-0" />,
    },
    {
      id: 'viewer',
      label: t('liveNavBracket'),
      icon: <Trophy className="size-5 shrink-0" />,
    },
    {
      id: 'roster',
      label: t('liveNavRoster'),
      icon: <Users className="size-5 shrink-0" />,
      badge: unconfirmedCount > 0 ? unconfirmedCount : undefined,
    },
  ];

  return (
    <>
      {/* Desktop Side Rail */}
      <nav
        aria-label="Tournament navigation"
        className={cn(
          'hidden sm:flex flex-col justify-between h-[calc(100vh-7rem)] sticky top-[calc(7rem+env(safe-area-inset-top,0px))] border-r border-border/40 bg-background/50 backdrop-blur-md py-3 shrink-0 z-30 select-none transition-all duration-300 ease-in-out',
          isPinned ? 'w-52' : 'w-16 hover:w-52 group/sidebar',
          className
        )}
      >
        {/* Top: View Tabs */}
        <div className="flex flex-col items-stretch gap-2 w-full px-2.5">
          {navItems.map((item) => {
            const isActive = currentTab === item.id;
            const buttonContent = (
              <Button
                type="button"
                variant="ghost"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'relative w-full h-10 rounded-xl px-2.5 flex items-center justify-start gap-3 transition-all duration-150 cursor-pointer overflow-hidden',
                  isActive
                    ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                    : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                )}
              >
                {/* Primary active accent indicator line */}
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 bg-primary rounded-r-full" />
                )}

                <div className={cn('transition-transform shrink-0', isActive ? 'text-primary' : '')}>
                  {item.icon}
                </div>

                <span
                  className={cn(
                    'truncate text-xs font-semibold whitespace-nowrap transition-opacity duration-200',
                    isPinned
                      ? 'opacity-100'
                      : 'opacity-0 group-hover/sidebar:opacity-100'
                  )}
                >
                  {item.label}
                </span>

                {item.badge !== undefined && (
                  <span
                    className={cn(
                      'ml-auto shrink-0 min-w-4 h-4 px-1 rounded-full text-[9px] font-mono font-bold bg-card border border-border/60 text-foreground flex items-center justify-center shadow-xs transition-opacity duration-200',
                      isPinned
                        ? 'opacity-100'
                        : 'opacity-0 group-hover/sidebar:opacity-100'
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Button>
            );

            return isPinned ? (
              <React.Fragment key={item.id}>{buttonContent}</React.Fragment>
            ) : (
              <TooltipGuide key={item.id} content={item.label} side="right">
                {buttonContent}
              </TooltipGuide>
            );
          })}
        </div>

        {/* Bottom: Settings / Edit Link & Pin/Hover Toggle */}
        <div className="flex flex-col items-stretch gap-2 w-full px-2.5">
          {isSettingsLocked ? (
            <TooltipGuide content={t('liveNavSettingsLocked')} side="right">
              <span className="w-full block cursor-not-allowed">
                <Button
                  type="button"
                  variant="ghost"
                  disabled
                  aria-disabled="true"
                  className="w-full h-10 rounded-xl px-2.5 flex items-center justify-start gap-3 text-muted-foreground opacity-50 cursor-not-allowed overflow-hidden pointer-events-none"
                >
                  <Settings className="size-5 shrink-0" />
                  <span
                    className={cn(
                      'truncate text-xs font-semibold whitespace-nowrap',
                      isPinned
                        ? 'opacity-100'
                        : 'opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-200'
                    )}
                  >
                    {t('liveNavSettings')}
                  </span>
                </Button>
              </span>
            </TooltipGuide>
          ) : isPinned ? (
            <Button
              asChild
              variant="ghost"
              className="w-full h-10 rounded-xl px-2.5 flex items-center justify-start gap-3 text-muted-foreground hover:text-foreground hover:bg-muted/30 cursor-pointer overflow-hidden"
            >
              <Link href={`/dashboard/tournaments/${tournamentId}/edit`}>
                <Settings className="size-5 shrink-0" />
                <span className="truncate text-xs font-semibold whitespace-nowrap">
                  {t('liveNavSettings')}
                </span>
              </Link>
            </Button>
          ) : (
            <TooltipGuide content={t('liveNavSettings')} side="right">
              <Button
                asChild
                variant="ghost"
                className="w-full h-10 rounded-xl px-2.5 flex items-center justify-start gap-3 text-muted-foreground hover:text-foreground hover:bg-muted/30 cursor-pointer overflow-hidden"
              >
                <Link href={`/dashboard/tournaments/${tournamentId}/edit`}>
                  <Settings className="size-5 shrink-0" />
                  <span className="truncate text-xs font-semibold whitespace-nowrap opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-200">
                    {t('liveNavSettings')}
                  </span>
                </Link>
              </Button>
            </TooltipGuide>
          )}

          {/* Standalone hairline divider separating settings and pin/expand toggle */}
          <Separator className="my-1" />

          {isPinned ? (
            <Button
              type="button"
              variant="ghost"
              onClick={togglePinned}
              aria-label={t('liveNavCollapse')}
              className="w-full h-9 rounded-xl px-2.5 flex items-center justify-start gap-3 text-muted-foreground hover:text-foreground hover:bg-muted/30 cursor-pointer overflow-hidden"
            >
              <ChevronLeft className="size-4 shrink-0" />
              <span className="truncate text-[11px] font-medium whitespace-nowrap">
                {t('liveNavCollapse')}
              </span>
            </Button>
          ) : (
            <TooltipGuide content={t('liveNavExpand')} side="right">
              <Button
                type="button"
                variant="ghost"
                onClick={togglePinned}
                aria-label={t('liveNavExpand')}
                className="w-full h-9 rounded-xl px-2.5 flex items-center justify-start gap-3 text-muted-foreground hover:text-foreground hover:bg-muted/30 cursor-pointer overflow-hidden"
              >
                <ChevronRight className="size-4 shrink-0" />
                <span className="truncate text-[11px] font-medium whitespace-nowrap opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-200">
                  {t('liveNavExpand')}
                </span>
              </Button>
            </TooltipGuide>
          )}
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
        {isSettingsLocked ? (
          <TooltipGuide content={t('liveNavSettingsLocked')} side="top">
            <span
              role="button"
              aria-disabled="true"
              className="flex flex-col items-center justify-center flex-1 h-full py-1 text-[10px] font-semibold text-muted-foreground opacity-50 cursor-not-allowed select-none"
            >
              <Settings className="size-5" />
              <span className="mt-0.5">{t('liveNavSettings')}</span>
            </span>
          </TooltipGuide>
        ) : (
          <Link
            href={`/dashboard/tournaments/${tournamentId}/edit`}
            className="flex flex-col items-center justify-center flex-1 h-full py-1 text-[10px] font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <Settings className="size-5" />
            <span className="mt-0.5">{t('liveNavSettings')}</span>
          </Link>
        )}
      </nav>
    </>
  );
}
