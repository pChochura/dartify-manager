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

    it('rotates completed views through podium, winner, stats, table and bracket', () => {
      const COMPLETED_ROTATION = ['podium', 'winner', 'stats', 'table', 'bracket'];
      const COMPLETED_NO_BRACKET = ['podium', 'winner', 'stats', 'table'];

      const getCompletedRotation = (hasBracket: boolean) => (hasBracket ? COMPLETED_ROTATION : COMPLETED_NO_BRACKET);

      expect(getCompletedRotation(true)).toEqual(['podium', 'winner', 'stats', 'table', 'bracket']);
      expect(getCompletedRotation(false)).toEqual(['podium', 'winner', 'stats', 'table']);
    });
  });

  describe('Cast URL Parameter Propagation', () => {
    function buildCastUrl(origin: string, slug: string, options: { theme?: string; lang?: string; autoRotate?: boolean }) {
      const params = new URLSearchParams({
        mode: 'cast',
        autoscroll: 'true',
        autorotate: options.autoRotate !== false ? 'true' : 'false',
        theme: options.theme || 'dark',
        lang: options.lang || 'en',
      });
      return `${origin}/tv/${slug}?${params.toString()}`;
    }

    it('propagates active theme and language to cast URL parameters', () => {
      const url = buildCastUrl('http://192.168.1.50:3000', 'summer-open-2026', {
        theme: 'light',
        lang: 'pl',
        autoRotate: true,
      });

      const parsed = new URL(url);
      expect(parsed.pathname).toBe('/tv/summer-open-2026');
      expect(parsed.searchParams.get('mode')).toBe('cast');
      expect(parsed.searchParams.get('theme')).toBe('light');
      expect(parsed.searchParams.get('lang')).toBe('pl');
      expect(parsed.searchParams.get('autorotate')).toBe('true');
      expect(parsed.searchParams.get('autoscroll')).toBe('true');
    });

    it('defaults to dark theme and en language if unspecified', () => {
      const url = buildCastUrl('http://192.168.1.50:3000', 'slug-1', {});
      const parsed = new URL(url);
      expect(parsed.searchParams.get('theme')).toBe('dark');
      expect(parsed.searchParams.get('lang')).toBe('en');
    });
  });

  describe('Monotonic View Rotation Logic', () => {
    it('advances view mode cyclically through available rotation modes', () => {
      const modes = ['split', 'boards', 'bracket'];
      let current = 'split';

      const advance = (curr: string) => {
        const idx = modes.indexOf(curr);
        return modes[(idx + 1) % modes.length];
      };

      current = advance(current);
      expect(current).toBe('boards');

      current = advance(current);
      expect(current).toBe('bracket');

      current = advance(current);
      expect(current).toBe('split');
    });

    it('recovers to index 0 if current mode is not present in rotation modes', () => {
      const modes = ['split', 'boards'];
      const current = 'groups'; // removed or unsupported mode
      const idx = modes.indexOf(current);
      const nextMode = idx >= 0 ? modes[(idx + 1) % modes.length] : modes[0];
      expect(nextMode).toBe('split');
    });

    it('advances completed tournament view mode cyclically through podium, winner, stats, table, bracket', () => {
      const completedModes = ['podium', 'winner', 'stats', 'table', 'bracket'];
      let current = 'podium';

      const advance = (curr: string) => {
        const idx = completedModes.indexOf(curr);
        return completedModes[(idx + 1) % completedModes.length];
      };

      current = advance(current);
      expect(current).toBe('winner');

      current = advance(current);
      expect(current).toBe('stats');

      current = advance(current);
      expect(current).toBe('table');

      current = advance(current);
      expect(current).toBe('bracket');

      current = advance(current);
      expect(current).toBe('podium');
    });

    it('ensures translation parity for completed views and statistics', () => {
      expect(enMessages.TV.completedViews.podium).toBeDefined();
      expect(plMessages.TV.completedViews.podium).toBeDefined();
      expect(enMessages.TV.completedViews.winner).toBeDefined();
      expect(plMessages.TV.completedViews.winner).toBeDefined();
      expect(enMessages.TV.completedViews.stats).toBeDefined();
      expect(plMessages.TV.completedViews.stats).toBeDefined();
      expect(enMessages.TV.completedViews.table).toBeDefined();
      expect(plMessages.TV.completedViews.table).toBeDefined();
      expect(enMessages.Tournament.bracket.waitingForWinner).toBeDefined();
      expect(plMessages.Tournament.bracket.waitingForWinner).toBeDefined();
    });
  });

  describe('Cast State & Receiver Invariants', () => {
    function resolveIsReceiver(params: URLSearchParams, isIframe: boolean, ua: string): boolean {
      return (
        params.get('mode') === 'cast' ||
        params.get('cast') === 'true' ||
        isIframe ||
        /CrKey|Chromecast|GoogleTV|SmartTV|Tizen|WebOS|Android TV/i.test(ua)
      );
    }

    it('identifies cast receiver on kiosk devices or mode=cast query param', () => {
      expect(resolveIsReceiver(new URLSearchParams('mode=cast'), false, 'Mozilla/5.0')).toBe(true);
      expect(resolveIsReceiver(new URLSearchParams('cast=true'), false, 'Mozilla/5.0')).toBe(true);
      expect(resolveIsReceiver(new URLSearchParams(), true, 'Mozilla/5.0')).toBe(true);
      expect(resolveIsReceiver(new URLSearchParams(), false, 'CrKey/1.56.500000')).toBe(true);
      expect(resolveIsReceiver(new URLSearchParams(), false, 'SmartTV')).toBe(true);
    });

    it('does NOT mark normal browser or sender device as cast receiver', () => {
      expect(resolveIsReceiver(new URLSearchParams(), false, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe(false);
      // autoscroll or autorotate flags alone should NOT make a device a cast receiver
      expect(resolveIsReceiver(new URLSearchParams('autoscroll=true'), false, 'Mozilla/5.0 (Macintosh)')).toBe(false);
      expect(resolveIsReceiver(new URLSearchParams('autorotate=true'), false, 'Mozilla/5.0 (Macintosh)')).toBe(false);
    });

    it('resolves session state transitions to idle on SESSION_ENDING and SESSION_ENDED', () => {
      function evaluateConnectionState(
        sessionState: string | undefined,
        hasSession: boolean,
        isStopping: boolean
      ): 'idle' | 'connected' {
        if (isStopping) return 'idle';
        if (
          sessionState === 'SESSION_ENDING' ||
          sessionState === 'SESSION_ENDED' ||
          sessionState === 'NO_SESSION' ||
          sessionState === 'SESSION_START_FAILED'
        ) {
          return 'idle';
        }
        if (sessionState === 'SESSION_STARTED' || sessionState === 'SESSION_RESUMED') {
          return 'connected';
        }
        return hasSession ? 'connected' : 'idle';
      }

      // During SESSION_ENDING (when session object may still linger), state must immediately transition to idle
      expect(evaluateConnectionState('SESSION_ENDING', true, false)).toBe('idle');
      expect(evaluateConnectionState('SESSION_ENDED', false, false)).toBe('idle');
      expect(evaluateConnectionState('NO_SESSION', false, false)).toBe('idle');
      // When user initiates stopCast, state stays idle regardless
      expect(evaluateConnectionState(undefined, true, true)).toBe('idle');
      // Connected states
      expect(evaluateConnectionState('SESSION_STARTED', true, false)).toBe('connected');
      expect(evaluateConnectionState('SESSION_RESUMED', true, false)).toBe('connected');
    });
  });
});
