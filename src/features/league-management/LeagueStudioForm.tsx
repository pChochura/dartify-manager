'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Target,
  Building2,
  Calendar,
  Trophy,
  Users,
  Lock,
  CheckCircle2,
  Clock,
  ArrowRight,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { InlineNotice } from '@/components/InlineNotice';
import { LeagueStructureVisualizer } from './LeagueStructureVisualizer';
import { generateProposedSchedule } from '@/domain/league/schedule-generator';
import { createLeagueAction, updateLeagueAction } from '@/app/leagues/actions';
import { cn } from '@/lib/utils';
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
  const [startsAt, setStartsAt] = useState(initialSeason?.startsAt || '');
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
    return generateProposedSchedule({
      startDate: initialSeason?.startsAt || new Date().toISOString().split('T')[0] || '2026-11-01',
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

  // Auto-regenerate proposed schedule when totalRounds, startsAt, or cadence changes
  const handleRegenerateSchedule = (newStartsAt: string, newTotalRounds: number, newCadence: ScheduleCadence) => {
    if (!newStartsAt) return;
    const generated = generateProposedSchedule({
      startDate: newStartsAt,
      totalRounds: newTotalRounds,
      cadence: newCadence,
      time: cadenceTime,
    });
    setProposedRounds(generated);
  };

  const handleCadenceChange = (cadence: ScheduleCadence) => {
    setScheduleCadence(cadence);
    handleRegenerateSchedule(startsAt, totalRounds, cadence);
  };

  const handleTotalRoundsChange = (val: number) => {
    const clamped = Math.max(1, Math.min(val, 50));
    setTotalRounds(clamped);
    if (bestNRounds && bestNRounds > clamped) {
      setBestNRounds(clamped);
    }
    handleRegenerateSchedule(startsAt, clamped, scheduleCadence);
  };

  const handleStartsAtChange = (val: string) => {
    setStartsAt(val);
    handleRegenerateSchedule(val, totalRounds, scheduleCadence);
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
        router.push(`/leagues/${res.league.slug}`);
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
      {/* Left Column: Studio Form */}
      <form onSubmit={handleSubmit} className="lg:col-span-7 flex flex-col gap-6">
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

          {/* Format Selection (Tier 2 unboxed card pills) */}
          <div className="flex flex-col gap-2">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('leagueFormatLabel')}
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormat('circuit')}
                className={cn(
                  'flex flex-col gap-1 p-4 rounded-xl border text-left transition-all cursor-pointer',
                  format === 'circuit'
                    ? 'border-primary/60 bg-card shadow-xs font-semibold text-foreground'
                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">{t('formatCircuit')}</span>
                  {format === 'circuit' && <CheckCircle2 className="size-4 text-primary shrink-0" />}
                </div>
                <span className="text-xs text-muted-foreground leading-relaxed">
                  {t('formatCircuitDesc')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFormat('round_robin')}
                className={cn(
                  'flex flex-col gap-1 p-4 rounded-xl border text-left transition-all cursor-pointer',
                  format === 'round_robin'
                    ? 'border-primary/60 bg-card shadow-xs font-semibold text-foreground'
                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">{t('formatRoundRobin')}</span>
                  {format === 'round_robin' && <CheckCircle2 className="size-4 text-primary shrink-0" />}
                </div>
                <span className="text-xs text-muted-foreground leading-relaxed">
                  {t('formatRoundRobinDesc')}
                </span>
              </button>
            </div>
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
            <select
              id="club-select"
              value={clubId || ''}
              onChange={(e) => setClubId(e.target.value ? e.target.value : null)}
              className="h-11 px-3 rounded-xl bg-card border border-border/70 text-sm text-foreground focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 outline-none transition-colors"
            >
              <option value="">{t('independentLeagueOption')}</option>
              {clubs.map(({ club }) => (
                <option key={club.id} value={club.id}>
                  {club.name} {club.city ? `(${club.city})` : ''}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-muted-foreground">
              {t('affiliatedClubHelp')}
            </p>
          </div>

          {/* Out-of-club Guest Policy Toggle Card */}
          <div
            onClick={() => setAllowGuests(!allowGuests)}
            className="flex items-center justify-between p-3.5 sm:p-4 rounded-xl border border-border/40 bg-card/50 hover:bg-muted/20 hover:border-border/60 transition-colors cursor-pointer select-none"
          >
            <div className="flex items-center gap-3 min-w-0 pr-3">
              <Users className="size-4 text-primary shrink-0" />
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm font-semibold text-foreground">
                  {t('allowGuestsLabel')}
                </span>
                <span className="text-[11px] sm:text-xs text-muted-foreground">
                  {allowGuests ? t('allowGuestsEnabledDesc') : t('allowGuestsDisabledDesc')}
                </span>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={allowGuests}
              onClick={(e) => {
                e.stopPropagation();
                setAllowGuests(!allowGuests);
              }}
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none',
                allowGuests ? 'bg-primary' : 'bg-muted/50 border-border/60'
              )}
            >
              <span
                className={cn(
                  'pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out',
                  allowGuests ? 'translate-x-5' : 'translate-x-0'
                )}
              />
            </button>
          </div>

          {/* Approval Requirement Toggle Card */}
          <div
            onClick={() => setRequiresApproval(!requiresApproval)}
            className="flex items-center justify-between p-3.5 sm:p-4 rounded-xl border border-border/40 bg-card/50 hover:bg-muted/20 hover:border-border/60 transition-colors cursor-pointer select-none"
          >
            <div className="flex items-center gap-3 min-w-0 pr-3">
              <CheckCircle2 className="size-4 text-primary shrink-0" />
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm font-semibold text-foreground">
                  {t('requiresApprovalLabel')}
                </span>
                <span className="text-[11px] sm:text-xs text-muted-foreground">
                  {t('requiresApprovalDesc')}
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
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none',
                requiresApproval ? 'bg-primary' : 'bg-muted/50 border-border/60'
              )}
            >
              <span
                className={cn(
                  'pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out',
                  requiresApproval ? 'translate-x-5' : 'translate-x-0'
                )}
              />
            </button>
          </div>

          {/* Private League Toggle Card */}
          <div
            onClick={() => setIsPrivate(!isPrivate)}
            className="flex items-center justify-between p-3.5 sm:p-4 rounded-xl border border-border/40 bg-card/50 hover:bg-muted/20 hover:border-border/60 transition-colors cursor-pointer select-none"
          >
            <div className="flex items-center gap-3 min-w-0 pr-3">
              <Lock className="size-4 text-primary shrink-0" />
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm font-semibold text-foreground">
                  {t('privateLeagueLabel')}
                </span>
                <span className="text-[11px] sm:text-xs text-muted-foreground">
                  {t('privateLeagueDesc')}
                </span>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isPrivate}
              onClick={(e) => {
                e.stopPropagation();
                setIsPrivate(!isPrivate);
              }}
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none',
                isPrivate ? 'bg-primary' : 'bg-muted/50 border-border/60'
              )}
            >
              <span
                className={cn(
                  'pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out',
                  isPrivate ? 'translate-x-5' : 'translate-x-0'
                )}
              />
            </button>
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
              <Input
                id="season-rounds"
                type="number"
                min={1}
                max={50}
                value={totalRounds}
                onChange={(e) => handleTotalRoundsChange(parseInt(e.target.value, 10) || 1)}
                className="h-11 rounded-xl bg-card border-border/70 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="starts-at" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('startDateLabel')}
              </Label>
              <Input
                id="starts-at"
                type="date"
                value={startsAt}
                onChange={(e) => handleStartsAtChange(e.target.value)}
                className="h-11 rounded-xl bg-card border-border/70"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('cadenceLabel')}
              </Label>
              <div className="grid grid-cols-3 gap-1 bg-muted/20 p-1 rounded-xl border border-border/40">
                {(['weekly', 'biweekly', 'custom'] as ScheduleCadence[]).map((cadence) => (
                  <button
                    key={cadence}
                    type="button"
                    onClick={() => handleCadenceChange(cadence)}
                    className={cn(
                      'h-9 rounded-lg text-xs font-semibold transition-all capitalize',
                      scheduleCadence === cadence
                        ? 'bg-card text-foreground shadow-xs border border-border/60'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {cadence === 'weekly' ? t('cadenceWeekly') : cadence === 'biweekly' ? t('cadenceBiweekly') : t('cadenceCustom')}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="match-time" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('matchTimeLabel')}
              </Label>
              <Input
                id="match-time"
                type="time"
                value={cadenceTime}
                onChange={(e) => setCadenceTime(e.target.value)}
                className="h-11 rounded-xl bg-card border-border/70 font-mono"
              />
            </div>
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
                    <Clock className="size-3.5 text-muted-foreground" />
                    <Input
                      type="datetime-local"
                      value={rnd.date || ''}
                      onChange={(e) => handleRoundDateChange(rnd.roundNumber, e.target.value)}
                      className="h-9 text-xs rounded-lg bg-card/60 border-border/60 font-mono w-44"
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
              <Input
                id="best-n"
                type="number"
                min={1}
                max={totalRounds}
                value={bestNRounds ?? totalRounds}
                onChange={(e) => setBestNRounds(e.target.value ? parseInt(e.target.value, 10) : null)}
                className="h-11 rounded-xl bg-card border-border/70 font-mono"
              />
              <p className="text-[11px] text-muted-foreground">
                {t('bestNRoundsHelp', { total: totalRounds })}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="cutline" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('cutlineLabel')}
              </Label>
              <Input
                id="cutline"
                type="number"
                min={1}
                max={totalRounds * 2}
                value={qualificationCutoff ?? 8}
                onChange={(e) => setQualificationCutoff(e.target.value ? parseInt(e.target.value, 10) : null)}
                className="h-11 rounded-xl bg-card border-border/70 font-mono"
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

        {/* Submit Button */}
        <Button
          type="submit"
          disabled={submitting || !name.trim()}
          className="h-12 w-full rounded-2xl font-bold text-base shadow-sm enabled:active:scale-[0.99] transition-all flex items-center justify-center gap-2"
        >
          {submitting ? (
            <span>{isEdit ? t('saving') : t('creating')}</span>
          ) : (
            <>
              <span>{isEdit ? t('saveChanges') : t('createLeague')}</span>
              <ArrowRight className="size-4 rtl:-scale-x-100" />
            </>
          )}
        </Button>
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
  );
}
