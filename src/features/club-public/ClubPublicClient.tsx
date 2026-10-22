'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  MapPin,
  Globe,
  Shield,
  CheckCircle2,
  Clock,
  LogOut,
  Settings,
  AlertCircle,
  Loader2,
  X,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/StatusBadge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { ClubMembersList } from './ClubMembersList';
import type { Club, ClubMemberView, ClubMembership } from '@/domain/club/types';
import { isKnownClubError } from '@/domain/club/validation';
import {
  requestClubMembershipAction,
  leaveClubAction,
} from '@/app/clubs/actions';
import { useTranslations } from 'next-intl';

interface ClubPublicClientProps {
  club: Club;
  members: ClubMemberView[];
  currentUserId?: string | null;
  userActiveMembership?: (ClubMembership & { club: Club }) | null;
  pendingCurrentUserMember?: ClubMemberView | null;
  isOwner?: boolean;
}

export function ClubPublicClient({
  club,
  members,
  currentUserId,
  userActiveMembership,
  pendingCurrentUserMember,
  isOwner = false,
}: ClubPublicClientProps) {
  const t = useTranslations('Clubs');
  const tCommon = useTranslations('Common');
  const [loading, setLoading] = useState(false);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initial = club.name.charAt(0).toUpperCase();

  const isCurrentClubActive = userActiveMembership?.clubId === club.id;
  const isMemberOfAnotherClub =
    Boolean(userActiveMembership) && userActiveMembership?.clubId !== club.id;

  const handleRequestMembership = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await requestClubMembershipAction(club.id, club.slug);
      if (res?.error) {
        setError(res.error);
      }
    } catch {
      setError('unexpectedError');
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveOrCancel = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await leaveClubAction(club.id, club.slug);
      if (res?.error) {
        setError(res.error);
      } else {
        setShowLeaveDialog(false);
        setShowCancelDialog(false);
      }
    } catch {
      setError('unexpectedError');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 w-full">
      {/* Hero Header Card */}
      <div className="rounded-2xl sm:rounded-3xl border border-border/40 bg-card/20 p-5 sm:p-6 shadow-xs flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            {club.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={club.logoUrl}
                alt={club.name}
                className="size-16 sm:size-20 rounded-2xl object-cover bg-muted/20 border border-border/40 shrink-0"
              />
            ) : (
              <div className="size-16 sm:size-20 rounded-2xl bg-muted/30 border border-border/40 flex items-center justify-center font-extrabold text-2xl text-foreground shrink-0">
                {initial}
              </div>
            )}

            <div className="flex flex-col gap-1.5 min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground truncate">
                {club.name}
              </h1>

              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-muted-foreground">
                {club.city && (
                  <div className="flex items-center gap-1">
                    <MapPin className="size-3.5 shrink-0 text-muted-foreground/70" />
                    <span>{club.city}</span>
                    {club.address && <span>• {club.address}</span>}
                  </div>
                )}
                {club.website && (
                  <a
                    href={club.website}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-primary hover:underline"
                  >
                    <Globe className="size-3.5 shrink-0" />
                    <span>{new URL(club.website).hostname}</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 shrink-0">
            {isOwner ? (
              <Button asChild variant="outline" className="h-9 px-4 rounded-xl font-semibold border-border/60 hover:bg-muted/30 gap-1.5 shadow-xs">
                <Link href={`/dashboard/clubs/${club.id}`}>
                  <Settings className="size-4 text-primary" />
                  <span>{t('manageClub')}</span>
                </Link>
              </Button>
            ) : !currentUserId ? (
              <Button asChild className="h-9 px-4 rounded-xl font-semibold gap-1.5 shadow-xs">
                <Link href={`/auth/login?next=/clubs/${club.slug}`}>
                  <span>{t('membership.loginToJoin')}</span>
                </Link>
              </Button>
            ) : isCurrentClubActive ? (
              userActiveMembership?.status === 'approved' ? (
                <div className="flex items-center gap-2">
                  <StatusBadge tone="positive" className="h-9 px-3.5 gap-1.5">
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span className="whitespace-nowrap">{t('status.approved')}</span>
                  </StatusBadge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowLeaveDialog(true)}
                    disabled={loading}
                    className="h-9 px-3 rounded-xl text-xs font-semibold text-muted-foreground hover:text-destructive hover:border-destructive/40 hover:bg-destructive/10 gap-1.5"
                  >
                    <LogOut className="size-3.5 shrink-0" />
                    <span>{t('membership.leaveClub')}</span>
                  </Button>
                </div>
              ) : userActiveMembership?.status === 'pending' ? (
                <div className="flex items-center gap-2">
                  <StatusBadge tone="attention" className="h-9 px-3.5 gap-1.5">
                    <Clock className="size-4 shrink-0" />
                    <span className="whitespace-nowrap">{t('status.pendingBadge')}</span>
                  </StatusBadge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCancelDialog(true)}
                    disabled={loading}
                    className="h-9 px-3 rounded-xl text-xs font-semibold text-muted-foreground hover:text-destructive hover:border-destructive/40 hover:bg-destructive/10 gap-1.5"
                  >
                    <X className="size-3.5 shrink-0" />
                    <span>{t('membership.cancelRequest')}</span>
                  </Button>
                </div>
              ) : null
            ) : isMemberOfAnotherClub && userActiveMembership ? (
              <div className="text-right">
                <span className="text-xs text-muted-foreground block">
                  {t('membership.switchClubNotice')}
                </span>
                <span className="text-xs font-semibold text-foreground">
                  ({userActiveMembership.club.name})
                </span>
              </div>
            ) : (
              <Button
                onClick={handleRequestMembership}
                disabled={loading}
                className="h-9 px-4 rounded-xl font-semibold gap-1.5 shadow-xs"
              >
                {club.requiresApproval ? (
                  <Shield className="size-4" />
                ) : (
                  <CheckCircle2 className="size-4" />
                )}
                <span>
                  {loading
                    ? t('membership.joining')
                    : club.requiresApproval
                    ? t('membership.requestToJoin')
                    : t('membership.joinClub')}
                </span>
              </Button>
            )}
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs font-medium">
            <AlertCircle className="size-4 shrink-0" />
            <span>{isKnownClubError(error) ? t(`errors.${error}`) : error}</span>
          </div>
        )}

        {/* Club description */}
        {club.description && (
          <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line border-t border-border/40 pt-4">
            {club.description}
          </p>
        )}

        {/* Verification Policy Notice */}
        <div className="flex items-center gap-2.5 p-3 rounded-xl bg-muted/20 border border-border/40 text-xs text-muted-foreground">
          {club.requiresApproval ? (
            <Shield className="size-4 text-amber-500 shrink-0" />
          ) : (
            <CheckCircle2 className="size-4 text-emerald-500 shrink-0" />
          )}
          <span>
            {club.requiresApproval
              ? t('approvalRequiredNotice')
              : t('openApprovalNotice')}
          </span>
        </div>
      </div>

      {/* Public Members Section */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-foreground">{t('tabs.members')}</h2>
            <span className="px-2 py-0.5 rounded-full bg-muted/30 border border-border/40 text-xs font-mono font-semibold text-muted-foreground">
              {members.length}
            </span>
          </div>
        </div>

        <ClubMembersList
          members={members}
          pendingMember={pendingCurrentUserMember}
          onCancelRequest={() => setShowCancelDialog(true)}
          isCancelling={loading}
        />
      </div>

      {/* Leave Club Dialog */}
      <Dialog open={showLeaveDialog} onOpenChange={setShowLeaveDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setShowLeaveDialog(false)}>
            <DialogTitle className="flex items-center gap-2.5 text-destructive">
              <LogOut className="size-5 text-destructive shrink-0" />
              <span>{t('membership.leaveClubConfirmTitle')}</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('membership.leaveClubConfirmDesc', { name: club.name })}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => setShowLeaveDialog(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={loading}
              onClick={handleLeaveOrCancel}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('membership.leaving')}</span>
                </>
              ) : (
                <>
                  <LogOut className="size-4" />
                  <span>{t('membership.leaveClubConfirmAction')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Request Dialog */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setShowCancelDialog(false)}>
            <DialogTitle className="flex items-center gap-2.5 text-destructive">
              <X className="size-5 text-destructive shrink-0" />
              <span>{t('membership.cancelRequestConfirmTitle')}</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('membership.cancelRequestConfirmDesc', { name: club.name })}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => setShowCancelDialog(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={loading}
              onClick={handleLeaveOrCancel}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('membership.leaving')}</span>
                </>
              ) : (
                <>
                  <X className="size-4" />
                  <span>{t('membership.cancelRequestConfirmAction')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
