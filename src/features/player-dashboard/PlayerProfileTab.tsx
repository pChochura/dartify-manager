'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Check, Loader2, Save } from 'lucide-react';
import type { PlayerProfile } from '@/domain/player/stats';
import { updatePlayerProfileAction } from '@/app/player/actions';
import { useTranslations } from 'next-intl';

interface Props {
  profile: PlayerProfile;
}

export function PlayerProfileTab({ profile }: Props) {
  const t = useTranslations('PlayerDashboard');
  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccess(false);
    setErrorMessage(null);

    const formData = new FormData(e.currentTarget);

    try {
      const res = await updatePlayerProfileAction(formData);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-6 sm:p-7 shadow-sm">
      <div className="flex flex-col gap-1 pb-5 border-b border-border/40">
        <h3 className="text-base font-bold text-foreground">
          {t('settings.title')}
        </h3>
        <p className="text-xs text-muted-foreground">
          {t('settings.subtitle')}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-5">
        {errorMessage && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            {errorMessage}
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-400 font-semibold">
            <Check className="size-4 shrink-0" />
            <span>{t('settings.savedSuccess')}</span>
          </div>
        )}

        {/* Nickname field */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="nickname" className="text-xs font-semibold text-foreground">
            {t('settings.nicknameLabel')} <span className="text-primary">*</span>
          </Label>
          <Input
            id="nickname"
            name="nickname"
            defaultValue={profile.nickname || ''}
            required
            className="rounded-xl font-medium text-base sm:text-sm"
            placeholder={t('settings.nicknamePlaceholder')}
          />
          <p className="text-[11px] text-muted-foreground">
            {t('settings.nicknameDesc')}
          </p>
        </div>

        {/* Full Name field */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fullName" className="text-xs font-semibold text-foreground">
            {t('settings.fullNameLabel')}
          </Label>
          <Input
            id="fullName"
            name="fullName"
            defaultValue={profile.fullName || ''}
            className="rounded-xl text-base sm:text-sm"
            placeholder={t('settings.fullNamePlaceholder')}
          />
        </div>

        {/* Club field */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="club" className="text-xs font-semibold text-foreground">
            {t('settings.clubLabel')}
          </Label>
          <Input
            id="club"
            name="club"
            defaultValue={profile.club || ''}
            className="rounded-xl text-base sm:text-sm"
            placeholder={t('settings.clubPlaceholder')}
          />
        </div>

        {/* Phone field */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="phone" className="text-xs font-semibold text-foreground">
            {t('settings.phoneLabel')}
          </Label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            defaultValue={profile.phone || ''}
            className="rounded-xl font-mono text-base sm:text-sm"
            placeholder={t('settings.phonePlaceholder')}
          />
        </div>

        {/* Email read-only */}
        <div className="flex flex-col gap-1.5 opacity-70">
          <Label htmlFor="email" className="text-xs font-semibold text-muted-foreground">
            {t('settings.emailLabel')}
          </Label>
          <Input
            id="email"
            value={profile.email}
            disabled
            className="rounded-xl bg-muted/20 font-mono text-base sm:text-sm cursor-not-allowed"
          />
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            disabled={isSaving}
            className="w-full sm:w-auto rounded-xl px-6 font-bold gap-2 text-xs enabled:active:scale-[0.96]"
          >
            {isSaving ? (
              <Loader2 className="size-4 motion-safe:animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            <span>{t('settings.saveBtn')}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
