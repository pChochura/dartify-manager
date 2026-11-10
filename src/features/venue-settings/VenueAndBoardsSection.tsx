'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { 
  Building2, 
  Phone, 
  User, 
  Tv, 
  CheckCircle2, 
  Loader2, 
  Save, 
  Smartphone,
  ExternalLink,
  MapPin,
  Globe
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Counter } from '@/components/ui/counter';
import { Label } from '@/components/ui/label';
import { ImageUploadField } from '@/components/ui/image-upload-field';
import { InlineNotice } from '@/components/InlineNotice';
import { updateVenueSettingsAction } from '@/app/dashboard/actions';

interface VenueAndBoardsSectionProps {
  initialVenueName?: string | null;
  initialFullName?: string | null;
  initialPhone?: string | null;
  initialAddress?: string | null;
  initialVenueImageUrl?: string | null;
  initialWebsite?: string | null;
  initialBoardsCount?: number;
  initialNakkaKeyword?: string | null;
  email?: string | null;
  organizerId?: string | null;
}

const BOARD_PRESETS = [2, 4, 6, 8, 12, 16];

export function VenueAndBoardsSection({
  initialVenueName = '',
  initialFullName = '',
  initialPhone = '',
  initialAddress = '',
  initialVenueImageUrl = '',
  initialWebsite = '',
  initialBoardsCount = 4,
  initialNakkaKeyword = '',
  email = '',
  organizerId = '',
}: VenueAndBoardsSectionProps) {
  const t = useTranslations('Dashboard');

  const [venueName, setVenueName] = useState(initialVenueName ?? '');
  const [fullName, setFullName] = useState(() => {
    // If fullName was contaminated with venueName, do not populate it with the venue name
    if (initialFullName && initialVenueName && initialFullName.trim() === initialVenueName.trim()) {
      return '';
    }
    return initialFullName ?? '';
  });
  const [phone, setPhone] = useState(initialPhone ?? '');
  const [address, setAddress] = useState(initialAddress ?? '');
  const [venueImageUrl, setVenueImageUrl] = useState(initialVenueImageUrl ?? '');
  const [venueImageFile, setVenueImageFile] = useState<File | null>(null);
  const [removeVenueImage, setRemoveVenueImage] = useState(false);
  const [website, setWebsite] = useState(initialWebsite ?? '');
  const [boardsCount, setBoardsCount] = useState<number>(initialBoardsCount || 4);
  const [nakkaKeyword, setNakkaKeyword] = useState(initialNakkaKeyword ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);

    const formData = new FormData();
    formData.append('venueName', venueName);
    formData.append('fullName', fullName);
    formData.append('phone', phone);
    formData.append('address', address);
    if (venueImageFile) {
      formData.append('venueImageFile', venueImageFile);
    }
    if (removeVenueImage) {
      formData.append('removeVenueImage', 'true');
    } else if (venueImageUrl) {
      formData.append('venueImageUrl', venueImageUrl);
    }
    formData.append('website', website);
    formData.append('boardsCount', String(boardsCount));
    formData.append('nakkaKeyword', nakkaKeyword);

    try {
      const res = await updateVenueSettingsAction(formData);
      if (res?.error) {
        setError(res.error);
      } else {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3500);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update venue settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4 min-w-0 sm:h-9">
        <div className="flex items-center gap-2 shrink-0">
          <Building2 className="size-5 text-muted-foreground" />
          <h2 className="text-lg font-bold text-foreground">
            {t('venueSettings')}
          </h2>
        </div>
      </div>

      {error && <InlineNotice tone="error">{error}</InlineNotice>}

      {success && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-400 font-semibold">
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{t('settingsSaved')}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {/* Card 1: Venue Branding & Contact */}
        <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Building2 className="size-5 text-primary shrink-0" />
              <div className="flex flex-col gap-0.5 min-w-0">
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                  {t('venueOverview')}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t('venueSettingsDesc')}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex flex-col gap-5">

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Venue Name */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="venue-name" className="text-xs font-semibold text-foreground">
                {t('venueName')}
              </Label>
              <div className="relative">
                <Building2 className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="venue-name"
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  placeholder={t('venueNamePlaceholder')}
                  className="pl-10 h-11 rounded-xl bg-background/35 border-border/70"
                />
              </div>
            </div>

            {/* Manager Name */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="venue-fullname" className="text-xs font-semibold text-foreground">
                {t('managerName')}
              </Label>
              <div className="relative">
                <User className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="venue-fullname"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t('managerNamePlaceholder')}
                  className="pl-10 h-11 rounded-xl bg-background/35 border-border/70"
                />
              </div>
            </div>

            {/* Venue Address */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="venue-address" className="text-xs font-semibold text-foreground">
                {t('venueAddress')}
              </Label>
              <div className="relative">
                <MapPin className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="venue-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t('venueAddressPlaceholder')}
                  className="pl-10 h-11 rounded-xl bg-background/35 border-border/70"
                />
              </div>
            </div>

            {/* Contact Phone */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="venue-phone" className="text-xs font-semibold text-foreground">
                {t('venuePhone')}
              </Label>
              <div className="relative">
                <Phone className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="venue-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t('venuePhonePlaceholder')}
                  className="pl-10 h-11 rounded-xl bg-background/35 border-border/70 font-mono"
                />
              </div>
            </div>

            {/* Venue Image Upload */}
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <ImageUploadField
                id="venue-image-upload"
                label={t('venueImage')}
                value={initialVenueImageUrl}
                aspectRatio="video"
                disabled={saving}
                onChange={(file, preview) => {
                  setVenueImageFile(file);
                  setVenueImageUrl(preview ?? '');
                  setRemoveVenueImage(preview === null);
                }}
                onRemove={() => {
                  setVenueImageFile(null);
                  setVenueImageUrl('');
                  setRemoveVenueImage(true);
                }}
              />
            </div>

            {/* Website / Social Media */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="venue-website" className="text-xs font-semibold text-foreground">
                {t('venueWebsite')}
              </Label>
              <div className="relative">
                <Globe className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="venue-website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder={t('venueWebsitePlaceholder')}
                  className="pl-10 h-11 rounded-xl bg-background/35 border-border/70 font-mono text-xs"
                />
              </div>
            </div>

            {/* Email (Read-only) */}
            <div className="flex flex-col gap-1.5 opacity-80 md:col-span-2">
              <Label className="text-xs font-semibold text-muted-foreground">
                Email
              </Label>
              <Input
                value={email || ''}
                disabled
                className="h-11 rounded-xl bg-muted/20 border-border/40 font-mono text-muted-foreground cursor-not-allowed"
              />
            </div>
          </div>
          </div>
        </div>

        {/* Card 2: Physical Boards Configuration */}
        <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Tv className="size-5 text-primary shrink-0" />
              <div className="flex flex-col gap-0.5 min-w-0">
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                  {t('boardsSectionTitle')}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t('boardsSectionDesc')}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex flex-col gap-5">

          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-3">
              <Counter
                id="venue-boards-count"
                min={1}
                max={16}
                value={boardsCount}
                onChange={setBoardsCount}
                ariaLabel={t('boardsSectionTitle')}
              />
              <span className="text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">
                {t('boards')}
              </span>
            </div>

            {/* Quick Presets (dropped to next line) */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 sm:gap-2 w-full">
              {BOARD_PRESETS.map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setBoardsCount(preset)}
                  className={`h-8 px-2.5 rounded-control text-xs font-mono font-semibold transition-colors duration-150 border flex items-center justify-center text-center cursor-pointer w-full ${
                    boardsCount === preset
                      ? 'bg-card text-foreground font-bold border-border/60 hover:bg-card hover:text-foreground'
                      : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                  }`}
                >
                  {preset}
                </Button>
              ))}
            </div>
          </div>

          {/* Board Stations Visual Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 pt-2">
            {Array.from({ length: boardsCount }, (_, i) => i + 1).map((boardNum) => (
              <div
                key={boardNum}
                className="flex flex-col justify-between p-3 rounded-xl border border-border/50 bg-card/25 gap-2 group hover:border-primary/40 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground">
                    {t('boardStation', { number: boardNum })}
                  </span>
                  <span className="size-2 rounded-full bg-emerald-500/80" />
                </div>
                <div className="flex items-center justify-between text-[10px] text-muted-foreground mt-auto">
                  <span>{t('boardStationReady')}</span>
                  <Link
                    href={organizerId ? `/scorer?board=${boardNum}&venue=${encodeURIComponent(organizerId)}` : `/scorer?board=${boardNum}`}
                    target="_blank"
                    className="hover:text-primary transition-colors flex items-center gap-0.5"
                    title={t('boardStationOpen')}
                  >
                    <Smartphone className="size-3" />
                    <ExternalLink className="size-2.5 opacity-60" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
          </div>
        </div>

        {/* Card 3: Nakka (n01) Cloud Integration */}
        <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Globe className="size-5 text-primary shrink-0" />
              <div className="flex flex-col gap-0.5 min-w-0">
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                  {t('nakkaPhraseSectionTitle')}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t('nakkaPhraseSectionDesc')}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="venue-nakka-keyword" className="text-xs font-semibold text-foreground">
                {t('nakkaPhraseLabel')}
              </Label>
              <div className="relative">
                <Globe className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="venue-nakka-keyword"
                  value={nakkaKeyword}
                  onChange={(e) => setNakkaKeyword(e.target.value)}
                  placeholder={t('nakkaPhrasePlaceholder')}
                  className="pl-10 h-11 rounded-xl bg-background/35 border-border/70 text-sm"
                />
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                {t('nakkaPhraseHelp')}
              </p>
            </div>
          </div>
        </div>

        {/* Action Button inside form at bottom */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="submit"
            disabled={saving}
            size="lg"
            className="w-full sm:w-auto rounded-xl px-8 font-bold shadow-xs gap-2 enabled:active:scale-[0.97]"
          >
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>{t('savingSettings')}</span>
              </>
            ) : (
              <>
                <Save className="size-4" />
                <span>{t('saveVenueSettings')}</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
