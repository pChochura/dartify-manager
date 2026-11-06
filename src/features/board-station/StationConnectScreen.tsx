'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { DartifyLogo } from '@/components/DartifyLogo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  Loader2,
  Search,
  Target,
  X,
} from '@/components/icons';
import { bindStationVenueAction, lookupTournamentBySlugAction } from '@/app/scorer/actions';
import { rememberStationVenue } from '@/lib/browser/station-storage';
import type { ActiveVenueOption } from '@/domain/board/station';

interface StationConnectScreenProps {
  boardNumber: number;
  activeVenues: ActiveVenueOption[];
  userVenue?: { id: string; name: string } | null;
}

export function StationConnectScreen({
  boardNumber,
  activeVenues,
  userVenue,
}: StationConnectScreenProps) {
  const t = useTranslations('ScorerHub');
  const router = useRouter();

  const [selectedVenueId, setSelectedVenueId] = useState<string>(
    userVenue ? userVenue.id : activeVenues[0]?.id || ''
  );
  const [slugInput, setSlugInput] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleConnectVenue = (venueIdToConnect: string) => {
    if (!venueIdToConnect) return;
    setError(null);

    startTransition(async () => {
      try {
        if (rememberDevice) {
          rememberStationVenue(venueIdToConnect);
          await bindStationVenueAction(venueIdToConnect);
        }
        router.replace(`/scorer?board=${boardNumber}&venue=${encodeURIComponent(venueIdToConnect)}`);
        router.refresh();
      } catch {
        setError(t('invalidTournamentOrSlug'));
      }
    });
  };

  const handleConnectSlug = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = slugInput.trim().replace(/^\//, '');
    if (!clean || isPending) return;

    setError(null);
    startTransition(async () => {
      try {
        const lookup = await lookupTournamentBySlugAction(clean);
        if (!lookup.found) {
          setError(t('invalidTournamentOrSlug'));
          return;
        }

        if (rememberDevice && lookup.organizerId) {
          rememberStationVenue(lookup.organizerId);
          await bindStationVenueAction(lookup.organizerId);
        }

        const targetParam = lookup.publicSlug ? `slug=${encodeURIComponent(lookup.publicSlug)}` : `tournament=${encodeURIComponent(lookup.tournamentId!)}`;
        router.replace(`/scorer?board=${boardNumber}&${targetParam}`);
        router.refresh();
      } catch {
        setError(t('invalidTournamentOrSlug'));
      }
    });
  };

  return (
    <div className="min-h-[100dvh] bg-transparent text-foreground flex flex-col justify-between selection:bg-primary/20 select-none font-sans relative z-10 pb-safe">
      {/* Top Header */}
      <header className="w-full border-b border-border/40 bg-background/80 backdrop-blur-md pt-safe">
        <div className="w-full max-w-[480px] mx-auto h-14 sm:h-16 flex items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <DartifyLogo size={28} />
            <span className="font-extrabold tracking-tight text-base sm:text-lg text-foreground">
              Dartify
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Center Setup Card */}
      <main className="w-full flex-1 flex flex-col items-center justify-center p-4 sm:p-6 my-auto">
        <div className="w-full max-w-[480px] mx-auto rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-5 sm:p-8 flex flex-col items-center gap-5 sm:gap-6">
        {/* Board Number Badge */}
        <div className="flex flex-col items-center gap-2 text-center">
          <Badge
            variant="outline"
            className="font-mono text-xs font-bold px-3 py-1 bg-muted/20 border-border/40 text-muted-foreground gap-1.5"
          >
            <Target className="size-3.5" />
            <span>{t('stationBoardTitle', { number: boardNumber })}</span>
          </Badge>

          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground mt-1">
            {t('connectStationTitle', { number: boardNumber })}
          </h1>

          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-sm">
            {t('connectStationDesc', { number: boardNumber })}
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="w-full p-3 rounded-xl bg-destructive/10 border border-destructive/30 flex items-center gap-2.5 text-xs text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Mode Switcher Tabs */}
        <Tabs defaultValue={userVenue || activeVenues.length > 0 ? 'venue' : 'slug'} className="w-full flex flex-col gap-3">
          <div className="flex items-center justify-center w-full">
            <TabsList variant="default" className="grid grid-cols-2 w-full">
              <TabsTrigger value="venue" className="gap-2">
                <Building2 className="size-3.5" />
                <span>{t('tabVenue')}</span>
              </TabsTrigger>
              <TabsTrigger value="slug" className="gap-2">
                <Search className="size-3.5" />
                <span>{t('tabTournament')}</span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Tab 1: Connect by Venue */}
          <TabsContent value="venue" className="mt-0 w-full flex flex-col gap-4">
            {/* Quick Connect: Logged-in Organizer's Venue */}
            {userVenue && (
              <div className="w-full p-4 rounded-xl border border-border/60 bg-card/40 flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Building2 className="size-4 text-primary shrink-0" />
                  <span className="text-xs font-bold text-foreground">
                    {userVenue.name}
                  </span>
                </div>

                <Button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleConnectVenue(userVenue.id)}
                  className="h-9 w-full rounded-xl font-bold text-xs bg-primary text-primary-foreground gap-1.5"
                >
                  {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                  <span>{t('connectYourVenue', { venue: userVenue.name })}</span>
                </Button>
              </div>
            )}

            {/* Connect by Active Venue Dropdown */}
            {activeVenues.length > 0 && (
              <div className={`w-full flex flex-col gap-2 ${userVenue ? 'pt-2 border-t border-border/40' : ''}`}>
                <Label htmlFor="venue-select" className="text-xs font-semibold text-foreground">
                  {t('selectVenueLabel')}
                </Label>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <Select
                    id="venue-select"
                    value={selectedVenueId}
                    onChange={(e) => setSelectedVenueId(e.target.value)}
                    disabled={isPending}
                    className="h-9 text-xs"
                  >
                    {activeVenues.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} {v.activeTournamentName ? `• ${v.activeTournamentName}` : ''}
                      </option>
                    ))}
                  </Select>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={!selectedVenueId || isPending}
                    onClick={() => handleConnectVenue(selectedVenueId)}
                    className="h-9 px-3.5 rounded-xl text-xs font-semibold border-border/60 hover:bg-muted/30 shrink-0 gap-1.5 w-full sm:w-auto justify-center"
                  >
                    {isPending ? <Loader2 className="size-3 animate-spin" /> : <Building2 className="size-3.5" />}
                    <span>{t('connectVenueBtn')}</span>
                  </Button>
                </div>
              </div>
            )}

            {!userVenue && activeVenues.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">
                {t('noActiveVenues')}
              </p>
            )}
          </TabsContent>

          {/* Tab 2: Connect by Tournament Slug or Code */}
          <TabsContent value="slug" className="mt-0 w-full">
            <form onSubmit={handleConnectSlug} className="w-full flex flex-col gap-2">
              <Label htmlFor="station-slug-input" className="text-xs font-semibold text-foreground">
                {t('tournamentSlugLabel')}
              </Label>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative w-full sm:flex-1">
                  <Search className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <Input
                    id="station-slug-input"
                    type="text"
                    value={slugInput}
                    onChange={(e) => setSlugInput(e.target.value)}
                    placeholder={t('tournamentSlugPlaceholder')}
                    disabled={isPending}
                    className="pl-10 pr-9 h-11 rounded-xl bg-card/50 dark:bg-card/20 border border-border/60 hover:border-border/80 focus-visible:border-border text-sm font-medium placeholder:text-muted-foreground/60 transition-colors font-mono"
                  />
                  {slugInput ? (
                    <IconButton
                      label={t('clear')}
                      size="sm"
                      onClick={() => setSlugInput('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </IconButton>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  disabled={!slugInput.trim() || isPending}
                  className="h-11 px-5 rounded-xl text-xs font-bold shrink-0 gap-1.5 enabled:active:scale-[0.97] w-full sm:w-auto justify-center"
                >
                  {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <ArrowRight className="size-3.5 rtl:-scale-x-100" />}
                  <span>{t('connectSlugBtn')}</span>
                </Button>
              </div>
            </form>
          </TabsContent>
        </Tabs>

        {/* Remember station checkbox (rounded circular style per guardrails) */}
        <div className="flex items-center gap-2.5 self-start pt-1">
          <Checkbox
            id="station-remember-checkbox"
            checked={rememberDevice}
            onCheckedChange={(checked) => setRememberDevice(Boolean(checked))}
            className="rounded-full"
          />
          <Label
            htmlFor="station-remember-checkbox"
            className="text-xs text-muted-foreground hover:text-foreground cursor-pointer select-none"
          >
            {t('rememberStation')}
          </Label>
        </div>
        </div>
      </main>

      {/* Footer Info */}
      <footer className="w-full max-w-[480px] mx-auto text-center px-4 py-3 text-[11px] text-muted-foreground font-mono">
        Dartify Venue Station Engine
      </footer>
    </div>
  );
}
