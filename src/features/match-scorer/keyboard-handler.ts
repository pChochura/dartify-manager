export type ScorerAction =
  | { type: 'digit'; digit: string }
  | { type: 'backspace' }
  | { type: 'clear' }
  | { type: 'submit' }
  | { type: 'bust' }
  | { type: 'undo' }
  | { type: 'undo_to_input' }
  | { type: 'redo' }
  | { type: 'dismiss_leg_won' }
  | { type: 'switch_column'; column: 'scored' | 'toGo' }
  | { type: 'toggle_column' };

export interface ScorerKeyboardState {
  inputScore: string;
  inputColumn?: 'scored' | 'toGo';
  isSubmitting: boolean;
  isUndoing: boolean;
  isFinalizing: boolean;
  isMatchCompleted: boolean;
  canUndo: boolean;
  canRedo?: boolean;
  isModalOpen: boolean;
  hasLegWonData: boolean;
}

export interface KeyboardEventLike {
  key: string;
  code?: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  repeat?: boolean;
}

/**
 * Resolves a physical keyboard event into a scoring action or null.
 * Pure function with zero DOM or React dependencies.
 */
export function resolveScorerKeyAction(
  event: KeyboardEventLike,
  state: ScorerKeyboardState
): ScorerAction | null {
  // If a dialog or overlay is open (standings, stats, history, victory),
  // do not intercept scoring keys.
  if (state.isModalOpen) {
    return null;
  }

  // If match has completed or is in the middle of being finalized, block inputs.
  if (state.isMatchCompleted || state.isFinalizing) {
    return null;
  }

  // When Leg Won modal is visible, allow Enter, Space, or Escape to dismiss it.
  if (state.hasLegWonData) {
    if (
      event.key === 'Enter' ||
      event.code === 'NumpadEnter' ||
      event.key === ' ' ||
      event.code === 'Space' ||
      event.key === 'Escape'
    ) {
      return { type: 'dismiss_leg_won' };
    }
    // Block all other keys while the leg-won dialog is up
    return null;
  }

  // Ctrl / Cmd modifier shortcuts
  if (event.ctrlKey || event.metaKey) {
    const lowerKey = event.key.toLowerCase();

    // Redo: Ctrl+Shift+Z or Cmd+Shift+Z, or Ctrl+Y / Cmd+Y
    if (
      !event.altKey &&
      ((event.shiftKey && lowerKey === 'z') || (!event.shiftKey && lowerKey === 'y'))
    ) {
      if (state.canRedo && !state.isUndoing && !state.isSubmitting) {
        return { type: 'redo' };
      }
      return null;
    }

    // Undo: Ctrl+Z or Cmd+Z
    if (!event.altKey && !event.shiftKey && lowerKey === 'z') {
      if (state.inputScore.length > 0) {
        return { type: 'clear' };
      }
      if (state.canUndo && !state.isUndoing && !state.isSubmitting) {
        return { type: 'undo_to_input' };
      }
      return null;
    }
    // Do not interfere with browser/system shortcuts (Ctrl+C, Cmd+R, Cmd+T, etc.)
    return null;
  }

  // Ignore any Alt combos (e.g. Alt+Tab, Alt+F4)
  if (event.altKey) {
    return null;
  }

  // Column navigation: Tab or Arrow keys
  if (event.key === 'Tab') {
    if (!state.isSubmitting) {
      return { type: 'toggle_column' };
    }
    return null;
  }
  if (event.key === 'ArrowRight') {
    if (!state.isSubmitting) {
      if (state.inputColumn === 'toGo') {
        return null;
      }
      return { type: 'switch_column', column: 'toGo' };
    }
    return null;
  }
  if (event.key === 'ArrowLeft') {
    if (!state.isSubmitting) {
      if (state.inputColumn === 'scored') {
        return null;
      }
      return { type: 'switch_column', column: 'scored' };
    }
    return null;
  }

  // Digits (0 - 9, includes Numpad)
  if (event.key >= '0' && event.key <= '9') {
    if (!state.isSubmitting) {
      return { type: 'digit', digit: event.key };
    }
    return null;
  }

  // Equals (= or NumpadEqual) for Remaining Score mode
  if (event.key === '=' || event.code === 'NumpadEqual') {
    if (!state.isSubmitting) {
      return { type: 'digit', digit: '=' };
    }
    return null;
  }

  // Dart modifiers: T, D, S (case-insensitive)
  const lowerKey = event.key.toLowerCase();
  if (lowerKey === 't' || lowerKey === 'd' || lowerKey === 's') {
    if (!state.isSubmitting) {
      return { type: 'digit', digit: lowerKey.toUpperCase() };
    }
    return null;
  }

  // Enter / NumpadEnter submits the score
  if (event.key === 'Enter' || event.code === 'NumpadEnter') {
    if (!state.isSubmitting && state.inputScore !== '') {
      return { type: 'submit' };
    }
    return null;
  }

  // Backspace deletes the last entered character; with an empty input it undoes
  // the last throw and moves its score back into the input
  if (event.key === 'Backspace') {
    if (state.isSubmitting) return null;
    if (state.inputScore !== '') return { type: 'backspace' };
    if (event.repeat) return null;
    if (state.canUndo && !state.isUndoing) return { type: 'undo_to_input' };
    return null;
  }

  // Escape, 'c' or 'C' clears the input
  if (event.key === 'Escape' || lowerKey === 'c') {
    if (!state.isSubmitting && state.inputScore !== '') {
      return { type: 'clear' };
    }
    return null;
  }

  // Undo: 'u' / 'U', or '-' / NumpadSubtract when input is empty (for wireless numpad users)
  if (
    lowerKey === 'u' ||
    ((event.key === '-' || event.code === 'NumpadSubtract') && state.inputScore === '')
  ) {
    if (state.canUndo && !state.isUndoing && !state.isSubmitting) {
      return { type: 'undo' };
    }
    return null;
  }

  // Plus key:
  // - When inputScore is empty: triggers Bust (for wireless numpad users)
  // - When inputScore is not empty: enters '+' operator for dart summing
  if (event.key === '+' || event.code === 'NumpadAdd') {
    if (state.inputScore === '') {
      if (!state.isSubmitting) {
        return { type: 'bust' };
      }
      return null;
    }
    if (!state.isSubmitting) {
      return { type: 'digit', digit: '+' };
    }
    return null;
  }

  // Bust: 'b' / 'B'
  if (lowerKey === 'b') {
    if (!state.isSubmitting) {
      return { type: 'bust' };
    }
    return null;
  }

  return null;
}
