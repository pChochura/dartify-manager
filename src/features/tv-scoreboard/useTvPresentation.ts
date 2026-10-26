'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';

export type TVViewMode = 'split' | 'boards' | 'bracket' | 'groups';

const DEFAULT_ROTATION: TVViewMode[] = ['split', 'boards', 'bracket'];
const GROUPS_ROTATION: TVViewMode[] = ['split', 'boards', 'groups', 'bracket'];
const GROUPS_ONLY_ROTATION: TVViewMode[] = ['split', 'boards', 'groups'];
const ROTATE_EVERY_MS = 16_000;
const AD_ROTATE_EVERY_MS = 12_000;

/** Presentation-only state: view rotation, auto-scroll, clock, fullscreen, ad cycling, cast detection and keyboard shortcuts. */
export function useTvPresentation(options: {
  isInProgress: boolean;
  isCompleted?: boolean;
  isCasting?: boolean;
  adCount: number;
  fullscreenTarget: RefObject<HTMLElement>;
  hasGroups?: boolean;
  hasBracket?: boolean;
  onTriggerCast?: () => void;
}) {
  const {
    isInProgress,
    isCompleted = false,
    isCasting = false,
    adCount,
    fullscreenTarget,
    hasGroups = false,
    hasBracket = true,
    onTriggerCast,
  } = options;
  const [viewMode, setViewMode] = useState<TVViewMode>('split');
  const [completedViewMode, setCompletedViewMode] = useState<'podium' | 'bracket'>('podium');
  const [autoRotate, setAutoRotate] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [isCastReceiver, setIsCastReceiver] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState('');
  const [currentAdIndex, setCurrentAdIndex] = useState(0);
  const [origin, setOrigin] = useState('');

  const onTriggerCastRef = useRef(onTriggerCast);
  onTriggerCastRef.current = onTriggerCast;

  const rotationModes = useMemo(() => {
    if (hasGroups) {
      return hasBracket ? GROUPS_ROTATION : GROUPS_ONLY_ROTATION;
    }
    return DEFAULT_ROTATION;
  }, [hasGroups, hasBracket]);

  // Initialize clock, origin & parse URL flags (?mode=cast, ?autoscroll=true)
  useEffect(() => {
    setOrigin(window.location.origin);

    const params = new URLSearchParams(window.location.search);
    const isCast =
      params.get('mode') === 'cast' ||
      params.get('cast') === 'true' ||
      params.get('autoscroll') === 'true' ||
      window.self !== window.top ||
      /CrKey|Chromecast|GoogleTV|SmartTV|Tizen|WebOS|Android TV/i.test(navigator.userAgent);

    if (isCast) {
      setIsCastReceiver(true);
      setAutoRotate(true);
      setAutoScroll(true);
      try {
        window.focus();
      } catch {
        // ignore
      }
    } else {
      if (params.get('autoscroll') === 'false') {
        setAutoScroll(false);
      } else if (params.get('autoscroll') === 'true') {
        setAutoScroll(true);
      }
    }

    const tick = () => {
      const d = new Date();
      const pad = (n: number) => (n < 10 ? '0' + n : String(n));
      setCurrentTime(`${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  // When active casting is triggered, automatically engage TV mode, auto-scroll and rotation
  useEffect(() => {
    if (isCasting) {
      setIsCastReceiver(true);
      setAutoRotate(true);
      setAutoScroll(true);
    }
  }, [isCasting]);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Cycle views for in-progress tournaments
  useEffect(() => {
    if (!autoRotate || !isInProgress) return;
    const timer = setInterval(() => {
      setViewMode((current) => rotationModes[(rotationModes.indexOf(current) + 1) % rotationModes.length]);
    }, ROTATE_EVERY_MS);
    return () => clearInterval(timer);
  }, [autoRotate, isInProgress, rotationModes]);

  // Cycle podium & bracket for completed tournaments
  useEffect(() => {
    if (!autoRotate || !isCompleted) return;
    const timer = setInterval(() => {
      setCompletedViewMode((prev) => (prev === 'podium' ? 'bracket' : 'podium'));
    }, ROTATE_EVERY_MS);
    return () => clearInterval(timer);
  }, [autoRotate, isCompleted]);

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
      } else if (e.key === 's' || e.key === 'S') {
        setAutoScroll((prev) => !prev);
      } else if (e.key === 'c' || e.key === 'C') {
        onTriggerCastRef.current?.();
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
  const toggleAutoScroll = useCallback(() => setAutoScroll((prev) => !prev), []);

  return {
    viewMode,
    completedViewMode,
    autoRotate,
    autoScroll,
    isCastReceiver,
    isFullscreen,
    currentTime,
    currentAdIndex,
    origin,
    toggleFullscreen,
    selectView,
    toggleAutoRotate,
    toggleAutoScroll,
  };
}
