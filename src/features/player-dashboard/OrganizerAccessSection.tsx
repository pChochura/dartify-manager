'use client';

import { useState } from 'react';
import Link from 'next/link';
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
import { submitOrganizerApplicationAction } from '@/app/admin/actions';
import type { PlayerProfile } from '@/domain/player/stats';

interface OrganizerAccessSectionProps {
  profile: PlayerProfile;
}

export function OrganizerAccessSection({ profile }: OrganizerAccessSectionProps) {
  const t = useTranslations('PlayerDashboard');
  const tCommon = useTranslations('Common');
  const [modalOpen, setModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState(false);

  const role = profile.role || 'player';
  const organizerStatus = profile.organizerStatus || 'none';
  const isAdmin = role === 'admin';
  const isApprovedOrganizer = isAdmin || (role === 'organizer' && organizerStatus === 'approved');
  const isPending = organizerStatus === 'pending';
  const isRejected = organizerStatus === 'rejected';

  const handleSubmitApplication = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);

    const formData = new FormData(e.currentTarget);

    try {
      const res = await submitOrganizerApplicationAction(formData);
      if (res?.error) {
        setErrorMsg(
          res.error === 'venueNameRequired'
            ? t('organizerSection.venueNameRequired')
            : t('organizerSection.errorMessage')
        );
      } else {
        setSuccessMsg(true);
        setTimeout(() => {
          setModalOpen(false);
          setSuccessMsg(false);
        }, 1200);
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

              {/* Venue / Club Name */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="venueName" className="text-xs font-semibold text-foreground">
                  {t('organizerSection.venueNameLabel')} <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <Building2 className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="venueName"
                    name="venueName"
                    required
                    defaultValue={profile.venueName || ''}
                    placeholder={t('organizerSection.venueNamePlaceholder')}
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
