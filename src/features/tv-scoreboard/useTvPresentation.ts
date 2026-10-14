'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';

export type TVViewMode = 'split' | 'boards' | 'bracket' | 'queue' | 'groups';

const DEFAULT_ROTATION: TVViewMode[] = ['split', 'boards', 'bracket'];
const ROTATE_EVERY_MS = 22_000;
const AD_ROTATE_EVERY_MS = 12_000;

/** Presentation-only state: view rotation, clock, fullscreen, ad cycling and keyboard shortcuts. */
export function useTvPresentation(options: {
  isInProgress: boolean;
  adCount: number;
  fullscreenTarget: RefObject<HTMLElement>;
  hasGroups?: boolean;
}) {
  const { isInProgress, adCount, fullscreenTarget, hasGroups = false } = options;
  const [viewMode, setViewMode] = useState<TVViewMode>('split');
  const [autoRotate, setAutoRotate] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState('');
  const [currentAdIndex, setCurrentAdIndex] = useState(0);
  const [origin, setOrigin] = useState('');

  const rotationModes = useMemo(
    () =>
      hasGroups
        ? (['split', 'boards', 'groups', 'bracket'] as TVViewMode[])
        : DEFAULT_ROTATION,
    [hasGroups]
  );

  useEffect(() => {
    setOrigin(window.location.origin);
    const tick = () =>
      setCurrentTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (!autoRotate || !isInProgress) return;
    const timer = setInterval(() => {
      setViewMode((current) => rotationModes[(rotationModes.indexOf(current) + 1) % rotationModes.length]);
    }, ROTATE_EVERY_MS);
    return () => clearInterval(timer);
  }, [autoRotate, isInProgress, rotationModes]);

  useEffect(() => {
    if (adCount <= 1) return;
    const interval = setInterval(() => setCurrentAdIndex((prev) => (prev + 1) % adCount), AD_ROTATE_EVERY_MS);
    return () => clearInterval(interval);
  }, [adCount]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await (fullscreenTarget.current || document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Browsers may reject fullscreen requests; nothing to recover.
    }
  }, [fullscreenTarget]);

  const toggleFullscreenRef = useRef(toggleFullscreen);
  toggleFullscreenRef.current = toggleFullscreen;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'f' || e.key === 'F') {
        toggleFullscreenRef.current();
      } else if (e.key === ' ') {
        e.preventDefault();
        setAutoRotate((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  /** Picking a view manually stops the automatic rotation. */
  const selectView = useCallback((mode: TVViewMode) => {
    setViewMode(mode);
    setAutoRotate(false);
  }, []);

  const toggleAutoRotate = useCallback(() => setAutoRotate((prev) => !prev), []);

  return {
    viewMode,
    autoRotate,
    isFullscreen,
    currentTime,
    currentAdIndex,
    origin,
    toggleFullscreen,
    selectView,
    toggleAutoRotate,
  };
}
