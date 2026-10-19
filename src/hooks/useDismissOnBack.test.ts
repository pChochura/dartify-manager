import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { setupDismissOnBack } from './useDismissOnBack';

describe('setupDismissOnBack', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.window = originalWindow;
  });

  it('returns undefined if window is undefined or isOpen is false or disabled is true', () => {
    const onDismiss = vi.fn();
    // @ts-expect-error Intentionally assigning undefined to window to simulate SSR
    globalThis.window = undefined;
    expect(setupDismissOnBack({ isOpen: true, onDismiss })).toBeUndefined();

    globalThis.window = originalWindow;
    expect(setupDismissOnBack({ isOpen: false, onDismiss })).toBeUndefined();
    expect(setupDismissOnBack({ isOpen: true, disabled: true, onDismiss })).toBeUndefined();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  describe('CloseWatcher API support', () => {
    it('instantiates CloseWatcher and triggers onDismiss when onclose fires', () => {
      const onDismiss = vi.fn();
      const destroyMock = vi.fn();

      class MockCloseWatcher {
        static current: MockCloseWatcher | null = null;
        onclose: (() => void) | null = null;
        destroy = destroyMock;
        constructor() {
          MockCloseWatcher.current = this;
        }
      }

      globalThis.window = {
        CloseWatcher: MockCloseWatcher as unknown as typeof window.CloseWatcher,
        location: { href: 'http://localhost/' },
      } as unknown as Window & typeof globalThis;

      const cleanup = setupDismissOnBack({ isOpen: true, onDismiss });
      expect(typeof cleanup).toBe('function');
      expect(MockCloseWatcher.current).not.toBeNull();

      // Trigger back button/gesture
      MockCloseWatcher.current?.onclose?.();
      expect(onDismiss).toHaveBeenCalledTimes(1);

      // Teardown
      cleanup?.();
      expect(destroyMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('Fallback mode (without CloseWatcher)', () => {
    it('pushes history state with dartifyOverlay and intercepts popstate', () => {
      const onDismiss = vi.fn();
      let popstateHandler: ((event: unknown) => void) | null = null;
      let currentState: Record<string, unknown> = { page: 'dashboard' };

      const pushStateMock = vi.fn((state: Record<string, unknown>) => {
        currentState = state;
      });
      const backMock = vi.fn();

      globalThis.window = {
        location: { href: 'http://localhost/tournament/123' },
        history: {
          get state() {
            return currentState;
          },
          pushState: pushStateMock,
          back: backMock,
        },
        addEventListener: vi.fn((event: string, handler: unknown) => {
          if (event === 'popstate') popstateHandler = handler as (event: unknown) => void;
        }),
        removeEventListener: vi.fn(),
      } as unknown as Window & typeof globalThis;

      const cleanup = setupDismissOnBack({ isOpen: true, onDismiss });
      expect(typeof cleanup).toBe('function');

      // Verify state was pushed
      expect(pushStateMock).toHaveBeenCalledTimes(1);
      const overlayId = currentState.dartifyOverlay;
      expect(overlayId).toBeDefined();

      // Simulate system back button (popstate back to state without dartifyOverlay)
      if (popstateHandler) {
        (popstateHandler as (e: unknown) => void)({ state: { page: 'dashboard' } });
      }
      expect(onDismiss).toHaveBeenCalledTimes(1);

      // Cleanup after popstate dismissal should NOT call history.back()
      cleanup?.();
      expect(backMock).not.toHaveBeenCalled();
    });

    it('calls history.back() on cleanup if closed manually (without popstate) on same URL', () => {
      const onDismiss = vi.fn();
      let currentState: Record<string, unknown> = {};

      const pushStateMock = vi.fn((state: Record<string, unknown>) => {
        currentState = state;
      });
      const backMock = vi.fn();

      globalThis.window = {
        location: { href: 'http://localhost/tournament/123' },
        history: {
          get state() {
            return currentState;
          },
          pushState: pushStateMock,
          back: backMock,
        },
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      } as unknown as Window & typeof globalThis;

      const cleanup = setupDismissOnBack({ isOpen: true, onDismiss });
      expect(pushStateMock).toHaveBeenCalledTimes(1);
      expect(currentState.dartifyOverlay).toBeDefined();

      // UI close (e.g. user clicked X button, backdrop, form submit)
      cleanup?.();

      expect(backMock).toHaveBeenCalledTimes(1);
      expect(onDismiss).not.toHaveBeenCalled();
    });

    it('does not call history.back() on cleanup if closed manually after navigating to a different URL', () => {
      const onDismiss = vi.fn();
      let currentState: Record<string, unknown> = {};

      const pushStateMock = vi.fn((state: Record<string, unknown>) => {
        currentState = state;
      });
      const backMock = vi.fn();
      const mockLocation = { href: 'http://localhost/tournament/123' };

      globalThis.window = {
        location: mockLocation,
        history: {
          get state() {
            return currentState;
          },
          pushState: pushStateMock,
          back: backMock,
        },
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      } as unknown as Window & typeof globalThis;

      const cleanup = setupDismissOnBack({ isOpen: true, onDismiss });
      expect(pushStateMock).toHaveBeenCalledTimes(1);

      // Route change occurs while dialog was closing
      mockLocation.href = 'http://localhost/dashboard';

      // Teardown
      cleanup?.();

      expect(backMock).not.toHaveBeenCalled();
      expect(onDismiss).not.toHaveBeenCalled();
    });

    it('does not dismiss when navigating into child overlay state', () => {
      const onDismiss = vi.fn();
      let popstateHandler: ((event: unknown) => void) | null = null;
      let currentState: Record<string, unknown> = {};

      globalThis.window = {
        location: { href: 'http://localhost/tournament/123' },
        history: {
          get state() {
            return currentState;
          },
          pushState: vi.fn((state: Record<string, unknown>) => {
            currentState = state;
          }),
          back: vi.fn(),
        },
        addEventListener: vi.fn((event: string, handler: unknown) => {
          if (event === 'popstate') popstateHandler = handler as (event: unknown) => void;
        }),
        removeEventListener: vi.fn(),
      } as unknown as Window & typeof globalThis;

      setupDismissOnBack({ isOpen: true, onDismiss });
      const parentOverlayId = currentState.dartifyOverlay;

      // Popstate occurs where state still matches parent overlay ID (e.g. child overlay closed)
      if (popstateHandler) {
        (popstateHandler as (e: unknown) => void)({ state: { dartifyOverlay: parentOverlayId } });
      }

      // Parent must NOT dismiss
      expect(onDismiss).not.toHaveBeenCalled();
    });

    it('stacks multiple fallback overlays and pops correctly', () => {
      let currentState1: Record<string, unknown> = {};
      const pushStateMock = vi.fn((state: Record<string, unknown>) => {
        currentState1 = state;
      });
      const backMock = vi.fn();

      globalThis.window = {
        location: { href: 'http://localhost/tournament/123' },
        history: {
          get state() {
            return currentState1;
          },
          pushState: pushStateMock,
          back: backMock,
        },
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      } as unknown as Window & typeof globalThis;

      const onDismiss1 = vi.fn();
      const onDismiss2 = vi.fn();

      const cleanup1 = setupDismissOnBack({ isOpen: true, onDismiss: onDismiss1 });
      const cleanup2 = setupDismissOnBack({ isOpen: true, onDismiss: onDismiss2 });

      expect(pushStateMock).toHaveBeenCalledTimes(2);

      // Close child manually
      cleanup2?.();
      expect(backMock).toHaveBeenCalledTimes(1);

      // Close parent manually
      cleanup1?.();
      expect(backMock).toHaveBeenCalledTimes(2);
    });
  });
});
