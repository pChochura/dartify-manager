import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONNECTED_POLL_MS, DISCONNECTED_POLL_MS, startFallbackPoll } from './useRealtimeFallbackPoll';

describe('startFallbackPoll', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('catches up immediately and then polls slowly while connected', () => {
    const poll = vi.fn();
    const stop = startFallbackPoll(() => poll, true);
    expect(poll).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(CONNECTED_POLL_MS - 1);
    expect(poll).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(poll).toHaveBeenCalledTimes(2);
    stop();
  });

  it('polls quickly while disconnected', () => {
    const poll = vi.fn();
    const stop = startFallbackPoll(() => poll, false);
    expect(poll).not.toHaveBeenCalled();
    vi.advanceTimersByTime(DISCONNECTED_POLL_MS * 3);
    expect(poll).toHaveBeenCalledTimes(3);
    stop();
  });

  it('always runs the latest poll', () => {
    const first = vi.fn();
    const second = vi.fn();
    let latest = first;
    const stop = startFallbackPoll(() => latest, false);
    latest = second;
    vi.advanceTimersByTime(DISCONNECTED_POLL_MS);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    stop();
  });

  it('stops polling and marks in-flight polls inactive', () => {
    let isActive: () => boolean = () => false;
    const poll = vi.fn((active: () => boolean) => {
      isActive = active;
    });
    const stop = startFallbackPoll(() => poll, true);
    expect(isActive()).toBe(true);
    stop();
    expect(isActive()).toBe(false);
    vi.advanceTimersByTime(CONNECTED_POLL_MS * 2);
    expect(poll).toHaveBeenCalledTimes(1);
  });
});
