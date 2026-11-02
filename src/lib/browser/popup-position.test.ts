import { describe, it, expect } from 'vitest';
import { calculatePopupPosition } from './popup-position';

describe('calculatePopupPosition', () => {
  it('places popup cleanly below when there is sufficient room below', () => {
    const res = calculatePopupPosition({
      triggerRect: { top: 100, bottom: 140, left: 50, right: 250, width: 200, height: 40 },
      popupSize: { width: 316, height: 350 },
      viewportWidth: 1000,
      viewportHeight: 800,
      offset: 6,
      padding: 12,
    });

    expect(res.placement).toBe('below');
    expect(res.top).toBe(146); // 140 + 6
    expect(res.left).toBe(50);
  });

  it('places popup cleanly above when room below is tight but room above is sufficient', () => {
    const res = calculatePopupPosition({
      triggerRect: { top: 500, bottom: 540, left: 50, right: 250, width: 200, height: 40 },
      popupSize: { width: 316, height: 350 },
      viewportWidth: 1000,
      viewportHeight: 600,
      offset: 6,
      padding: 12,
    });

    expect(res.placement).toBe('above');
    expect(res.top).toBe(500 - 350 - 6); // 144
    expect(res.top).toBeGreaterThanOrEqual(12);
  });

  it('clamps popup inside viewport and never cuts off the top when trigger is centered and neither side fits cleanly', () => {
    // Exact mobile scenario from user screenshot: screen height 650, trigger in middle (top 320, bottom 360), popup height 380
    const res = calculatePopupPosition({
      triggerRect: { top: 320, bottom: 360, left: 24, right: 351, width: 327, height: 40 },
      popupSize: { width: 316, height: 380 },
      viewportWidth: 375,
      viewportHeight: 650,
      offset: 6,
      padding: 12,
    });

    expect(res.placement).toBe('clamped');
    // Top must be >= padding (never cut off at the top!)
    expect(res.top).toBeGreaterThanOrEqual(12);
    // Bottom must be <= viewportHeight - padding (never cut off at the bottom!)
    expect(res.top + 380).toBeLessThanOrEqual(650 - 12);
    // Specifically: 650 - 380 - 12 = 258px
    expect(res.top).toBe(258);
  });

  it('clamps horizontal position when trigger is near right edge of screen', () => {
    const res = calculatePopupPosition({
      triggerRect: { top: 100, bottom: 140, left: 200, right: 370, width: 170, height: 40 },
      popupSize: { width: 316, height: 300 },
      viewportWidth: 375,
      viewportHeight: 700,
      offset: 6,
      padding: 12,
    });

    // 375 - 316 - 12 = 47
    expect(res.left).toBe(47);
    expect(res.left + 316).toBeLessThanOrEqual(375 - 12);
  });

  it('constrains maxHeight when viewport height is smaller than popup height', () => {
    const res = calculatePopupPosition({
      triggerRect: { top: 100, bottom: 140, left: 20, right: 200, width: 180, height: 40 },
      popupSize: { width: 316, height: 400 },
      viewportWidth: 600,
      viewportHeight: 320, // landscape or small device
      offset: 6,
      padding: 12,
    });

    expect(res.maxHeight).toBe(320 - 24); // 296
    expect(res.top).toBe(12);
  });
});
