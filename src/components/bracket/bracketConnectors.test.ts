import { describe, expect, it } from 'vitest';
import { calculateBracketConnectorLines } from './bracketConnectors';
import { matchRow } from '@/domain/tournament/test-fixtures';

describe('calculateBracketConnectorLines', () => {
  const createMockContainer = (width = 1000, height = 600, scale = 1) => {
    const elementRects = new Map<string, DOMRect>();

    const container = {
      offsetWidth: width,
      offsetHeight: height,
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        right: width * scale,
        bottom: height * scale,
        width: width * scale,
        height: height * scale,
        x: 0,
        y: 0,
        toJSON: () => {},
      } as DOMRect),
      querySelector: (selector: string) => {
        const match = selector.match(/\[data-bracket-match="([^"]+)"\]/);
        const champion = selector === '[data-champion-podium="true"]';
        const key = match ? match[1] : champion ? 'champion' : null;
        if (!key || !elementRects.has(key)) return null;

        return {
          getBoundingClientRect: () => elementRects.get(key)!,
        } as unknown as HTMLElement;
      },
    } as unknown as HTMLElement;

    const setElementRect = (key: string, rect: { left: number; top: number; width: number; height: number }) => {
      elementRects.set(key, {
        left: rect.left * scale,
        top: rect.top * scale,
        right: (rect.left + rect.width) * scale,
        bottom: (rect.top + rect.height) * scale,
        width: rect.width * scale,
        height: rect.height * scale,
        x: rect.left * scale,
        y: rect.top * scale,
        toJSON: () => {},
      } as DOMRect);
    };

    return { container, setElementRect };
  };

  it('returns empty array if container width or height is 0', () => {
    const { container } = createMockContainer(0, 0);
    const lines = calculateBracketConnectorLines(container, [{ matches: [matchRow({ id: 'm1' })] }]);
    expect(lines).toEqual([]);
  });

  it('connects 2 feeder matches into downstream target match with forked curves and an arrowhead stem', () => {
    const { container, setElementRect } = createMockContainer(800, 600);

    const m1 = matchRow({ id: 'm1', round: 1, next_match_id: 'final', status: 'completed', winner_id: 'p1' });
    const m2 = matchRow({ id: 'm2', round: 1, next_match_id: 'final', status: 'pending' });
    const finalMatch = matchRow({ id: 'final', round: 2 });

    setElementRect('m1', { left: 50, top: 100, width: 200, height: 80 });
    setElementRect('m2', { left: 50, top: 300, width: 200, height: 80 });
    setElementRect('final', { left: 350, top: 200, width: 200, height: 80 });

    const columns = [
      { matches: [m1, m2] },
      { matches: [finalMatch] },
    ];

    const lines = calculateBracketConnectorLines(container, columns);

    expect(lines).toHaveLength(3);
    const [topBranch, botBranch, stem] = lines;

    expect(topBranch.id).toBe('m1->final-top');
    expect(topBranch.status).toBe('active');
    expect(topBranch.hasArrow).toBe(false);

    expect(botBranch.id).toBe('m2->final-bot');
    expect(botBranch.status).toBe('muted');
    expect(botBranch.hasArrow).toBe(false);

    expect(stem.id).toBe('final-stem');
    expect(stem.status).toBe('active');
    expect(stem.hasArrow).toBe(true);
  });

  it('connects single feeder match directly with an arrowhead', () => {
    const { container, setElementRect } = createMockContainer(800, 600);

    const m1 = matchRow({ id: 'm1', round: 1, next_match_id: 'final', status: 'bye', winner_id: 'p1' });
    const finalMatch = matchRow({ id: 'final', round: 2 });

    setElementRect('m1', { left: 50, top: 200, width: 200, height: 80 });
    setElementRect('final', { left: 350, top: 200, width: 200, height: 80 });

    const columns = [
      { matches: [m1] },
      { matches: [finalMatch] },
    ];

    const lines = calculateBracketConnectorLines(container, columns);

    expect(lines).toHaveLength(1);
    expect(lines[0].id).toBe('m1->final-direct');
    expect(lines[0].hasArrow).toBe(true);
    expect(lines[0].status).toBe('active');
  });

  it('connects final match to champion podium with golden arrow', () => {
    const { container, setElementRect } = createMockContainer(800, 600);

    const finalMatch = matchRow({ id: 'final', round: 2, status: 'completed', winner_id: 'p1' });
    setElementRect('final', { left: 350, top: 200, width: 200, height: 80 });
    setElementRect('champion', { left: 650, top: 200, width: 120, height: 120 });

    const columns = [{ matches: [finalMatch] }];

    const lines = calculateBracketConnectorLines(container, columns, 'p1', true);

    expect(lines).toHaveLength(1);
    expect(lines[0].id).toBe('final->champion');
    expect(lines[0].isChampion).toBe(true);
    expect(lines[0].status).toBe('champion');
    expect(lines[0].hasArrow).toBe(true);
  });

  it('connects to visual card boundary when podium card is an inner element', () => {
    const elementRects = new Map<string, DOMRect>();
    elementRects.set('final', { left: 350, top: 200, right: 550, bottom: 280, width: 200, height: 80, x: 350, y: 200, toJSON: () => {} });
    // Wrapper is at left 600, but inner card is at left 640
    elementRects.set('podium-wrapper', { left: 600, top: 150, right: 820, bottom: 350, width: 220, height: 200, x: 600, y: 150, toJSON: () => {} });
    elementRects.set('podium-card', { left: 640, top: 160, right: 820, bottom: 340, width: 180, height: 180, x: 640, y: 160, toJSON: () => {} });

    const container = {
      offsetWidth: 1000,
      offsetHeight: 600,
      getBoundingClientRect: () => ({ left: 0, top: 0, right: 1000, bottom: 600, width: 1000, height: 600, x: 0, y: 0, toJSON: () => {} } as DOMRect),
      querySelector: (selector: string) => {
        if (selector === '[data-bracket-match="final"]') {
          return { getBoundingClientRect: () => elementRects.get('final')! } as unknown as HTMLElement;
        }
        if (selector === '[data-champion-podium="true"]') {
          return {
            getBoundingClientRect: () => elementRects.get('podium-wrapper')!,
            querySelector: (inner: string) => {
              if (inner === '[data-podium-card="true"]') {
                return { getBoundingClientRect: () => elementRects.get('podium-card')! };
              }
              return null;
            },
          } as unknown as HTMLElement;
        }
        return null;
      },
    } as unknown as HTMLElement;

    const finalMatch = matchRow({ id: 'final', round: 2, status: 'completed', winner_id: 'p1' });
    const lines = calculateBracketConnectorLines(container, [{ matches: [finalMatch] }], 'p1', true);

    expect(lines).toHaveLength(1);
    // xTarget must connect to podium card (640 - 2 = 638) rather than wrapper (600 - 2 = 598)
    expect(lines[0].path).toContain('H 638');
  });

  it('accurately adjusts for CSS transform scale factors (e.g. AutoFitContainer on TV)', () => {
    const scale = 0.75;
    const { container, setElementRect } = createMockContainer(800, 600, scale);

    const m1 = matchRow({ id: 'm1', round: 1, next_match_id: 'final', status: 'bye', winner_id: 'p1' });
    const finalMatch = matchRow({ id: 'final', round: 2 });

    setElementRect('m1', { left: 100, top: 200, width: 200, height: 80 });
    setElementRect('final', { left: 400, top: 200, width: 200, height: 80 });

    const columns = [
      { matches: [m1] },
      { matches: [finalMatch] },
    ];

    const lines = calculateBracketConnectorLines(container, columns);

    expect(lines).toHaveLength(1);
    // Unscaled target should be at 400 - 2 = 398, source right at 100 + 200 = 300
    expect(lines[0].path).toBe('M 300 240 H 398');
  });
});
