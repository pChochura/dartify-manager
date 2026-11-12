'use client';

import * as React from 'react';
import { X } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  resolveTrendRangeIndices,
  summarizeTrendRange,
  type TrendMetricKey,
  type TrendPoint,
  type TrendResolution,
  type TrendSeriesResult,
} from '@/domain/player/extended-stats';

export interface TrendTimeRange {
  start: number;
  end: number;
  label: string;
}

export interface PlayerTrendChartLabels {
  noData: string;
  seriesLabel: string;
  movingAvgLabel: string;
  baselineLabel: string;
  vsPrefix: string;
  winTag: string;
  lossTag: string;
  matchesInBucket: (count: number) => string;
  rangePointsInSelection: (count: number) => string;
  rangeAvgLabel: string;
  rangeMinMaxLabel: string;
  clickBucketHint: string;
  clickMatchHint: string;
  clearBucket: string;
  inspectPointAction: string;
  filterPeriodAction: string;
}

interface PlayerTrendChartSvgProps {
  series: TrendSeriesResult;
  metric: TrendMetricKey;
  resolution: TrendResolution;
  activeBucketStart?: number | null;
  activeRange?: TrendTimeRange | null;
  onPointClick?: (point: TrendPoint) => void;
  onRangeSelect?: (range: TrendTimeRange | null) => void;
  labels: PlayerTrendChartLabels;
  locale?: string;
}

const PAD_L = 38;
const PAD_R = 14;
const PAD_T = 16;
const PAD_B = 26;

function formatMetricValue(val: number, metric: TrendMetricKey): string {
  if (metric === 'co' || metric === 'legwin') return `${val.toFixed(1)}%`;
  if (metric === 'dpl') return val.toFixed(1);
  if (metric === 't80') return Number.isInteger(val) ? String(val) : val.toFixed(2);
  return val.toFixed(2);
}

