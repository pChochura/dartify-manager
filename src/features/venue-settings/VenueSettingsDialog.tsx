'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Building2, Loader2, Phone, Settings2, User, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { InlineNotice } from '@/components/InlineNotice';
import { updateVenueSettingsAction } from '@/app/dashboard/actions';

interface VenueSettingsDialogProps {
  initialClub?: string | null;
  initialFullName?: string | null;
  initialPhone?: string | null;
  trigger?: React.ReactNode;
}

export function VenueSettingsDialog({
  initialClub = '',
  initialFullName = '',
  initialPhone = '',
  trigger,
}: VenueSettingsDialogProps) {
  const t = useTranslations('Dashboard');
  const tCommon = useTranslations('Common');

  const [open, setOpen] = useState(false);
  const [club, setClub] = useState(initialClub ?? '');
  const [fullName, setFullName] = useState(initialFullName ?? '');
  const [phone, setPhone] = useState(initialPhone ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleOpen = (nextOpen: boolean) => {
    if (nextOpen) {
      setClub(initialClub ?? '');
      setFullName(initialFullName ?? '');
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
    formData.append('club', club);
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
        <DialogContent
          className="max-w-md w-full p-6 sm:p-7 rounded-2xl bg-card border-border/60 shadow-xl overflow-hidden"
          showCloseButton={!saving}
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="size-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <Building2 className="size-5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                {t('venueSettings')}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {t('venueSettingsDesc')}
              </DialogDescription>
            </div>
          </div>

          {error && <InlineNotice tone="error">{error}</InlineNotice>}
          {success && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
              <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{t('venueSettingsSuccess')}</span>
            </div>
          )}

          <form onSubmit={handleSave} className="flex flex-col gap-4 mt-2">
            {/* Venue / Club Name */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="venue-club" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('venueName')}
              </Label>
              <div className="relative">
                <Building2 className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="venue-club"
                  value={club}
                  onChange={(e) => setClub(e.target.value)}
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

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40 mt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={saving}
                onClick={() => setOpen(false)}
                className="h-9 rounded-xl text-xs font-semibold"
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="h-9 rounded-xl font-bold text-xs gap-1.5 shadow-xs"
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
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
