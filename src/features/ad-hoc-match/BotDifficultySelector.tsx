'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { BOT_DIFFICULTY_LEVELS, type BotProfile } from '@/domain/match/bot/bot-profile';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sparkles } from '@/components/icons';
import { cn } from '@/lib/utils';

interface BotDifficultySelectorProps {
  selectedLevel: number;
  onSelectLevel: (level: number) => void;
  gameMode?: string;
}

export function BotDifficultySelector({
  selectedLevel,
  onSelectLevel,
  gameMode,
}: BotDifficultySelectorProps) {
  const t = useTranslations('AdHocMatch');
  const isCricket = gameMode?.startsWith('cricket');

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5 font-medium">
          <Sparkles className="size-3.5 text-primary" />
          <span>{t('botDifficultyLabel')}</span>
        </span>
        <span>{t('botLevelCount', { current: selectedLevel, total: BOT_DIFFICULTY_LEVELS.length })}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {BOT_DIFFICULTY_LEVELS.map((profile: BotProfile) => {
          const isSelected = profile.level === selectedLevel;

          return (
            <Button
              key={profile.level}
              type="button"
              variant="outline"
              onClick={() => onSelectLevel(profile.level)}
              className={cn(
                'h-auto flex items-center justify-between p-3 rounded-xl border text-left transition-all whitespace-normal',
                isSelected
                  ? 'border-primary bg-primary/10 text-foreground shadow-xs'
                  : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
              )}
            >
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-foreground">
                  {profile.defaultName}
                </span>
                <span className="text-xs text-muted-foreground">
                  {isCricket
                    ? t('botMprHint', { mpr: profile.cricketMpr.toFixed(1) })
                    : t('botAvgHint', {
                        avg: profile.targetAverage,
                        double: Math.round(profile.doubleRate * 100),
                      })}
                </span>
              </div>

              <Badge
                variant={isSelected ? 'default' : 'outline'}
                className="shrink-0 h-6 px-2 text-[11px] font-mono"
              >
                {isCricket ? `${profile.cricketMpr} MPR` : `${profile.targetAverage} AVG`}
              </Badge>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