export function PlayerTrendChartSvg({
  series,
  metric,
  resolution,
  activeBucketStart,
  activeRange,
  onPointClick,
  onRangeSelect,
  labels,
  locale,
}: PlayerTrendChartSvgProps) {
  const gradientId = React.useId();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const svgRef = React.useRef<SVGSVGElement | null>(null);
  const [containerWidth, setContainerWidth] = React.useState<number | null>(null);
  const [selectedIdx, setSelectedIdx] = React.useState<number | null>(null);
  const [dragPreview, setDragPreview] = React.useState<{
    startIdx: number;
    endIdx: number;
  } | null>(null);
  const dragRef = React.useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    anchorIdx: number;
    hasMoved: boolean;
    lockedAxis: 'x' | 'y' | null;
  } | null>(null);
  const suppressNextClickRef = React.useRef(false);

  const points = series.points;

  React.useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const nextW = Math.floor(el.getBoundingClientRect().width);
      if (nextW > 0) {
        setContainerWidth((prev) => (prev === nextW ? prev : nextW));
      }
    };

    updateWidth();

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => updateWidth());
    ro.observe(el);
    return () => ro.disconnect();
  }, [points.length]);

  React.useEffect(() => {
    setSelectedIdx(null);
    setDragPreview(null);
    dragRef.current = null;
  }, [points.length, metric, resolution]);

  const committedRangeIndices = React.useMemo(() => {
    if (activeRange) {
      return resolveTrendRangeIndices(points, activeRange.start, activeRange.end);
    }
    if (activeBucketStart !== null && activeBucketStart !== undefined) {
      const idx = points.findIndex((p) => p.startTimestamp === activeBucketStart);
      return idx >= 0 ? { startIdx: idx, endIdx: idx } : null;
    }
    return null;
  }, [points, activeRange, activeBucketStart]);

  const activeSelectionIndices = React.useMemo(() => {
    if (dragPreview) {
      return {
        lo: Math.min(dragPreview.startIdx, dragPreview.endIdx),
        hi: Math.max(dragPreview.startIdx, dragPreview.endIdx),
      };
    }
    if (committedRangeIndices) {
      return {
        lo: committedRangeIndices.startIdx,
        hi: committedRangeIndices.endIdx,
      };
    }
    return null;
  }, [dragPreview, committedRangeIndices]);

  const displayedRangeSummary = React.useMemo(() => {
    if (!activeSelectionIndices) return null;
    return summarizeTrendRange(
      points,
      activeSelectionIndices.lo,
      activeSelectionIndices.hi
    );
  }, [points, activeSelectionIndices]);

  const activePoint =
    selectedIdx !== null && points[selectedIdx]
      ? points[selectedIdx]
      : points.length > 0
      ? points[points.length - 1]
      : null;

  const hoveredPoint =
    !dragPreview && selectedIdx !== null && points[selectedIdx]
      ? points[selectedIdx]
      : null;

  const lastHoveredPointRef = React.useRef<TrendPoint | null>(null);
  if (hoveredPoint) {
    lastHoveredPointRef.current = hoveredPoint;
  }
  const visibleHoverPillPoint = hoveredPoint ?? lastHoveredPointRef.current;

  if (points.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-muted-foreground border-y border-border/30">
        {labels.noData}
      </div>
    );
  }

  // Exact 1:1 CSS pixel geometry so chart stretches full container width without scaling text or distorting dots
  const viewW = Math.max(280, containerWidth ?? 640);
  const viewH = viewW < 520 ? 196 : 224;
  const plotW = Math.max(120, viewW - PAD_L - PAD_R);
  const plotH = Math.max(80, viewH - PAD_T - PAD_B);

  const minVal = series.minVal;
  const maxVal = Math.max(minVal + 1, series.maxVal);
  const valRange = maxVal - minVal;

  const getX = (idx: number): number => {
    if (points.length === 1) return PAD_L + plotW / 2;
    return PAD_L + (idx / (points.length - 1)) * plotW;
  };

  const getY = (v: number): number => {
    const ratio = (v - minVal) / valRange;
    return PAD_T + plotH - Math.max(0, Math.min(1, ratio)) * plotH;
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
      ? `${primaryPath} L ${primaryCoords[primaryCoords.length - 1].x.toFixed(1)} ${(PAD_T + plotH).toFixed(1)} L ${primaryCoords[0].x.toFixed(1)} ${(PAD_T + plotH).toFixed(1)} Z`
      : '';

  const maPoints = primaryCoords.filter((c) => c.point.movingAvg !== null);
  const maPath =
    maPoints.length > 1
      ? maPoints
          .map(
            (c, i) =>
              `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${getY(c.point.movingAvg as number).toFixed(1)}`
          )
          .join(' ')
      : '';

  const yTicks = [0, 0.33, 0.67, 1].map((t) => {
    const val = minVal + t * valRange;
    return {
      val: Math.round(val),
      y: PAD_T + plotH - t * plotH,
    };
  });

  const maxXTicks = viewW < 480 ? 4 : viewW < 760 ? 6 : 9;
  const xTickIndices: number[] = [];
  if (points.length <= maxXTicks) {
    for (let i = 0; i < points.length; i++) xTickIndices.push(i);
  } else {
    const step = (points.length - 1) / (maxXTicks - 1);
    for (let k = 0; k < maxXTicks; k++) {
      xTickIndices.push(Math.round(k * step));
    }
  }

  const baselineY = series.overallAvg !== null ? getY(series.overallAvg) : null;
  const isBucketResolution =
    resolution === 'day' || resolution === 'week' || resolution === 'month';

  const formatSubtleContext = (pt: TrendPoint): string => {
    const dateStr = new Date(pt.startTimestamp).toLocaleDateString(locale || undefined, {
      month: 'short',
      day: 'numeric',
    });
    if (pt.opponentName) {
      const outcome = pt.scoreDisplay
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

  const getNearestIdx = (clientX: number): number => {
    if (!svgRef.current || points.length === 0) return 0;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const svgX = ((clientX - rect.left) / rect.width) * viewW;
    const clampedPlotX = Math.max(PAD_L, Math.min(PAD_L + plotW, svgX));
    const ratio = (clampedPlotX - PAD_L) / plotW;
    const nearestIdx =
      points.length === 1 ? 0 : Math.round(ratio * (points.length - 1));
    return Math.max(0, Math.min(points.length - 1, nearestIdx));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (points.length === 0) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressNextClickRef.current = false;
    const anchorIdx = getNearestIdx(e.clientX);
    setSelectedIdx(anchorIdx);

    if (!onRangeSelect || points.length < 2) return;

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      anchorIdx,
      hasMoved: false,
      lockedAxis: null,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (points.length === 0) return;
    const drag = dragRef.current;

    if (drag && e.pointerId === drag.pointerId) {
      const dx = Math.abs(e.clientX - drag.startX);
      const dy = Math.abs(e.clientY - drag.startY);

      if (drag.lockedAxis === null) {
        if (e.pointerType === 'touch') {
          if (dy > 8 && dy > dx * 1.15) {
            dragRef.current = null;
            setDragPreview(null);
            return;
          }
          if (dx >= 6 && dx >= dy) {
            drag.lockedAxis = 'x';
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore if pointer capture is unavailable
            }
          } else {
            return;
          }
        } else {
          if (dx < 5) return;
          drag.lockedAxis = 'x';
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore if pointer capture is unavailable
          }
        }
      }

      if (drag.lockedAxis === 'x') {
        drag.hasMoved = true;
        const currentIdx = getNearestIdx(e.clientX);
        setSelectedIdx(currentIdx);
        setDragPreview({ startIdx: drag.anchorIdx, endIdx: currentIdx });
      }
      return;
    }

    if (e.pointerType === 'mouse' && e.buttons === 0) {
      setSelectedIdx(getNearestIdx(e.clientX));
    }
  };

  const finishDrag = (e: React.PointerEvent<SVGSVGElement>, commit: boolean) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore if pointer capture already ended
    }

    if (drag.hasMoved) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 0);

      if (commit && onRangeSelect) {
        const finalIdx = getNearestIdx(e.clientX);
        const lo = Math.min(drag.anchorIdx, finalIdx);
        const hi = Math.max(drag.anchorIdx, finalIdx);
        if (hi > lo) {
          const summary = summarizeTrendRange(points, lo, hi);
          if (summary) {
            onRangeSelect({
              start: summary.startTimestamp,
              end: summary.endTimestamp,
              label: summary.rangeLabel,
            });
          }
        }
      }
      setSelectedIdx(null);
    }

    dragRef.current = null;
    setDragPreview(null);
  };

  const canActOnActivePoint =
    onPointClick &&
    activePoint &&
    (isBucketResolution || Boolean(activePoint.matchId));

  return (
    <div className="space-y-3">
      {/* Legend Strip */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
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

      {/* Dedicated Range / Active Point Readout Bar (fixed height + keyed crossfade) */}
      {displayedRangeSummary ? (
        <div
          key="readout-range"
          className="flex items-center justify-between gap-3 border-y border-border/30 py-2 text-xs min-h-[56px] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150"
        >
          <div className="min-w-0 flex-1">
            <p className="text-muted-foreground truncate leading-4">
              {displayedRangeSummary.rangeLabel} ·{' '}
              {resolution === 'leg' && displayedRangeSummary.pointCount > 1
                ? `${labels.rangePointsInSelection(displayedRangeSummary.pointCount)} · ${labels.matchesInBucket(displayedRangeSummary.matchCount)}`
                : labels.matchesInBucket(displayedRangeSummary.matchCount)}
            </p>
            <div className="flex items-baseline gap-x-3 mt-0.5 font-mono tabular-nums truncate">
              <span className="text-base font-bold text-foreground leading-6 whitespace-nowrap">
                {displayedRangeSummary.pointCount > 1 ? `${labels.rangeAvgLabel} ` : ''}
                {formatMetricValue(displayedRangeSummary.avg, metric)}
              </span>
              {displayedRangeSummary.pointCount > 1 && (
                <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                  {labels.rangeMinMaxLabel}{' '}
                  {formatMetricValue(displayedRangeSummary.min, metric)}–
                  {formatMetricValue(displayedRangeSummary.max, metric)}
                </span>
              )}
            </div>
          </div>

          {onRangeSelect && activeRange && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={Boolean(dragPreview)}
              onClick={() => onRangeSelect(null)}
              className="h-8 shrink-0 gap-1.5 transition-opacity duration-150 motion-reduce:transition-none"
            >
              <X className="size-3.5" />
              {labels.clearBucket}
            </Button>
          )}
        </div>
      ) : (
        activePoint && (
          <div
            key="readout-point"
            className="flex items-center justify-between gap-3 border-y border-border/30 py-2 text-xs min-h-[56px] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150"
          >
            <div className="min-w-0 flex-1">
              <p className="text-muted-foreground truncate leading-4">
                {formatSubtleContext(activePoint)}
              </p>
              <div className="flex items-baseline gap-2.5 mt-0.5 font-mono tabular-nums truncate">
                <span className="text-base font-bold text-foreground leading-6 whitespace-nowrap">
                  {formatMetricValue(activePoint.value, metric)}
                </span>
                {activePoint.movingAvg !== null && points.length > 1 && (
                  <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                    MA {formatMetricValue(activePoint.movingAvg, metric)}
                  </span>
                )}
              </div>
            </div>

            {canActOnActivePoint && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onPointClick(activePoint)}
                className="h-8 shrink-0"
              >
                {isBucketResolution ? labels.filterPeriodAction : labels.inspectPointAction}
              </Button>
            )}
          </div>
        )
      )}

      {/* Full-Width 1:1 Pixel SVG Plot Canvas */}
      <div ref={containerRef} className="relative w-full">
        {visibleHoverPillPoint && (
          <div
            aria-hidden={!hoveredPoint}
            className={cn(
              'pointer-events-none absolute top-0.5 right-3.5 z-10 max-w-[calc(100%-3.5rem)] rounded-lg border border-border/60 bg-card/95 backdrop-blur-xs px-2.5 py-1 text-[11px] shadow-xs truncate transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none',
              hoveredPoint
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 -translate-y-0.5'
            )}
          >
            <span className="text-muted-foreground">
              {formatSubtleContext(visibleHoverPillPoint)} ·{' '}
            </span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {formatMetricValue(visibleHoverPillPoint.value, metric)}
            </span>
          </div>
        )}
        {containerWidth === null ? (
          <div style={{ height: `${viewH}px` }} className="w-full" />
        ) : (
          <svg
            ref={svgRef}
            width={viewW}
            height={viewH}
            viewBox={`0 0 ${viewW} ${viewH}`}
            className={cn(
              'block w-full overflow-visible select-none touch-pan-y',
              onRangeSelect && points.length >= 2 && 'cursor-crosshair'
            )}
            style={{ height: `${viewH}px` }}
            role="img"
            aria-label={labels.seriesLabel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => finishDrag(e, true)}
            onPointerCancel={(e) => finishDrag(e, false)}
            onMouseLeave={() => {
              if (!dragRef.current) setSelectedIdx(null);
            }}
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
                  x2={viewW - PAD_R}
                  y2={tick.y}
                  stroke="hsl(var(--border))"
                  strokeOpacity="0.35"
                  strokeWidth="1"
                />
                <text
                  x={PAD_L - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  className="font-mono text-[11px]"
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
                x2={viewW - PAD_R}
                y2={baselineY}
                stroke="hsl(var(--muted-foreground))"
                strokeOpacity="0.55"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
            )}

            {/* Area Fill */}
            {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}

            {/* Selected / Dragged Range Band */}
            {activeSelectionIndices &&
              (() => {
                const startCoord = primaryCoords[activeSelectionIndices.lo];
                const endCoord = primaryCoords[activeSelectionIndices.hi];
                if (!startCoord || !endCoord) return null;
                const bandX = startCoord.x;
                const bandW = Math.max(2, endCoord.x - startCoord.x);
                return (
                  <g
                    pointerEvents="none"
                    className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150"
                  >
                    <rect
                      x={bandX}
                      y={PAD_T}
                      width={bandW}
                      height={plotH}
                      fill="hsl(var(--primary))"
                      fillOpacity="0.14"
                      className={
                        dragPreview
                          ? undefined
                          : 'transition-[x,width] duration-150 ease-out motion-reduce:transition-none'
                      }
                    />
                    <line
                      x1={startCoord.x}
                      y1={PAD_T}
                      x2={startCoord.x}
                      y2={PAD_T + plotH}
                      stroke="hsl(var(--primary))"
                      strokeOpacity="0.65"
                      strokeWidth="1.25"
                    />
                    {activeSelectionIndices.hi > activeSelectionIndices.lo && (
                      <line
                        x1={endCoord.x}
                        y1={PAD_T}
                        x2={endCoord.x}
                        y2={PAD_T + plotH}
                        stroke="hsl(var(--primary))"
                        strokeOpacity="0.65"
                        strokeWidth="1.25"
                      />
                    )}
                  </g>
                );
              })()}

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

            {/* Active Vertical Crosshair (only shown when hovering/scrubbing a point) */}
            {hoveredPoint &&
              (() => {
                const activeCoord = primaryCoords.find(
                  (c) => c.point.id === hoveredPoint.id
                );
                if (!activeCoord) return null;
                return (
                  <line
                    x1={activeCoord.x}
                    y1={PAD_T}
                    x2={activeCoord.x}
                    y2={PAD_T + plotH}
                    stroke="hsl(var(--border))"
                    strokeOpacity="0.8"
                    strokeWidth="1"
                  />
                );
              })()}

            {/* X-Axis Labels */}
            {xTickIndices.map((idx) => {
              const coord = primaryCoords[idx];
              if (!coord) return null;
              return (
                <text
                  key={`x-${idx}`}
                  x={coord.x}
                  y={viewH - 6}
                  textAnchor={
                    idx === 0 && points.length > 2
                      ? 'start'
                      : idx === points.length - 1 && points.length > 2
                      ? 'end'
                      : 'middle'
                  }
                  className="font-mono text-[11px]"
                  fill="hsl(var(--muted-foreground))"
                >
                  {coord.point.label}
                </text>
              );
            })}

            {/* Data Points & Hit Bands */}
            {primaryCoords.map((coord) => {
              const isSelected = hoveredPoint?.id === coord.point.id;
              const isInRange =
                activeSelectionIndices !== null &&
                coord.idx >= activeSelectionIndices.lo &&
                coord.idx <= activeSelectionIndices.hi;
              const isRangeEdge =
                activeSelectionIndices !== null &&
                (coord.idx === activeSelectionIndices.lo ||
                  coord.idx === activeSelectionIndices.hi);
              const showDot = points.length <= 32 || isSelected || isInRange;

              const halfStep =
                points.length > 1 ? plotW / (points.length - 1) / 2 : plotW / 2;
              const hitX = Math.max(PAD_L, coord.x - halfStep);
              const hitW = Math.min(viewW - PAD_R - hitX, halfStep * 2);

              return (
                <g
                  key={coord.point.id}
                  className={cn(
                    onPointClick && (!onRangeSelect || points.length < 2)
                      ? 'cursor-pointer'
                      : undefined
                  )}
                  onClick={() => {
                    if (suppressNextClickRef.current) {
                      suppressNextClickRef.current = false;
                      return;
                    }
                    setSelectedIdx(coord.idx);
                    onPointClick?.(coord.point);
                  }}
                >
                  <rect
                    x={hitX}
                    y={PAD_T}
                    width={Math.max(4, hitW)}
                    height={plotH}
                    fill="transparent"
                  />
                  {showDot && (
                    <circle
                      cx={coord.x}
                      cy={coord.y}
                      r={isRangeEdge || isSelected ? 5 : isInRange ? 3.75 : 3.25}
                      fill={
                        isRangeEdge
                          ? 'hsl(var(--foreground))'
                          : 'hsl(var(--primary))'
                      }
                      stroke="hsl(var(--card))"
                      strokeWidth={isSelected || isRangeEdge ? 2 : 1.25}
                      className="transition-[r,fill,stroke-width] duration-150 ease-out motion-reduce:transition-none"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Subtle interaction hint line */}
      {(onPointClick || onRangeSelect) && (
        <p className="text-[11px] text-muted-foreground">
          {isBucketResolution ? labels.clickBucketHint : labels.clickMatchHint}
        </p>
      )}
    </div>
  );
}
