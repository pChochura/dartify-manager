'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  User,
  Phone,
  Mail,
  Loader2,
  Save,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ImageUploadField } from '@/components/ui/image-upload-field';
import { InlineNotice } from '@/components/InlineNotice';
import type { NakkaProfileSnapshot, PlayerProfile } from '@/domain/player/stats';
import { updatePlayerProfileAction } from '@/app/player/actions';
import { ClubAffiliationSection } from './ClubAffiliationSection';
import { OrganizerAccessSection } from './OrganizerAccessSection';
import { NakkaProfileSection } from './NakkaProfileSection';

interface Props {
  profile: PlayerProfile;
  onNakkaConnectionChange?: (
    nakkaPlayerId: string | null,
    nakkaStats: NakkaProfileSnapshot | null
  ) => void;
}

export function PlayerProfileTab({ profile, onNakkaConnectionChange }: Props) {
  const t = useTranslations('PlayerDashboard');
  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [nickname, setNickname] = useState(profile.nickname || '');
  const [fullName, setFullName] = useState(profile.fullName || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccess(false);
    setErrorMessage(null);

    const formData = new FormData();
    formData.append('nickname', nickname);
    formData.append('fullName', fullName);
    formData.append('phone', phone);
    if (avatarFile) {
      formData.append('avatarFile', avatarFile);
    }
    if (removeAvatar) {
      formData.append('removeAvatar', 'true');
    } else if (avatarUrl) {
      formData.append('avatarUrl', avatarUrl);
    }

    try {
      const res = await updatePlayerProfileAction(formData);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3500);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4 min-w-0 sm:h-9">
        <div className="flex items-center gap-2 shrink-0">
          <User className="size-5 text-muted-foreground" />
          <h2 className="text-lg font-bold text-foreground">
            {t('settings.title')}
          </h2>
        </div>
      </div>

      {errorMessage && <InlineNotice tone="error">{errorMessage}</InlineNotice>}

      {success && (
        <InlineNotice tone="success">
          {t('settings.savedSuccess')}
        </InlineNotice>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {/* Card 1: Personal Profile & Identity */}
        <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <User className="size-5 text-primary shrink-0" />
              <div className="flex flex-col gap-0.5 min-w-0">
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                  {t('settings.identityTitle')}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t('settings.identityDesc')}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex flex-col gap-5">
            {/* Avatar Picture */}
            <div className="flex flex-col gap-1.5">
              <ImageUploadField
                id="avatar-upload"
                label={t('settings.avatarLabel')}
                helperText={t('settings.avatarDesc')}
                value={profile.avatarUrl}
                aspectRatio="square"
                cropShape="rounded-full"
                disabled={isSaving}
                onChange={(file, preview) => {
                  setAvatarFile(file);
                  setAvatarUrl(preview ?? '');
                  setRemoveAvatar(preview === null);
                }}
                onRemove={() => {
                  setAvatarFile(null);
                  setAvatarUrl('');
                  setRemoveAvatar(true);
                }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Nickname */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="nickname" className="text-xs font-semibold text-foreground">
                  {t('settings.nicknameLabel')} <span className="text-primary">*</span>
                </Label>
                <div className="relative">
                  <User className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="nickname"
                    name="nickname"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    required
                    placeholder={t('settings.nicknamePlaceholder')}
                    className="pl-10 h-11 rounded-xl bg-background/35 border-border/70 text-sm font-medium"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t('settings.nicknameDesc')}
                </p>
              </div>

              {/* Full Name */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="fullName" className="text-xs font-semibold text-foreground">
                  {t('settings.fullNameLabel')}
                </Label>
                <div className="relative">
                  <User className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="fullName"
                    name="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t('settings.fullNamePlaceholder')}
                    className="pl-10 h-11 rounded-xl bg-background/35 border-border/70 text-sm"
                  />
                </div>
              </div>

              {/* Phone */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="phone" className="text-xs font-semibold text-foreground">
                  {t('settings.phoneLabel')}
                </Label>
                <div className="relative">
                  <Phone className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t('settings.phonePlaceholder')}
                    className="pl-10 h-11 rounded-xl bg-background/35 border-border/70 font-mono text-sm"
                  />
                </div>
              </div>

              {/* Email (Read-only) */}
              <div className="flex flex-col gap-1.5 opacity-80">
                <Label htmlFor="email" className="text-xs font-semibold text-muted-foreground">
                  {t('settings.emailLabel')}
                </Label>
                <div className="relative">
                  <Mail className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="email"
                    value={profile.email || ''}
                    disabled
                    className="pl-10 h-11 rounded-xl bg-muted/20 border-border/40 font-mono text-sm text-muted-foreground cursor-not-allowed"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Club Affiliation */}
        <ClubAffiliationSection affiliation={profile.clubAffiliation} />

        {/* Card 3: Organizer Console Access */}
        <OrganizerAccessSection profile={profile} />

        {/* Card 4: Nakka (n01) Cloud Integration */}
        <NakkaProfileSection
          initialNakkaPlayerId={profile.nakkaPlayerId}
          initialNakkaStats={profile.nakkaStats}
          currentNickname={nickname}
          fullName={fullName || profile.fullName}
          onNicknameUpdated={(newNick) => setNickname(newNick)}
          onNakkaConnectionChange={onNakkaConnectionChange}
        />

        {/* Bottom Save Action Button */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="submit"
            disabled={isSaving}
            size="lg"
            className="w-full sm:w-auto rounded-xl px-8 font-bold shadow-xs gap-2 enabled:active:scale-[0.97] cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>{t('settings.savingSettings')}</span>
              </>
            ) : (
              <>
                <Save className="size-4" />
                <span>{t('settings.saveBtn')}</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
