'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Volume2,
  Bell,
  BellRing,
  Vibrate,
  Play,
  RotateCcw,
  Settings,
  Check,
  Smartphone,
  Shield,
  FileText,
  Mail,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  TabsBadge,
} from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { useNotificationSettings } from '@/hooks/useNotificationSettings';
import { useNotificationInbox } from '@/hooks/useNotificationInbox';
import { playSynthesizedTone, type SoundTone } from '@/lib/audio/sound-synthesizer';
import { triggerVibration, type VibrationPattern } from '@/lib/audio/haptics';
import { ActiveSessionsTab } from './ActiveSessionsTab';
import { LEGAL_CONFIG } from '@/features/legal/legal-config';
import type { UserDeviceSession } from '@/domain/user/user-session';

export function SettingsClient({
  initialSessions = [],
}: {
  initialSessions?: UserDeviceSession[];
}) {
  const t = useTranslations('Settings');
  const [sessionsCount, setSessionsCount] = useState(initialSessions.length);

  const { settings, updateSettings, resetDefaults } = useNotificationSettings();
  const { addNotification } = useNotificationInbox();
  const [testSent, setTestSent] = useState(false);
  const [permissionState, setPermissionState] = useState<NotificationPermission>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  });

  const handleTestSound = (tone: SoundTone) => {
    // If volume is muted (0%), play preview at comfortable 50% so user can hear the tone
    const volume = settings.soundVolume > 0 ? settings.soundVolume / 100 : 0.5;
    playSynthesizedTone(tone, volume);
  };

  const handleTestVibration = (pattern: VibrationPattern) => {
    triggerVibration(pattern);
  };

  const handleSendTestNotification = async () => {
    // If browser supports notifications but permission is still 'default', request it
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          const result = await Notification.requestPermission();
          setPermissionState(result);
          if (result === 'granted') {
            updateSettings({ systemNotificationsEnabled: true });
          }
        } catch {
          // Permission request failed or dismissed
        }
      } else if (Notification.permission === 'granted' && !settings.systemNotificationsEnabled) {
        updateSettings({ systemNotificationsEnabled: true });
      }
    }

    // Dispatch sensory cue (tone + vibration + native push) and add to in-app notification inbox
    addNotification({
      type: 'match_call',
      title: t('testNotificationTitle'),
      message: t('testNotificationBody'),
      boardNumber: 3,
      actionUrl: '/settings',
      actionLabel: t('testNotificationAction'),
    });

    setTestSent(true);
    setTimeout(() => setTestSent(false), 3000);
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
    { value: 0, label: t('mute') },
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
    <div className="flex flex-col gap-8 w-full pb-16">
      {/* 1. Page Header with Title, Context & Reset Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border/40">
        <div className="flex items-center gap-3">
          <Settings className="size-6 text-muted-foreground shrink-0" />
          <div className="flex flex-col gap-0.5 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight truncate">
              {t('pageTitle')}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t('pageSubtitle')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSendTestNotification}
            className={cn(
              'h-9 px-3.5 rounded-xl text-xs font-semibold gap-2 shadow-xs transition-colors shrink-0',
              testSent
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                : 'border-primary/40 bg-primary/10 hover:bg-primary/20 text-primary'
            )}
          >
            {testSent ? (
              <>
                <Check className="size-3.5 text-emerald-400" />
                <span>{t('testNotificationSent')}</span>
              </>
            ) : (
              <>
                <BellRing className="size-3.5" />
                <span>{t('testNotificationButton')}</span>
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={resetDefaults}
            className="h-9 px-3.5 rounded-xl border border-border/50 bg-card/40 hover:bg-card text-xs font-semibold text-muted-foreground hover:text-foreground gap-2 shadow-xs transition-colors shrink-0"
          >
            <RotateCcw className="size-3.5" />
            <span>{t('resetDefaults')}</span>
          </Button>
        </div>
      </div>

      <Tabs defaultValue="notifications" syncWithUrl paramName="tab" className="w-full">
        <TabsList variant="line" className="mb-6">
          <TabsTrigger variant="line" value="notifications">
            <Bell className="size-4 mr-2" />
            <span>{t('tabs.notifications')}</span>
          </TabsTrigger>
          <TabsTrigger variant="line" value="sessions">
            <Smartphone className="size-4 mr-2" />
            <span>{t('tabs.sessions')}</span>
            {sessionsCount > 0 ? (
              <TabsBadge className="ml-1.5">{sessionsCount}</TabsBadge>
            ) : null}
          </TabsTrigger>
          <TabsTrigger variant="line" value="legal">
            <Shield className="size-4 mr-2" />
            <span>{t('tabs.legal')}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notifications" className="space-y-8">
          {/* 2. Audio & Sounds Section Card */}
      <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
        {/* Section Header */}
        <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Volume2 className="size-5 text-primary shrink-0" />
            <div className="flex flex-col gap-0.5 min-w-0">
              <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                {t('audioSectionTitle')}
              </h2>
              <p className="text-xs text-muted-foreground truncate max-w-xs sm:max-w-md">
                {t('audioSectionDesc')}
              </p>
            </div>
          </div>

          {/* Master Switch on the right (ml-auto keeps it right-aligned when wrapping) */}
          <div className="ml-auto shrink-0 flex items-center gap-2">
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
        </div>

        {/* Section Body */}
        <div
          className={cn(
            'flex flex-col divide-y divide-border/30 transition-opacity',
            !settings.soundEnabled && 'opacity-40 pointer-events-none'
          )}
        >
          {/* Item 1: Master Volume */}
          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-foreground">{t('volumeLabel')}</span>
              <span className="text-[11px] text-muted-foreground">{t('volumeDesc')}</span>
            </div>

            <div className="grid grid-cols-4 sm:flex items-center gap-1.5 w-full sm:w-auto">
              {volumes.map((v) => (
                <Button
                  key={v.value}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updateSettings({ soundVolume: v.value })}
                  className={cn(
                    'h-8 px-3 rounded-xl text-xs font-mono font-semibold transition-all flex items-center justify-center text-center w-full sm:w-auto cursor-pointer',
                    settings.soundVolume === v.value
                      ? 'bg-card text-foreground font-semibold shadow-xs border-border/50 hover:bg-card hover:text-foreground'
                      : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                  )}
                >
                  {v.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Item 2: Match Call Tone Selector */}
          <div className="p-5 flex flex-col gap-3.5">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-foreground">{t('matchCallToneLabel')}</span>
              <span className="text-[11px] text-muted-foreground">{t('matchCallToneDesc')}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {tones.map((tone) => {
                const isSelected = settings.matchCallTone === tone.id;
                return (
                  <div
                    key={tone.id}
                    onClick={() => {
                      updateSettings({ matchCallTone: tone.id });
                      handleTestSound(tone.id);
                    }}
                    className={cn(
                      'flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer group',
                      isSelected
                        ? 'bg-primary/10 border-primary/40 text-foreground shadow-xs'
                        : 'bg-card/40 border-border/40 hover:bg-card/70 hover:border-border/60 text-muted-foreground'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 pr-2">
                      <div
                        className={cn(
                          'size-4 rounded-full border flex items-center justify-center shrink-0 transition-colors',
                          isSelected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border/80 group-hover:border-foreground/50'
                        )}
                      >
                        {isSelected && (
                          <span className="size-1.5 rounded-full bg-primary-foreground" />
                        )}
                      </div>
                      <span
                        className={cn(
                          'text-xs truncate',
                          isSelected ? 'font-bold text-foreground' : 'font-medium'
                        )}
                      >
                        {tone.label}
                      </span>
                    </div>

                    {/* Unified Play Preview Button */}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTestSound(tone.id);
                      }}
                      className="size-8 p-0 rounded-xl border border-border/50 bg-card/60 hover:bg-card text-muted-foreground hover:text-foreground flex items-center justify-center transition-all shadow-xs shrink-0 active:scale-95"
                      aria-label={t('previewTone')}
                      title={t('previewTone')}
                    >
                      <Play className="size-3 text-primary fill-primary" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Item 3: Auxiliary Tones (Referee Duty & Victory Fanfare) */}
          <div className="p-5 flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Referee Duty Sound */}
              <div className="p-4 rounded-2xl bg-card/40 border border-border/40 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-2 min-w-0">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-foreground truncate">
                      {t('refereeToneLabel')}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {t('refereeToneDesc')}
                    </span>
                  </div>
                  {/* Unified Play Button */}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleTestSound('referee_call')}
                    className="h-8 px-2.5 rounded-xl border-border/50 bg-card/60 hover:bg-card text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-all shadow-xs self-start active:scale-95"
                  >
                    <Play className="size-3 text-primary fill-primary" />
                    <span>{t('previewTone')}</span>
                  </Button>
                </div>

                <Checkbox
                  checked={settings.refereeDutyTone}
                  onCheckedChange={(checked) =>
                    updateSettings({ refereeDutyTone: Boolean(checked) })
                  }
                  aria-label={t('refereeToneLabel')}
                />
              </div>

              {/* Victory Fanfare */}
              <div className="p-4 rounded-2xl bg-card/40 border border-border/40 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-2 min-w-0">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-foreground truncate">
                      {t('victoryToneLabel')}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {t('victoryToneDesc')}
                    </span>
                  </div>
                  {/* Unified Play Button */}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleTestSound('victory_fanfare')}
                    className="h-8 px-2.5 rounded-xl border-border/50 bg-card/60 hover:bg-card text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-all shadow-xs self-start active:scale-95"
                  >
                    <Play className="size-3 text-primary fill-primary" />
                    <span>{t('previewTone')}</span>
                  </Button>
                </div>

                <Checkbox
                  checked={settings.victoryTone}
                  onCheckedChange={(checked) =>
                    updateSettings({ victoryTone: Boolean(checked) })
                  }
                  aria-label={t('victoryToneLabel')}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Haptics & Vibration Section Card */}
      <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
        {/* Section Header */}
        <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Vibrate className="size-5 text-primary shrink-0" />
            <div className="flex flex-col gap-0.5 min-w-0">
              <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                {t('hapticsSectionTitle')}
              </h2>
              <p className="text-xs text-muted-foreground truncate max-w-xs sm:max-w-md">
                {t('hapticsSectionDesc')}
              </p>
            </div>
          </div>

          {/* Master Switch on the right (ml-auto keeps it right-aligned when wrapping) */}
          <div className="ml-auto shrink-0 flex items-center gap-2">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <span className="text-xs font-semibold text-muted-foreground">
                {settings.vibrationEnabled ? t('enabled') : t('disabled')}
              </span>
              <Checkbox
                checked={settings.vibrationEnabled}
                onCheckedChange={(checked) =>
                  updateSettings({ vibrationEnabled: Boolean(checked) })
                }
                aria-label={t('vibrationToggle')}
              />
            </label>
          </div>
        </div>

        {/* Section Body */}
        <div
          className={cn(
            'p-5 flex flex-col gap-3.5 transition-opacity',
            !settings.vibrationEnabled && 'opacity-40 pointer-events-none'
          )}
        >
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-bold text-foreground">{t('vibrationPatternLabel')}</span>
            <span className="text-[11px] text-muted-foreground">{t('vibrationPatternDesc')}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {vibrationPatterns.map((pat) => {
              const isSelected = settings.vibrationPattern === pat.id;
              return (
                <div
                  key={pat.id}
                  onClick={() => {
                    updateSettings({ vibrationPattern: pat.id });
                    handleTestVibration(pat.id);
                  }}
                  className={cn(
                    'flex flex-col justify-between p-4 rounded-2xl border text-left transition-all cursor-pointer group gap-3',
                    isSelected
                      ? 'bg-primary/10 border-primary/40 text-foreground shadow-xs'
                      : 'bg-card/40 border-border/40 hover:bg-card/70 hover:border-border/60 text-muted-foreground'
                  )}
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <div
                        className={cn(
                          'size-3.5 rounded-full border flex items-center justify-center shrink-0 transition-colors',
                          isSelected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border/80 group-hover:border-foreground/50'
                        )}
                      >
                        {isSelected && (
                          <span className="size-1 rounded-full bg-primary-foreground" />
                        )}
                      </div>
                      <span
                        className={cn(
                          'text-xs truncate',
                          isSelected ? 'font-bold text-foreground' : 'font-semibold'
                        )}
                      >
                        {pat.label}
                      </span>
                    </div>
                    <span className="text-[11px] text-muted-foreground font-normal leading-relaxed pl-5.5">
                      {pat.desc}
                    </span>
                  </div>

                  {/* Unified Vibration Test Button */}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTestVibration(pat.id);
                    }}
                    className="h-8 px-2.5 rounded-xl border-border/50 bg-card/60 hover:bg-card text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-all shadow-xs self-start active:scale-95 ml-5.5"
                  >
                    <Vibrate className="size-3 text-primary" />
                    <span>{t('testVibration')}</span>
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Browser Notifications & Selective Alerts Section Card */}
      <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
        {/* Section Header */}
        <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Bell className="size-5 text-primary shrink-0" />
            <div className="flex flex-col gap-0.5 min-w-0">
              <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                {t('notificationsSectionTitle')}
              </h2>
              <p className="text-xs text-muted-foreground truncate max-w-xs sm:max-w-md">
                {t('notificationsSectionDesc')}
              </p>
            </div>
          </div>

          {/* Permission Status Badge or Trigger (ml-auto keeps it right-aligned when wrapping on mobile) */}
          <div className="ml-auto shrink-0 flex items-center gap-3">
            {permissionState === 'granted' ? (
              <>
                <Badge className="bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-mono text-[11px] px-2.5 py-0.5 rounded-lg shrink-0">
                  {t('permissionGranted')}
                </Badge>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <span className="text-xs font-semibold text-muted-foreground">
                    {settings.systemNotificationsEnabled ? t('enabled') : t('disabled')}
                  </span>
                  <Checkbox
                    checked={settings.systemNotificationsEnabled}
                    onCheckedChange={(checked) =>
                      updateSettings({ systemNotificationsEnabled: Boolean(checked) })
                    }
                    aria-label={t('notificationsSectionTitle')}
                  />
                </label>
              </>
            ) : permissionState === 'denied' ? (
              <Badge variant="destructive" className="font-mono text-[11px] px-2.5 py-0.5 rounded-lg shrink-0">
                {t('permissionDenied')}
              </Badge>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRequestPermission}
                className="h-8 px-3 rounded-xl text-xs font-semibold border-primary/40 text-primary hover:bg-primary/10 shrink-0"
              >
                {t('enableBrowserNotifications')}
              </Button>
            )}
          </div>
        </div>

        {/* Section Body: Divided Alert Groups */}
        <div className="flex flex-col divide-y divide-border/30">
          {/* Alert Delivery Simulation Row */}
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-muted/5">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-xs sm:text-sm font-semibold text-foreground">
                {t('testNotificationRowLabel')}
              </span>
              <span className="text-[11px] sm:text-xs text-muted-foreground">
                {t('testNotificationRowDesc')}
              </span>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSendTestNotification}
              className={cn(
                'h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 self-start sm:self-auto shrink-0 transition-colors',
                testSent
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                  : 'border-primary/40 bg-primary/10 hover:bg-primary/20 text-primary'
              )}
            >
              {testSent ? (
                <>
                  <Check className="size-3.5 text-emerald-400" />
                  <span>{t('testNotificationSent')}</span>
                </>
              ) : (
                <>
                  <BellRing className="size-3.5" />
                  <span>{t('testNotificationButton')}</span>
                </>
              )}
            </Button>
          </div>

          {/* Player Alerts Group */}
          <div className="flex flex-col">
            <div className="px-5 pt-4 pb-2 text-[11px] font-black uppercase tracking-wider text-muted-foreground/70 bg-muted/5">
              {t('playerAlertsGroup')}
            </div>

            <div className="flex flex-col divide-y divide-border/30">
              <label className="flex items-center justify-between p-4 hover:bg-muted/10 cursor-pointer select-none transition-colors">
                <div className="flex flex-col pr-4 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold text-foreground">
                    {t('notifyMatchCallLabel')}
                  </span>
                  <span className="text-[11px] sm:text-xs text-muted-foreground">
                    {t('notifyMatchCallDesc')}
                  </span>
                </div>
                <Checkbox
                  checked={settings.notifyMatchCall}
                  onCheckedChange={(checked) =>
                    updateSettings({ notifyMatchCall: Boolean(checked) })
                  }
                  className="ml-4 shrink-0"
                />
              </label>

              <label className="flex items-center justify-between p-4 hover:bg-muted/10 cursor-pointer select-none transition-colors">
                <div className="flex flex-col pr-4 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold text-foreground">
                    {t('notifyOnDeckLabel')}
                  </span>
                  <span className="text-[11px] sm:text-xs text-muted-foreground">
                    {t('notifyOnDeckDesc')}
                  </span>
                </div>
                <Checkbox
                  checked={settings.notifyOnDeck}
                  onCheckedChange={(checked) =>
                    updateSettings({ notifyOnDeck: Boolean(checked) })
                  }
                  className="ml-4 shrink-0"
                />
              </label>

              <label className="flex items-center justify-between p-4 hover:bg-muted/10 cursor-pointer select-none transition-colors">
                <div className="flex flex-col pr-4 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold text-foreground">
                    {t('notifyRefereeDutyLabel')}
                  </span>
                  <span className="text-[11px] sm:text-xs text-muted-foreground">
                    {t('notifyRefereeDutyDesc')}
                  </span>
                </div>
                <Checkbox
                  checked={settings.notifyRefereeDuty}
                  onCheckedChange={(checked) =>
                    updateSettings({ notifyRefereeDuty: Boolean(checked) })
                  }
                  className="ml-4 shrink-0"
                />
              </label>

              <label className="flex items-center justify-between p-4 hover:bg-muted/10 cursor-pointer select-none transition-colors">
                <div className="flex flex-col pr-4 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold text-foreground">
                    {t('notifyAdvancementLabel')}
                  </span>
                  <span className="text-[11px] sm:text-xs text-muted-foreground">
                    {t('notifyAdvancementDesc')}
                  </span>
                </div>
                <Checkbox
                  checked={settings.notifyAdvancement}
                  onCheckedChange={(checked) =>
                    updateSettings({ notifyAdvancement: Boolean(checked) })
                  }
                  className="ml-4 shrink-0"
                />
              </label>

              <label className="flex items-center justify-between p-4 hover:bg-muted/10 cursor-pointer select-none transition-colors">
                <div className="flex flex-col pr-4 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold text-foreground">
                    {t('notifyBoardChangeLabel')}
                  </span>
                  <span className="text-[11px] sm:text-xs text-muted-foreground">
                    {t('notifyBoardChangeDesc')}
                  </span>
                </div>
                <Checkbox
                  checked={settings.notifyBoardChange}
                  onCheckedChange={(checked) =>
                    updateSettings({ notifyBoardChange: Boolean(checked) })
                  }
                  className="ml-4 shrink-0"
                />
              </label>
            </div>
          </div>

          {/* Organizer Alerts Group */}
          <div className="flex flex-col">
            <div className="px-5 pt-4 pb-2 text-[11px] font-black uppercase tracking-wider text-muted-foreground/70 bg-muted/5 border-t border-border/40">
              {t('organizerAlertsGroup')}
            </div>

            <div className="flex flex-col divide-y divide-border/30">
              <label className="flex items-center justify-between p-4 hover:bg-muted/10 cursor-pointer select-none transition-colors">
                <div className="flex flex-col pr-4 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold text-foreground">
                    {t('notifyIdleBoardLabel')}
                  </span>
                  <span className="text-[11px] sm:text-xs text-muted-foreground">
                    {t('notifyIdleBoardDesc')}
                  </span>
                </div>
                <Checkbox
                  checked={settings.notifyIdleBoard}
                  onCheckedChange={(checked) =>
                    updateSettings({ notifyIdleBoard: Boolean(checked) })
                  }
                  className="ml-4 shrink-0"
                />
              </label>

              <label className="flex items-center justify-between p-4 hover:bg-muted/10 cursor-pointer select-none transition-colors">
                <div className="flex flex-col pr-4 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold text-foreground">
                    {t('notifyPhaseCompleteLabel')}
                  </span>
                  <span className="text-[11px] sm:text-xs text-muted-foreground">
                    {t('notifyPhaseCompleteDesc')}
                  </span>
                </div>
                <Checkbox
                  checked={settings.notifyPhaseComplete}
                  onCheckedChange={(checked) =>
                    updateSettings({ notifyPhaseComplete: Boolean(checked) })
                  }
                  className="ml-4 shrink-0"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </TabsContent>

      <TabsContent value="sessions" className="space-y-6">
        <ActiveSessionsTab
          initialSessions={initialSessions}
          onCountChange={setSessionsCount}
        />
      </TabsContent>

      <TabsContent value="legal" className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Terms of Use Card */}
          <div className="rounded-2xl border border-border/50 bg-card/25 p-5 sm:p-6 backdrop-blur-[2px] flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-primary shrink-0" />
                <h3 className="font-bold text-foreground text-base">
                  {t('legal.termsCardTitle')}
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t('legal.termsCardDesc')}
              </p>
            </div>
            <div>
              <Button asChild variant="outline" size="sm" className="h-9 rounded-xl px-3.5 text-xs font-semibold border-border/60">
                <Link href="/terms">
                  <FileText className="size-3.5 me-1.5" />
                  <span>{t('legal.readTerms')}</span>
                </Link>
              </Button>
            </div>
          </div>

          {/* Privacy Policy Card */}
          <div className="rounded-2xl border border-border/50 bg-card/25 p-5 sm:p-6 backdrop-blur-[2px] flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Shield className="size-4 text-primary shrink-0" />
                <h3 className="font-bold text-foreground text-base">
                  {t('legal.privacyCardTitle')}
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t('legal.privacyCardDesc')}
              </p>
            </div>
            <div>
              <Button asChild variant="outline" size="sm" className="h-9 rounded-xl px-3.5 text-xs font-semibold border-border/60">
                <Link href="/privacy">
                  <Shield className="size-3.5 me-1.5" />
                  <span>{t('legal.readPrivacy')}</span>
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Data Controller Details */}
        <div className="rounded-2xl border border-border/50 bg-card/25 p-5 sm:p-6 backdrop-blur-[2px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 font-bold text-sm text-foreground">
              <Mail className="size-4 text-primary" />
              <span>{t('legal.dataController')}</span>
            </div>
            <div className="text-xs text-muted-foreground leading-relaxed flex flex-col gap-0.5">
              <span className="font-semibold text-foreground">{LEGAL_CONFIG.legalEntityName}</span>
              <span>{LEGAL_CONFIG.address.formattedPl} • NIP: {LEGAL_CONFIG.nip}</span>
              <span>{t('legal.contactDPO')}</span>
            </div>
            <span className="font-mono text-xs text-primary font-medium">
              {LEGAL_CONFIG.contact.privacyEmail}
            </span>
          </div>
          <Button asChild size="sm" className="h-9 rounded-xl px-4 text-xs font-semibold shrink-0">
            <a href={`mailto:${LEGAL_CONFIG.contact.privacyEmail}`}>
              <Mail className="size-3.5 me-1.5" />
              <span>{LEGAL_CONFIG.contact.privacyEmail}</span>
            </a>
          </Button>
        </div>
      </TabsContent>
    </Tabs>
  </div>
);
}
