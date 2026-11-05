'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import { useLocale } from 'next-intl';
import { useShareOrigin } from '@/features/sharing/useShareOrigin';

export type CastConnectionState = 'idle' | 'connecting' | 'connected' | 'error';
export type DevicePlatform = 'android' | 'ios' | 'desktop';

interface CastSessionLike {
  getCastDevice?: () => { friendlyName?: string };
  sendMessage?: (namespace: string, message: unknown) => Promise<void>;
  endSession?: (stopCasting: boolean) => void;
}

interface CastContextLike {
  setOptions: (options: { receiverApplicationId: string; autoJoinPolicy?: unknown }) => void;
  requestSession: () => Promise<void>;
  getCurrentSession: () => CastSessionLike | null;
  endCurrentSession: (stopCasting: boolean) => void;
  addEventListener: (eventType: string, handler: (event: unknown) => void) => void;
  removeEventListener: (eventType: string, handler: (event: unknown) => void) => void;
}

interface WindowWithCast extends Window {
  cast?: {
    framework: {
      CastContext: {
        getInstance: () => CastContextLike;
      };
      CastContextEventType: {
        SESSION_STATE_CHANGED: string;
      };
      SessionState: {
        NO_SESSION: string;
        SESSION_STARTING: string;
        SESSION_STARTED: string;
        SESSION_START_FAILED: string;
        SESSION_ENDING: string;
        SESSION_ENDED: string;
        SESSION_RESUMED: string;
      };
    };
  };
  chrome?: {
    cast?: {
      AutoJoinPolicy?: {
        TAB_AND_ORIGIN_SCOPED: unknown;
        ORIGIN_SCOPED: unknown;
      };
      media?: {
        DEFAULT_MEDIA_RECEIVER_APP_ID?: string;
      };
    };
  };
  __onGCastApiAvailable?: (isAvailable: boolean) => void;
  PresentationRequest?: new (urls: string[]) => {
    start: () => Promise<{
      terminate: () => void;
      addEventListener: (type: string, listener: () => void) => void;
    }>;
  };
}

function getPlatform(): DevicePlatform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  return 'desktop';
}

const DASHCAST_APP_ID = '84912283';
const DASHCAST_NAMESPACE = 'urn:x-cast:com.madmod.dashcast';

