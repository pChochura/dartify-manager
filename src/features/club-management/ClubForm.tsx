'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Globe,
  MapPin,
  Shield,
  CheckCircle2,
  AlertCircle,
  ImageIcon,
} from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import type { Club } from '@/domain/club/types';
import { isKnownClubError } from '@/domain/club/validation';
import { createClubAction, updateClubAction } from '@/app/clubs/actions';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

interface ClubFormProps {
  initialData?: Club;
}

export function ClubForm({ initialData }: ClubFormProps) {
  const t = useTranslations('Clubs');
  const tCommon = useTranslations('Common');
  const router = useRouter();

  const isEdit = Boolean(initialData);

  const [name, setName] = useState(initialData?.name ?? '');
  const [slug, setSlug] = useState(initialData?.slug ?? '');
  const [description, setDescription] = useState(initialData?.description ?? '');
  const [city, setCity] = useState(initialData?.city ?? '');
  const [address, setAddress] = useState(initialData?.address ?? '');
  const [website, setWebsite] = useState(initialData?.website ?? '');
  const [logoUrl, setLogoUrl] = useState(initialData?.logoUrl ?? '');
  const [requiresApproval, setRequiresApproval] = useState(
    initialData?.requiresApproval ?? true
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);

    const formData = new FormData();
    formData.append('name', name);
    if (slug) formData.append('slug', slug);
    if (description) formData.append('description', description);
    if (city) formData.append('city', city);
    if (address) formData.append('address', address);
    if (website) formData.append('website', website);
    if (logoUrl) formData.append('logoUrl', logoUrl);
    formData.append('requiresApproval', String(requiresApproval));

    try {
      const res = isEdit && initialData
        ? await updateClubAction(initialData.id, formData)
        : await createClubAction(formData);

      if (res?.error) {
        setError(res.error);
        setSaving(false);
      } else {
        setSuccess(true);
        setSaving(false);
        const targetSlug = res.clubSlug || initialData?.slug;
        const targetId = res.clubId || initialData?.id;
        setTimeout(() => {
          if (targetId) {
            router.push(`/dashboard/clubs/${targetId}`);
          } else if (targetSlug) {
            router.push(`/clubs/${targetSlug}`);
          } else {
            router.push('/dashboard/clubs');
          }
        }, 600);
      }
    } catch {
      setError('unexpectedError');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6 w-full">
      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs font-semibold">
          <AlertCircle className="size-4 shrink-0" />
          <span>{isKnownClubError(error) ? t(`errors.${error}`) : error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            {isEdit ? t('form.updateSuccess') : t('form.createSuccess')}
          </span>
        </div>
      )}

      <div className="p-6 rounded-3xl bg-card border border-border/40 shadow-xs flex flex-col gap-5">
        {/* Name */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="club-name" className="text-xs font-semibold text-foreground">
            {t('form.nameLabel')} <span className="text-destructive">*</span>
          </Label>
          <div className="relative">
            <Building2 className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="club-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('form.namePlaceholder')}
              required
              className="pl-10 h-10 rounded-xl bg-background/50 border-border/70 text-sm"
            />
          </div>
        </div>

        {/* Slug */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="club-slug" className="text-xs font-semibold text-foreground">
            {t('form.slugLabel')}
          </Label>
          <Input
            id="club-slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
            placeholder={t('form.slugPlaceholder')}
            className="h-10 rounded-xl bg-background/50 border-border/70 text-sm font-mono"
          />
          <span className="text-[11px] text-muted-foreground">
            {t('form.slugHelper', { slug: slug || 'my-club' })}
          </span>
        </div>

        {/* City and Address */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="club-city" className="text-xs font-semibold text-foreground">
              {t('form.cityLabel')}
            </Label>
            <div className="relative">
              <MapPin className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="club-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={t('form.cityPlaceholder')}
                className="pl-10 h-10 rounded-xl bg-background/50 border-border/70 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="club-address" className="text-xs font-semibold text-foreground">
              {t('form.addressLabel')}
            </Label>
            <Input
              id="club-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t('form.addressPlaceholder')}
              className="h-10 rounded-xl bg-background/50 border-border/70 text-sm"
            />
          </div>
        </div>

        {/* Website & Logo URL */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="club-website" className="text-xs font-semibold text-foreground">
              {t('form.websiteLabel')}
            </Label>
            <div className="relative">
              <Globe className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="club-website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder={t('form.websitePlaceholder')}
                className="pl-10 h-10 rounded-xl bg-background/50 border-border/70 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="club-logo" className="text-xs font-semibold text-foreground">
              {t('form.logoUrlLabel')}
            </Label>
            <div className="relative">
              <ImageIcon className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="club-logo"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder={t('form.logoUrlPlaceholder')}
                className="pl-10 h-10 rounded-xl bg-background/50 border-border/70 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Description */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="club-description" className="text-xs font-semibold text-foreground">
            {t('form.descriptionLabel')}
          </Label>
          <div className="relative">
            <textarea
              id="club-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder={t('form.descriptionPlaceholder')}
              className="w-full rounded-xl bg-background/50 border border-border/70 p-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* Requires Approval Toggle Card */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setRequiresApproval(!requiresApproval)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setRequiresApproval(!requiresApproval);
            }
          }}
          className="flex items-center justify-between p-3.5 sm:p-4 rounded-xl border border-border/40 bg-card/50 hover:bg-muted/20 hover:border-border/60 transition-colors cursor-pointer select-none"
        >
          <div className="flex items-center gap-3 min-w-0 pr-3">
            <Shield className="size-4 text-primary shrink-0" />
            <div className="flex flex-col gap-0.5">
              <span className="text-xs sm:text-sm font-semibold text-foreground">
                {t('form.requiresApprovalLabel')}
              </span>
              <span className="text-[11px] sm:text-xs text-muted-foreground leading-relaxed">
                {t('form.requiresApprovalDesc')}
              </span>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={requiresApproval}
            onClick={(e) => {
              e.stopPropagation();
              setRequiresApproval(!requiresApproval);
            }}
            className={cn(
              "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
              requiresApproval ? "bg-primary" : "bg-muted/50 border-border/60"
            )}
          >
            <span
              className={cn(
                "pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out",
                requiresApproval ? "translate-x-5" : "translate-x-0"
              )}
            />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          className="h-10 rounded-xl px-5 text-sm font-semibold"
        >
          {tCommon('cancel')}
        </Button>
        <Button
          type="submit"
          disabled={saving || !name.trim()}
          className="h-10 rounded-xl px-6 text-sm font-bold shadow-xs"
        >
          {saving ? t('form.savingBtn') : t('form.saveBtn')}
        </Button>
      </div>
    </form>
  );
}
