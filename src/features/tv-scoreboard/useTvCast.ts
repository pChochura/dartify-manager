'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShareOrigin } from '@/features/sharing/useShareOrigin';

export type CastConnectionState = 'idle' | 'connecting' | 'connected' | 'error';

const DASHCAST_NAMESPACE = 'urn:x-cast:com.madmod.dashcast';
const DEFAULT_APP_ID = process.env.NEXT_PUBLIC_CHROMECAST_APP_ID || '84912283';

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
        SESSION_STARTED: string;
        SESSION_RESUMED: string;
        SESSION_ENDED: string;
        SESSION_START_FAILED: string;
      };
    };
  };
  chrome?: {
    cast?: {
      AutoJoinPolicy?: {
        TAB_AND_ORIGIN_SCOPED: unknown;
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

export function useTvCast(tournamentSlugOrId: string) {
  const { effectiveOrigin, lanIp } = useShareOrigin();
  const [connectionState, setConnectionState] = useState<CastConnectionState>('idle');
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCastSupported, setIsCastSupported] = useState(false);

  const activePresentationConn = useRef<{ terminate: () => void } | null>(null);

  const castUrl = useMemo(() => {
    if (!effectiveOrigin) return '';
    return `${effectiveOrigin}/tv/${tournamentSlugOrId}?mode=cast&autoscroll=true`;
  }, [effectiveOrigin, tournamentSlugOrId]);

  // Load Google Cast Web Sender SDK in Chromium browsers
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as WindowWithCast;

    const hasPresentationApi = Boolean(win.PresentationRequest);
    setIsCastSupported(hasPresentationApi || Boolean(win.cast?.framework));

    // Define receiver initialization callback
    win.__onGCastApiAvailable = (isAvailable: boolean) => {
      if (!isAvailable || !win.cast?.framework) return;
      setIsCastSupported(true);
      try {
        const context = win.cast.framework.CastContext.getInstance();
        context.setOptions({
          receiverApplicationId: DEFAULT_APP_ID,
          autoJoinPolicy: win.chrome?.cast?.AutoJoinPolicy?.TAB_AND_ORIGIN_SCOPED,
        });

        const onSessionChange = () => {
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
      } catch {
        // Fallback silently if SDK options fail
      }
    };

    // If script isn't loaded yet, inject it asynchronously
    const SCRIPT_ID = 'google-cast-sender-script';
    if (!document.getElementById(SCRIPT_ID)) {
      const script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
      script.async = true;
      document.head.appendChild(script);
    }
  }, []);

  const sendDashCastUrl = useCallback(
    async (session: CastSessionLike) => {
      if (!session || !castUrl) return;
      try {
        if (session.sendMessage) {
          await session.sendMessage(DASHCAST_NAMESPACE, { url: castUrl, force: true });
        }
      } catch (err) {
        console.warn('[Dartify Cast] Failed to send DashCast message:', err);
      }
    },
    [castUrl]
  );

  const startCast = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const win = window as WindowWithCast;

    setConnectionState('connecting');

    // 1. Try Google Cast SDK
    if (win.cast?.framework) {
      try {
        const context = win.cast.framework.CastContext.getInstance();
        await context.requestSession();
        const session = context.getCurrentSession();
        if (session) {
          setConnectionState('connected');
          setDeviceName(session.getCastDevice?.()?.friendlyName || 'Chromecast');
          await sendDashCastUrl(session);
          return;
        }
      } catch (err) {
        console.log('[Dartify Cast] CastContext request cancelled or unsupported:', err);
      }
    }

    // 2. Try W3C Presentation API
    if (win.PresentationRequest && castUrl) {
      try {
        const request = new win.PresentationRequest([castUrl]);
        const connection = await request.start();
        activePresentationConn.current = connection;
        setConnectionState('connected');
        setDeviceName('Cast Display');

        connection.addEventListener('terminate', () => {
          setConnectionState('idle');
          setDeviceName(null);
          activePresentationConn.current = null;
        });
        return;
      } catch (err) {
        console.log('[Dartify Cast] PresentationRequest cancelled or unsupported:', err);
      }
    }

    // 3. Fallback: Open Cast Dialog with QR Code and instructions
    setConnectionState('idle');
    setIsDialogOpen(true);
  }, [castUrl, sendDashCastUrl]);

  const stopCast = useCallback(() => {
    if (typeof window === 'undefined') return;
    const win = window as WindowWithCast;

    if (win.cast?.framework) {
      try {
        const context = win.cast.framework.CastContext.getInstance();
        context.endCurrentSession(true);
      } catch {
        // no-op
      }
    }

    if (activePresentationConn.current) {
      try {
        activePresentationConn.current.terminate();
      } catch {
        // no-op
      }
      activePresentationConn.current = null;
    }

    setConnectionState('idle');
    setDeviceName(null);
  }, []);

  return {
    connectionState,
    isCasting: connectionState === 'connected',
    deviceName,
    castUrl,
    lanIp,
    isCastSupported,
    isDialogOpen,
    setIsDialogOpen,
    startCast,
    stopCast,
  };
}
