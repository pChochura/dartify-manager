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
  ArrowLeft,
  AlertCircle,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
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
  isOwner?: boolean;
}

export function ClubPublicClient({
  club,
  members,
  currentUserId,
  userActiveMembership,
  isOwner = false,
}: ClubPublicClientProps) {
  const t = useTranslations('Clubs');
  const [loading, setLoading] = useState(false);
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

  const handleLeave = async () => {
    if (!confirm(t('membership.leaveClub') + '?')) return;
    setLoading(true);
    setError(null);
    try {
      const res = await leaveClubAction(club.id, club.slug);
      if (res?.error) {
        setError(res.error);
      }
    } catch {
      setError('unexpectedError');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 w-full max-w-5xl mx-auto">
      {/* Back button */}
      <div>
        <Link
          href="/clubs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" />
          <span>{t('backToClubs')}</span>
        </Link>
      </div>

      {/* Hero Header Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-card border border-border/40 shadow-xs flex flex-col gap-6">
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
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground truncate">
                  {club.name}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 border ${
                    club.requiresApproval
                      ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                      : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  }`}
                >
                  {club.requiresApproval ? (
                    <Shield className="size-3.5" />
                  ) : (
                    <CheckCircle2 className="size-3.5" />
                  )}
                  <span>{club.requiresApproval ? t('status.pending') : t('status.approved')}</span>
                </span>
              </div>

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
            {isOwner && (
              <Button asChild variant="outline" className="h-9 rounded-xl font-bold gap-1.5">
                <Link href={`/dashboard/clubs/${club.id}`}>
                  <Settings className="size-4" />
                  <span>{t('manageClub')}</span>
                </Link>
              </Button>
            )}

            {!currentUserId ? (
              <Button asChild className="h-9 rounded-xl font-bold gap-1.5 shadow-xs">
                <Link href={`/auth/login?next=/clubs/${club.slug}`}>
                  <span>{t('membership.loginToJoin')}</span>
                </Link>
              </Button>
            ) : isCurrentClubActive ? (
              userActiveMembership.status === 'approved' ? (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 text-xs font-semibold">
                    <CheckCircle2 className="size-4" />
                    <span>{t('membership.alreadyMember')}</span>
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleLeave}
                    disabled={loading}
                    className="h-8 rounded-xl text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <LogOut className="size-3.5 mr-1" />
                    <span>{t('membership.leaveClub')}</span>
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-semibold">
                    <Clock className="size-4" />
                    <span>{t('membership.requestPending')}</span>
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleLeave}
                    disabled={loading}
                    className="h-8 rounded-xl text-xs text-muted-foreground hover:text-foreground"
                  >
                    <span>{t('membership.cancelRequest')}</span>
                  </Button>
                </div>
              )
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
                className="h-9 rounded-xl font-bold gap-1.5 shadow-xs"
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

        <ClubMembersList members={members} />
      </div>
    </div>
  );
}
