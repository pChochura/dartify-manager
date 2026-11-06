'use client';

import React, { useState, useTransition } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import {
  Laptop,
  Smartphone,
  Tablet,
  Globe,
  MapPin,
  Clock,
  LogOut,
  Shield,
  Loader2,
  AlertCircle,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/EmptyState';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { InlineNotice } from '@/components/InlineNotice';
import {
  type UserDeviceSession,
  formatRelativeTime,
  type DeviceType,
} from '@/domain/user/user-session';
import {
  revokeSessionAction,
  revokeAllOtherSessionsAction,
} from '@/app/settings/actions';

interface ActiveSessionsTabProps {
  initialSessions: UserDeviceSession[];
  onCountChange?: (count: number) => void;
}

export function ActiveSessionsTab({
  initialSessions,
  onCountChange,
}: ActiveSessionsTabProps) {
  const t = useTranslations('Settings');
  const locale = useLocale();

  const [sessions, setSessions] = useState<UserDeviceSession[]>(initialSessions);
  const [sessionToRevoke, setSessionToRevoke] = useState<UserDeviceSession | null>(null);
  const [showRevokeAllDialog, setShowRevokeAllDialog] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  const [isPending, startTransition] = useTransition();

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  const getDeviceIcon = (deviceType: DeviceType) => {
    switch (deviceType) {
      case 'mobile':
        return <Smartphone className="size-5 shrink-0 text-muted-foreground" />;
      case 'tablet':
        return <Tablet className="size-5 shrink-0 text-muted-foreground" />;
      case 'desktop':
        return <Laptop className="size-5 shrink-0 text-muted-foreground" />;
      default:
        return <Globe className="size-5 shrink-0 text-muted-foreground" />;
    }
  };

  const handleRevokeSingle = async () => {
    if (!sessionToRevoke) return;
    const targetId = sessionToRevoke.id;
    const targetName = sessionToRevoke.displayName;

    startTransition(async () => {
      const res = await revokeSessionAction(targetId);
      if (!res.success) {
        setStatusMessage({
          tone: 'error',
          text: res.error || t('sessions.revokeError'),
        });
      } else {
        const next = sessions.filter((s) => s.id !== targetId);
        setSessions(next);
        onCountChange?.(next.length);
        setStatusMessage({
          tone: 'success',
          text: t('sessions.revokeSuccess', { device: targetName }),
        });
      }
      setSessionToRevoke(null);
    });
  };

  const handleRevokeAllOthers = async () => {
    startTransition(async () => {
      const res = await revokeAllOtherSessionsAction();
      if (!res.success) {
        setStatusMessage({
          tone: 'error',
          text: res.error || t('sessions.revokeError'),
        });
      } else {
        const next = sessions.filter((s) => s.isCurrent);
        setSessions(next);
        onCountChange?.(next.length);
        setStatusMessage({
          tone: 'success',
          text: t('sessions.revokeAllSuccess'),
        });
      }
      setShowRevokeAllDialog(false);
    });
  };

  return (
    <div className="space-y-6">
      {statusMessage ? (
        <InlineNotice tone={statusMessage.tone}>
          {statusMessage.text}
        </InlineNotice>
      ) : null}

      <Card className="bg-card border-border/40 overflow-hidden shadow-xs">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border/40">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Shield className="size-5 text-primary shrink-0" />
              <CardTitle className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                {t('sessions.title')}
              </CardTitle>
            </div>
            <CardDescription className="text-xs sm:text-sm text-muted-foreground max-w-xl">
              {t('sessions.description')}
            </CardDescription>
          </div>

          {otherSessionsCount > 0 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowRevokeAllDialog(true)}
              disabled={isPending}
              className="h-9 px-3.5 text-xs text-destructive border-destructive/30 hover:bg-destructive/10 hover:border-destructive/50 shrink-0"
            >
              <LogOut className="size-4 mr-1.5" />
              <span>{t('sessions.revokeAllOthers')}</span>
            </Button>
          ) : null}
        </CardHeader>

        <CardContent className="p-0">
          <div className="divide-y divide-border/40">
            {sessions.map((session) => {
              const relativeLastActive = formatRelativeTime(
                session.lastActiveAt,
                locale
              );
              const signedInDate = session.createdAt
                ? new Date(session.createdAt).toLocaleDateString(locale, {
                    dateStyle: 'medium',
                  })
                : null;

              return (
                <div
                  key={session.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/15 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="size-10 rounded-xl bg-muted/30 border border-border/40 flex items-center justify-center shrink-0 mt-0.5">
                      {getDeviceIcon(session.deviceType)}
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="font-semibold text-sm text-foreground truncate">
                          {session.displayName}
                        </span>

                        {session.isCurrent ? (
                          <Badge
                            variant="outline"
                            className="h-5 px-2 text-[10px] uppercase font-bold border-primary/40 text-primary bg-primary/10 tracking-wider"
                          >
                            {t('sessions.thisDevice')}
                          </Badge>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {session.ipAddress ? (
                          <span className="flex items-center gap-1 font-mono">
                            <MapPin className="size-3.5 text-muted-foreground/70" />
                            {session.ipAddress}
                          </span>
                        ) : null}

                        {relativeLastActive ? (
                          <span className="flex items-center gap-1">
                            <Clock className="size-3.5 text-muted-foreground/70" />
                            {t('sessions.lastActive', {
                              timeAgo: relativeLastActive,
                            })}
                          </span>
                        ) : null}

                        {signedInDate ? (
                          <span className="hidden md:inline-flex text-muted-foreground/60">
                            • {t('sessions.loggedInAt', { date: signedInDate })}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {!session.isCurrent ? (
                    <div className="flex items-center justify-end sm:justify-start shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSessionToRevoke(session)}
                        disabled={isPending}
                        className="h-8 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <LogOut className="size-3.5 mr-1.5" />
                        <span>{t('sessions.revoke')}</span>
                      </Button>
                    </div>
                  ) : null}
                </div>
              );
            })}

            {sessions.length === 0 ? (
              <EmptyState
                size="compact"
                icon={<Shield />}
                title={t('sessions.noSessionsFound')}
              />
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Confirmation Dialog: Revoke Single Session */}
      <Dialog
        open={Boolean(sessionToRevoke)}
        onOpenChange={(open) => !open && setSessionToRevoke(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader
            icon={<LogOut className="size-5 text-destructive shrink-0" />}
            title={t('sessions.revokeConfirmTitle')}
            onClose={() => setSessionToRevoke(null)}
          />

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {sessionToRevoke
                ? t('sessions.revokeConfirmMessage', {
                    device: sessionToRevoke.displayName,
                  })
                : ''}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSessionToRevoke(null)}
              disabled={isPending}
              className="h-9 px-4 text-xs"
            >
              {t('cancel')}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleRevokeSingle}
              disabled={isPending}
              className="h-9 px-4 text-xs"
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin mr-1.5" />
              ) : null}
              <span>{t('sessions.revoke')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog: Revoke All Other Sessions */}
      <Dialog
        open={showRevokeAllDialog}
        onOpenChange={setShowRevokeAllDialog}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader
            icon={<AlertCircle className="size-5 text-destructive shrink-0" />}
            title={t('sessions.revokeAllOthersConfirmTitle')}
            onClose={() => setShowRevokeAllDialog(false)}
          />

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('sessions.revokeAllOthersConfirmMessage')}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowRevokeAllDialog(false)}
              disabled={isPending}
              className="h-9 px-4 text-xs"
            >
              {t('cancel')}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleRevokeAllOthers}
              disabled={isPending}
              className="h-9 px-4 text-xs"
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin mr-1.5" />
              ) : null}
              <span>{t('sessions.revokeAllOthers')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
