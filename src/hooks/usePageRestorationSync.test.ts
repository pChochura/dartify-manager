import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handlePageRestoration, handleVisibilityRestoration } from './usePageRestorationSync';

describe('usePageRestorationSync helpers', () => {
  const refreshRouter = vi.fn();
  const onRestore = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('handlePageRestoration', () => {
    it('triggers refreshRouter and onRestore when event.persisted is true', () => {
      handlePageRestoration({ persisted: true }, refreshRouter, onRestore);
      expect(refreshRouter).toHaveBeenCalledTimes(1);
      expect(onRestore).toHaveBeenCalledTimes(1);
    });

    it('does nothing when event.persisted is false', () => {
      handlePageRestoration({ persisted: false }, refreshRouter, onRestore);
      expect(refreshRouter).not.toHaveBeenCalled();
      expect(onRestore).not.toHaveBeenCalled();
    });

    it('handles absence of onRestore gracefully', () => {
      expect(() => handlePageRestoration({ persisted: true }, refreshRouter)).not.toThrow();
      expect(refreshRouter).toHaveBeenCalledTimes(1);
    });
  });

  describe('handleVisibilityRestoration', () => {
    it('triggers onRestore when visibilityState is visible', () => {
      handleVisibilityRestoration('visible', onRestore);
      expect(onRestore).toHaveBeenCalledTimes(1);
    });

    it('does nothing when visibilityState is hidden', () => {
      handleVisibilityRestoration('hidden', onRestore);
      expect(onRestore).not.toHaveBeenCalled();
    });

    it('handles absence of onRestore gracefully', () => {
      expect(() => handleVisibilityRestoration('visible')).not.toThrow();
    });
  });
});
