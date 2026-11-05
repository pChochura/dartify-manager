'use client';

import { useEffect, useRef } from 'react';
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
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const enabled = options.enabled !== false;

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

      const opts = optionsRef.current;
      const state: ScorerKeyboardState = {
        inputScore: opts.inputScore,
        inputColumn: opts.inputColumn,
        isSubmitting: opts.isSubmitting,
        isUndoing: opts.isUndoing,
        isFinalizing: opts.isFinalizing,
        isMatchCompleted: opts.isMatchCompleted,
        canUndo: opts.canUndo,
        canRedo: opts.canRedo,
        isModalOpen: opts.isModalOpen,
        hasLegWonData: opts.hasLegWonData,
      };

      const action = resolveScorerKeyAction(e, state);
      if (!action) return;

      e.preventDefault();

      switch (action.type) {
        case 'digit':
          opts.onDigitPress(action.digit);
          break;
        case 'backspace':
          opts.onBackspace();
          break;
        case 'clear':
          opts.onClear();
          break;
        case 'submit':
          opts.onSubmitScore();
          break;
        case 'bust':
          opts.onManualBust();
          break;
        case 'undo':
          opts.onUndo();
          break;
        case 'undo_to_input':
          opts.onUndoToInput();
          break;
        case 'redo':
          opts.onRedo?.();
          break;
        case 'dismiss_leg_won':
          opts.onDismissLegWon?.();
          break;
        case 'switch_column':
          opts.onSwitchColumn?.(action.column);
          break;
        case 'toggle_column':
          opts.onToggleColumn?.();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled]);
}
