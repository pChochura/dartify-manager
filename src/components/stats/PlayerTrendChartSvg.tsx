'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import type {
  TrendMetricKey,
  TrendPoint,
  TrendResolution,
  TrendSeriesResult,
} from '@/domain/player/extended-stats';

export interface PlayerTrendChartLabels {
  noData: string;
  seriesLabel: string;
  movingAvgLabel: string;
  baselineLabel: string;
  vsPrefix: string;
  winTag: string;
  lossTag: string;
  matchesInBucket: (count: number) => string;
  clickBucketHint: string;
  clickMatchHint: string;
  clearBucket: string;
}

interface PlayerTrendChartSvgProps {
  series: TrendSeriesResult;
  metric: TrendMetricKey;
  resolution: TrendResolution;
  activeBucketStart?: number | null;
  onPointClick?: (point: TrendPoint) => void;
  labels: PlayerTrendChartLabels;
  locale?: string;
}

const VIEW_W = 760;
const VIEW_H = 220;
const PAD_L = 44;
const PAD_R = 16;
const PAD_T = 18;
const PAD_B = 28;
const PLOT_W = VIEW_W - PAD_L - PAD_R;
const PLOT_H = VIEW_H - PAD_T - PAD_B;

function formatMetricValue(val: number, metric: TrendMetricKey): string {
  if (metric === 'co' || metric === 'legwin') return `${val.toFixed(1)}%`;
  if (metric === 'dpl') return val.toFixed(1);
  return val.toFixed(1);
}

