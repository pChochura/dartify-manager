'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Target,
  Building2,
  Calendar,
  Trophy,
  Users,
  Lock,
  Globe,
  Download,
  Zap,
  Shield,
  Check,
  Settings,
  Loader2,
  Trash2,
} from '@/components/icons';
import { PageHeader } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Counter } from '@/components/ui/counter';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Select } from '@/components/ui/select';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { InlineNotice } from '@/components/InlineNotice';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { LeagueStructureVisualizer } from './LeagueStructureVisualizer';
import { ImportWholeNakkaLeagueDialog } from './ImportWholeNakkaLeagueDialog';
import { generateProposedSchedule } from '@/domain/league/schedule-generator';
import { createLeagueAction, updateLeagueAction, deleteLeagueAction } from '@/app/leagues/actions';
import type {
  League,
  LeagueSeason,
  LeagueFormat,
  ScheduleCadence,
  ProposedRound,
  PointsScheme,
} from '@/domain/league/types';
import { DEFAULT_POINTS_SCHEME } from '@/domain/league/types';
import type { ClubWithStats } from '@/domain/club/types';

interface LeagueStudioFormProps {
  initialLeague?: League | null;
  initialSeason?: LeagueSeason | null;
  clubs: ClubWithStats[];
  isEdit?: boolean;
}

