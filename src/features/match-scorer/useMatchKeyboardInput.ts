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
  onRedo?: () => void;
  onDismissLegWon?: () => void;
  onSwitchColumn?: (column: 'scored' | 'toGo') => void;
  onToggleColumn?: () => void;
}

export function useMatchKeyboardInput(options: UseMatchKeyboardInputOptions) {
  const {
    enabled = true,
    inputScore,
    inputColumn,
    isSubmitting,
    isUndoing,
    isFinalizing,
    isMatchCompleted,
    canUndo,
    canRedo,
    isModalOpen,
    hasLegWonData,
    onDigitPress,
    onBackspace,
    onClear,
    onSubmitScore,
    onManualBust,
    onUndo,
    onUndoToInput,
    onRedo,
    onDismissLegWon,
    onSwitchColumn,
    onToggleColumn,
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
        inputColumn,
        isSubmitting,
        isUndoing,
        isFinalizing,
        isMatchCompleted,
        canUndo,
        canRedo,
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
        case 'redo':
          onRedo?.();
          break;
        case 'dismiss_leg_won':
          onDismissLegWon?.();
          break;
        case 'switch_column':
          onSwitchColumn?.(action.column);
          break;
        case 'toggle_column':
          onToggleColumn?.();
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
    inputColumn,
    isSubmitting,
    isUndoing,
    isFinalizing,
    isMatchCompleted,
    canUndo,
    canRedo,
    isModalOpen,
    hasLegWonData,
    onDigitPress,
    onBackspace,
    onClear,
    onSubmitScore,
    onManualBust,
    onUndo,
    onUndoToInput,
    onRedo,
    onDismissLegWon,
    onSwitchColumn,
    onToggleColumn,
  ]);
}
