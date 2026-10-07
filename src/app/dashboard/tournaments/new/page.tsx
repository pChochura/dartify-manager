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
      setServerError(t('nameLabel') + ' is required');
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
        <Card className="border border-border/70 bg-card/60 backdrop-blur-sm shadow-xl">
          <CardHeader className="p-8 pb-4 gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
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
              <div className="flex items-center gap-3 p-4 mb-6 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <p>{serverError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-8">
              {/* Tournament Name */}
              <div className="flex flex-col gap-2">
                <Label htmlFor="name" className="text-sm font-semibold">
                  {t('nameLabel')} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('namePlaceholder')}
                  required
                  className="h-11 text-base rounded-xl"
                  autoFocus
                />
              </div>

              {/* Quick Venue Presets */}
              <div className="flex flex-col gap-2.5 p-4 rounded-xl bg-muted/30 border border-border/50">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  <span>Quick Venue Presets</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleApplyPreset(8, 2)}
                    className={`rounded-lg text-xs ${maxPlayers === 8 && boardsCount === 2 ? 'border-primary text-primary bg-primary/5' : ''}`}
                  >
                    8 Players • 2 Boards (Fast)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleApplyPreset(16, 2)}
                    className={`rounded-lg text-xs ${maxPlayers === 16 && boardsCount === 2 ? 'border-primary text-primary bg-primary/5' : ''}`}
                  >
                    16 Players • 2 Boards (Standard)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleApplyPreset(16, 4)}
                    className={`rounded-lg text-xs ${maxPlayers === 16 && boardsCount === 4 ? 'border-primary text-primary bg-primary/5' : ''}`}
                  >
                    16 Players • 4 Boards (Double Speed)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleApplyPreset(32, 4)}
                    className={`rounded-lg text-xs ${maxPlayers === 32 && boardsCount === 4 ? 'border-primary text-primary bg-primary/5' : ''}`}
                  >
                    32 Players • 4 Boards (Championship)
                  </Button>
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

                {/* Max Players */}
                <div className="flex flex-col gap-2">
                  <Label htmlFor="max_players" className="text-sm font-semibold flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-emerald-500" />
                    {t('maxPlayersLabel')}
                  </Label>
                  <select
                    id="max_players"
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(parseInt(e.target.value, 10))}
                    className="flex h-11 w-full rounded-xl border border-input bg-background/50 px-3.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-colors"
                  >
                    <option value={4}>4 players (Semi-finals)</option>
                    <option value={8}>8 players (Quarter-finals)</option>
                    <option value={16}>16 players (Round of 16)</option>
                    <option value={32}>32 players (Round of 32)</option>
                    <option value={64}>64 players (Round of 64)</option>
                  </select>
                  <span className="text-xs text-muted-foreground">
                    {t('maxPlayersDesc')}
                  </span>
                </div>

                {/* Legs to Win */}
                <div className="flex flex-col gap-2">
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
