'use client';

import React, { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  Clock,
  Play,
  RotateCw,
  Sparkles,
  Swords,
  Target,
  Trash,
  Trophy,
  Users,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { Counter } from '@/components/ui/counter';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { InlineNotice } from '@/components/InlineNotice';
import { MatchThrowsModal } from '@/features/match-details/MatchThrowsModal';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { BotDifficultySelector } from './BotDifficultySelector';
import {
  listRecentAdHocMatches,
  deleteAdHocMatch,
  saveAdHocMatch,
  type AdHocMatchSummary,
} from '@/lib/browser/adhoc-match-storage';
import { createAdHocMatchAction, deleteAdHocMatchAction } from '@/app/match/actions';
import { createInitialMatchSession } from '@/domain/match/session-engine';
import { getBotProfile, createBotPlayerId } from '@/domain/match/bot/bot-profile';
import type {
  AdHocGameMode,
  AdHocMatchConfig,
  AdHocOpponentType,
} from '@/domain/match/adhoc-types';
import { cn } from '@/lib/utils';

interface AdHocHubClientProps {
  currentUserId?: string | null;
  currentUserName?: string | null;
}

const X01_PRESETS = ['301', '501', '701'] as const;
const LEGS_PRESETS = [1, 2, 3, 5] as const;

export function AdHocHubClient({
  currentUserId,
  currentUserName,
}: AdHocHubClientProps) {
  const t = useTranslations('AdHocMatch');
  const router = useRouter();

  // Mode & Format state
  const [gameCategory, setGameCategory] = useState<'x01' | 'cricket'>('x01');
  const [x01Score, setX01Score] = useState<'301' | '501' | '701'>('501');
  const [cricketType, setCricketType] = useState<'standard' | 'cutthroat'>('standard');
  const [legsToWin, setLegsToWin] = useState<number>(2);

  // Opponent state
  const [opponentType, setOpponentType] = useState<AdHocOpponentType>('bot');
  const [player1Name, setPlayer1Name] = useState<string>(currentUserName || 'Player 1');
  const [player2Name, setPlayer2Name] = useState<string>('Player 2');
  const [botLevel, setBotLevel] = useState<number>(3);

  // Starter
  const [starterChoice, setStarterChoice] = useState<'p1' | 'p2' | 'random'>('p1');
  const [isStarting, setIsStarting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

  // Recent matches state
  const [recentMatches, setRecentMatches] = useState<AdHocMatchSummary[]>([]);

  useEffect(() => {
    setRecentMatches(listRecentAdHocMatches());
  }, []);

  const resolvedGameMode: AdHocGameMode =
    gameCategory === 'x01'
      ? x01Score
      : cricketType === 'cutthroat'
      ? 'cricket_cutthroat'
      : 'cricket_standard';

  const startingScore = gameCategory === 'x01' ? parseInt(x01Score, 10) : 0;

  const handleStartMatch = async () => {
    if (isStarting) return;
    setIsStarting(true);
    setErrorMessage(null);

    const botProfile = getBotProfile(botLevel);
    const resolvedP2Name =
      opponentType === 'bot'
        ? botProfile.defaultName
        : player2Name.trim() || 'Player 2';

    try {
      const res = await createAdHocMatchAction({
        gameMode: resolvedGameMode,
        legsToWin,
        player1Name: player1Name.trim() || 'Player 1',
        player1UserId: currentUserId || null,
        player2Name: resolvedP2Name,
        player2UserId: null,
        starterChoice,
        isBot: opponentType === 'bot',
        botLevel,
      });

      if (!res.success || !res.matchId) {
        setErrorMessage(res.error || 'Failed to start match.');
        setIsStarting(false);
        return;
      }

      const matchId = res.matchId;
      const tournamentId = res.tournamentId || 'adhoc';
      const p1Id = res.player1Id || currentUserId || `p1_${matchId.slice(0, 8)}`;
      const p2Id = res.player2Id || (opponentType === 'bot' ? createBotPlayerId(botLevel) : `p2_${matchId.slice(0, 8)}`);
      const starterPlayerId = res.starterId || (starterChoice === 'p2' ? p2Id : p1Id);

      const config: AdHocMatchConfig = {
        id: matchId,
        gameMode: resolvedGameMode,
        legsToWin,
        startingScore,
        opponentType,
        player1: {
          id: p1Id,
          name: player1Name.trim() || 'Player 1',
          isBot: false,
          registeredUserId: currentUserId || null,
        },
        player2: {
          id: p2Id,
          name: resolvedP2Name,
          isBot: opponentType === 'bot',
          botLevel: opponentType === 'bot' ? botLevel : undefined,
        },
        starterPlayerId,
        createdAt: new Date().toISOString(),
      };

      const initialSession = createInitialMatchSession({
        matchId: config.id,
        tournamentId,
        stationSessionId: `sess_${crypto.randomUUID().slice(0, 8)}`,
        player1Id: config.player1.id,
        player2Id: config.player2.id,
        gameMode: config.gameMode,
        legsToWin: config.legsToWin,
        starterPlayerId: config.starterPlayerId,
      });

      saveAdHocMatch(initialSession, config);
      router.push(`/play/${matchId}`);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to start match.';
      setErrorMessage(errorMsg);
      setIsStarting(false);
    }
  };

  const handleDeleteRecent = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteAdHocMatch(id);
    setRecentMatches(listRecentAdHocMatches());
    try {
      await deleteAdHocMatchAction(id);
    } catch (err) {
      console.error('Failed to delete ad-hoc match:', err);
    }
  };

  return (
    <AppFrame className="overflow-x-hidden min-h-screen">
      <AppHeader context={t('title')} backHref="/" />

      <PageContainer className="gap-6 py-6 sm:py-8">
        <PageHeading
          title={t('title')}
          description={t('heroDesc')}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Setup Card */}
          <div className="lg:col-span-8 flex flex-col gap-6 rounded-2xl border border-border/60 bg-card/40 p-5 sm:p-7 shadow-xs backdrop-blur-[2px]">
            {/* 1. Opponent Selection */}
            <div className="flex flex-col gap-2.5">
              <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5 uppercase tracking-wider">
                <Users className="size-3.5 text-muted-foreground" />
                <span>{t('opponentTypeLabel')}</span>
              </Label>

              <SegmentedControl<AdHocOpponentType>
                value={opponentType}
                onChange={setOpponentType}
                columns={2}
                options={[
                  { value: 'bot', label: t('opponentBot'), icon: Sparkles },
                  { value: 'pass_and_play', label: t('opponentPassAndPlay'), icon: Users },
                ]}
                ariaLabel={t('opponentTypeLabel')}
              />
            </div>

            {/* 2. Game Mode Selection */}
            <div className="flex flex-col gap-2.5">
              <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5 uppercase tracking-wider">
                <Target className="size-3.5 text-muted-foreground" />
                <span>{t('gameModeLabel')}</span>
              </Label>

              <SegmentedControl<'x01' | 'cricket'>
                value={gameCategory}
                onChange={setGameCategory}
                columns={2}
                options={[
                  { value: 'x01', label: t('modeX01'), icon: Target },
                  { value: 'cricket', label: t('modeCricket'), icon: Swords },
                ]}
                ariaLabel={t('gameModeLabel')}
              />
            </div>

            {/* 3. Mode Sub-options */}
            {gameCategory === 'x01' ? (
              <div className="flex flex-col gap-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t('startingScoreLabel')}
                </Label>
                <div className="grid grid-cols-3 gap-2 w-full">
                  {X01_PRESETS.map((score) => {
                    const isSelected = x01Score === score;
                    return (
                      <Button
                        key={score}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setX01Score(score)}
                        className={cn(
                          'h-9 rounded-xl border text-xs font-mono font-bold transition-all',
                          isSelected
                            ? 'border-border/60 bg-card text-foreground shadow-xs'
                            : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                        )}
                      >
                        {score}
                      </Button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t('cricketVariantLabel')}
                </Label>
                <SegmentedControl<'standard' | 'cutthroat'>
                  value={cricketType}
                  onChange={setCricketType}
                  columns={2}
                  options={[
                    { value: 'standard', label: t('cricketStandard') },
                    { value: 'cutthroat', label: t('cricketCutThroat') },
                  ]}
                  ariaLabel={t('cricketVariantLabel')}
                />
              </div>
            )}

            {/* 4. Legs to Win */}
            <div className="flex flex-col gap-2.5">
              <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Trophy className="size-3.5 text-muted-foreground" />
                <span>{t('legsToWinLabel')}</span>
              </Label>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <Counter
                  min={1}
                  max={21}
                  value={legsToWin}
                  onChange={setLegsToWin}
                  ariaLabel={t('legsToWinLabel')}
                  className="w-full sm:w-auto"
                />

                <div className="grid grid-cols-4 gap-1.5 w-full flex-1">
                  {LEGS_PRESETS.map((legs) => {
                    const isSelected = legsToWin === legs;
                    return (
                      <Button
                        key={legs}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setLegsToWin(legs)}
                        className={cn(
                          'h-8 rounded-lg border text-xs font-semibold transition-all',
                          isSelected
                            ? 'border-border/60 bg-card text-foreground shadow-xs font-bold'
                            : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground'
                        )}
                      >
                        {t('firstToLegs', { count: legs })}
                      </Button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 5. Player Names & Bot Difficulty */}
            {opponentType === 'pass_and_play' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-border/30 pt-4">
                <Field label={t('player1Label')}>
                  {(c) => (
                    <Input
                      {...c}
                      className="h-9"
                      value={player1Name}
                      onChange={(e) => setPlayer1Name(e.target.value)}
                      placeholder="Player 1"
                    />
                  )}
                </Field>

                <Field label={t('player2Label')}>
                  {(c) => (
                    <Input
                      {...c}
                      className="h-9"
                      value={player2Name}
                      onChange={(e) => setPlayer2Name(e.target.value)}
                      placeholder="Player 2"
                    />
                  )}
                </Field>
              </div>
            ) : (
              <div className="flex flex-col gap-4 border-t border-border/30 pt-4">
                <Field label={t('yourNameLabel')}>
                  {(c) => (
                    <Input
                      {...c}
                      className="h-9"
                      value={player1Name}
                      onChange={(e) => setPlayer1Name(e.target.value)}
                      placeholder="Player 1"
                    />
                  )}
                </Field>

                <BotDifficultySelector
                  selectedLevel={botLevel}
                  onSelectLevel={setBotLevel}
                  gameMode={resolvedGameMode}
                />
              </div>
            )}

            {/* 6. First to Throw */}
            <div className="flex flex-col gap-2 border-t border-border/30 pt-4">
              <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <RotateCw className="size-3.5 text-muted-foreground" />
                <span>{t('firstToThrowLabel')}</span>
              </Label>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStarterChoice('p1')}
                  className={cn(
                    'h-8 rounded-lg border text-xs font-semibold truncate px-2 transition-all',
                    starterChoice === 'p1'
                      ? 'border-border/60 bg-card text-foreground shadow-xs font-bold'
                      : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground'
                  )}
                >
                  {player1Name || 'P1'}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStarterChoice('p2')}
                  className={cn(
                    'h-8 rounded-lg border text-xs font-semibold truncate px-2 transition-all',
                    starterChoice === 'p2'
                      ? 'border-border/60 bg-card text-foreground shadow-xs font-bold'
                      : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground'
                  )}
                >
                  {opponentType === 'bot' ? 'DartBot' : player2Name || 'P2'}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStarterChoice('random')}
                  className={cn(
                    'h-8 rounded-lg border text-xs font-semibold truncate px-2 transition-all',
                    starterChoice === 'random'
                      ? 'border-border/60 bg-card text-foreground shadow-xs font-bold'
                      : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground'
                  )}
                >
                  {t('coinToss')}
                </Button>
              </div>
            </div>

            {/* 7. Primary Action Button */}
            <div className="border-t border-border/40 pt-4 flex flex-col gap-3">
              {errorMessage && (
                <InlineNotice tone="error">
                  {errorMessage}
                </InlineNotice>
              )}

              <Button
                type="button"
                onClick={handleStartMatch}
                disabled={isStarting}
                size="lg"
                className="w-full h-11 rounded-xl font-bold text-sm gap-2 bg-primary-solid text-primary-foreground hover:bg-primary-solid/90 shadow-sm"
              >
                <Play className="size-4" />
                <span>{isStarting ? t('starting') : t('startMatch')}</span>
              </Button>
            </div>
          </div>

          {/* Sidebar: Recent Matches Card */}
          <div className="lg:col-span-4 flex flex-col gap-3 rounded-2xl border border-border/60 bg-card/40 p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between pb-2 border-b border-border/40">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5 uppercase tracking-wider">
                <Clock className="size-3.5 text-muted-foreground" />
                <span>{t('recentMatchesTitle')}</span>
              </span>
              <span className="text-xs text-muted-foreground font-mono">
                {recentMatches.length}
              </span>
            </div>

            {recentMatches.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground leading-relaxed">
                {t('noRecentMatches')}
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-border/30">
                {recentMatches.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => setSelectedMatchId(m.id)}
                    className="py-3 flex items-center justify-between gap-2.5 hover:bg-muted/20 px-1.5 rounded-lg transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {m.config.gameMode.startsWith('cricket') ? (
                        <Swords className="size-4 text-muted-foreground shrink-0" />
                      ) : (
                        <Target className="size-4 text-muted-foreground shrink-0" />
                      )}

                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                          {m.config.player1.name} vs {m.config.player2.name}
                        </span>
                        <span className="text-[11px] text-muted-foreground font-mono">
                          {m.config.gameMode.toUpperCase()} • {t('legsToWinBadge', { count: m.config.legsToWin })}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {m.isCompleted ? t('completed') : t('inProgress')}
                      </span>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={(e) => handleDeleteRecent(m.id, e)}
                        className="size-7 p-0 rounded-md text-muted-foreground hover:text-destructive"
                      >
                        <Trash className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </PageContainer>

      {/* Match Stats Overlay Dialog */}
      <MatchThrowsModal
        isOpen={Boolean(selectedMatchId)}
        matchId={selectedMatchId}
        onClose={() => setSelectedMatchId(null)}
      />
    </AppFrame>
  );
}
