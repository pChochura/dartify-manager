import { describe, expect, it } from 'vitest';
import {
  computeFillerVisibilityClasses,
  resolveGridLayoutConfig,
} from './StatsMetricGrid';

describe('StatsMetricGrid layout & filler geometry', () => {
  it('resolves exact divisor grids with zero filler cells for standard counts', () => {
    const quad = resolveGridLayoutConfig(4, 'auto');
    expect(quad.gridClassName).toBe('grid-cols-2 sm:grid-cols-4');
    expect(computeFillerVisibilityClasses(4, quad.cols)).toEqual([]);

    const triple = resolveGridLayoutConfig(3, 'triple');
    expect(triple.gridClassName).toBe('grid-cols-3');
    expect(computeFillerVisibilityClasses(3, triple.cols)).toEqual([]);

    const kpi6 = resolveGridLayoutConfig(6, 'kpi6');
    expect(kpi6.gridClassName).toBe('grid-cols-2 sm:grid-cols-3 lg:grid-cols-6');
    expect(computeFillerVisibilityClasses(6, kpi6.cols)).toEqual([]);

    const matrix6 = resolveGridLayoutConfig(6, 'matrix6');
    expect(matrix6.gridClassName).toBe('grid-cols-2 sm:grid-cols-3');
    expect(computeFillerVisibilityClasses(6, matrix6.cols)).toEqual([]);
  });

  it('adds responsive filler cells when an arbitrary item count does not divide a breakpoint', () => {
    const mat = resolveGridLayoutConfig(5, 'matrix6');
    // 5 items in 2-col base and 3-col sm+ needs 1 filler everywhere
    expect(computeFillerVisibilityClasses(5, mat.cols)).toEqual(['block']);

    // 4 items inside explicit 3-col sm+ needs 0 fillers on 2-col mobile and 2 fillers on sm+
    expect(
      computeFillerVisibilityClasses(4, { base: 2, sm: 3, lg: 3 })
    ).toEqual(['hidden sm:block', 'hidden sm:block']);

    // 7 items in kpi6 (2 / 3 / 6) needs 1 mobile filler, 2 sm fillers, 5 lg fillers
    expect(
      computeFillerVisibilityClasses(7, { base: 2, sm: 3, lg: 6 })
    ).toEqual([
      'block',
      'hidden sm:block',
      'hidden lg:block',
      'hidden lg:block',
      'hidden lg:block',
    ]);
  });
});
