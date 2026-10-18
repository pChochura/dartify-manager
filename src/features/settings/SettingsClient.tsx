'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Volume2,
  Bell,
  Vibrate,
  Play,
  RotateCcw,
  Check,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { useNotificationSettings } from '@/hooks/useNotificationSettings';
import { playSynthesizedTone, type SoundTone } from '@/lib/audio/sound-synthesizer';
import { triggerVibration, type VibrationPattern } from '@/lib/audio/haptics';

export function SettingsClient() {
  const t = useTranslations('Settings');

  const { settings, updateSettings, resetDefaults } = useNotificationSettings();
  const [permissionState, setPermissionState] = useState<NotificationPermission>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  });

  const handleTestSound = (tone: SoundTone) => {
    playSynthesizedTone(tone, settings.soundVolume / 100);
  };

  const handleTestVibration = (pattern: VibrationPattern) => {
    triggerVibration(pattern);
  };

  const handleRequestPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPermissionState(result);
      if (result === 'granted') {
        updateSettings({ systemNotificationsEnabled: true });
      }
    } catch {
      // Permission request failed
    }
  };

  const tones: { id: SoundTone; label: string }[] = [
    { id: 'classic_chime', label: t('tones.classicChime') },
    { id: 'modern_triad', label: t('tones.modernTriad') },
    { id: 'crisp_bell', label: t('tones.crispBell') },
    { id: 'urgent_staccato', label: t('tones.urgentStaccato') },
  ];

  const volumes = [
    { value: 30, label: '30%' },
    { value: 70, label: '70%' },
    { value: 100, label: '100%' },
  ];

  const vibrationPatterns: { id: VibrationPattern; label: string; desc: string }[] = [
    { id: 'pub_alert', label: t('vibrations.pubAlert'), desc: t('vibrations.pubAlertDesc') },
    { id: 'gentle', label: t('vibrations.gentle'), desc: t('vibrations.gentleDesc') },
    { id: 'single', label: t('vibrations.single'), desc: t('vibrations.singleDesc') },
  ];

  return (
    <div className="flex flex-col gap-8 max-w-3xl mx-auto w-full pb-16">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border/40">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
            {t('pageTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {t('pageSubtitle')}
          </p>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={resetDefaults}
          className="h-9 px-3 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground gap-1.5 self-start sm:self-auto border-0 shadow-none"
        >
          <RotateCcw className="size-3.5" />
          <span>{t('resetDefaults')}</span>
        </Button>
      </div>

      {/* 1. AUDIO & SOUNDS SECTION */}
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between pb-2 border-b border-border/40">
          <div className="flex items-center gap-2">
            <Volume2 className="size-4 text-primary" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
              {t('audioSectionTitle')}
            </h2>
          </div>

          <label className="flex items-center gap-2 cursor-pointer select-none">
            <span className="text-xs font-semibold text-muted-foreground">
              {settings.soundEnabled ? t('enabled') : t('disabled')}
            </span>
            <Checkbox
              checked={settings.soundEnabled}
              onCheckedChange={(checked) => updateSettings({ soundEnabled: Boolean(checked) })}
              aria-label={t('soundToggle')}
            />
          </label>
        </div>

        <div className={cn('flex flex-col gap-5 transition-opacity', !settings.soundEnabled && 'opacity-40 pointer-events-none')}>
          {/* Volume Pill Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-4 rounded-2xl bg-card/40 border border-border/40">
            <div className="flex flex-col">
              <span className="text-xs font-bold text-foreground">{t('volumeLabel')}</span>
              <span className="text-[11px] text-muted-foreground">{t('volumeDesc')}</span>
            </div>

            <div className="flex items-center gap-1.5 self-start sm:self-auto">
              {volumes.map((v) => (
                <button
                  key={v.value}
                  type="button"
                  onClick={() => updateSettings({ soundVolume: v.value })}
                  className={cn(
                    'h-8 px-3 rounded-xl text-xs font-mono font-semibold transition-all',
                    settings.soundVolume === v.value
                      ? 'bg-card text-foreground font-semibold shadow-xs border border-border/50'
                      : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                  )}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          {/* Match Call Tone Selector */}
          <div className="flex flex-col gap-3 p-4 rounded-2xl bg-card/40 border border-border/40">
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-foreground">{t('matchCallToneLabel')}</span>
                <span className="text-[11px] text-muted-foreground">{t('matchCallToneDesc')}</span>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleTestSound(settings.matchCallTone)}
                className="h-8 px-2.5 text-xs rounded-xl gap-1.5 border-border/60 hover:bg-card"
              >
                <Play className="size-3 text-primary fill-primary" />
                <span>{t('previewTone')}</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {tones.map((tone) => (
                <button
                  key={tone.id}
                  type="button"
                  onClick={() => updateSettings({ matchCallTone: tone.id })}
                  className={cn(
                    'flex items-center justify-between p-3 rounded-xl border text-left transition-all',
                    settings.matchCallTone === tone.id
                      ? 'bg-primary/10 border-primary/40 text-foreground font-bold shadow-xs'
                      : 'bg-muted/10 border-border/30 hover:bg-muted/20 text-muted-foreground'
                  )}
                >
                  <span className="text-xs">{tone.label}</span>
                  {settings.matchCallTone === tone.id && (
                    <Check className="size-3.5 text-primary shrink-0" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Auxiliary Tones (Referee & Victory) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Referee Duty Sound */}
            <div className="p-4 rounded-2xl bg-card/40 border border-border/40 flex items-center justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-xs font-bold text-foreground truncate">{t('refereeToneLabel')}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleTestSound('referee_call')}
                  className="h-6 px-2 text-[11px] rounded-lg gap-1 text-muted-foreground hover:text-foreground self-start p-0 border-0 shadow-none"
                >
                  <Play className="size-2.5 text-primary fill-primary" />
                  <span>{t('previewTone')}</span>
                </Button>
              </div>

              <Checkbox
                checked={settings.refereeDutyTone}
                onCheckedChange={(checked) => updateSettings({ refereeDutyTone: Boolean(checked) })}
                aria-label={t('refereeToneLabel')}
              />
            </div>

            {/* Victory Fanfare */}
            <div className="p-4 rounded-2xl bg-card/40 border border-border/40 flex items-center justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-xs font-bold text-foreground truncate">{t('victoryToneLabel')}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleTestSound('victory_fanfare')}
                  className="h-6 px-2 text-[11px] rounded-lg gap-1 text-muted-foreground hover:text-foreground self-start p-0 border-0 shadow-none"
                >
                  <Play className="size-2.5 text-primary fill-primary" />
                  <span>{t('previewTone')}</span>
                </Button>
              </div>

              <Checkbox
                checked={settings.victoryTone}
                onCheckedChange={(checked) => updateSettings({ victoryTone: Boolean(checked) })}
                aria-label={t('victoryToneLabel')}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. HAPTICS & VIBRATION SECTION */}
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between pb-2 border-b border-border/40">
          <div className="flex items-center gap-2">
            <Vibrate className="size-4 text-primary" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
              {t('hapticsSectionTitle')}
            </h2>
          </div>

          <label className="flex items-center gap-2 cursor-pointer select-none">
            <span className="text-xs font-semibold text-muted-foreground">
              {settings.vibrationEnabled ? t('enabled') : t('disabled')}
            </span>
            <Checkbox
              checked={settings.vibrationEnabled}
              onCheckedChange={(checked) => updateSettings({ vibrationEnabled: Boolean(checked) })}
              aria-label={t('vibrationToggle')}
            />
          </label>
        </div>

        <div className={cn('flex flex-col gap-4 transition-opacity', !settings.vibrationEnabled && 'opacity-40 pointer-events-none')}>
          <div className="flex flex-col gap-3 p-4 rounded-2xl bg-card/40 border border-border/40">
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-foreground">{t('vibrationPatternLabel')}</span>
                <span className="text-[11px] text-muted-foreground">{t('vibrationPatternDesc')}</span>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleTestVibration(settings.vibrationPattern)}
                className="h-8 px-2.5 text-xs rounded-xl gap-1.5 border-border/60 hover:bg-card"
              >
                <Vibrate className="size-3 text-primary" />
                <span>{t('testVibration')}</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {vibrationPatterns.map((pat) => (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() => updateSettings({ vibrationPattern: pat.id })}
                  className={cn(
                    'flex flex-col items-start gap-1 p-3 rounded-xl border text-left transition-all',
                    settings.vibrationPattern === pat.id
                      ? 'bg-primary/10 border-primary/40 text-foreground font-bold shadow-xs'
                      : 'bg-muted/10 border-border/30 hover:bg-muted/20 text-muted-foreground'
                  )}
                >
                  <span className="text-xs">{pat.label}</span>
                  <span className="text-[10px] text-muted-foreground font-normal leading-tight">
                    {pat.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. SYSTEM NOTIFICATIONS & PERMISSIONS */}
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between pb-2 border-b border-border/40">
          <div className="flex items-center gap-2">
            <Bell className="size-4 text-primary" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
              {t('notificationsSectionTitle')}
            </h2>
          </div>

          <div>
            {permissionState === 'granted' ? (
              <Badge className="bg-emerald-500/15 border-emerald-500/30 text-emerald-400 font-mono text-[11px]">
                {t('permissionGranted')}
              </Badge>
            ) : permissionState === 'denied' ? (
              <Badge variant="destructive" className="font-mono text-[11px]">
                {t('permissionDenied')}
              </Badge>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRequestPermission}
                className="h-7 px-2.5 rounded-lg text-xs font-semibold border-primary/40 text-primary hover:bg-primary/10"
              >
                {t('enableBrowserNotifications')}
              </Button>
            )}
          </div>
        </div>

        {/* Detailed Alert Preferences */}
        <div className="flex flex-col gap-6">
          {/* Player Alerts */}
          <div className="flex flex-col gap-3">
            <span className="text-xs font-black uppercase tracking-wider text-muted-foreground/70">
              {t('playerAlertsGroup')}
            </span>

            <div className="flex flex-col divide-y divide-border/30 rounded-2xl bg-card/40 border border-border/40 overflow-hidden">
              <label className="flex items-center justify-between p-3.5 hover:bg-muted/10 cursor-pointer">
                <div className="flex flex-col pr-4">
                  <span className="text-xs font-bold text-foreground">{t('notifyMatchCallLabel')}</span>
                  <span className="text-[11px] text-muted-foreground">{t('notifyMatchCallDesc')}</span>
                </div>
                <Checkbox
                  checked={settings.notifyMatchCall}
                  onCheckedChange={(checked) => updateSettings({ notifyMatchCall: Boolean(checked) })}
                />
              </label>

              <label className="flex items-center justify-between p-3.5 hover:bg-muted/10 cursor-pointer">
                <div className="flex flex-col pr-4">
                  <span className="text-xs font-bold text-foreground">{t('notifyOnDeckLabel')}</span>
                  <span className="text-[11px] text-muted-foreground">{t('notifyOnDeckDesc')}</span>
                </div>
                <Checkbox
                  checked={settings.notifyOnDeck}
                  onCheckedChange={(checked) => updateSettings({ notifyOnDeck: Boolean(checked) })}
                />
              </label>

              <label className="flex items-center justify-between p-3.5 hover:bg-muted/10 cursor-pointer">
                <div className="flex flex-col pr-4">
                  <span className="text-xs font-bold text-foreground">{t('notifyRefereeDutyLabel')}</span>
                  <span className="text-[11px] text-muted-foreground">{t('notifyRefereeDutyDesc')}</span>
                </div>
                <Checkbox
                  checked={settings.notifyRefereeDuty}
                  onCheckedChange={(checked) => updateSettings({ notifyRefereeDuty: Boolean(checked) })}
                />
              </label>

              <label className="flex items-center justify-between p-3.5 hover:bg-muted/10 cursor-pointer">
                <div className="flex flex-col pr-4">
                  <span className="text-xs font-bold text-foreground">{t('notifyAdvancementLabel')}</span>
                  <span className="text-[11px] text-muted-foreground">{t('notifyAdvancementDesc')}</span>
                </div>
                <Checkbox
                  checked={settings.notifyAdvancement}
                  onCheckedChange={(checked) => updateSettings({ notifyAdvancement: Boolean(checked) })}
                />
              </label>

              <label className="flex items-center justify-between p-3.5 hover:bg-muted/10 cursor-pointer">
                <div className="flex flex-col pr-4">
                  <span className="text-xs font-bold text-foreground">{t('notifyBoardChangeLabel')}</span>
                  <span className="text-[11px] text-muted-foreground">{t('notifyBoardChangeDesc')}</span>
                </div>
                <Checkbox
                  checked={settings.notifyBoardChange}
                  onCheckedChange={(checked) => updateSettings({ notifyBoardChange: Boolean(checked) })}
                />
              </label>
            </div>
          </div>

          {/* Organizer Alerts */}
          <div className="flex flex-col gap-3">
            <span className="text-xs font-black uppercase tracking-wider text-muted-foreground/70">
              {t('organizerAlertsGroup')}
            </span>

            <div className="flex flex-col divide-y divide-border/30 rounded-2xl bg-card/40 border border-border/40 overflow-hidden">
              <label className="flex items-center justify-between p-3.5 hover:bg-muted/10 cursor-pointer">
                <div className="flex flex-col pr-4">
                  <span className="text-xs font-bold text-foreground">{t('notifyIdleBoardLabel')}</span>
                  <span className="text-[11px] text-muted-foreground">{t('notifyIdleBoardDesc')}</span>
                </div>
                <Checkbox
                  checked={settings.notifyIdleBoard}
                  onCheckedChange={(checked) => updateSettings({ notifyIdleBoard: Boolean(checked) })}
                />
              </label>

              <label className="flex items-center justify-between p-3.5 hover:bg-muted/10 cursor-pointer">
                <div className="flex flex-col pr-4">
                  <span className="text-xs font-bold text-foreground">{t('notifyPhaseCompleteLabel')}</span>
                  <span className="text-[11px] text-muted-foreground">{t('notifyPhaseCompleteDesc')}</span>
                </div>
                <Checkbox
                  checked={settings.notifyPhaseComplete}
                  onCheckedChange={(checked) => updateSettings({ notifyPhaseComplete: Boolean(checked) })}
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
