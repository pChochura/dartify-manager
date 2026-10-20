'use client';

import React, { useState, useEffect, useCallback, type RefObject } from 'react';
import { cn } from '@/lib/utils';
import {
  calculateBracketConnectorLines,
  type BracketConnectorLine,
  type BracketRoundColumn,
} from './bracketConnectors';

export function useBracketConnectorLines({
  containerRef,
  columns,
  championId,
  hasChampionPodium = true,
  isVisible = true,
}: {
  containerRef: RefObject<HTMLElement | null>;
  columns: BracketRoundColumn[];
  championId?: string | null;
  hasChampionPodium?: boolean;
  isVisible?: boolean;
}) {
  const [lines, setLines] = useState<BracketConnectorLine[]>([]);

  const updateLines = useCallback(() => {
    const container = containerRef.current;
    if (!container || !isVisible) return;
    const computed = calculateBracketConnectorLines(
      container,
      columns,
      championId,
      hasChampionPodium
    );
    setLines(computed);
  }, [containerRef, columns, championId, hasChampionPodium, isVisible]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !isVisible) return;

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        updateLines();
      });
      resizeObserver.observe(container);
    }

    const onResize = () => updateLines();
    window.addEventListener('resize', onResize);

    let mutationObserver: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined') {
      mutationObserver = new MutationObserver(() => {
        updateLines();
      });
      mutationObserver.observe(container, { attributes: true, attributeFilter: ['style', 'class'] });
      if (container.parentElement) {
        mutationObserver.observe(container.parentElement, { attributes: true, attributeFilter: ['style', 'class'] });
      }
    }

    const raf1 = requestAnimationFrame(() => {
      updateLines();
      requestAnimationFrame(() => {
        updateLines();
      });
    });

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      if (mutationObserver) mutationObserver.disconnect();
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(raf1);
    };
  }, [updateLines, isVisible, containerRef]);

  return { lines, updateLines };
}

export function BracketConnectorSvg({
  lines,
  markerPrefix = 'bracket',
  className,
}: {
  lines: BracketConnectorLine[];
  markerPrefix?: string;
  className?: string;
}) {
  const activeMarkerId = `${markerPrefix}-arrow-active`;
  const championMarkerId = `${markerPrefix}-arrow-champion`;
  const mutedMarkerId = `${markerPrefix}-arrow-muted`;

  return (
    <svg
      className={cn(
        "absolute inset-0 pointer-events-none w-full h-full z-0 overflow-visible",
        className
      )}
      style={{ minWidth: '100%', minHeight: '100%' }}
    >
      <defs>
        <marker
          id={activeMarkerId}
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 1 2 L 7 5 L 1 8 z" fill="hsl(var(--primary))" />
        </marker>
        <marker
          id={championMarkerId}
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 1 2 L 7 5 L 1 8 z" fill="#f59e0b" />
        </marker>
        <marker
          id={mutedMarkerId}
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 1 2 L 7 5 L 1 8 z" fill="hsl(var(--muted-foreground) / 0.5)" />
        </marker>
      </defs>

      {lines.map((line) => (
        <path
          key={line.id}
          d={line.path}
          fill="none"
          className={cn(
            "transition-colors duration-200",
            line.status === 'champion'
              ? "stroke-amber-500/80 stroke-[2]"
              : line.status === 'active'
              ? "stroke-primary/75 stroke-[2]"
              : "stroke-border/70 stroke-[1.5]",
            line.isChampion && !line.isActive && "[stroke-dasharray:4_3]"
          )}
          markerEnd={
            line.hasArrow
              ? line.status === 'champion'
                ? `url(#${championMarkerId})`
                : line.status === 'active'
                ? `url(#${activeMarkerId})`
                : `url(#${mutedMarkerId})`
              : undefined
          }
        />
      ))}
    </svg>
  );
}