export function PlayerTrendChartSvg({
  series,
  metric,
  resolution,
  activeBucketStart,
  onPointClick,
  labels,
  locale,
}: PlayerTrendChartSvgProps) {
  const gradientId = React.useId();
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);

  const points = series.points;
  const activePoint =
    hoveredIdx !== null && points[hoveredIdx]
      ? points[hoveredIdx]
      : points.length > 0
      ? points[points.length - 1]
      : null;

  if (points.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-muted-foreground border-y border-border/30">
        {labels.noData}
      </div>
    );
  }

  const minVal = series.minVal;
  const maxVal = Math.max(minVal + 1, series.maxVal);
  const valRange = maxVal - minVal;

  const getX = (idx: number): number => {
    if (points.length === 1) return PAD_L + PLOT_W / 2;
    return PAD_L + (idx / (points.length - 1)) * PLOT_W;
  };

  const getY = (v: number): number => {
    const ratio = (v - minVal) / valRange;
    return PAD_T + PLOT_H - Math.max(0, Math.min(1, ratio)) * PLOT_H;
  };

  const primaryCoords = points.map((p, idx) => ({
    x: getX(idx),
    y: getY(p.value),
    point: p,
    idx,
  }));

  const primaryPath = primaryCoords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    primaryCoords.length > 1
      ? `${primaryPath} L ${primaryCoords[primaryCoords.length - 1].x.toFixed(1)} ${(PAD_T + PLOT_H).toFixed(1)} L ${primaryCoords[0].x.toFixed(1)} ${(PAD_T + PLOT_H).toFixed(1)} Z`
      : '';

  const maPoints = primaryCoords.filter((c) => c.point.movingAvg !== null);
  const maPath =
    maPoints.length > 1
      ? maPoints
          .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${getY(c.point.movingAvg as number).toFixed(1)}`)
          .join(' ')
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const val = minVal + t * valRange;
    return {
      val: metric === 'co' || metric === 'legwin' ? Math.round(val) : Number(val.toFixed(0)),
      y: PAD_T + PLOT_H - t * PLOT_H,
    };
  });

  // Up to 7 evenly distributed X labels so mobile/desktop remain legible
  const maxXTicks = 7;
  const xTickIndices: number[] = [];
  if (points.length <= maxXTicks) {
    for (let i = 0; i < points.length; i++) xTickIndices.push(i);
  } else {
    const step = (points.length - 1) / (maxXTicks - 1);
    for (let k = 0; k < maxXTicks; k++) {
      xTickIndices.push(Math.round(k * step));
    }
  }

  const baselineY =
    series.overallAvg !== null ? getY(series.overallAvg) : null;

  const isBucketResolution = resolution === 'day' || resolution === 'week' || resolution === 'month';

  const formatSubtleContext = (pt: TrendPoint): string => {
    const dateStr = new Date(pt.startTimestamp).toLocaleDateString(locale || undefined, {
      month: 'short',
      day: 'numeric',
    });
    if (pt.opponentName) {
      const outcome =
        pt.scoreDisplay
          ? `(${pt.scoreDisplay})`
          : pt.isWinner === true
          ? `(${labels.winTag})`
          : pt.isWinner === false
          ? `(${labels.lossTag})`
          : '';
      return `${dateStr} · ${labels.vsPrefix} ${pt.opponentName} ${outcome}`.trim();
    }
    if (pt.matchesInBucket !== undefined) {
      return `${pt.label} · ${labels.matchesInBucket(pt.matchesInBucket)}`;
    }
    return dateStr;
  };

  return (
    <div className="space-y-2.5">
      {/* Legend & Live Hover Readout Strip (zero nested boxes) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3.5 h-0.5 bg-primary rounded-full shrink-0" />
            <span className="font-medium text-foreground">{labels.seriesLabel}</span>
          </span>
          {points.length > 1 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3.5 border-t border-dashed border-foreground/70 shrink-0" />
              <span>{labels.movingAvgLabel}</span>
            </span>
          )}
          {series.overallAvg !== null && (
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span className="inline-block w-3 border-t border-dotted border-muted-foreground shrink-0" />
              <span>
                {labels.baselineLabel}: {formatMetricValue(series.overallAvg, metric)}
              </span>
            </span>
          )}
        </div>

        {activePoint && (
          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
            <span className="text-muted-foreground">{formatSubtleContext(activePoint)}</span>
            <span className="font-mono font-semibold text-foreground">
              {formatMetricValue(activePoint.value, metric)}
            </span>
            {activePoint.movingAvg !== null && points.length > 1 && (
              <span className="font-mono text-muted-foreground">
                (MA {formatMetricValue(activePoint.movingAvg, metric)})
              </span>
            )}
          </div>
        )}
      </div>

      {/* SVG Plot Canvas */}
      <div className="w-full overflow-x-auto stylized-scrollbar">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="w-full min-w-[300px] h-48 sm:h-56 overflow-visible select-none"
          role="img"
          aria-label={labels.seriesLabel}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.18" />
              <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines & Y-Axis Labels */}
          {yTicks.map((tick, i) => (
            <g key={i}>
              <line
                x1={PAD_L}
                y1={tick.y}
                x2={VIEW_W - PAD_R}
                y2={tick.y}
                stroke="hsl(var(--border))"
                strokeOpacity="0.35"
                strokeWidth="1"
              />
              <text
                x={PAD_L - 8}
                y={tick.y + 3}
                textAnchor="end"
                className="font-mono text-[10px]"
                fill="hsl(var(--muted-foreground))"
              >
                {tick.val}
              </text>
            </g>
          ))}

          {/* Career Baseline */}
          {baselineY !== null && (
            <line
              x1={PAD_L}
              y1={baselineY}
              x2={VIEW_W - PAD_R}
              y2={baselineY}
              stroke="hsl(var(--muted-foreground))"
              strokeOpacity="0.55"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          )}

          {/* Area Fill */}
          {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}

          {/* Primary Series Polyline */}
          {primaryCoords.length > 1 && (
            <path
              d={primaryPath}
              fill="none"
              stroke="hsl(var(--primary))"
              strokeWidth="2.25"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Moving Average Polyline */}
          {maPath && (
            <path
              d={maPath}
              fill="none"
              stroke="hsl(var(--foreground))"
              strokeOpacity="0.7"
              strokeWidth="1.5"
              strokeDasharray="5 4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Active Vertical Crosshair */}
          {hoveredIdx !== null && primaryCoords[hoveredIdx] && (
            <line
              x1={primaryCoords[hoveredIdx].x}
              y1={PAD_T}
              x2={primaryCoords[hoveredIdx].x}
              y2={PAD_T + PLOT_H}
              stroke="hsl(var(--border))"
              strokeOpacity="0.8"
              strokeWidth="1"
            />
          )}

          {/* X-Axis Labels */}
          {xTickIndices.map((idx) => {
            const coord = primaryCoords[idx];
            if (!coord) return null;
            return (
              <text
                key={`x-${idx}`}
                x={coord.x}
                y={VIEW_H - 6}
                textAnchor={idx === 0 && points.length > 2 ? 'start' : idx === points.length - 1 && points.length > 2 ? 'end' : 'middle'}
                className="font-mono text-[10px]"
                fill="hsl(var(--muted-foreground))"
              >
                {coord.point.label}
              </text>
            );
          })}

          {/* Data Points & Wide Hit Strips */}
          {primaryCoords.map((coord) => {
            const isHovered = hoveredIdx === coord.idx;
            const isBucketSelected =
              activeBucketStart !== null &&
              activeBucketStart !== undefined &&
              coord.point.startTimestamp === activeBucketStart;
            const showDot =
              points.length <= 28 || isHovered || isBucketSelected;

            const halfStep =
              points.length > 1 ? PLOT_W / (points.length - 1) / 2 : PLOT_W / 2;
            const hitX = Math.max(PAD_L, coord.x - halfStep);
            const hitW = Math.min(VIEW_W - PAD_R - hitX, halfStep * 2);

            return (
              <g
                key={coord.point.id}
                className={cn(onPointClick ? 'cursor-pointer' : undefined)}
                onMouseEnter={() => setHoveredIdx(coord.idx)}
                onClick={() => onPointClick?.(coord.point)}
              >
                <rect
                  x={hitX}
                  y={PAD_T}
                  width={Math.max(4, hitW)}
                  height={PLOT_H}
                  fill="transparent"
                />
                {showDot && (
                  <circle
                    cx={coord.x}
                    cy={coord.y}
                    r={isHovered || isBucketSelected ? 5 : 3}
                    fill={
                      isBucketSelected
                        ? 'hsl(var(--foreground))'
                        : 'hsl(var(--primary))'
                    }
                    stroke="hsl(var(--card))"
                    strokeWidth={isHovered || isBucketSelected ? 2 : 1.25}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Subtle interaction hint line */}
      {onPointClick && (
        <p className="text-[11px] text-muted-foreground">
          {isBucketResolution ? labels.clickBucketHint : labels.clickMatchHint}
        </p>
      )}
    </div>
  );
}
