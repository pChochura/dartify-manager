import { describe, expect, it } from 'vitest';
import { canAutoScroll, computeNextScrollState, getMaxScrollDistance } from '@/domain/tournament/tv-scroll';
import enMessages from '../../../messages/en.json';
import plMessages from '../../../messages/pl.json';

describe('TV Scoreboard & Presentation Logic', () => {
  it('ensures translation parity for TV error recovery messages', () => {
    expect(enMessages.TV.errorTitle).toBeDefined();
    expect(plMessages.TV.errorTitle).toBeDefined();
    expect(enMessages.TV.errorDesc).toBeDefined();
    expect(plMessages.TV.errorDesc).toBeDefined();
    expect(enMessages.TV.errorRetry).toBeDefined();
    expect(plMessages.TV.errorRetry).toBeDefined();
  });

  describe('Auto-scroll calculation invariants', () => {
    it('detects overflow when content exceeds viewport height past tolerance', () => {
      expect(canAutoScroll(1080, 800)).toBe(true);
      expect(canAutoScroll(804, 800, 4)).toBe(false);
      expect(canAutoScroll(805, 800, 4)).toBe(true);
    });

    it('computes positive max scroll distance for non-blocking scrolling', () => {
      const scrollHeight = 1600;
      const clientHeight = 900;
      const maxScroll = getMaxScrollDistance(scrollHeight, clientHeight);
      expect(maxScroll).toBe(700);

      // Verify down-scroll progresses correctly towards maxScroll
      const nextState = computeNextScrollState(
        { phase: 'scrolling_down', currentScrollTop: 0, dwellElapsedMs: 0 },
        1000,
        maxScroll,
        { scrollDownSpeedPxPerSec: 50, scrollUpSpeedPxPerSec: 100, topDwellMs: 1000, bottomDwellMs: 1000 }
      );
      expect(nextState.phase).toBe('scrolling_down');
      expect(nextState.currentScrollTop).toBe(50);
    });

    it('transitions from idle_top to scrolling_down when top dwell completes', () => {
      const next = computeNextScrollState(
        { phase: 'idle_top', currentScrollTop: 0, dwellElapsedMs: 950 },
        100,
        500,
        { scrollDownSpeedPxPerSec: 50, scrollUpSpeedPxPerSec: 100, topDwellMs: 1000, bottomDwellMs: 1000 }
      );
      expect(next.phase).toBe('scrolling_down');
      expect(next.currentScrollTop).toBe(0);
      expect(next.dwellElapsedMs).toBe(0);
    });
  });

  describe('Rotation modes configuration', () => {
    const DEFAULT_ROTATION = ['split', 'boards', 'bracket'];
    const GROUPS_ROTATION = ['split', 'boards', 'groups', 'bracket'];
    const GROUPS_ONLY_ROTATION = ['split', 'boards', 'groups'];

    function getRotation(hasGroups: boolean, hasBracket = true) {
      if (hasGroups) {
        return hasBracket ? GROUPS_ROTATION : GROUPS_ONLY_ROTATION;
      }
      return DEFAULT_ROTATION;
    }

    it('uses standard 3-view rotation when no groups exist', () => {
      expect(getRotation(false, true)).toEqual(['split', 'boards', 'bracket']);
      expect(getRotation(false, false)).toEqual(['split', 'boards', 'bracket']);
    });

    it('includes groups in rotation when groups exist and bracket is present', () => {
      expect(getRotation(true, true)).toEqual(['split', 'boards', 'groups', 'bracket']);
    });

    it('omits bracket in rotation when tournament is groups-only (e.g. pure round-robin)', () => {
      expect(getRotation(true, false)).toEqual(['split', 'boards', 'groups']);
    });
  });
});
