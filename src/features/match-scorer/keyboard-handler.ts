export type ScorerAction =
  | { type: 'digit'; digit: string }
  | { type: 'backspace' }
  | { type: 'clear' }
  | { type: 'submit' }
  | { type: 'bust' }
  | { type: 'undo' }
  | { type: 'undo_to_input' }
  | { type: 'dismiss_leg_won' };

export interface ScorerKeyboardState {
  inputScore: string;
  isSubmitting: boolean;
  isUndoing: boolean;
  isFinalizing: boolean;
  isMatchCompleted: boolean;
  canUndo: boolean;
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
    // Ctrl+Z or Cmd+Z for Undo
    if (!event.altKey && !event.shiftKey && event.key.toLowerCase() === 'z') {
      if (state.canUndo && !state.isUndoing && !state.isSubmitting) {
        return { type: 'undo' };
      }
    }
    // Do not interfere with browser/system shortcuts (Ctrl+C, Cmd+R, Cmd+T, etc.)
    return null;
  }

  // Ignore any Alt combos (e.g. Alt+Tab, Alt+F4)
  if (event.altKey) {
    return null;
  }

  // Digits (0 - 9, includes Numpad)
  if (event.key >= '0' && event.key <= '9') {
    if (!state.isSubmitting) {
      return { type: 'digit', digit: event.key };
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

  // Backspace deletes the last entered digit; with an empty input it undoes
  // the last throw and moves its score back into the input
  if (event.key === 'Backspace') {
    if (state.isSubmitting) return null;
    if (state.inputScore !== '') return { type: 'backspace' };
    if (event.repeat) return null;
    if (state.canUndo && !state.isUndoing) return { type: 'undo_to_input' };
    return null;
  }

  // Escape, 'c' or 'C' clears the input
  if (event.key === 'Escape' || event.key.toLowerCase() === 'c') {
    if (!state.isSubmitting && state.inputScore !== '') {
      return { type: 'clear' };
    }
    return null;
  }

  // Undo: 'u' / 'U', or '-' / NumpadSubtract when input is empty (for wireless numpad users)
  if (
    event.key.toLowerCase() === 'u' ||
    ((event.key === '-' || event.code === 'NumpadSubtract') && state.inputScore === '')
  ) {
    if (state.canUndo && !state.isUndoing && !state.isSubmitting) {
      return { type: 'undo' };
    }
    return null;
  }

  // Bust: 'b' / 'B', or '+' / NumpadAdd when input is empty (for wireless numpad users)
  if (
    event.key.toLowerCase() === 'b' ||
    ((event.key === '+' || event.code === 'NumpadAdd') && state.inputScore === '')
  ) {
    if (!state.isSubmitting) {
      return { type: 'bust' };
    }
    return null;
  }

  return null;
}
