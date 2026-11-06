import {
  type CricketDart,
  type CricketMultiplier,
  type CricketTarget,
} from '@/domain/match/cricket-engine';

export type CricketKeyAction =
  | { type: 'set_multiplier'; multiplier: CricketMultiplier }
  | { type: 'record_target'; target: CricketTarget }
  | { type: 'record_miss' }
  | { type: 'backspace' }
  | { type: 'clear' }
  | { type: 'submit' }
  | { type: 'select_slot'; index: number };

export interface CricketKeyboardState {
  activeDarts: CricketDart[];
  selectedSlotIndex: number;
  selectedMultiplier: CricketMultiplier;
  isModalOpen?: boolean;
  isSubmitting?: boolean;
}

export interface KeyboardEventLike {
  key: string;
  code?: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}

export function addCricketDart(
  currentDarts: CricketDart[],
  dart: CricketDart,
  targetSlotIndex: number
): {
  nextDarts: CricketDart[];
  nextSlotIndex: number;
} {
  const next = [...currentDarts];
  next[targetSlotIndex] = dart;

  // Trim any empty slots beyond length
  const nextSlotIndex = Math.min(2, targetSlotIndex + 1);

  return {
    nextDarts: next,
    nextSlotIndex,
  };
}

export function removeCricketDart(
  currentDarts: CricketDart[],
  targetSlotIndex: number
): {
  nextDarts: CricketDart[];
  nextSlotIndex: number;
} {
  if (currentDarts.length === 0) {
    return { nextDarts: [], nextSlotIndex: 0 };
  }

  const next = [...currentDarts];
  if (next[targetSlotIndex] !== undefined) {
    next.splice(targetSlotIndex, 1);
    return {
      nextDarts: next,
      nextSlotIndex: Math.max(0, targetSlotIndex),
    };
  }

  // If active slot is empty, remove the last filled dart
  next.pop();
  return {
    nextDarts: next,
    nextSlotIndex: Math.max(0, next.length),
  };
}

export function resolveCricketKeyAction(
  event: KeyboardEventLike,
  state: CricketKeyboardState
): CricketKeyAction | null {
  if (state.isModalOpen || state.isSubmitting) {
    return null;
  }

  if (event.ctrlKey || event.metaKey || event.altKey) {
    return null;
  }

  const key = event.key.toLowerCase();

  if (key === 'enter') {
    if (state.activeDarts.length > 0) {
      return { type: 'submit' };
    }
    return null;
  }

  if (key === 'backspace') {
    return { type: 'backspace' };
  }

  if (key === 'escape') {
    return { type: 'clear' };
  }

  // Multiplier shortcuts: S, D, T
  if (key === 's') return { type: 'set_multiplier', multiplier: 1 };
  if (key === 'd') return { type: 'set_multiplier', multiplier: 2 };
  if (key === 't') return { type: 'set_multiplier', multiplier: 3 };

  // Bullseye shortcut: B
  if (key === 'b') return { type: 'record_target', target: 25 };

  // Miss shortcut: M or 0
  if (key === 'm' || key === '0') return { type: 'record_miss' };

  // Dart slot shortcuts: F1-F3 or Alt-1..3 handled if needed
  return null;
}
