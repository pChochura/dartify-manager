'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Bell,
  X,
  Target,
  Tv,
  Scale,
  Trophy,
  Clock,
  ArrowRight,
  Settings,
  Trash2,
  Check,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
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
      return <Scale className="size-4 text-amber-400 shrink-0" />;
    case 'advancement':
      return <Trophy className="size-4 text-emerald-400 shrink-0" />;
    case 'board_change':
      return <Tv className="size-4 text-blue-400 shrink-0" />;
    case 'on_deck':
    case 'idle_board':
    case 'stalled_match':
      return <Clock className="size-4 text-indigo-400 shrink-0" />;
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
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md w-full max-h-[85dvh] flex flex-col p-0 overflow-hidden">
        {/* Top Bar with Settings beside Close button (similar to match details overlay) */}
        <DialogHeader showCloseButton={false}>
          <div className="flex items-center justify-between gap-2 w-full">
            {/* Left: Icon, Title & Unread Count Badge */}
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <Bell className="size-5 text-primary shrink-0" />
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <DialogTitle className="truncate">
                  {tTourn('notifications.hubTitle')}
                </DialogTitle>
                {unreadCount > 0 && (
                  <Badge className="bg-primary/20 text-primary border-primary/30 font-mono text-xs px-2 py-0.5 rounded-full shrink-0">
                    {unreadCount} {tTourn('notifications.newBadge')}
                  </Badge>
                )}
              </div>
            </div>

            {/* Right: Settings Action Button beside Close Button */}
            <div className="flex items-center gap-1 shrink-0">
              <Button
                asChild
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 shrink-0 border-0 shadow-none flex items-center justify-center cursor-pointer"
                title={tNav('settings')}
                aria-label={tNav('settings')}
              >
                <Link href="/settings">
                  <Settings className="size-4" />
                  <span className="sr-only">{tNav('settings')}</span>
                </Link>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors shrink-0 flex items-center justify-center cursor-pointer border-0 shadow-none"
                aria-label={tCommon('close')}
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Dialog Body with notifications list */}
        <DialogBody className="p-0 gap-0 divide-y divide-border/30 flex-1 min-h-0 overflow-y-auto overscroll-contain stylized-scrollbar">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center gap-3">
              <div className="size-12 rounded-2xl bg-muted/30 border border-border/40 flex items-center justify-center text-muted-foreground">
                <Bell className="size-6 opacity-60" />
              </div>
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
                        <span className="size-2 rounded-full bg-primary shrink-0" />
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeNotification(item.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 size-6 flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-muted/40 transition-opacity"
                        aria-label={tCommon('close')}
                      >
                        <X className="size-3.5" />
                      </button>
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
                        className="h-7 px-2.5 rounded-lg text-[11px] font-semibold gap-1.5 border-border/60 hover:bg-card"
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
                  className="h-8 px-3 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl gap-1.5 transition-colors border-0 shadow-none"
                >
                  <Trash2 className="size-3.5" />
                  <span>{tTourn('notifications.clearHistory')}</span>
                </Button>
              </div>
            </>
          )}
        </DialogBody>

        {/* Standard Overlay Footer: one primary (filled), one secondary (outlined) */}
        <DialogFooter className="px-5 py-3.5 border-t border-border/40 bg-muted/10 shrink-0 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
          >
            {tCommon('close')}
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
            className="h-9 px-4 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
          >
            <Check className="size-4" />
            <span>{tTourn('notifications.markAllRead')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { NotificationDrawer as NotificationOverlay };
