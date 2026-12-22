'use client';

import { useEffect, useRef } from 'react';

/** Realtime is delivering changes; the poll only guards against silently dropped frames. */
export const CONNECTED_POLL_MS = 20_000;
/** Realtime is down; the poll is the only source of fresh data. */
export const DISCONNECTED_POLL_MS = 3_500;

/** `isActive` turns false once the poll is superseded or unmounted; check it after every await. */
export type FallbackPoll = (isActive: () => boolean) => void | Promise<void>;

/**
 * Starts polling at the pace the connection calls for and returns a stop function.
 * Polls immediately when connected, to pick up changes missed while the channel was joining.
 */
export function startFallbackPoll(getPoll: () => FallbackPoll, connected: boolean): () => void {
  let active = true;
  const run = () => void getPoll()(() => active);

  if (connected) run();
  const timer = setInterval(run, connected ? CONNECTED_POLL_MS : DISCONNECTED_POLL_MS);

  return () => {
    active = false;
    clearInterval(timer);
  };
}

/**
 * Reconciles with the server on an interval as a safety net behind a realtime subscription.
 * The latest `poll` is always used, so re-renders never restart the timer.
 */
export function useRealtimeFallbackPoll(poll: FallbackPoll, connected: boolean, enabled = true) {
  const pollRef = useRef(poll);
  pollRef.current = poll;

  useEffect(() => {
    if (!enabled) return;
    return startFallbackPoll(() => pollRef.current, connected);
  }, [connected, enabled]);
}
