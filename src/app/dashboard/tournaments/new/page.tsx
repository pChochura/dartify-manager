'use client';

import { useState, type SetStateAction } from 'react';
import Link from 'next/link';
import { createTournamentAction } from '../actions';
import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { TournamentStructureVisualizer } from '@/components/TournamentStructureVisualizer';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { TournamentConfigurationFields } from '@/components/TournamentConfigurationFields';
import { TournamentPhasesEditor } from '@/components/TournamentPhasesEditor';
import { InlineNotice } from '@/components/InlineNotice';
import { createDefaultTournamentPhases, recommendGroupCount, serializeTournamentPhases, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';
import { 
  Trophy, 
  ArrowLeft, 
  Loader2, 
  Sparkles
} from 'lucide-react';

export default function NewTournamentPage() {
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');

  const [name, setName] = useState('');
  const [gameMode, setGameMode] = useState('501');
  const [bracketType, setBracketType] = useState('single_elimination');
  const [boardsCount, setBoardsCount] = useState(2);
  const [maxPlayers, setMaxPlayers] = useState(16);
  const [legsToWin, setLegsToWin] = useState(2);
  const [isPrivate, setIsPrivate] = useState(false);
  const [password, setPassword] = useState('');
  const [hasGroupReferees, setHasGroupReferees] = useState(true);
  const [registrationFields, setRegistrationFields] = useState<RegistrationFieldDefinition[]>([]);
  const [phases, setPhases] = useState(() =>
    createDefaultTournamentPhases('single_elimination', 16).map((phase) => ({
      ...phase,
      name: t(`brackets.${phase.format}`),
    }))
  );

  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleApplyPreset = (players: number, boards: number) => {
    updateMaxPlayers(players);
    setBoardsCount(boards);
  };

  const updateMaxPlayers = (value: SetStateAction<number>) => {
    setMaxPlayers((current) => {
      const next = typeof value === 'function' ? value(current) : value;
      if (next !== current) {
        setPhases((currentPhases) => currentPhases.map((phase) =>
          phase.format === 'groups' && phase.groupCount === recommendGroupCount(current)
            ? { ...phase, groupCount: recommendGroupCount(next) }
            : phase
        ));
      }
      return next;
    });
  };

  const updateBracketType = (value: SetStateAction<string>) => {
    setBracketType((current) => {
      const next = typeof value === 'function' ? value(current) : value;
      setPhases(createDefaultTournamentPhases(next as TournamentPhaseFormat, maxPlayers).map((phase) => ({
        ...phase,
        name: t(`brackets.${phase.format}`),
      })));
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError('');

    if (!name.trim()) {
      setServerError(t('nameRequired'));
      return;
    }

    setSubmitting(true);
    const formData = new FormData();
    formData.append('name', name);
    formData.append('game_mode', gameMode);
    formData.append('bracket_type', bracketType);
    formData.append('boards_count', boardsCount.toString());
    formData.append('max_players', maxPlayers.toString());
    formData.append('legs_to_win', legsToWin.toString());
    formData.append('is_private', isPrivate ? 'true' : 'false');
    if (password.trim()) {
      formData.append('password', password.trim());
    }
    formData.append('has_group_referees', hasGroupReferees ? 'true' : 'false');
    formData.append('phases', JSON.stringify(serializeTournamentPhases(phases)));
    formData.append('registration_fields', JSON.stringify(registrationFields));

    try {
      const res = await createTournamentAction(formData);
      if (res?.error) {
        setServerError(res.error);
        setSubmitting(false);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) {
        return; // Redirecting to tournament page
      }
      setServerError('An unexpected error occurred. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <AppFrame>
      <AppHeader>
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard">
            <ArrowLeft className="size-4" />
            <span>{t('backToDashboard')}</span>
          </Link>
        </Button>
        <LanguageSwitcher />
      </AppHeader>

      {/* Main Content */}
      <PageContainer>
        <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] shadow-sm overflow-hidden">
          <div className="flex flex-col gap-4 p-5 pb-4 sm:p-7 sm:pb-5 border-b border-border/40">
            <div className="w-11 h-11 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xs">
              <Trophy className="w-5 h-5" />
            </div>

            <div className="flex flex-col gap-1">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
                {t('createNewTitle')}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {t('createNewSubtitle')}
              </p>
            </div>
          </div>

          <div className="p-5 pt-6 sm:p-7 sm:pt-6">
            {serverError ? <InlineNotice className="mb-6">{serverError}</InlineNotice> : null}

            <form onSubmit={handleSubmit} className="flex flex-col gap-8">
              {/* Tournament Name */}
              <div className="flex flex-col gap-2">
                <Label htmlFor="name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('nameLabel')} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('namePlaceholder')}
                  required
                  className="h-12 text-base rounded-2xl bg-background/50 border-border/60 focus-visible:border-primary"
                  autoFocus
                />
              </div>

              {/* Quick Venue Presets */}
              <div className="flex flex-col gap-3 rounded-2xl border border-border/50 bg-muted/15 p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  <span>{t('quickPresets')}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { p: 8, b: 2, label: t('presets.p8b2') },
                    { p: 16, b: 2, label: t('presets.p16b2') },
                    { p: 16, b: 4, label: t('presets.p16b4') },
                    { p: 32, b: 4, label: t('presets.p32b4') },
                  ].map((preset) => {
                    const isActive = maxPlayers === preset.p && boardsCount === preset.b;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => handleApplyPreset(preset.p, preset.b)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all enabled:active:scale-[0.96] ${
                          isActive
                            ? 'border-primary bg-primary/15 text-primary shadow-xs'
                            : 'border-border/60 bg-card/60 text-muted-foreground hover:text-foreground hover:border-border'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2-Column Grid of Settings */}
              <TournamentConfigurationFields
                gameMode={gameMode}
                setGameMode={setGameMode}
                bracketType={bracketType}
                setBracketType={updateBracketType}
                boardsCount={boardsCount}
                setBoardsCount={setBoardsCount}
                maxPlayers={maxPlayers}
                setMaxPlayers={updateMaxPlayers}
                legsToWin={legsToWin}
                setLegsToWin={setLegsToWin}
                isPrivate={isPrivate}
                setIsPrivate={setIsPrivate}
                password={password}
                setPassword={setPassword}
                hasGroupReferees={hasGroupReferees}
                setHasGroupReferees={setHasGroupReferees}
                registrationFields={registrationFields}
                setRegistrationFields={setRegistrationFields}
                idPrefix="new-tournament"
                t={t}
              />

              <TournamentPhasesEditor
                phases={phases}
                setPhases={setPhases}
                playerCount={maxPlayers}
                baseGameMode={gameMode}
                t={t}
              />

              {/* Dynamic Interactive Tournament Structure Visualizer */}
              <TournamentStructureVisualizer
                playerCount={maxPlayers}
                boardsCount={boardsCount}
                phases={phases}
                baseGameMode={gameMode}
                baseLegsToWin={legsToWin}
                tournamentHasGroupReferees={hasGroupReferees}
                t={t}
              />

              {/* Submit Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-border/40">
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto rounded-xl px-6 font-semibold enabled:active:scale-[0.97]"
                >
                  <Link href="/dashboard">
                    {tCommon('cancel')}
                  </Link>
                </Button>

                <Button
                  type="submit"
                  size="lg"
                  disabled={submitting}
                  className="w-full sm:w-auto rounded-xl px-8 font-bold shadow-xs gap-2 enabled:active:scale-[0.97]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {t('submitting')}
                    </>
                  ) : (
                    <>
                      <Trophy className="w-4 h-4" />
                      {t('submitBtn')}
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </PageContainer>
    </AppFrame>
  );
}
