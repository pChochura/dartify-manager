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
import { cn } from '@/lib/utils';
import { useNotificationInbox, type TournamentNotification } from '@/hooks/useNotificationInbox';
import { useDismissOnBack } from '@/hooks/useDismissOnBack';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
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

  // Android / PWA system back button closes the drawer
  useDismissOnBack({
    isOpen,
    onDismiss: onClose,
  });

  // Lock body scroll and handle Escape key
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/80 backdrop-blur-md transition-opacity animate-in fade-in-0 duration-150"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Container */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tTourn('notifications.hubTitle')}
        className="fixed inset-x-3 sm:inset-x-auto sm:right-6 top-[calc(0.75rem+env(safe-area-inset-top,0px))] sm:w-[420px] max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] overflow-hidden rounded-3xl border border-border/60 bg-card/95 shadow-2xl backdrop-blur-2xl flex flex-col animate-in fade-in-0 zoom-in-95 duration-150 z-50"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border/40 flex items-center justify-between shrink-0 bg-muted/10">
          <div className="flex items-center gap-2.5">
            <Bell className="size-4 text-primary" />
            <h2 className="text-sm font-bold text-foreground">
              {tTourn('notifications.hubTitle')}
            </h2>
            {unreadCount > 0 && (
              <Badge className="bg-primary/20 text-primary border-primary/30 font-mono text-xs px-2 py-0.2 rounded-full">
                {unreadCount} {tTourn('notifications.newBadge')}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={markAllAsRead}
                className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground rounded-xl gap-1 border-0 shadow-none"
                title={tTourn('notifications.markAllRead')}
              >
                <Check className="size-3.5" />
                <span className="hidden sm:inline">{tTourn('notifications.markAllRead')}</span>
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="size-8 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 border-0 shadow-none"
              aria-label={tCommon('close')}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain stylized-scrollbar divide-y divide-border/30">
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
            notifications.map((item) => (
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
                    <span className={cn('text-xs truncate', item.isRead ? 'font-medium text-foreground' : 'font-bold text-foreground')}>
                      {item.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {formatRelativeTime(item.timestamp)}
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
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-border/40 bg-muted/10 flex items-center justify-between gap-2 shrink-0">
          {notifications.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearHistory}
              className="h-8 px-2.5 text-xs text-muted-foreground hover:text-destructive rounded-xl gap-1.5 border-0 shadow-none"
            >
              <Trash2 className="size-3.5" />
              <span>{tTourn('notifications.clearHistory')}</span>
            </Button>
          ) : (
            <div />
          )}

          <Button
            asChild
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground rounded-xl gap-1.5 border-0 shadow-none"
          >
            <Link href="/settings">
              <Settings className="size-3.5" />
              <span>{tNav('settings')}</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
