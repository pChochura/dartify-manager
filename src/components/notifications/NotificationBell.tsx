'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Bell } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { TooltipGuide } from '@/components/ui/tooltip';
import { useNotificationInbox } from '@/hooks/useNotificationInbox';
import { NotificationDrawer } from './NotificationDrawer';

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const { unreadCount, isLoaded } = useNotificationInbox();
  const tTourn = useTranslations('Tournament');

  return (
    <>
      <TooltipGuide content={tTourn('notifications.hubTitle')}>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => setIsOpen(true)}
          className="h-9 w-9 rounded-xl border-border/60 bg-card/30 hover:bg-card/70 shadow-xs relative shrink-0"
          aria-label={tTourn('notifications.hubTitle')}
        >
          <Bell className="size-4 text-foreground" />
          {isLoaded && unreadCount > 0 && (
            <span
              className="absolute -top-1 -right-1 size-4 rounded-full bg-primary text-primary-foreground font-mono font-bold text-[9px] flex items-center justify-center shadow-xs animate-in zoom-in-75 duration-150"
              aria-label={`${unreadCount} unread notifications`}
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </TooltipGuide>

      <NotificationDrawer isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}