export function useTvCast(tournamentSlugOrId: string) {
  const { effectiveOrigin, lanIp } = useShareOrigin();
  const { theme, resolvedTheme } = useTheme();
  const locale = useLocale();

  const activeTheme = resolvedTheme || theme || 'dark';
  const activeLocale = locale || 'en';

  const [connectionState, setConnectionState] = useState<CastConnectionState>('idle');
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [platform, setPlatform] = useState<DevicePlatform>('desktop');
  const [isCastSupported, setIsCastSupported] = useState(false);

  const activePresentationConn = useRef<{ terminate?: () => void; close?: () => void } | null>(null);
  const isStoppingRef = useRef(false);
  const hasSentCastRef = useRef(false);

  const sendDashCastMessage = useCallback((session: CastSessionLike, url: string) => {
    if (!session?.sendMessage || !url || hasSentCastRef.current) return;
    // Set synchronously to prevent concurrent duplicate invocations
    hasSentCastRef.current = true;

    let attempts = 0;
    const maxAttempts = 12;

    const transmit = async () => {
      if (isStoppingRef.current || !session?.sendMessage) return;
      try {
        await session.sendMessage(DASHCAST_NAMESPACE, JSON.stringify({ url, force: true }));
      } catch {
        attempts += 1;
        if (attempts < maxAttempts && !isStoppingRef.current) {
          setTimeout(transmit, 500);
        }
      }
    };

    // Give DashCast receiver 350ms initial boot window to register its message bus, then transmit with retry until acknowledged
    setTimeout(transmit, 350);
  }, []);

  const resolvedOrigin = useMemo(() => {
    if (!effectiveOrigin) return '';
    if (lanIp && (effectiveOrigin.includes('localhost') || effectiveOrigin.includes('127.0.0.1'))) {
      return effectiveOrigin.replace(/localhost|127\.0\.0\.1/, lanIp);
    }
    return effectiveOrigin;
  }, [effectiveOrigin, lanIp]);

  const castUrl = useMemo(() => {
    if (!resolvedOrigin) return '';
    const params = new URLSearchParams({
      mode: 'cast',
      autoscroll: 'true',
      autorotate: 'true',
      theme: activeTheme,
      lang: activeLocale,
    });
    return `${resolvedOrigin}/tv/${tournamentSlugOrId}?${params.toString()}`;
  }, [resolvedOrigin, tournamentSlugOrId, activeTheme, activeLocale]);

  // Track active Cast URL reference
  const prevCastUrlRef = useRef(castUrl);
  useEffect(() => {
    prevCastUrlRef.current = castUrl;
  }, [castUrl]);

  // Detect platform capabilities and setup Google Cast Web Sender SDK if available
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Never initialize sender SDK on receiver devices or iframe kiosks
    const params = new URLSearchParams(window.location.search);
    const isReceiver =
      params.get('mode') === 'cast' ||
      params.get('cast') === 'true' ||
      window.self !== window.top ||
      /CrKey|Chromecast/i.test(navigator.userAgent);

    if (isReceiver) {
      setIsCastSupported(false);
      return;
    }

    const win = window as WindowWithCast;
    const currentPlatform = getPlatform();
    setPlatform(currentPlatform);

    const hasPresentation = Boolean(win.PresentationRequest);
    setIsCastSupported(hasPresentation || Boolean(win.cast?.framework));

    // Set default presentation request for Chromium browser Cast menu if available
    if (
      castUrl &&
      win.PresentationRequest &&
      typeof navigator !== 'undefined' &&
      'presentation' in navigator
    ) {
      try {
        const appId = process.env.NEXT_PUBLIC_CHROMECAST_APP_ID || DASHCAST_APP_ID;
        const req = new win.PresentationRequest([`cast:${appId}`, 'cast:CC1AD845', castUrl]);

        (req as unknown as { onconnectionavailable?: (e: { connection: unknown }) => void }).onconnectionavailable =
          (e: { connection: unknown }) => {
            const conn = e.connection as {
              send?: (data: string) => void;
              terminate?: () => void;
              close?: () => void;
              addEventListener: (type: string, listener: () => void) => void;
              state?: string;
            };
            activePresentationConn.current = conn;
            setConnectionState('connected');
            setDeviceName('Chromecast');

            const sendUrl = () => {
              if (castUrl && conn.send) {
                try {
                  conn.send(JSON.stringify({ url: castUrl, force: true }));
                } catch {
                  // ignore
                }
              }
            };
            if (conn.state === 'connected') sendUrl();
            else conn.addEventListener('connect', sendUrl);

            conn.addEventListener('terminate', () => {
              setConnectionState('idle');
              setDeviceName(null);
              activePresentationConn.current = null;
            });
            conn.addEventListener('close', () => {
              setConnectionState('idle');
              setDeviceName(null);
              activePresentationConn.current = null;
            });
          };

        const navWithPresentation = navigator as unknown as { presentation?: { defaultRequest?: unknown } };
        if (navWithPresentation.presentation) {
          navWithPresentation.presentation.defaultRequest = req;
        }
      } catch {
        // ignore
      }
    }

    let cleanupContextListener: (() => void) | null = null;

    const setupCastContext = () => {
      if (!win.cast?.framework?.CastContext) return;
      try {
        const context = win.cast.framework.CastContext.getInstance();
        const appId = process.env.NEXT_PUBLIC_CHROMECAST_APP_ID || DASHCAST_APP_ID;

        context.setOptions({
          receiverApplicationId: appId,
          autoJoinPolicy: win.chrome?.cast?.AutoJoinPolicy?.ORIGIN_SCOPED,
        });

        setIsCastSupported(true);

        const onSessionChange = (event: unknown) => {
          const castFramework = win.cast?.framework;
          const SessionState = castFramework?.SessionState;
          const state = (event as { sessionState?: string } | undefined)?.sessionState;

          if (isStoppingRef.current) {
            setConnectionState('idle');
            setDeviceName(null);
            return;
          }

          if (
            state === SessionState?.SESSION_ENDING ||
            state === SessionState?.SESSION_ENDED ||
            state === SessionState?.NO_SESSION ||
            state === SessionState?.SESSION_START_FAILED
          ) {
            setConnectionState('idle');
            setDeviceName(null);
            return;
          }

          if (
            state === SessionState?.SESSION_STARTED ||
            state === SessionState?.SESSION_RESUMED
          ) {
            const session = context.getCurrentSession();
            setConnectionState('connected');
            setDeviceName(session?.getCastDevice?.()?.friendlyName || 'Chromecast');
            return;
          }

          const session = context.getCurrentSession();
          if (session) {
            setConnectionState('connected');
            setDeviceName(session.getCastDevice?.()?.friendlyName || 'Chromecast');
          } else {
            setConnectionState('idle');
            setDeviceName(null);
          }
        };

        const eventType = win.cast.framework.CastContextEventType.SESSION_STATE_CHANGED;
        context.addEventListener(eventType, onSessionChange);
        cleanupContextListener = () => {
          try {
            context.removeEventListener(eventType, onSessionChange);
          } catch {
            // ignore
          }
        };

        const existing = context.getCurrentSession();
        if (existing && !isStoppingRef.current) {
          setConnectionState('connected');
          setDeviceName(existing.getCastDevice?.()?.friendlyName || 'Chromecast');
        }
      } catch {
        // Fallback silently if SDK options fail
      }
    };

    if (win.cast?.framework?.CastContext) {
      setupCastContext();
    }
    win.__onGCastApiAvailable = (isAvailable: boolean) => {
      if (isAvailable) setupCastContext();
    };

    // Inject Google Cast script if not already present
    const SCRIPT_ID = 'google-cast-sender-script';
    if (!document.getElementById(SCRIPT_ID)) {
      const script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
      script.async = true;
      document.head.appendChild(script);
    }

    return () => {
      if (cleanupContextListener) {
        cleanupContextListener();
      }
    };
  }, [castUrl]);

  const startCast = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const win = window as WindowWithCast;
    const appId = process.env.NEXT_PUBLIC_CHROMECAST_APP_ID || DASHCAST_APP_ID;
    const currentPlatform = getPlatform();

    // iOS WebKit does not allow websites to communicate with Google Cast
    if (currentPlatform === 'ios') {
      setConnectionState('idle');
      return;
    }

    // Reset transmission guard for the new session
    hasSentCastRef.current = false;
    isStoppingRef.current = false;

    // Resolve URL target to remote-accessible IP if currently localhost
    let targetUrl = castUrl;
    if (targetUrl && (targetUrl.includes('localhost') || targetUrl.includes('127.0.0.1'))) {
      if (lanIp) {
        targetUrl = targetUrl.replace(/localhost|127\.0\.0\.1/, lanIp);
      } else {
        try {
          const res = await fetch('/api/hub/status');
          const data = await res.json();
          const ip = data?.config?.primaryIp;
          if (ip && ip !== '127.0.0.1') {
            targetUrl = targetUrl.replace(/localhost|127\.0\.0\.1/, ip);
          }
        } catch {
          // ignore
        }
      }
    }

    setConnectionState('connecting');

    // 1. Google Cast Web SDK (Supported on Desktop Chrome/Edge & Android Chrome)
    if (win.cast?.framework?.CastContext) {
      try {
        const context = win.cast.framework.CastContext.getInstance();
        try {
          context.setOptions({
            receiverApplicationId: appId,
            autoJoinPolicy: win.chrome?.cast?.AutoJoinPolicy?.ORIGIN_SCOPED,
          });
        } catch {
          // May already be initialized
        }

        // Directly triggers the native Cast device picker popup / bottom sheet!
        await context.requestSession();

        const session = context.getCurrentSession();
        if (session) {
          setConnectionState('connected');
          setDeviceName(session.getCastDevice?.()?.friendlyName || 'Chromecast');
          prevCastUrlRef.current = targetUrl;

          if (targetUrl) {
            sendDashCastMessage(session, targetUrl);
          }
          return;
        }
      } catch (err) {
        console.log('[Dartify Cast] CastContext requestSession error/dismissal:', err);
        const errStr = String(err);
        if (errStr.includes('cancel')) {
          setConnectionState('idle');
          return;
        }
      }
    }

    // 2. W3C Presentation API fallback (Native Chromium & Android Cast MediaRouter)
    if (win.PresentationRequest) {
      try {
        // Crucial: Must include cast: scheme so Chromium/Android MediaRouter discovers Cast devices!
        const requestUrls = [`cast:${appId}`, 'cast:CC1AD845'];
        if (targetUrl) {
          requestUrls.push(targetUrl);
        }

        let request: InstanceType<typeof win.PresentationRequest>;
        try {
          request = new win.PresentationRequest(requestUrls);
        } catch {
          try {
            request = new win.PresentationRequest([`cast:${appId}`, 'cast:CC1AD845']);
          } catch {
            request = new win.PresentationRequest([`cast:${appId}`]);
          }
        }

        const connection = await request.start();
        activePresentationConn.current = connection;
        setConnectionState('connected');
        setDeviceName('Chromecast');

        const sendUrl = () => {
          if (targetUrl && (connection as unknown as { send?: (data: string) => void }).send) {
            try {
              (connection as unknown as { send: (data: string) => void }).send(
                JSON.stringify({ url: targetUrl, force: true })
              );
            } catch {
              // ignore
            }
          }
        };

        const connWithState = connection as unknown as { state?: string; addEventListener: (t: string, fn: () => void) => void };
        if (connWithState.state === 'connected') sendUrl();
        else connWithState.addEventListener('connect', sendUrl);

        connection.addEventListener('terminate', () => {
          setConnectionState('idle');
          setDeviceName(null);
          activePresentationConn.current = null;
        });

        connection.addEventListener('close', () => {
          setConnectionState('idle');
          setDeviceName(null);
          activePresentationConn.current = null;
        });
        return;
      } catch (err) {
        console.log('[Dartify Cast] PresentationRequest error/cancel:', err);
        const errObj = err as Error | undefined;
        if (errObj && errObj.name === 'AbortError') {
          // User dismissed or tapped outside device picker
          setConnectionState('idle');
          return;
        }
        setConnectionState('error');
        return;
      }
    }

    // 3. Fallback when neither Cast SDK nor Presentation API is available (e.g. insecure HTTP)
    setConnectionState('error');
  }, [castUrl, lanIp, sendDashCastMessage]);

  const stopCast = useCallback(() => {
    if (typeof window === 'undefined') return;
    const win = window as WindowWithCast;

    isStoppingRef.current = true;
    hasSentCastRef.current = false;
    setConnectionState('idle');
    setDeviceName(null);

    if (win.cast?.framework?.CastContext) {
      try {
        const context = win.cast.framework.CastContext.getInstance();
        context.endCurrentSession(true);
      } catch {
        // no-op
      }
    }

    if (activePresentationConn.current) {
      try {
        if (activePresentationConn.current.terminate) {
          activePresentationConn.current.terminate();
        } else if (activePresentationConn.current.close) {
          activePresentationConn.current.close();
        }
      } catch {
        // no-op
      }
      activePresentationConn.current = null;
    }

    setTimeout(() => {
      isStoppingRef.current = false;
    }, 1500);
  }, []);

  return {
    connectionState,
    isCasting: connectionState === 'connected',
    deviceName,
    castUrl,
    lanIp,
    platform,
    isCastSupported,
    isDialogOpen,
    setIsDialogOpen,
    startCast,
    stopCast,
  };
}
