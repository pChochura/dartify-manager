'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Building2, Loader2, Phone, Settings2, User, CheckCircle2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { updateVenueSettingsAction } from '@/app/dashboard/actions';

interface VenueSettingsDialogProps {
  initialVenueName?: string | null;
  initialFullName?: string | null;
  initialPhone?: string | null;
  trigger?: React.ReactNode;
}

export function VenueSettingsDialog({
  initialVenueName = '',
  initialFullName = '',
  initialPhone = '',
  trigger,
}: VenueSettingsDialogProps) {
  const t = useTranslations('Dashboard');
  const tCommon = useTranslations('Common');

  const [open, setOpen] = useState(false);
  const resolveCleanFullName = (full?: string | null, venue?: string | null) => {
    if (full && venue && full.trim() === venue.trim()) {
      return '';
    }
    return full ?? '';
  };

  const [venueName, setVenueName] = useState(initialVenueName ?? '');
  const [fullName, setFullName] = useState(() => resolveCleanFullName(initialFullName, initialVenueName));
  const [phone, setPhone] = useState(initialPhone ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleOpen = (nextOpen: boolean) => {
    if (nextOpen) {
      setVenueName(initialVenueName ?? '');
      setFullName(resolveCleanFullName(initialFullName, initialVenueName));
      setPhone(initialPhone ?? '');
      setError(null);
      setSuccess(false);
    }
    setOpen(nextOpen);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);

    const formData = new FormData();
    formData.append('venueName', venueName);
    formData.append('fullName', fullName);
    formData.append('phone', phone);

    try {
      const res = await updateVenueSettingsAction(formData);
      if (res?.error) {
        setError(res.error);
        setSaving(false);
      } else {
        setSuccess(true);
        setSaving(false);
        setTimeout(() => {
          setOpen(false);
        }, 800);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update venue settings.');
      setSaving(false);
    }
  };

  return (
    <>
      {trigger ? (
        <span onClick={() => handleOpen(true)} className="inline-flex cursor-pointer">
          {trigger}
        </span>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handleOpen(true)}
          className="h-9 rounded-xl border-border/60 hover:bg-muted/30 text-xs font-semibold gap-1.5 shadow-xs"
        >
          <Settings2 className="size-3.5 text-muted-foreground" />
          <span>{t('venueSettings')}</span>
        </Button>
      )}

      <Dialog open={open} onOpenChange={handleOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setOpen(false)}>
            <div className="flex items-center gap-2.5 min-w-0">
              <Building2 className="size-5 text-muted-foreground shrink-0" />
              <DialogTitle>
                {t('venueSettings')}
              </DialogTitle>
            </div>
            <DialogDescription>
              {t('venueSettingsDesc')}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
            <DialogBody>
              {error && <InlineNotice tone="error">{error}</InlineNotice>}
              {success && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{t('venueSettingsSuccess')}</span>
                </div>
              )}

              {/* Venue / Club Name */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="venue-name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('venueName')}
                </Label>
                <div className="relative">
                  <Building2 className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="venue-name"
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    placeholder={t('venueNamePlaceholder')}
                    className="pl-10 h-10 rounded-xl bg-background/50 border-border/70"
                  />
                </div>
              </div>

              {/* Manager Name */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="venue-manager" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('managerName')}
                </Label>
                <div className="relative">
                  <User className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="venue-manager"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t('managerNamePlaceholder')}
                    className="pl-10 h-10 rounded-xl bg-background/50 border-border/70"
                  />
                </div>
              </div>

              {/* Contact Phone */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="venue-phone" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('venuePhone')}
                </Label>
                <div className="relative">
                  <Phone className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="venue-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t('venuePhonePlaceholder')}
                    className="pl-10 h-10 rounded-xl bg-background/50 border-border/70"
                  />
                </div>
              </div>
            </DialogBody>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => setOpen(false)}
                className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
              >
                {saving ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>{t('savingSettings')}</span>
                  </>
                ) : (
                  <span>{t('saveVenueSettings')}</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
