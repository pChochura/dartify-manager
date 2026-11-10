'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import {
  Shield,
  Calendar,
  Users,
} from '@/components/icons';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import type { PlannedNakkaLeagueImport } from '@/domain/integrations/nakka/types';
import { cn } from '@/lib/utils';

interface NakkaLeagueImportPreviewProps {
  preview: PlannedNakkaLeagueImport;
  className?: string;
}

export function NakkaLeagueImportPreview({
  preview,
  className,
}: NakkaLeagueImportPreviewProps) {
  const t = useTranslations('Leagues.importWholeNakka');

  return (
    <div className={cn('flex flex-col gap-4 min-w-0', className)}>
      {/* 1. League Identity Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-1">
        <div className="flex items-center gap-2 min-w-0">
          <Shield className="size-4 text-primary shrink-0" />
          <h3 className="font-bold text-sm sm:text-base text-foreground truncate">
            {preview.name}
          </h3>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Badge
            variant="secondary"
            className="text-[11px] font-semibold bg-primary/15 text-primary border border-primary/30"
          >
            {t('badgeCircuit')}
          </Badge>
        </div>
      </div>

      {/* 2. Canonical Divided Metric Strip (Dividers over nested boxes) */}
      <div className="flex items-stretch divide-x divide-border/40 border-y border-border/40 bg-muted/[0.04] text-center overflow-x-auto stylized-scrollbar py-2">
        <div className="flex-1 min-w-[85px] px-3 flex flex-col items-center justify-center gap-0.5">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider whitespace-nowrap">
            {t('metricFormat')}
          </span>
          <span className="font-mono font-bold text-xs sm:text-sm text-foreground">
            {t('badgeCircuit')}
          </span>
        </div>

        <div className="flex-1 min-w-[85px] px-3 flex flex-col items-center justify-center gap-0.5">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider whitespace-nowrap">
            {t('roundsMetric')}
          </span>
          <span className="font-mono font-bold text-xs sm:text-sm text-foreground">
            {preview.rounds.length}
          </span>
        </div>

        <div className="flex-1 min-w-[85px] px-3 flex flex-col items-center justify-center gap-0.5">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider whitespace-nowrap">
            {t('playersMetric')}
          </span>
          <span className="font-mono font-bold text-xs sm:text-sm text-foreground">
            {preview.players.length}
          </span>
        </div>

        <div className="flex-1 min-w-[85px] px-3 flex flex-col items-center justify-center gap-0.5">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider whitespace-nowrap">
            {t('winnerPointsMetric')}
          </span>
          <span className="font-mono font-bold text-xs sm:text-sm text-foreground">
            {preview.pointsScheme.placements.winner ?? 25} pt
          </span>
        </div>
      </div>

      {/* 3. Preview Content Tabs */}
      <Tabs defaultValue="rounds" className="w-full">
        <TabsList size="sm" className="mb-2">
          <TabsTrigger value="rounds">
            <Calendar className="size-3.5" />
            <span>{t('roundsTab', { count: preview.rounds.length })}</span>
          </TabsTrigger>
          <TabsTrigger value="players">
            <Users className="size-3.5" />
            <span>{t('playersTab', { count: preview.players.length })}</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB: Rounds & Schedule */}
        <TabsContent value="rounds" className="mt-0 outline-none">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-border/40 pb-1">
              <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                <Calendar className="size-3.5 text-primary" />
                <span>{t('roundsScheduleHeading')}</span>
              </span>
              <span className="text-[10px] font-mono text-muted-foreground">
                {preview.rounds.length} {t('roundsCount')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {preview.rounds.map((round) => (
                <div
                  key={round.tdid}
                  className="border border-border/40 rounded-xl p-2.5 bg-card/60 flex flex-col gap-1.5 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-foreground truncate flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-muted-foreground">
                        #{round.roundNumber}
                      </span>
                      <span className="truncate">{round.name}</span>
                    </span>
                    {round.status === 'completed' ? (
                      <Badge
                        variant="secondary"
                        className="text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0"
                      >
                        {t('roundCompleted')}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        {t('roundUpcoming')}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
                    <Calendar className="size-3 text-muted-foreground/70 shrink-0" />
                    <span>{round.date || t('tbdDate')}</span>
                    <span>•</span>
                    <span>{round.time || '19:00'}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* TAB: Players & Standings */}
        <TabsContent value="players" className="mt-0 outline-none">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-border/40 pb-1">
              <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                <Users className="size-3.5 text-primary" />
                <span>{t('standingsHeading')}</span>
              </span>
              <span className="text-[10px] font-mono text-muted-foreground">
                {preview.players.length} {t('participantsCount')}
              </span>
            </div>

            <div className="flex flex-col divide-y divide-border/20 text-xs">
              {preview.players.map((p) => (
                <div
                  key={p.lpid}
                  className="flex items-center justify-between py-1.5 gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[10px] text-muted-foreground w-6 text-right shrink-0">
                      #{p.rank}
                    </span>
                    <span
                      className={cn(
                        'font-medium truncate',
                        p.rank === 1 && 'font-bold text-foreground'
                      )}
                    >
                      {p.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 font-mono text-[11px]">
                    {p.threeDartAvg && (
                      <span className="text-muted-foreground/80">
                        {p.threeDartAvg.toFixed(1)} avg
                      </span>
                    )}
                    <span className="font-bold text-foreground min-w-[36px] text-right">
                      {p.totalPoints} pt
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
