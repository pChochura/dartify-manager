'use client';

import React, { useState, useEffect, useCallback, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { cn } from '@/lib/utils';
import {
  calculateBracketConnectorLines,
  type BracketConnectorLine,
  type BracketRoundColumn,
} from './bracketConnectors';

export interface BracketConnectorSvgProps {
  lines: BracketConnectorLine[];
  markerPrefix?: string;
  className?: string;
}

function areConnectorLinesEqual(a: BracketConnectorLine[], b: BracketConnectorLine[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const lineA = a[i];
    const lineB = b[i];
    if (
      lineA.id !== lineB.id ||
      lineA.path !== lineB.path ||
      lineA.status !== lineB.status ||
      lineA.hasArrow !== lineB.hasArrow ||
      lineA.isActive !== lineB.isActive ||
      lineA.isChampion !== lineB.isChampion
    ) {
      return false;
    }
  }
  return true;
}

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

  const columnsRef = React.useRef(columns);
  columnsRef.current = columns;

  const championIdRef = React.useRef(championId);
  championIdRef.current = championId;

  const hasChampionPodiumRef = React.useRef(hasChampionPodium);
  hasChampionPodiumRef.current = hasChampionPodium;

  const isVisibleRef = React.useRef(isVisible);
  isVisibleRef.current = isVisible;

  const updateLines = useCallback(() => {
    const container = containerRef.current;
    if (!container || !isVisibleRef.current) return;
    const computed = calculateBracketConnectorLines(
      container,
      columnsRef.current,
      championIdRef.current,
      hasChampionPodiumRef.current
    );
    setLines((prev) => (areConnectorLinesEqual(prev, computed) ? prev : computed));
  }, [containerRef]);

  const updateLinesSync = useCallback(() => {
    const container = containerRef.current;
    if (!container || !isVisibleRef.current) return;
    const computed = calculateBracketConnectorLines(
      container,
      columnsRef.current,
      championIdRef.current,
      hasChampionPodiumRef.current
    );
    try {
      flushSync(() => {
        setLines((prev) => (areConnectorLinesEqual(prev, computed) ? prev : computed));
      });
    } catch {
      setLines((prev) => (areConnectorLinesEqual(prev, computed) ? prev : computed));
    }
  }, [containerRef]);

  // Recalculate when columns, champion, or visibility changes
  useEffect(() => {
    if (!isVisible) return;
    const raf = requestAnimationFrame(() => {
      updateLines();
    });
    return () => cancelAnimationFrame(raf);
  }, [columns, championId, hasChampionPodium, isVisible, updateLines]);

  // Recalculate on container and window resize
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !isVisible) return;

    let resizeObserver: ResizeObserver | null = null;
    let rafId: number | null = null;

    const scheduleUpdate = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        updateLines();
      });
    };

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        scheduleUpdate();
      });
      resizeObserver.observe(container);
    }

    const handleBeforePrint = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      updateLinesSync();
    };

    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('beforeprint', handleBeforePrint);

    let printMedia: MediaQueryList | null = null;
    let handlePrintChange: ((e: MediaQueryListEvent) => void) | null = null;
    if (typeof window.matchMedia === 'function') {
      printMedia = window.matchMedia('print');
      handlePrintChange = (e: MediaQueryListEvent) => {
        if (e.matches) {
          handleBeforePrint();
        }
      };
      printMedia.addEventListener('change', handlePrintChange);
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('beforeprint', handleBeforePrint);
      if (printMedia && handlePrintChange) {
        printMedia.removeEventListener('change', handlePrintChange);
      }
    };
  }, [isVisible, containerRef, updateLines, updateLinesSync]);

  return { lines, updateLines, updateLinesSync };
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
          <path d="M 1 2 L 7 5 L 1 8 z" fill="hsl(var(--primary))" className="print:fill-black" />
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
          <path d="M 1 2 L 7 5 L 1 8 z" fill="#f59e0b" className="print:fill-black" />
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
          <path d="M 1 2 L 7 5 L 1 8 z" fill="hsl(var(--muted-foreground) / 0.5)" className="print:fill-black" />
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
              ? "stroke-amber-500/80 stroke-[2] print:stroke-black print:stroke-[1.5]"
              : line.status === 'active'
              ? "stroke-primary/75 stroke-[2] print:stroke-black print:stroke-[1.5]"
              : "stroke-border/70 stroke-[1.5] print:stroke-black print:stroke-[1.5]",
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
