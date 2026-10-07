'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createTournamentAction } from '../actions';
import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { BracketPreview } from '@/components/BracketPreview';
import { 
  Trophy, 
  ArrowLeft, 
  Layers, 
  Target, 
  Users, 
  Flame, 
  Loader2, 
  AlertCircle,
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

  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleApplyPreset = (players: number, boards: number) => {
    setMaxPlayers(players);
    setBoardsCount(boards);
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
    <div className="min-h-screen bg-background text-foreground flex flex-col antialiased">
      {/* Top Header */}
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm font-medium transition-colors">
              <ArrowLeft className="w-4 h-4" />
              <span>{t('backToDashboard')}</span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
        <Card className="border border-border/70 bg-card/50 backdrop-blur-md shadow-xl rounded-3xl">
          <CardHeader className="p-8 pb-4 gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xs">
              <Trophy className="w-6 h-6" />
            </div>

            <div className="flex flex-col gap-1.5">
              <CardTitle className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {t('createNewTitle')}
              </CardTitle>
              <CardDescription className="text-sm">
                {t('createNewSubtitle')}
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="p-8 pt-2">
            {serverError && (
              <div className="flex items-center gap-3 p-4 mb-6 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <p>{serverError}</p>
              </div>
            )}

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
                  className="h-12 text-base rounded-2xl bg-background/60"
                  autoFocus
                />
              </div>

              {/* Quick Venue Presets */}
              <div className="flex flex-col gap-3 p-4.5 rounded-2xl bg-muted/20 border border-border/50">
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
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                          isActive
                            ? 'border-primary bg-primary/15 text-primary shadow-xs'
                            : 'border-border/70 bg-card/60 text-muted-foreground hover:text-foreground hover:border-border'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2-Column Grid of Settings */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Game Mode */}
                <div className="flex flex-col gap-2">
                  <Label htmlFor="game_mode" className="text-sm font-semibold flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-primary" />
                    {t('gameModeLabel')}
                  </Label>
                  <select
                    id="game_mode"
                    value={gameMode}
                    onChange={(e) => setGameMode(e.target.value)}
                    className="flex h-11 w-full rounded-xl border border-input bg-background/50 px-3.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-colors"
                  >
                    <option value="501">{t('modes.501')}</option>
                    <option value="301">{t('modes.301')}</option>
                    <option value="701">{t('modes.701')}</option>
                    <option value="cricket">{t('modes.cricket')}</option>
                  </select>
                  <span className="text-xs text-muted-foreground">
                    {t('gameModeDesc')}
                  </span>
                </div>

                {/* Bracket Format */}
                <div className="flex flex-col gap-2">
                  <Label htmlFor="bracket_type" className="text-sm font-semibold flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-primary" />
                    {t('bracketTypeLabel')}
                  </Label>
                  <select
                    id="bracket_type"
                    value={bracketType}
                    onChange={(e) => setBracketType(e.target.value)}
                    className="flex h-11 w-full rounded-xl border border-input bg-background/50 px-3.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-colors"
                  >
                    <option value="single_elimination">{t('brackets.single_elimination')}</option>
                    <option value="double_elimination">{t('brackets.double_elimination')}</option>
                    <option value="round_robin">{t('brackets.round_robin')}</option>
                    <option value="groups">{t('brackets.groups')}</option>
                  </select>
                  <span className="text-xs text-muted-foreground">
                    {t('bracketTypeDesc')}
                  </span>
                </div>

                {/* Physical Boards Count */}
                <div className="flex flex-col gap-2">
                  <Label htmlFor="boards_count" className="text-sm font-semibold flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-amber-500" />
                    {t('boardsCountLabel')}
                  </Label>
                  <Input
                    id="boards_count"
                    type="number"
                    min="1"
                    max="16"
                    value={boardsCount}
                    onChange={(e) => setBoardsCount(parseInt(e.target.value, 10) || 1)}
                    className="h-11 rounded-xl"
                  />
                  <span className="text-xs text-muted-foreground">
                    {t('boardsCountDesc')}
                  </span>
                </div>

                {/* Max Players - Flexible Number */}
                <div className="flex flex-col gap-2">
                  <Label htmlFor="max_players" className="text-sm font-semibold flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-emerald-500" />
                    {t('maxPlayersLabel')}
                  </Label>
                  <Input
                    id="max_players"
                    type="number"
                    min="2"
                    max="128"
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(parseInt(e.target.value, 10) || 2)}
                    className="h-11 rounded-xl"
                    placeholder={t('maxPlayersPlaceholder')}
                  />
                  <span className="text-xs text-muted-foreground">
                    {t('maxPlayersDesc')}
                  </span>
                </div>

                {/* Legs to Win */}
                <div className="flex flex-col gap-2 md:col-span-2">
                  <Label htmlFor="legs_to_win" className="text-sm font-semibold">
                    {t('legsToWinLabel')}
                  </Label>
                  <Input
                    id="legs_to_win"
                    type="number"
                    min="1"
                    max="10"
                    value={legsToWin}
                    onChange={(e) => setLegsToWin(parseInt(e.target.value, 10) || 1)}
                    className="h-11 rounded-xl"
                  />
                  <span className="text-xs text-muted-foreground">
                    {t('legsToWinDesc')}
                  </span>
                </div>
              </div>

              {/* Dynamic Bracket & Bye Simulation Preview */}
              <BracketPreview playerCount={maxPlayers} />

              {/* Submit Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-border/50">
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto rounded-xl px-6"
                >
                  <Link href="/dashboard">
                    {tCommon('cancel')}
                  </Link>
                </Button>

                <Button
                  type="submit"
                  size="lg"
                  disabled={submitting}
                  className="w-full sm:w-auto rounded-xl px-8 font-semibold shadow-md shadow-primary/20 gap-2"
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
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
