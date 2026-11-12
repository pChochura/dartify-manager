'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatusBadge } from '@/components/StatusBadge';
import { RotateCcw, Sliders, X } from '@/components/icons';
import { cn } from '@/lib/utils';
import type {
  ExtendedStatsFilter,
  OpponentStatRecord,
  StatsContextFilter,
  StatsFormat,
  StatsOrigin,
  StatsPeriod,
  StatsStartScoreFilter,
} from '@/domain/player/extended-stats';

export interface ExtendedFilterBarLabels {
  sourceLabel: string;
  originAll: string;
  originDartify: string;
  originNakka: string;
  formatLabel: string;
  formatAll: string;
  formatSingles: string;
  formatDoubles: string;
  formatCricket: string;
  periodLabel: string;
  periodAll: string;
  periodLast10: string;
  periodLast30: string;
  periodLast100: string;
  period7d: string;
  period30d: string;
  period90d: string;
  period1y: string;
  filtersToggle: string;
  resetFilters: string;
  contextLabel: string;
  contextAll: string;
  contextWins: string;
  contextLosses: string;
  contextWithThrow: string;
  contextAgainstThrow: string;
  contextDeciding: string;
  startingScoreLabel: string;
  startingScoreAll: string;
  opponentLabel: string;
  opponentAll: string;
  activeBucketPrefix: string;
  clearBucket: string;
}

interface ExtendedFilterBarProps {
  filter: ExtendedStatsFilter;
  onChange: (next: ExtendedStatsFilter) => void;
  counts: { all: number; dartify: number; nakka: number };
  opponents: OpponentStatRecord[];
  labels: ExtendedFilterBarLabels;
}

