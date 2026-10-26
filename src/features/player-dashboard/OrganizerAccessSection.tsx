'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Trophy,
  Shield,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowRight,
  Loader2,
  Building2,
  MapPin,
  Phone,
  Calendar,
  FileText,
  User,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { InlineNotice } from '@/components/InlineNotice';
import { useNotificationInbox } from '@/hooks/useNotificationInbox';
import { submitOrganizerApplicationAction } from '@/app/admin/actions';
import type { PlayerProfile, PlayerOrganizerApplication } from '@/domain/player/stats';

interface OrganizerAccessSectionProps {
  profile: PlayerProfile;
}

export function OrganizerAccessSection({ profile }: OrganizerAccessSectionProps) {
  const t = useTranslations('PlayerDashboard');
  const tCommon = useTranslations('Common');
  const router = useRouter();
  const { addNotification } = useNotificationInbox();

  const [modalOpen, setModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState(false);

  // Optimistic UI state
  const [optimisticStatus, setOptimisticStatus] = useState<string | null>(null);
  const [optimisticApp, setOptimisticApp] = useState<PlayerOrganizerApplication | null>(null);

  const role = profile.role || 'player';
  const organizerStatus = optimisticStatus || profile.organizerStatus || 'none';
  const activeApp = optimisticApp || profile.organizerApplication || null;

  const isAdmin = role === 'admin';
  const isApprovedOrganizer = isAdmin || (role === 'organizer' && organizerStatus === 'approved');
  const isPending = organizerStatus === 'pending';
  const isRejected = organizerStatus === 'rejected';

  // Resolved application fields for display
  const displayVenue = activeApp?.venueName || profile.venueName;
  const displayFullName = profile.fullName;
  const displayCity = activeApp?.city || profile.address;
  const displayPhone = activeApp?.phone || profile.phone;
  const displayNotes = activeApp?.notes || profile.venueDescription;
  const createdDateStr = activeApp?.createdAt
    ? new Date(activeApp.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const handleSubmitApplication = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);

    const formEl = e.currentTarget;
    const formData = new FormData(formEl);
    const fullName = (formData.get('fullName') as string)?.trim();
    const venueName = (formData.get('venueName') as string)?.trim();
    const city = (formData.get('city') as string)?.trim();
    const phone = (formData.get('phone') as string)?.trim();
    const notes = (formData.get('notes') as string)?.trim();

    try {
      const res = await submitOrganizerApplicationAction(formData);
      if (res?.error) {
        setErrorMsg(
          res.error === 'fullNameRequired'
            ? t('organizerSection.fullNameRequired')
            : res.error === 'venueNameRequired'
            ? t('organizerSection.venueNameRequired')
            : t('organizerSection.errorMessage')
        );
      } else {
        setOptimisticStatus('pending');
        setOptimisticApp({
          id: res.applicationId || 'new',
          venueName,
          city: city || null,
          phone: phone || null,
          notes: notes || null,
          status: 'pending',
          createdAt: new Date().toISOString(),
        });
        setSuccessMsg(true);

        addNotification({
          type: 'system',
          title: t('organizerSection.notifSubmittedTitle'),
          message: t('organizerSection.notifSubmittedDesc', { venue: venueName || fullName }),
          actionUrl: '/player?tab=settings',
          actionLabel: t('organizerSection.viewRequestBtn'),
        });

        setTimeout(() => {
          setModalOpen(false);
          setSuccessMsg(false);
          router.refresh();
        }, 800);
      }
    } catch {
      setErrorMsg(t('organizerSection.errorMessage'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 pt-6 border-t border-border/40">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="size-4 text-primary" />
          <Label className="text-xs font-semibold text-foreground">
            {t('organizerSection.title')}
          </Label>
        </div>

        {/* Status Badges */}
        {isAdmin && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/15 text-primary border border-primary/30 shrink-0">
            <Shield className="size-3 shrink-0" />
            <span>{t('organizerSection.statusAdminBadge')}</span>
          </span>
        )}

        {!isAdmin && isApprovedOrganizer && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
            <CheckCircle2 className="size-3 shrink-0" />
            <span>{t('organizerSection.statusApprovedBadge')}</span>
          </span>
        )}

        {!isAdmin && isPending && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30 shrink-0">
            <Clock className="size-3 shrink-0" />
            <span>{t('organizerSection.statusPendingBadge')}</span>
          </span>
        )}

        {!isAdmin && isRejected && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-destructive/10 text-destructive border border-destructive/30 shrink-0">
            <AlertCircle className="size-3 shrink-0" />
            <span>{t('organizerSection.statusRejectedBadge')}</span>
          </span>
        )}
      </div>

      <div className="rounded-xl border border-border/40 bg-card/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <p className="text-xs text-foreground font-medium">
            {isAdmin && t('organizerSection.statusAdmin')}
            {!isAdmin && isApprovedOrganizer && t('organizerSection.statusApproved')}
            {!isAdmin && isPending && t('organizerSection.statusPending')}
            {!isAdmin && isRejected && (
              <>
                {t('organizerSection.statusRejected')}
                {profile.organizerRejectionReason && (
                  <span className="block text-[11px] text-muted-foreground mt-0.5">
                    {profile.organizerRejectionReason}
                  </span>
                )}
              </>
            )}
            {!isAdmin && !isApprovedOrganizer && !isPending && !isRejected && t('organizerSection.statusNone')}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {t('organizerSection.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && (
            <>
              <Button asChild variant="outline" size="sm" className="h-8 rounded-xl border-border/60 text-xs gap-1.5">
                <Link href="/admin">
                  <Shield className="size-3.5" />
                  <span>{t('organizerSection.goToAdminBtn')}</span>
                </Link>
              </Button>
              <Button asChild size="sm" className="h-8 rounded-xl text-xs gap-1.5">
                <Link href="/dashboard">
                  <span>{t('organizerSection.goToConsoleBtn')}</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </>
          )}

          {!isAdmin && isApprovedOrganizer && (
            <Button asChild size="sm" className="h-8 rounded-xl text-xs gap-1.5 font-semibold">
              <Link href="/dashboard">
                <span>{t('organizerSection.goToConsoleBtn')}</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          )}

          {!isAdmin && isPending && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled
              className="h-8 rounded-xl border-border/40 bg-muted/20 text-muted-foreground text-xs font-semibold gap-1.5 cursor-not-allowed opacity-80"
            >
              <Clock className="size-3.5" />
              <span>{t('organizerSection.statusPendingBadge')}</span>
            </Button>
          )}

          {!isAdmin && !isApprovedOrganizer && !isPending && (
            <Button
              type="button"
              size="sm"
              onClick={() => setModalOpen(true)}
              className="h-8 rounded-xl text-xs font-semibold gap-1.5 shadow-xs"
            >
              <Building2 className="size-3.5" />
              <span>{isRejected ? t('organizerSection.reapplyBtn') : t('organizerSection.applyBtn')}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Detailed Pending Organizer Application Card */}
      {!isAdmin && isPending && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.04] p-5 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border/40">
            <div className="flex items-center gap-2.5">
              <div className="size-8 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                <Clock className="size-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <h4 className="text-xs font-bold text-foreground">
                  {t('organizerSection.pendingDetailsTitle')}
                </h4>
                {createdDateStr && (
                  <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                    <Calendar className="size-3 text-muted-foreground shrink-0" />
                    <span>{t('organizerSection.submittedAt', { date: createdDateStr })}</span>
                  </p>
                )}
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30 self-start sm:self-auto">
              <Clock className="size-3 shrink-0" />
              <span>{t('organizerSection.statusPendingBadge')}</span>
            </span>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('organizerSection.pendingNotice')}
          </p>

          {/* Grid of Submitted Data */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Applicant Name */}
            <div className="rounded-xl border border-border/40 bg-card/30 p-3 flex flex-col gap-1">
              <span className="text-[10px] uppercase font-semibold tracking-wider text-muted-foreground flex items-center gap-1">
                <User className="size-3 text-muted-foreground shrink-0" />
                <span>{t('organizerSection.fullNameLabelShort')}</span>
              </span>
              <span className="text-xs font-bold text-foreground truncate">
                {displayFullName || '—'}
              </span>
            </div>

            {/* Club */}
            <div className="rounded-xl border border-border/40 bg-card/30 p-3 flex flex-col gap-1">
              <span className="text-[10px] uppercase font-semibold tracking-wider text-muted-foreground flex items-center gap-1">
                <Building2 className="size-3 text-muted-foreground shrink-0" />
                <span>{t('organizerSection.clubLabelShort')}</span>
              </span>
              <span className="text-xs font-medium text-foreground truncate">
                {displayVenue || '—'}
              </span>
            </div>

            {/* City */}
            <div className="rounded-xl border border-border/40 bg-card/30 p-3 flex flex-col gap-1">
              <span className="text-[10px] uppercase font-semibold tracking-wider text-muted-foreground flex items-center gap-1">
                <MapPin className="size-3 text-muted-foreground shrink-0" />
                <span>{t('organizerSection.cityLabelShort')}</span>
              </span>
              <span className="text-xs font-medium text-foreground truncate">
                {displayCity || '—'}
              </span>
            </div>

            {/* Phone */}
            <div className="rounded-xl border border-border/40 bg-card/30 p-3 flex flex-col gap-1">
              <span className="text-[10px] uppercase font-semibold tracking-wider text-muted-foreground flex items-center gap-1">
                <Phone className="size-3 text-muted-foreground shrink-0" />
                <span>{t('organizerSection.phoneLabelShort')}</span>
              </span>
              <span className="text-xs font-medium font-mono text-foreground truncate">
                {displayPhone || '—'}
              </span>
            </div>
          </div>

          {/* Notes */}
          {displayNotes && (
            <div className="rounded-xl border border-border/40 bg-card/30 p-3 flex flex-col gap-1">
              <span className="text-[10px] uppercase font-semibold tracking-wider text-muted-foreground flex items-center gap-1">
                <FileText className="size-3 text-muted-foreground shrink-0" />
                <span>{t('organizerSection.notesLabelShort')}</span>
              </span>
              <p className="text-xs text-foreground/90 leading-relaxed break-words whitespace-pre-wrap">
                {displayNotes}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Organizer Application Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setModalOpen(false)}>
            <div className="flex items-center gap-2.5 min-w-0">
              <Building2 className="size-5 text-primary shrink-0" />
              <DialogTitle className="truncate">
                {t('organizerSection.modalTitle')}
              </DialogTitle>
            </div>
            <DialogDescription>
              {t('organizerSection.modalDesc')}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitApplication} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <DialogBody className="p-5 flex flex-col gap-4 overflow-y-auto overscroll-contain stylized-scrollbar">
              {errorMsg && <InlineNotice tone="error">{errorMsg}</InlineNotice>}
              {successMsg && (
                <InlineNotice tone="success">
                  {t('organizerSection.successMessage')}
                </InlineNotice>
              )}

              {/* Name & Surname */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="fullName" className="text-xs font-semibold text-foreground">
                  {t('organizerSection.fullNameLabel')} <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <User className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="fullName"
                    name="fullName"
                    required
                    defaultValue={profile.fullName || ''}
                    placeholder={t('organizerSection.fullNamePlaceholder')}
                    className="pl-10 h-10 text-xs rounded-xl bg-background/50 border-border/70"
                  />
                </div>
              </div>

              {/* Club / Venue (Optional) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="venueName" className="text-xs font-semibold text-foreground">
                    {t('organizerSection.clubLabel')}
                  </Label>
                  <span className="text-[11px] text-muted-foreground font-normal">
                    {t('organizerSection.optionalLabel')}
                  </span>
                </div>
                <div className="relative">
                  <Building2 className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="venueName"
                    name="venueName"
                    defaultValue={profile.venueName || ''}
                    placeholder={t('organizerSection.clubPlaceholder')}
                    className="pl-10 h-10 text-xs rounded-xl bg-background/50 border-border/70"
                  />
                </div>
              </div>

              {/* City / Address */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="city" className="text-xs font-semibold text-foreground">
                  {t('organizerSection.cityLabel')}
                </Label>
                <div className="relative">
                  <MapPin className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="city"
                    name="city"
                    defaultValue={profile.address || ''}
                    placeholder={t('organizerSection.cityPlaceholder')}
                    className="pl-10 h-10 text-xs rounded-xl bg-background/50 border-border/70"
                  />
                </div>
              </div>

              {/* Contact Phone */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="phone" className="text-xs font-semibold text-foreground">
                  {t('organizerSection.phoneLabel')}
                </Label>
                <div className="relative">
                  <Phone className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    defaultValue={profile.phone || ''}
                    placeholder={t('organizerSection.phonePlaceholder')}
                    className="pl-10 h-10 text-xs font-mono rounded-xl bg-background/50 border-border/70"
                  />
                </div>
              </div>

              {/* Additional Notes */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="notes" className="text-xs font-semibold text-foreground">
                  {t('organizerSection.notesLabel')}
                </Label>
                <Textarea
                  id="notes"
                  name="notes"
                  rows={3}
                  defaultValue={profile.venueDescription || ''}
                  placeholder={t('organizerSection.notesPlaceholder')}
                  className="text-xs resize-none rounded-xl bg-background/50 border-border/70 p-3 leading-relaxed"
                />
              </div>
            </DialogBody>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setModalOpen(false)}
                disabled={isSubmitting}
                className="h-9 px-4 text-xs rounded-xl border-border/60"
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting || successMsg}
                className="h-9 px-4 text-xs rounded-xl gap-1.5 font-bold shadow-xs"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>{t('organizerSection.submitting')}</span>
                  </>
                ) : (
                  <span>{t('organizerSection.submitBtn')}</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
