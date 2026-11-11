'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export type StatsMetricGridLayout = 'auto' | 'triple' | 'quad' | 'matrix6' | 'kpi6';

export interface GridBreakpointCols {
  base: number;
  sm: number;
  lg: number;
}

export interface ResolvedGridLayout {
  cols: GridBreakpointCols;
  gridClassName: string;
}

/**
 * Resolves the responsive CSS Grid column configuration for a given layout
 * preset and item count so every breakpoint forms a complete matrix.
 */
export function resolveGridLayoutConfig(
  itemCount: number,
  layout: StatsMetricGridLayout = 'auto'
): ResolvedGridLayout {
  if (layout === 'triple') {
    return {
      cols: { base: 3, sm: 3, lg: 3 },
      gridClassName: 'grid-cols-3',
    };
  }
  if (layout === 'quad') {
    return {
      cols: { base: 2, sm: 4, lg: 4 },
      gridClassName: 'grid-cols-2 sm:grid-cols-4',
    };
  }
  if (layout === 'matrix6') {
    return {
      cols: { base: 2, sm: 3, lg: 3 },
      gridClassName: 'grid-cols-2 sm:grid-cols-3',
    };
  }
  if (layout === 'kpi6') {
    return {
      cols: { base: 2, sm: 3, lg: 6 },
      gridClassName: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6',
    };
  }

  // 'auto' layout selects exact divisor breakpoints for common card counts
  if (itemCount <= 1) {
    return { cols: { base: 1, sm: 1, lg: 1 }, gridClassName: 'grid-cols-1' };
  }
  if (itemCount === 2) {
    return { cols: { base: 2, sm: 2, lg: 2 }, gridClassName: 'grid-cols-2' };
  }
  if (itemCount === 3) {
    return { cols: { base: 3, sm: 3, lg: 3 }, gridClassName: 'grid-cols-3' };
  }
  if (itemCount === 4) {
    return {
      cols: { base: 2, sm: 4, lg: 4 },
      gridClassName: 'grid-cols-2 sm:grid-cols-4',
    };
  }
  return {
    cols: { base: 2, sm: 3, lg: 3 },
    gridClassName: 'grid-cols-2 sm:grid-cols-3',
  };
}

/**
 * Computes responsive Tailwind visibility classes for invisible trailing filler
 * cells so even incomplete rows complete every row/column hairline junction.
 */
export function computeFillerVisibilityClasses(
  itemCount: number,
  cols: GridBreakpointCols
): string[] {
  if (itemCount <= 0) return [];

  const remainderFor = (c: number) => (c <= 1 ? 0 : (c - (itemCount % c)) % c);
  const fBase = remainderFor(cols.base);
  const fSm = remainderFor(cols.sm);
  const fLg = remainderFor(cols.lg);
  const maxFillers = Math.max(fBase, fSm, fLg);

  const classes: string[] = [];
  for (let i = 0; i < maxFillers; i++) {
    const showBase = i < fBase;
    const showSm = i < fSm;
    const showLg = i < fLg;

    const parts: string[] = [showBase ? 'block' : 'hidden'];
    if (showSm !== showBase) {
      parts.push(showSm ? 'sm:block' : 'sm:hidden');
    }
    if (showLg !== showSm) {
      parts.push(showLg ? 'lg:block' : 'lg:hidden');
    }
    classes.push(parts.join(' '));
  }

  return classes;
}

interface StatsMetricGridProps {
  layout?: StatsMetricGridLayout;
  className?: string;
  children: React.ReactNode;
}

/**
 * Full-bleed hairline-divided metric grid with closed top/bottom rules and
 * clipped outer top/left internal cell borders. Guarantees a complete grid at
 * all breakpoints without DIVIDE_X_ON_WRAPPING_GRID wrapping artifacts.
 */
export function StatsMetricGrid({
  layout = 'auto',
  className,
  children,
}: StatsMetricGridProps) {
  const childArray = React.Children.toArray(children);
  const resolved = resolveGridLayoutConfig(childArray.length, layout);
  const fillerClasses = computeFillerVisibilityClasses(
    childArray.length,
    resolved.cols
  );

  return (
    <div className={cn('overflow-hidden border-y border-border/40', className)}>
      <div className={cn('grid -ml-px -mt-px', resolved.gridClassName)}>
        {childArray}
        {fillerClasses.map((visClass, idx) => (
          <div
            key={`filler_${idx}`}
            aria-hidden="true"
            className={cn('border-l border-t border-border/40', visClass)}
          />
        ))}
      </div>
    </div>
  );
}

interface StatsMetricCellProps {
  className?: string;
  children: React.ReactNode;
}

/**
 * Standard centered metric cell inside `StatsMetricGrid`.
 */
export function StatsMetricCell({ className, children }: StatsMetricCellProps) {
  return (
    <div
      className={cn(
        'min-w-0 border-l border-t border-border/40 px-3 py-3 flex flex-col items-center justify-center text-center',
        className
      )}
    >
      {children}
    </div>
  );
}
