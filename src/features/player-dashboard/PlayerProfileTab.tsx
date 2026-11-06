'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ImageUploadField } from '@/components/ui/image-upload-field';
import { Check, Loader2, Save } from '@/components/icons';
import type { PlayerProfile } from '@/domain/player/stats';
import { updatePlayerProfileAction } from '@/app/player/actions';
import { ClubAffiliationSection } from './ClubAffiliationSection';
import { OrganizerAccessSection } from './OrganizerAccessSection';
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
    <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-2xl border-x-0 sm:border-x border-y sm:border border-border/40 bg-card/10 p-6 sm:p-8">
      <div className="flex flex-col gap-1 pb-5 border-b border-border/40">
        <h3 className="text-base font-bold text-foreground">
          {t('settings.title')}
        </h3>
        <p className="text-xs text-muted-foreground">
          {t('settings.subtitle')}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6 pt-5">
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

        {/* Profile Picture Upload */}
        <div className="flex flex-col gap-1.5">
          <ImageUploadField
            id="avatar-upload"
            label={t('settings.avatarLabel')}
            helperText={t('settings.avatarDesc')}
            value={profile.avatarUrl}
            aspectRatio="square"
            cropShape="rounded-full"
            fileInputName="avatarFile"
            urlInputName="avatarUrl"
            removeInputName="removeAvatar"
            disabled={isSaving}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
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
              className="rounded-xl font-medium text-base sm:text-sm h-11"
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
              className="rounded-xl text-base sm:text-sm h-11"
              placeholder={t('settings.fullNamePlaceholder')}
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
              className="rounded-xl font-mono text-base sm:text-sm h-11"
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
              className="rounded-xl bg-muted/20 font-mono text-base sm:text-sm h-11 cursor-not-allowed"
            />
          </div>
        </div>

        {/* Club Affiliation */}
        <ClubAffiliationSection affiliation={profile.clubAffiliation} />

        {/* Organizer Console Opt-in Access */}
        <OrganizerAccessSection profile={profile} />

        <div className="pt-2 flex justify-start sm:justify-end">
          <Button
            type="submit"
            disabled={isSaving}
            className="w-full sm:w-auto min-w-[200px] h-11 rounded-xl font-bold gap-2 text-sm shadow-md shadow-primary/20 enabled:active:scale-[0.96]"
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
