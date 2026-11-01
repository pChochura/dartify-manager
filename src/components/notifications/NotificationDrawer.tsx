'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Bell,
  X,
  Target,
  Tv,
  Trophy,
  Clock,
  ArrowRight,
  Settings,
  Trash2,
  Check,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { CountBadge } from '@/components/ui/badge';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetBody,
  SheetFooter,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { useNotificationInbox, type TournamentNotification } from '@/hooks/useNotificationInbox';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatRelativeTime(
  timestamp: number,
  t: (key: string, values?: Record<string, string | number>) => string
): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return t('notifications.justNow');
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return t('notifications.minutesAgo', { m: diffMin });
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return t('notifications.hoursAgo', { h: diffHours });
  const diffDays = Math.floor(diffHours / 24);
  return t('notifications.daysAgo', { d: diffDays });
}

function getNotificationIcon(type: TournamentNotification['type']) {
  switch (type) {
    case 'match_call':
      return <Target className="size-4 text-primary shrink-0" />;
    case 'referee_duty':
      return <Bell className="size-4 text-muted-foreground shrink-0" />;
    case 'advancement':
      return <Trophy className="size-4 text-primary shrink-0" />;
    case 'board_change':
      return <Tv className="size-4 text-muted-foreground shrink-0" />;
    case 'on_deck':
    case 'idle_board':
    case 'stalled_match':
      return <Clock className="size-4 text-muted-foreground shrink-0" />;
    default:
      return <Bell className="size-4 text-muted-foreground shrink-0" />;
  }
}

export function NotificationDrawer({ isOpen, onClose }: NotificationDrawerProps) {
  const tNav = useTranslations('Nav');
  const tCommon = useTranslations('Common');
  const tTourn = useTranslations('Tournament');

  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearHistory,
    removeNotification,
  } = useNotificationInbox();

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right">
        {/* Header with Title, Count, Settings shortcut, and Close */}
        <SheetHeader
          icon={<Bell />}
          title={
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate">{tTourn('notifications.hubTitle')}</span>
              {unreadCount > 0 && <CountBadge count={unreadCount} />}
            </div>
          }
          onClose={onClose}
        >
          <div className="flex items-center gap-1 mt-1">
            <Button
              asChild
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground gap-1.5"
            >
              <Link href="/settings">
                <Settings className="size-3.5" />
                <span>{tNav('settings')}</span>
              </Link>
            </Button>
          </div>
        </SheetHeader>

        {/* Sheet Body with notifications list */}
        <SheetBody className="p-0 gap-0 divide-y divide-border/30">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center gap-3">
              <Bell className="size-8 text-muted-foreground opacity-50" />
              <div className="flex flex-col gap-1 max-w-xs">
                <span className="text-sm font-bold text-foreground">
                  {tTourn('notifications.allCaughtUpTitle')}
                </span>
                <span className="text-xs text-muted-foreground leading-relaxed">
                  {tTourn('notifications.allCaughtUpDesc')}
                </span>
              </div>
            </div>
          ) : (
            <>
              {notifications.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    if (!item.isRead) markAsRead(item.id);
                  }}
                  className={cn(
                    'p-4 flex flex-col gap-2 transition-colors relative group cursor-pointer',
                    item.isRead
                      ? 'bg-transparent hover:bg-muted/20 opacity-80'
                      : 'bg-primary/5 hover:bg-primary/10'
                  )}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      {getNotificationIcon(item.type)}
                      <span
                        className={cn(
                          'text-xs truncate',
                          item.isRead ? 'font-medium text-foreground' : 'font-bold text-foreground'
                        )}
                      >
                        {item.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                      <span className="text-[10px] font-mono text-muted-foreground">
                        {formatRelativeTime(item.timestamp, tTourn)}
                      </span>
                      {!item.isRead && (
                        <span className="size-1.5 rounded-full bg-primary-solid shrink-0" />
                      )}
                      <IconButton
                        label={tCommon('dismiss')}
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeNotification(item.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 size-6"
                      >
                        <X className="size-3.5" />
                      </IconButton>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                    {item.message}
                  </p>

                  {item.actionUrl && (
                    <div className="pl-6 pt-1">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        onClick={onClose}
                        className="h-7 px-2.5 rounded-lg text-[11px] font-semibold gap-1.5"
                      >
                        <Link href={item.actionUrl}>
                          <span>{item.actionLabel || tTourn('notifications.viewAction')}</span>
                          <ArrowRight className="size-3 rtl:-scale-x-100" />
                        </Link>
                      </Button>
                    </div>
                  )}
                </div>
              ))}

              {/* Clear History as the last item inside the content */}
              <div className="p-3.5 flex items-center justify-center bg-muted/5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearHistory}
                  className="h-8 px-3 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl gap-1.5"
                >
                  <Trash2 className="size-3.5" />
                  <span>{tTourn('notifications.clearHistory')}</span>
                </Button>
              </div>
            </>
          )}
        </SheetBody>

        {/* Standard Overlay Footer: secondary Close on left, primary Mark All Read on right */}
        <SheetFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
          >
            {tCommon('close')}
          </Button>

          <Button
            type="button"
            variant="default"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
          >
            <Check className="size-4" />
            <span>{tTourn('notifications.markAllRead')}</span>
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

export { NotificationDrawer as NotificationOverlay };
