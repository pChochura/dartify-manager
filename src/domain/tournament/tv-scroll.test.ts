import { describe, expect, it } from 'vitest';
import {
  canAutoScroll,
  computeNextScrollState,
  getMaxScrollDistance,
  INITIAL_TV_SCROLL_STATE,
  type TvScrollConfig,
  type TvScrollState,
} from './tv-scroll';

describe('tv-scroll domain logic', () => {
  describe('canAutoScroll', () => {
    it('returns false when clientHeight is 0 or negative', () => {
      expect(canAutoScroll(500, 0)).toBe(false);
      expect(canAutoScroll(500, -10)).toBe(false);
    });

    it('returns false when content fits within clientHeight with tolerance', () => {
      expect(canAutoScroll(400, 400)).toBe(false);
      expect(canAutoScroll(402, 400)).toBe(false);
      expect(canAutoScroll(404, 400, 4)).toBe(false);
    });

    it('returns true when content exceeds clientHeight past tolerance', () => {
      expect(canAutoScroll(405, 400, 4)).toBe(true);
      expect(canAutoScroll(800, 400)).toBe(true);
    });
  });

  describe('getMaxScrollDistance', () => {
    it('returns 0 if content is smaller or equal to container', () => {
      expect(getMaxScrollDistance(300, 400)).toBe(0);
      expect(getMaxScrollDistance(400, 400)).toBe(0);
    });

    it('returns positive scrollable height when content exceeds container', () => {
      expect(getMaxScrollDistance(1200, 800)).toBe(400);
    });
  });

  describe('computeNextScrollState', () => {
    const customConfig: TvScrollConfig = {
      scrollDownSpeedPxPerSec: 100, // 100px/s => 0.1px/ms
      scrollUpSpeedPxPerSec: 200,   // 200px/s => 0.2px/ms
      topDwellMs: 1000,
      bottomDwellMs: 2000,
    };

    it('resets to idle_top if maxScroll is 0 or negative', () => {
      const state = computeNextScrollState(
        { phase: 'scrolling_down', currentScrollTop: 50, dwellElapsedMs: 0 },
        100,
        0,
        customConfig
      );
      expect(state).toEqual(INITIAL_TV_SCROLL_STATE);
    });

    it('dwells at top until topDwellMs is reached', () => {
      const maxScroll = 500;
      let state = INITIAL_TV_SCROLL_STATE;

      // 400ms passes
      state = computeNextScrollState(state, 400, maxScroll, customConfig);
      expect(state.phase).toBe('idle_top');
      expect(state.dwellElapsedMs).toBe(400);
      expect(state.currentScrollTop).toBe(0);

      // Another 500ms passes (total 900ms < 1000ms)
      state = computeNextScrollState(state, 500, maxScroll, customConfig);
      expect(state.phase).toBe('idle_top');
      expect(state.dwellElapsedMs).toBe(900);

      // Another 150ms passes (total 1050ms >= 1000ms) -> transitions to scrolling_down
      state = computeNextScrollState(state, 150, maxScroll, customConfig);
      expect(state.phase).toBe('scrolling_down');
      expect(state.dwellElapsedMs).toBe(0);
      expect(state.currentScrollTop).toBe(0);
    });

    it('smoothly scrolls downwards until reaching maxScroll and transitions to idle_bottom', () => {
      const maxScroll = 100;
      let state: TvScrollState = {
        phase: 'scrolling_down',
        currentScrollTop: 0,
        dwellElapsedMs: 0,
      };

      // 500ms at 100px/s => 50px
      state = computeNextScrollState(state, 500, maxScroll, customConfig);
      expect(state.phase).toBe('scrolling_down');
      expect(state.currentScrollTop).toBe(50);

      // 600ms at 100px/s => would be 50 + 60 = 110px, exceeds maxScroll (100)
      state = computeNextScrollState(state, 600, maxScroll, customConfig);
      expect(state.phase).toBe('idle_bottom');
      expect(state.currentScrollTop).toBe(100);
      expect(state.dwellElapsedMs).toBe(0);
    });

    it('dwells at bottom until bottomDwellMs is reached, then transitions to scrolling_up', () => {
      const maxScroll = 100;
      let state: TvScrollState = {
        phase: 'idle_bottom',
        currentScrollTop: 100,
        dwellElapsedMs: 0,
      };

      // 1500ms passes (less than bottomDwellMs 2000ms)
      state = computeNextScrollState(state, 1500, maxScroll, customConfig);
      expect(state.phase).toBe('idle_bottom');
      expect(state.dwellElapsedMs).toBe(1500);

      // 600ms passes (total 2100ms >= 2000ms)
      state = computeNextScrollState(state, 600, maxScroll, customConfig);
      expect(state.phase).toBe('scrolling_up');
      expect(state.dwellElapsedMs).toBe(0);
      expect(state.currentScrollTop).toBe(100);
    });

    it('scrolls back upwards until reaching 0 and transitions back to idle_top', () => {
      const maxScroll = 100;
      let state: TvScrollState = {
        phase: 'scrolling_up',
        currentScrollTop: 100,
        dwellElapsedMs: 0,
      };

      // 250ms at 200px/s => -50px => 50px
      state = computeNextScrollState(state, 250, maxScroll, customConfig);
      expect(state.phase).toBe('scrolling_up');
      expect(state.currentScrollTop).toBe(50);

      // 300ms at 200px/s => -60px => reaches <= 0
      state = computeNextScrollState(state, 300, maxScroll, customConfig);
      expect(state.phase).toBe('idle_top');
      expect(state.currentScrollTop).toBe(0);
      expect(state.dwellElapsedMs).toBe(0);
    });
  });
});