export function ExtendedFilterBar({
  filter,
  onChange,
  counts,
  opponents,
  labels,
}: ExtendedFilterBarProps) {
  const [advancedOpen, setAdvancedOpen] = React.useState(false);

  const hasAdvancedActive =
    filter.context !== 'all' ||
    filter.startingScore !== 'all' ||
    filter.opponent !== 'all';

  const hasAnyActive =
    filter.origin !== 'all' ||
    filter.format !== 'all' ||
    filter.period !== 'all' ||
    hasAdvancedActive ||
    Boolean(filter.bucketRange);

  const handleReset = () => {
    onChange({
      origin: 'all',
      format: 'all',
      period: 'all',
      startingScore: 'all',
      context: 'all',
      opponent: 'all',
      bucketRange: null,
    });
  };

  const contextLabelText = React.useMemo(() => {
    switch (filter.context) {
      case 'wins':
        return labels.contextWins;
      case 'losses':
        return labels.contextLosses;
      case 'with_throw':
        return labels.contextWithThrow;
      case 'against_throw':
        return labels.contextAgainstThrow;
      case 'deciding':
        return labels.contextDeciding;
      default:
        return null;
    }
  }, [filter.context, labels]);

  const activeOpponentName = React.useMemo(() => {
    if (filter.opponent === 'all') return null;
    return (
      opponents.find((o) => o.key === filter.opponent)?.name ?? filter.opponent
    );
  }, [filter.opponent, opponents]);

  const activeFilterChips: Array<{
    key: string;
    label: string;
    onClear: () => void;
  }> = [];

  if (contextLabelText) {
    activeFilterChips.push({
      key: 'context',
      label: `${labels.contextLabel}: ${contextLabelText}`,
      onClear: () => onChange({ ...filter, context: 'all' }),
    });
  }
  if (filter.startingScore !== 'all') {
    activeFilterChips.push({
      key: 'score',
      label: `${labels.startingScoreLabel}: ${filter.startingScore}`,
      onClear: () => onChange({ ...filter, startingScore: 'all' }),
    });
  }
  if (activeOpponentName) {
    activeFilterChips.push({
      key: 'opponent',
      label: `${labels.opponentLabel}: ${activeOpponentName}`,
      onClear: () => onChange({ ...filter, opponent: 'all' }),
    });
  }
  if (filter.bucketRange) {
    activeFilterChips.push({
      key: 'bucket',
      label: `${labels.activeBucketPrefix}: ${filter.bucketRange.label}`,
      onClear: () => onChange({ ...filter, bucketRange: null }),
    });
  }

  const lastChipsRef = React.useRef(activeFilterChips);
  if (activeFilterChips.length > 0) {
    lastChipsRef.current = activeFilterChips;
  }
  const renderedChips =
    activeFilterChips.length > 0 ? activeFilterChips : lastChipsRef.current;

  return (
    <div className="border-b border-border/40 pb-4">
      {/* Row 1: Labeled Source Tabs + Responsive 2-col Select Grid + Drawer Action */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3">
        <div className="space-y-1">
          <span className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
            {labels.sourceLabel}
          </span>
          <Tabs
            value={filter.origin}
            onValueChange={(v) => onChange({ ...filter, origin: v as StatsOrigin })}
          >
            <TabsList variant="default" size="sm" className="grid grid-cols-3 w-full sm:w-auto sm:inline-flex">
              <TabsTrigger value="all" className="h-8 text-xs justify-center px-2.5">
                <span className="truncate">{labels.originAll}</span>
                <span className="ml-1 font-mono text-[10px] text-muted-foreground shrink-0">
                  {counts.all}
                </span>
              </TabsTrigger>
              <TabsTrigger value="dartify" className="h-8 text-xs justify-center px-2.5">
                <span className="truncate">{labels.originDartify}</span>
                <span className="ml-1 font-mono text-[10px] text-muted-foreground shrink-0">
                  {counts.dartify}
                </span>
              </TabsTrigger>
              <TabsTrigger value="nakka" className="h-8 text-xs justify-center px-2.5">
                <span className="truncate">{labels.originNakka}</span>
                <span className="ml-1 font-mono text-[10px] text-muted-foreground shrink-0">
                  {counts.nakka}
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-end gap-2.5">
          <div className="space-y-1">
            <span className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              {labels.formatLabel}
            </span>
            <Select
              value={filter.format}
              onValueChange={(v) => onChange({ ...filter, format: v as StatsFormat })}
            >
              <SelectTrigger className="h-8 w-full sm:w-[138px] text-xs px-2.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{labels.formatAll}</SelectItem>
                <SelectItem value="singles">{labels.formatSingles}</SelectItem>
                <SelectItem value="doubles">{labels.formatDoubles}</SelectItem>
                <SelectItem value="cricket">{labels.formatCricket}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              {labels.periodLabel}
            </span>
            <Select
              value={filter.period}
              onValueChange={(v) =>
                onChange({ ...filter, period: v as StatsPeriod, bucketRange: null })
              }
            >
              <SelectTrigger className="h-8 w-full sm:w-[152px] text-xs px-2.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{labels.periodAll}</SelectItem>
                <SelectItem value="last10">{labels.periodLast10}</SelectItem>
                <SelectItem value="last30">{labels.periodLast30}</SelectItem>
                <SelectItem value="last100">{labels.periodLast100}</SelectItem>
                <SelectItem value="7d">{labels.period7d}</SelectItem>
                <SelectItem value="30d">{labels.period30d}</SelectItem>
                <SelectItem value="90d">{labels.period90d}</SelectItem>
                <SelectItem value="1y">{labels.period1y}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div
            className={cn(
              'col-span-2 sm:col-span-1 flex items-center gap-2',
              hasAnyActive && 'justify-between sm:justify-start'
            )}
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAdvancedOpen((prev) => !prev)}
              className={cn(
                'h-8 flex-1 sm:flex-initial gap-1.5',
                (advancedOpen || hasAdvancedActive) && 'border-primary/50 text-foreground'
              )}
            >
              <Sliders className="size-3.5 shrink-0 text-muted-foreground" />
              <span>{labels.filtersToggle}</span>
              {hasAdvancedActive && (
                <span className="size-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
              )}
            </Button>

            {hasAnyActive && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleReset}
                className="h-8 gap-1.5 text-muted-foreground hover:text-foreground shrink-0"
              >
                <RotateCcw className="size-3.5 shrink-0" />
                <span>{labels.resetFilters}</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Always-visible Active Filter Summary Chips with smooth grid interpolation */}
      <div
        aria-hidden={activeFilterChips.length === 0}
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
          activeFilterChips.length > 0
            ? 'grid-rows-[1fr] opacity-100'
            : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 pt-3">
            {renderedChips.map((chip) => (
              <div key={chip.key} className="inline-flex items-center gap-1">
                <StatusBadge tone="brand">{chip.label}</StatusBadge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`${labels.clearBucket}: ${chip.label}`}
                  onClick={chip.onClear}
                  className="size-6"
                >
                  <X className="size-3" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Expandable Row 2: CSS Grid 0fr <-> 1fr Smooth Animation Drawer */}
      <div
        aria-hidden={!advancedOpen}
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
          advancedOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="pt-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-border/30">
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                {labels.contextLabel}
              </span>
              <Select
                value={filter.context}
                onValueChange={(v) =>
                  onChange({ ...filter, context: v as StatsContextFilter })
                }
              >
                <SelectTrigger className="h-8 w-full text-xs px-2.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{labels.contextAll}</SelectItem>
                  <SelectItem value="wins">{labels.contextWins}</SelectItem>
                  <SelectItem value="losses">{labels.contextLosses}</SelectItem>
                  <SelectItem value="with_throw">{labels.contextWithThrow}</SelectItem>
                  <SelectItem value="against_throw">{labels.contextAgainstThrow}</SelectItem>
                  <SelectItem value="deciding">{labels.contextDeciding}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                {labels.startingScoreLabel}
              </span>
              <Select
                value={filter.startingScore}
                onValueChange={(v) =>
                  onChange({ ...filter, startingScore: v as StatsStartScoreFilter })
                }
              >
                <SelectTrigger className="h-8 w-full text-xs px-2.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{labels.startingScoreAll}</SelectItem>
                  <SelectItem value="501">501</SelectItem>
                  <SelectItem value="301">301</SelectItem>
                  <SelectItem value="701">701</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                {labels.opponentLabel}
              </span>
              <Select
                value={filter.opponent}
                onValueChange={(v) => onChange({ ...filter, opponent: v })}
              >
                <SelectTrigger className="h-8 w-full text-xs px-2.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{labels.opponentAll}</SelectItem>
                  {opponents.slice(0, 40).map((opp) => (
                    <SelectItem key={opp.key} value={opp.key}>
                      {opp.name} ({opp.matches})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