export function LeagueStudioForm({
  initialLeague,
  initialSeason,
  clubs,
  isEdit = false,
}: LeagueStudioFormProps) {
  const router = useRouter();
  const t = useTranslations('Leagues');

  // League identity state
  const [name, setName] = useState(initialLeague?.name || '');
  const [description, setDescription] = useState(initialLeague?.description || '');
  const [format, setFormat] = useState<LeagueFormat>(initialLeague?.format || 'circuit');
  const [clubId, setClubId] = useState<string | null>(initialLeague?.clubId || null);
  const [allowGuests, setAllowGuests] = useState<boolean>(initialLeague?.allowGuests ?? true);
  const [requiresApproval, setRequiresApproval] = useState<boolean>(initialLeague?.requiresApproval ?? false);
  const [isPrivate, setIsPrivate] = useState<boolean>(initialLeague?.isPrivate ?? false);

  // Season timeframe & cadence state
  const [seasonName, setSeasonName] = useState(initialSeason?.name || t('defaultSeasonName'));
  const [startsAt, setStartsAt] = useState<string>(() => {
    if (initialSeason?.startsAt) {
      return initialSeason.startsAt.split('T')[0];
    }
    return new Date().toISOString().split('T')[0];
  });
  const [totalRounds, setTotalRounds] = useState<number>(initialSeason?.totalRounds || 10);
  const [bestNRounds, setBestNRounds] = useState<number | null>(initialSeason?.bestNRounds ?? 8);
  const [qualificationCutoff, setQualificationCutoff] = useState<number | null>(initialSeason?.qualificationCutoff ?? 8);
  const [scheduleCadence, setScheduleCadence] = useState<ScheduleCadence>(initialSeason?.scheduleCadence || 'weekly');
  const [cadenceTime, setCadenceTime] = useState<string>(initialSeason?.cadenceTime || '19:00');

  // Proposed rounds schedule
  const [proposedRounds, setProposedRounds] = useState<ProposedRound[]>(() => {
    if (initialSeason?.proposedRounds && initialSeason.proposedRounds.length > 0) {
      return initialSeason.proposedRounds;
    }
    const defaultStart = initialSeason?.startsAt
      ? initialSeason.startsAt.split('T')[0]
      : new Date().toISOString().split('T')[0];
    return generateProposedSchedule({
      startDate: defaultStart,
      totalRounds: initialSeason?.totalRounds || 10,
      cadence: initialSeason?.scheduleCadence || 'weekly',
      time: initialSeason?.cadenceTime || '19:00',
    });
  });

  const endsAt = proposedRounds.length > 0 ? proposedRounds[proposedRounds.length - 1]?.date : (initialSeason?.endsAt || '');

  // Points Scheme state
  const pointsScheme = initialSeason?.pointsScheme || DEFAULT_POINTS_SCHEME;
  const [bonus180, setBonus180] = useState<boolean>((pointsScheme.bonuses?.count180 ?? 1) > 0);
  const [bonusHighCheckout, setBonusHighCheckout] = useState<boolean>((pointsScheme.bonuses?.highCheckout100Plus ?? 1) > 0);
  const [bonusBestAvg, setBonusBestAvg] = useState<boolean>((pointsScheme.bonuses?.bestThreeDartAvg ?? 2) > 0);
  const [bonusAttendance, setBonusAttendance] = useState<boolean>((pointsScheme.bonuses?.attendance ?? 1) > 0);

  // Form submission & error states
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // League deletion states
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Nakka Import state
  const [isNakkaImportOpen, setIsNakkaImportOpen] = useState(false);

  const tCommon = useTranslations('Common');

  const handleDelete = async () => {
    if (!initialLeague) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await deleteLeagueAction(initialLeague.id);
      if (!res.ok) {
        setDeleteError(res.error || t('deleteFailed'));
        setIsDeleting(false);
        return;
      }
      setShowDeleteDialog(false);
      router.replace('/dashboard?tab=leagues');
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) return;
      setDeleteError(t('deleteFailed'));
      setIsDeleting(false);
    }
  };

  // Auto-regenerate proposed schedule when totalRounds, startsAt, cadence, or time changes
  const handleRegenerateSchedule = (
    newStartsAt: string,
    newTotalRounds: number,
    newCadence: ScheduleCadence,
    newTime: string
  ) => {
    const effectiveStart = newStartsAt || startsAt || new Date().toISOString().split('T')[0];
    const generated = generateProposedSchedule({
      startDate: effectiveStart,
      totalRounds: newTotalRounds,
      cadence: newCadence,
      time: newTime,
    });
    setProposedRounds((prev) => {
      return generated.map((genRnd, idx) => {
        const prevRnd = prev[idx];
        if (!prevRnd) return genRnd;
        const hasCustomName =
          prevRnd.name &&
          !prevRnd.name.startsWith('Round ') &&
          !prevRnd.name.startsWith('Kolejka ');
        return {
          ...genRnd,
          name: hasCustomName ? prevRnd.name : genRnd.name,
        };
      });
    });
  };

  const handleCadenceChange = (cadence: ScheduleCadence) => {
    setScheduleCadence(cadence);
    handleRegenerateSchedule(startsAt, totalRounds, cadence, cadenceTime);
  };

  const handleCadenceTimeChange = (time: string) => {
    setCadenceTime(time);
    handleRegenerateSchedule(startsAt, totalRounds, scheduleCadence, time);
  };

  const handleTotalRoundsChange = (val: number) => {
    const clamped = Math.max(1, Math.min(val, 50));
    setTotalRounds(clamped);
    if (bestNRounds && bestNRounds > clamped) {
      setBestNRounds(clamped);
    }
    handleRegenerateSchedule(startsAt, clamped, scheduleCadence, cadenceTime);
  };

  const handleStartsAtChange = (val: string) => {
    setStartsAt(val);
    handleRegenerateSchedule(val, totalRounds, scheduleCadence, cadenceTime);
  };

  const handleRoundDateChange = (roundNumber: number, newDate: string) => {
    setProposedRounds((prev) =>
      prev.map((r) => (r.roundNumber === roundNumber ? { ...r, date: newDate } : r))
    );
  };

  const handleRoundNameChange = (roundNumber: number, newName: string) => {
    setProposedRounds((prev) =>
      prev.map((r) => (r.roundNumber === roundNumber ? { ...r, name: newName } : r))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t('nameRequired'));
      return;
    }

    setSubmitting(true);
    setError(null);

    const updatedScheme: PointsScheme = {
      ...pointsScheme,
      bonuses: {
        count180: bonus180 ? 1 : 0,
        highCheckout100Plus: bonusHighCheckout ? 1 : 0,
        bestThreeDartAvg: bonusBestAvg ? 2 : 0,
        attendance: bonusAttendance ? 1 : 0,
      },
    };

    const fd = new FormData();
    fd.append('name', name.trim());
    if (description.trim()) fd.append('description', description.trim());
    if (clubId) fd.append('clubId', clubId);
    fd.append('format', format);
    fd.append('isPrivate', isPrivate ? 'true' : 'false');
    fd.append('allowGuests', allowGuests ? 'true' : 'false');
    fd.append('requiresApproval', requiresApproval ? 'true' : 'false');

    // Season fields
    fd.append('seasonName', seasonName.trim() || 'Season 1');
    if (startsAt) fd.append('startsAt', startsAt);
    if (endsAt) fd.append('endsAt', endsAt);
    fd.append('totalRounds', totalRounds.toString());
    if (bestNRounds) fd.append('bestNRounds', bestNRounds.toString());
    if (qualificationCutoff) fd.append('qualificationCutoff', qualificationCutoff.toString());
    fd.append('scheduleCadence', scheduleCadence);
    fd.append('cadenceTime', cadenceTime);
    fd.append('proposedRounds', JSON.stringify(proposedRounds));
    fd.append('pointsScheme', JSON.stringify(updatedScheme));

    try {
      const res = isEdit && initialLeague
        ? await updateLeagueAction(initialLeague.id, fd)
        : await createLeagueAction(fd);

      setSubmitting(false);

      if (res.ok && res.league) {
        router.replace(`/leagues/${res.league.slug}`);
      } else {
        setError(res.error || t('genericError'));
      }
    } catch (err: unknown) {
      setSubmitting(false);
      setError(err instanceof Error ? err.message : t('genericError'));
    }
  };

  const selectedClub = clubs.find((c) => c.club.id === clubId)?.club;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<Shield />}
        title={isEdit ? `${t('editLeagueTitle')}: ${name || initialLeague?.name || ''}` : t('createLeagueTitle')}
        description={isEdit ? t('editLeagueSubtitle') : t('createLeagueSubtitle')}
        actions={
          <div className="flex items-center gap-2">
            {!isEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsNakkaImportOpen(true)}
                className="rounded-xl h-9 px-3.5 font-semibold border-border/60 gap-1.5 shadow-2xs hover:bg-muted/40"
              >
                <Download className="size-3.5 text-primary" />
                <span>{t('importWholeNakka.button')}</span>
              </Button>
            )}
            {isEdit && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={submitting || isDeleting}
                onClick={() => setShowDeleteDialog(true)}
                className="text-xs font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive gap-1.5 rounded-xl h-9 px-3 enabled:active:scale-[0.97]"
              >
                <Trash2 className="size-3.5" />
                <span>{t('deleteLeague')}</span>
              </Button>
            )}
            <Button
              type="submit"
              form="league-studio-form"
              size="sm"
              disabled={submitting || !name.trim()}
              celebrateOnClick
              className="rounded-xl h-9 px-4 font-bold shadow-xs gap-1.5 enabled:active:scale-[0.97]"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{isEdit ? t('saving') : t('creating')}</span>
                </>
              ) : (
                <>
                  {isEdit ? (
                    <Settings className="w-3.5 h-3.5" />
                  ) : (
                    <Trophy className="w-3.5 h-3.5" />
                  )}
                  <span>{isEdit ? t('saveChanges') : t('createLeague')}</span>
                </>
              )}
            </Button>
          </div>
        }
        divided
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        {/* Left Column: Studio Form */}
        <form id="league-studio-form" onSubmit={handleSubmit} className="lg:col-span-7 flex flex-col gap-6">
        {error && <InlineNotice className="mb-2">{error}</InlineNotice>}

        {/* Card 1: League Identity & Format */}
        <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-6">
          <div className="flex items-center gap-2.5 pb-1 border-b border-border/40">
            <Target className="size-4 text-primary shrink-0" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
              {t('identitySectionTitle')}
            </h2>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="league-name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('nameLabel')} <span className="text-destructive">*</span>
            </Label>
            <Input
              id="league-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('leagueNamePlaceholder')}
              required
              className="h-12 text-base rounded-2xl bg-card border-border/70 hover:border-border text-foreground shadow-xs focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors"
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="league-desc" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('leagueDescLabel')}
            </Label>
            <Input
              id="league-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('leagueDescPlaceholder')}
              className="h-11 rounded-xl bg-card border-border/70 text-foreground"
            />
          </div>

          {/* Format Selection using SegmentedControl */}
          <div className="flex flex-col gap-2">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('leagueFormatLabel')}
            </Label>
            <SegmentedControl<LeagueFormat>
              value={format}
              onChange={(val) => setFormat(val)}
              columns={2}
              options={[
                {
                  value: 'circuit',
                  label: t('formatCircuit'),
                  icon: Trophy,
                },
                {
                  value: 'round_robin',
                  label: t('formatRoundRobin'),
                  icon: Target,
                },
              ]}
              ariaLabel={t('leagueFormatLabel')}
            />
            <span className="text-xs text-muted-foreground leading-relaxed">
              {format === 'circuit' ? t('formatCircuitDesc') : t('formatRoundRobinDesc')}
            </span>
          </div>
        </div>

        {/* Card 2: Club Affiliation & Player Eligibility */}
        <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-5">
          <div className="flex items-center gap-2.5 pb-1 border-b border-border/40">
            <Building2 className="size-4 text-primary shrink-0" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
              {t('clubAndAccessSectionTitle')}
            </h2>
          </div>

          {/* Affiliated Club Picker */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="club-select" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('affiliatedClubLabel')}
            </Label>
            <Select
              id="club-select"
              value={clubId || ''}
              onChange={(e) => setClubId(e.target.value ? e.target.value : null)}
            >
              <option value="">{t('independentLeagueOption')}</option>
              {clubs.map(({ club }) => (
                <option key={club.id} value={club.id}>
                  {club.name} {club.city ? `(${club.city})` : ''}
                </option>
              ))}
            </Select>
            <p className="text-[11px] text-muted-foreground">
              {t('affiliatedClubHelp')}
            </p>
          </div>

          {/* Player Eligibility Segmented Control */}
          <div className="flex flex-col gap-2 pt-1 border-t border-border/40">
            <div className="flex items-center gap-2">
              <Users className="size-3.5 text-muted-foreground" />
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('allowGuestsLabel')}
              </Label>
            </div>
            <SegmentedControl<boolean>
              value={allowGuests}
              onChange={(val) => setAllowGuests(val)}
              columns={2}
              options={[
                {
                  value: true,
                  label: t('guestsAllowedOption'),
                  icon: Users,
                },
                {
                  value: false,
                  label: t('membersOnlyOption'),
                  icon: Shield,
                },
              ]}
              ariaLabel={t('allowGuestsLabel')}
            />
            <span className="text-xs text-muted-foreground leading-relaxed">
              {allowGuests ? t('allowGuestsEnabledDesc') : t('allowGuestsDisabledDesc')}
            </span>
          </div>

          {/* Approval Requirement Segmented Control */}
          <div className="flex flex-col gap-2 pt-1 border-t border-border/40">
            <div className="flex items-center gap-2">
              <Check className="size-3.5 text-muted-foreground" />
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('requiresApprovalLabel')}
              </Label>
            </div>
            <SegmentedControl<boolean>
              value={requiresApproval}
              onChange={(val) => setRequiresApproval(val)}
              columns={2}
              options={[
                {
                  value: false,
                  label: t('approvalNotRequiredOption'),
                  icon: Zap,
                },
                {
                  value: true,
                  label: t('approvalRequiredOption'),
                  icon: Lock,
                },
              ]}
              ariaLabel={t('requiresApprovalLabel')}
            />
            <span className="text-xs text-muted-foreground leading-relaxed">
              {requiresApproval ? t('requiresApprovalDesc') : t('approvalNotRequiredDesc')}
            </span>
          </div>

          {/* Private League Segmented Control */}
          <div className="flex flex-col gap-2 pt-1 border-t border-border/40">
            <div className="flex items-center gap-2">
              <Globe className="size-3.5 text-muted-foreground" />
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('privateLeagueLabel')}
              </Label>
            </div>
            <SegmentedControl<boolean>
              value={isPrivate}
              onChange={(val) => setIsPrivate(val)}
              columns={2}
              options={[
                {
                  value: false,
                  label: t('visibilityPublicOption'),
                  icon: Globe,
                },
                {
                  value: true,
                  label: t('visibilityPrivateOption'),
                  icon: Lock,
                },
              ]}
              ariaLabel={t('privateLeagueLabel')}
            />
            <span className="text-xs text-muted-foreground leading-relaxed">
              {isPrivate ? t('privateLeagueDesc') : t('visibilityPublicDesc')}
            </span>
          </div>
        </div>

        {/* Card 3: Season Timeframe & Proposed Schedule Generator */}
        <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-6">
          <div className="flex items-center gap-2.5 pb-1 border-b border-border/40">
            <Calendar className="size-4 text-primary shrink-0" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
              {t('seasonAndScheduleSectionTitle')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="season-name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('seasonNameLabel')}
              </Label>
              <Input
                id="season-name"
                value={seasonName}
                onChange={(e) => setSeasonName(e.target.value)}
                placeholder="Season 1 - Autumn 2026"
                className="h-11 rounded-xl bg-card border-border/70"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="season-rounds" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('totalRoundsLabel')}
              </Label>
              <Counter
                id="season-rounds"
                min={1}
                max={50}
                value={totalRounds}
                onChange={handleTotalRoundsChange}
                ariaLabel={t('totalRoundsLabel')}
              />
            </div>
          </div>

          {/* Start Date and Default Match Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="starts-at" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('startDateLabel')}
              </Label>
              <DateTimePicker
                id="starts-at"
                mode="date"
                value={startsAt}
                onChange={handleStartsAtChange}
                className="h-11"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="match-time" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('matchTimeLabel')}
              </Label>
              <DateTimePicker
                id="match-time"
                mode="time"
                value={cadenceTime}
                onChange={handleCadenceTimeChange}
                className="h-11"
              />
            </div>
          </div>

          {/* Schedule Cadence on next line for ample room without text cutoff */}
          <div className="flex flex-col gap-2">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('cadenceLabel')}
            </Label>
            <SegmentedControl<ScheduleCadence>
              value={scheduleCadence}
              onChange={handleCadenceChange}
              size="default"
              columns={3}
              options={[
                { value: 'weekly', label: t('cadenceWeekly') },
                { value: 'biweekly', label: t('cadenceBiweekly') },
                { value: 'custom', label: t('cadenceCustom') },
              ]}
              ariaLabel={t('cadenceLabel')}
            />
          </div>

          {/* Interactive Proposed Schedule Table */}
          <div className="flex flex-col gap-3 pt-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('proposedRoundsTitle')} ({proposedRounds.length})
              </Label>
              <span className="text-[11px] text-muted-foreground">
                {t('editRoundsHelper')}
              </span>
            </div>

            <div className="flex flex-col gap-2 max-h-[320px] overflow-y-auto pr-1">
              {proposedRounds.map((rnd) => (
                <div
                  key={rnd.roundNumber}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 p-2.5 rounded-xl border border-border/40 bg-card/40"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="font-mono text-xs text-muted-foreground w-6 shrink-0">
                      #{rnd.roundNumber}
                    </span>
                    <Input
                      value={rnd.name}
                      onChange={(e) => handleRoundNameChange(rnd.roundNumber, e.target.value)}
                      className="h-9 text-xs rounded-lg bg-card/60 border-border/60 font-medium"
                    />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <DateTimePicker
                      id={`round-date-${rnd.roundNumber}`}
                      mode="datetime"
                      value={rnd.date || ''}
                      onChange={(val) => handleRoundDateChange(rnd.roundNumber, val)}
                      className="h-9 text-xs w-48 font-mono"
                      aria-label={t('selectRoundDate')}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Card 4: Scoring Rules, Drop Rules & Cutlines */}
        <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 sm:p-6 shadow-xs flex flex-col gap-6">
          <div className="flex items-center gap-2.5 pb-1 border-b border-border/40">
            <Trophy className="size-4 text-primary shrink-0" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
              {t('scoringRulesSectionTitle')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="best-n" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('bestNRoundsLabel')}
              </Label>
              <Counter
                id="best-n"
                min={1}
                max={totalRounds}
                value={bestNRounds ?? totalRounds}
                onChange={(val) => setBestNRounds(val)}
                ariaLabel={t('bestNRoundsLabel')}
              />
              <p className="text-[11px] text-muted-foreground">
                {t('bestNRoundsHelp', { total: totalRounds })}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="cutline" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('cutlineLabel')}
              </Label>
              <Counter
                id="cutline"
                min={2}
                max={64}
                value={qualificationCutoff ?? 8}
                onChange={(val) => setQualificationCutoff(val)}
                ariaLabel={t('cutlineLabel')}
              />
              <p className="text-[11px] text-muted-foreground">
                {t('cutlineHelp')}
              </p>
            </div>
          </div>

          {/* Bonus points options */}
          <div className="flex flex-col gap-3 pt-2">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('bonusPointsSectionTitle')}
            </Label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                onClick={() => setBonus180(!bonus180)}
                className="flex items-center gap-3 p-3 rounded-xl border border-border/40 bg-card/30 hover:bg-muted/20 cursor-pointer transition-colors"
              >
                <Checkbox
                  checked={bonus180}
                  onCheckedChange={(val) => setBonus180(Boolean(val))}
                />
                <span className="text-xs font-medium text-foreground">
                  {t('bonus180Label')} (+1 pt)
                </span>
              </div>

              <div
                onClick={() => setBonusHighCheckout(!bonusHighCheckout)}
                className="flex items-center gap-3 p-3 rounded-xl border border-border/40 bg-card/30 hover:bg-muted/20 cursor-pointer transition-colors"
              >
                <Checkbox
                  checked={bonusHighCheckout}
                  onCheckedChange={(val) => setBonusHighCheckout(Boolean(val))}
                />
                <span className="text-xs font-medium text-foreground">
                  {t('bonusHighCheckoutLabel')} (+1 pt)
                </span>
              </div>

              <div
                onClick={() => setBonusBestAvg(!bonusBestAvg)}
                className="flex items-center gap-3 p-3 rounded-xl border border-border/40 bg-card/30 hover:bg-muted/20 cursor-pointer transition-colors"
              >
                <Checkbox
                  checked={bonusBestAvg}
                  onCheckedChange={(val) => setBonusBestAvg(Boolean(val))}
                />
                <span className="text-xs font-medium text-foreground">
                  {t('bonusBestAvgLabel')} (+2 pt)
                </span>
              </div>

              <div
                onClick={() => setBonusAttendance(!bonusAttendance)}
                className="flex items-center gap-3 p-3 rounded-xl border border-border/40 bg-card/30 hover:bg-muted/20 cursor-pointer transition-colors"
              >
                <Checkbox
                  checked={bonusAttendance}
                  onCheckedChange={(val) => setBonusAttendance(Boolean(val))}
                />
                <span className="text-xs font-medium text-foreground">
                  {t('bonusAttendanceLabel')} (+1 pt)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom inline error notice right above action buttons */}
        {error ? <InlineNotice className="w-full">{error}</InlineNotice> : null}

        {/* Action Buttons matching Tournament Settings */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2">
          <Button
            asChild
            variant="outline"
            size="lg"
            className="w-full sm:w-auto rounded-xl px-6 font-semibold enabled:active:scale-[0.97]"
          >
            <Link
              href={
                isEdit && initialLeague
                  ? `/leagues/${initialLeague.slug}`
                  : '/dashboard?tab=leagues'
              }
            >
              {t('cancel')}
            </Link>
          </Button>

          <Button
            type="submit"
            size="lg"
            disabled={submitting || !name.trim()}
            celebrateOnClick
            className="w-full sm:w-auto rounded-xl px-8 font-bold shadow-xs gap-2 enabled:active:scale-[0.97]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{isEdit ? t('saving') : t('creating')}</span>
              </>
            ) : (
              <>
                {isEdit ? (
                  <Settings className="w-4 h-4" />
                ) : (
                  <Trophy className="w-4 h-4" />
                )}
                <span>{isEdit ? t('saveChanges') : t('createLeague')}</span>
              </>
            )}
          </Button>
        </div>
      </form>

      {/* Right Column: Sticky Live Structure Visualizer */}
      <div className="lg:col-span-5">
        <LeagueStructureVisualizer
          name={name}
          seasonName={seasonName}
          clubName={selectedClub?.name || null}
          allowGuests={allowGuests}
          requiresApproval={requiresApproval}
          isPrivate={isPrivate}
          totalRounds={totalRounds}
          bestNRounds={bestNRounds}
          qualificationCutoff={qualificationCutoff}
          scheduleCadence={scheduleCadence}
          proposedRounds={proposedRounds}
          pointsScheme={pointsScheme}
          t={t}
        />
      </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {isEdit && initialLeague && (
        <Dialog open={showDeleteDialog} onOpenChange={(next) => !isDeleting && setShowDeleteDialog(next)}>
          <DialogContent size="sm">
            <DialogHeader
              icon={<Trash2 className="size-5 text-destructive shrink-0" />}
              title={t('deleteLeagueTitle')}
              onClose={() => setShowDeleteDialog(false)}
            />
            <DialogBody className="gap-3">
              <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
                {t('deleteLeagueDesc', { name: initialLeague.name })}
              </p>
              {deleteError && (
                <p role="alert" className="text-xs text-destructive">{deleteError}</p>
              )}
            </DialogBody>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => setShowDeleteDialog(false)}
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isDeleting}
                onClick={handleDelete}
                className="gap-1.5 bg-destructive hover:bg-destructive/90 text-destructive-foreground font-semibold"
              >
                {isDeleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                <span>{isDeleting ? t('deletingLeague') : t('deleteLeagueConfirm')}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Nakka Whole League Import Dialog */}
      {!isEdit && (
        <ImportWholeNakkaLeagueDialog
          isOpen={isNakkaImportOpen}
          onClose={() => setIsNakkaImportOpen(false)}
        />
      )}
    </div>
  );
}
