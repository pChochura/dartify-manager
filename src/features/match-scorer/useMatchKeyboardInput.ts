'use client';

import { useEffect } from 'react';
import { resolveScorerKeyAction, type ScorerKeyboardState } from './keyboard-handler';

export interface UseMatchKeyboardInputOptions extends ScorerKeyboardState {
  enabled?: boolean;
  onDigitPress: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onSubmitScore: () => void;
  onManualBust: () => void;
  onUndo: () => void;
  onUndoToInput: () => void;
  onDismissLegWon?: () => void;
}

export function useMatchKeyboardInput(options: UseMatchKeyboardInputOptions) {
  const {
    enabled = true,
    inputScore,
    isSubmitting,
    isUndoing,
    isFinalizing,
    isMatchCompleted,
    canUndo,
    isModalOpen,
    hasLegWonData,
    onDigitPress,
    onBackspace,
    onClear,
    onSubmitScore,
    onManualBust,
    onUndo,
    onUndoToInput,
    onDismissLegWon,
  } = options;

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not intercept if focus is inside an input, textarea, select, or contenteditable element
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const state: ScorerKeyboardState = {
        inputScore,
        isSubmitting,
        isUndoing,
        isFinalizing,
        isMatchCompleted,
        canUndo,
        isModalOpen,
        hasLegWonData,
      };

      const action = resolveScorerKeyAction(e, state);
      if (!action) return;

      e.preventDefault();

      switch (action.type) {
        case 'digit':
          onDigitPress(action.digit);
          break;
        case 'backspace':
          onBackspace();
          break;
        case 'clear':
          onClear();
          break;
        case 'submit':
          onSubmitScore();
          break;
        case 'bust':
          onManualBust();
          break;
        case 'undo':
          onUndo();
          break;
        case 'undo_to_input':
          onUndoToInput();
          break;
        case 'dismiss_leg_won':
          onDismissLegWon?.();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    enabled,
    inputScore,
    isSubmitting,
    isUndoing,
    isFinalizing,
    isMatchCompleted,
    canUndo,
    isModalOpen,
    hasLegWonData,
    onDigitPress,
    onBackspace,
    onClear,
    onSubmitScore,
    onManualBust,
    onUndo,
    onUndoToInput,
    onDismissLegWon,
  ]);
}
