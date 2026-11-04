'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useTheme } from 'next-themes';

export type TVViewMode = 'split' | 'boards' | 'bracket' | 'groups';
export type TVCompletedViewMode = 'podium' | 'winner' | 'table' | 'bracket';

const DEFAULT_ROTATION: TVViewMode[] = ['split', 'boards', 'bracket'];
const GROUPS_ROTATION: TVViewMode[] = ['split', 'boards', 'groups', 'bracket'];
const GROUPS_ONLY_ROTATION: TVViewMode[] = ['split', 'boards', 'groups'];
const COMPLETED_ROTATION: TVCompletedViewMode[] = ['podium', 'winner', 'table', 'bracket'];
const COMPLETED_NO_BRACKET_ROTATION: TVCompletedViewMode[] = ['podium', 'winner', 'table'];
const ROTATE_EVERY_MS = 16_000;
const AD_ROTATE_EVERY_MS = 12_000;

/**
 * Creates an unthrottled Web Worker heartbeat timer that bypasses Chromium's
 * aggressive timer clamping in backgrounded contexts and Chromecast iframes (e.g. DashCast).
 */
function createResilientHeartbeat(callback: () => void, intervalMs: number): () => void {
  if (typeof window === 'undefined') return () => {};

  let worker: Worker | null = null;
  let objectUrl: string | null = null;
  let fallbackId: ReturnType<typeof setInterval> | null = null;

  try {
    const workerScript = `
      let timer = null;
      self.onmessage = function(e) {
        if (e.data === 'start') {
          if (timer) clearInterval(timer);
          timer = setInterval(function() {
            self.postMessage('tick');
          }, ${intervalMs});
        } else if (e.data === 'stop') {
          if (timer) clearInterval(timer);
          timer = null;
        }
      };
    `;
    const blob = new Blob([workerScript], { type: 'application/javascript' });
    objectUrl = URL.createObjectURL(blob);
    worker = new Worker(objectUrl);
    worker.onmessage = (e) => {
      if (e.data === 'tick') {
        callback();
      }
    };
    worker.postMessage('start');
  } catch {
    // If Web Worker or Blob URL creation is blocked, fallback safely to standard setInterval
    fallbackId = setInterval(callback, intervalMs);
  }

  return () => {
    if (fallbackId != null) {
      clearInterval(fallbackId);
    }
    if (worker) {
      try {
        worker.postMessage('stop');
        worker.terminate();
      } catch {
        // ignore
      }
    }
    if (objectUrl) {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
    }
  };
}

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
  const { setTheme } = useTheme();

  const [viewMode, setViewMode] = useState<TVViewMode>('split');
  const [completedViewMode, setCompletedViewMode] = useState<TVCompletedViewMode>('podium');
  const [isIdle, setIsIdle] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const resetIdle = () => {
      setIsIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => {
        setIsIdle(true);
      }, 6000);
    };
    resetIdle();
    window.addEventListener('mousemove', resetIdle, { passive: true });
    window.addEventListener('touchstart', resetIdle, { passive: true });
    window.addEventListener('keydown', resetIdle, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('mousemove', resetIdle);
      window.removeEventListener('touchstart', resetIdle);
      window.removeEventListener('keydown', resetIdle);
    };
  }, []);
  const [autoRotate, setAutoRotate] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [isCastReceiver, setIsCastReceiver] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState('');
  const [currentAdIndex, setCurrentAdIndex] = useState(0);
  const [origin, setOrigin] = useState('');
  const [rotateIntervalMs, setRotateIntervalMs] = useState(ROTATE_EVERY_MS);

  const onTriggerCastRef = useRef(onTriggerCast);
  onTriggerCastRef.current = onTriggerCast;

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const isInProgressRef = useRef(isInProgress);
  isInProgressRef.current = isInProgress;

  const isCompletedRef = useRef(isCompleted);
  isCompletedRef.current = isCompleted;

  const rotationModes = useMemo(() => {
    if (hasGroups) {
      return hasBracket ? GROUPS_ROTATION : GROUPS_ONLY_ROTATION;
    }
    return DEFAULT_ROTATION;
  }, [hasGroups, hasBracket]);

  const rotationModesRef = useRef(rotationModes);
  rotationModesRef.current = rotationModes;

  const completedRotationModes = useMemo(() => {
    return hasBracket ? COMPLETED_ROTATION : COMPLETED_NO_BRACKET_ROTATION;
  }, [hasBracket]);

  const completedRotationModesRef = useRef(completedRotationModes);
  completedRotationModesRef.current = completedRotationModes;

  const adCountRef = useRef(adCount);
  adCountRef.current = adCount;

  const lastViewRotationTimeRef = useRef(Date.now());
  const lastAdRotationTimeRef = useRef(Date.now());

  // Initialize clock, origin & parse URL flags (?mode=cast, ?autoscroll=true, ?autorotate=true, ?theme=..., ?lang=...)
  useEffect(() => {
    setOrigin(window.location.origin);

    const params = new URLSearchParams(window.location.search);
    const isCast =
      params.get('mode') === 'cast' ||
      params.get('cast') === 'true' ||
      params.get('autoscroll') === 'true' ||
      params.get('autorotate') === 'true' ||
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

      if (params.get('autorotate') === 'false') {
        setAutoRotate(false);
      } else if (params.get('autorotate') === 'true') {
        setAutoRotate(true);
      }
    }

    // Custom rotation interval override if specified (e.g. ?interval=16)
    const rawInterval = params.get('interval') || params.get('rotate_interval');
    if (rawInterval) {
      const parsed = Number(rawInterval);
      if (parsed > 0) {
        setRotateIntervalMs(parsed < 1000 ? parsed * 1000 : parsed);
      }
    }

    // Synchronize theme from URL query param if present
    const themeParam = params.get('theme');
    if (themeParam === 'dark' || themeParam === 'light') {
      try {
        setTheme(themeParam);
        localStorage.setItem('theme', themeParam);
      } catch {
        // ignore
      }
      document.documentElement.classList.remove('light', 'dark');
      document.documentElement.classList.add(themeParam);
      document.documentElement.style.colorScheme = themeParam;
    }

    // Synchronize language cookie if present in URL
    const langParam = params.get('lang') || params.get('locale');
    if (langParam === 'pl' || langParam === 'en') {
      try {
        document.cookie = `NEXT_LOCALE=${langParam}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
      } catch {
        // ignore
      }
    }

    // Reset rotation clock baseline on initial load
    lastViewRotationTimeRef.current = Date.now();
    lastAdRotationTimeRef.current = Date.now();
  }, [setTheme]);

  // When active casting is triggered from the local device, automatically engage TV mode, auto-scroll and rotation
  useEffect(() => {
    if (isCasting) {
      setIsCastReceiver(true);
      setAutoRotate(true);
      setAutoScroll(true);
      lastViewRotationTimeRef.current = Date.now();
    }
  }, [isCasting]);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Resilient 1000ms tick heartbeat driven by Web Worker:
  // Operates monotonically using Date.now() elapsed calculation so view cycling NEVER freezes or
  // restarts to 0 on component re-renders, poll cycles, or background iframe throttling.
  useEffect(() => {
    const formatTime = () => {
      const d = new Date();
      const pad = (n: number) => (n < 10 ? '0' + n : String(n));
      return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    };
    setCurrentTime(formatTime());

    const tick = () => {
      const now = Date.now();
      setCurrentTime(formatTime());

      // 1. View rotation (immune to re-renders & timer cancellation)
      if (autoRotateRef.current) {
        if (isInProgressRef.current) {
          if (now - lastViewRotationTimeRef.current >= rotateIntervalMs) {
            lastViewRotationTimeRef.current = now;
            const modes = rotationModesRef.current;
            if (modes.length > 0) {
              setViewMode((current) => {
                const idx = modes.indexOf(current);
                const nextIdx = idx >= 0 ? (idx + 1) % modes.length : 0;
                return modes[nextIdx];
              });
            }
          }
        } else if (isCompletedRef.current) {
          if (now - lastViewRotationTimeRef.current >= rotateIntervalMs) {
            lastViewRotationTimeRef.current = now;
            const cModes = completedRotationModesRef.current;
            if (cModes.length > 0) {
              setCompletedViewMode((current) => {
                const idx = cModes.indexOf(current);
                const nextIdx = idx >= 0 ? (idx + 1) % cModes.length : 0;
                return cModes[nextIdx];
              });
            }
          }
        }
      }

      // 2. Ad rotation
      if (adCountRef.current > 1) {
        if (now - lastAdRotationTimeRef.current >= AD_ROTATE_EVERY_MS) {
          lastAdRotationTimeRef.current = now;
          setCurrentAdIndex((prev) => (prev + 1) % adCountRef.current);
        }
      }
    };

    const cleanupHeartbeat = createResilientHeartbeat(tick, 1000);
    return () => cleanupHeartbeat();
  }, [rotateIntervalMs]);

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
        setAutoRotate((prev) => {
          const next = !prev;
          if (next) lastViewRotationTimeRef.current = Date.now();
          return next;
        });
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
    lastViewRotationTimeRef.current = Date.now();
  }, []);

  const selectCompletedView = useCallback((mode: TVCompletedViewMode) => {
    setCompletedViewMode(mode);
    setAutoRotate(false);
    lastViewRotationTimeRef.current = Date.now();
  }, []);

  const toggleAutoRotate = useCallback(() => {
    setAutoRotate((prev) => {
      const next = !prev;
      if (next) lastViewRotationTimeRef.current = Date.now();
      return next;
    });
  }, []);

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
    isIdle,
    toggleFullscreen,
    selectView,
    selectCompletedView,
    toggleAutoRotate,
    toggleAutoScroll,
  };
}
