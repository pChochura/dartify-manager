import { describe, it, expect } from 'vitest';
import {
  resolveScorerKeyAction,
  type ScorerKeyboardState,
} from './keyboard-handler';

const defaultState: ScorerKeyboardState = {
  inputScore: '',
  isSubmitting: false,
  isUndoing: false,
  isFinalizing: false,
  isMatchCompleted: false,
  canUndo: true,
  isModalOpen: false,
  hasLegWonData: false,
};

describe('resolveScorerKeyAction', () => {
  it('resolves digit inputs 0-9', () => {
    for (let i = 0; i <= 9; i++) {
      const action = resolveScorerKeyAction({ key: String(i) }, defaultState);
      expect(action).toEqual({ type: 'digit', digit: String(i) });
    }
  });

  it('blocks digits when submitting', () => {
    const action = resolveScorerKeyAction(
      { key: '5' },
      { ...defaultState, isSubmitting: true }
    );
    expect(action).toBeNull();
  });

  it('resolves Backspace when inputScore has digits', () => {
    const action = resolveScorerKeyAction(
      { key: 'Backspace' },
      { ...defaultState, inputScore: '60' }
    );
    expect(action).toEqual({ type: 'backspace' });
  });

  it('ignores Backspace when inputScore is empty and nothing can be undone', () => {
    const action = resolveScorerKeyAction(
      { key: 'Backspace' },
      { ...defaultState, inputScore: '', canUndo: false }
    );
    expect(action).toBeNull();
  });

  it('resolves Backspace to undo_to_input when input is empty and undo is possible', () => {
    const action = resolveScorerKeyAction(
      { key: 'Backspace' },
      { ...defaultState, inputScore: '', canUndo: true }
    );
    expect(action).toEqual({ type: 'undo_to_input' });
  });

  it('blocks Backspace undo while undoing or submitting', () => {
    expect(
      resolveScorerKeyAction({ key: 'Backspace' }, { ...defaultState, inputScore: '', canUndo: true, isUndoing: true })
    ).toBeNull();
    expect(
      resolveScorerKeyAction({ key: 'Backspace' }, { ...defaultState, inputScore: '', canUndo: true, isSubmitting: true })
    ).toBeNull();
  });

  it('ignores repeating Backspace when inputScore is empty', () => {
    expect(
      resolveScorerKeyAction({ key: 'Backspace', repeat: true }, { ...defaultState, inputScore: '', canUndo: true })
    ).toBeNull();
  });

  it('resolves Enter and NumpadEnter when inputScore is present', () => {
    const action1 = resolveScorerKeyAction(
      { key: 'Enter' },
      { ...defaultState, inputScore: '140' }
    );
    expect(action1).toEqual({ type: 'submit' });

    const action2 = resolveScorerKeyAction(
      { key: 'Enter', code: 'NumpadEnter' },
      { ...defaultState, inputScore: '140' }
    );
    expect(action2).toEqual({ type: 'submit' });
  });

  it('ignores Enter when inputScore is empty', () => {
    const action = resolveScorerKeyAction(
      { key: 'Enter' },
      { ...defaultState, inputScore: '' }
    );
    expect(action).toBeNull();
  });

  it('resolves Escape and C for clear when inputScore is present', () => {
    expect(
      resolveScorerKeyAction({ key: 'Escape' }, { ...defaultState, inputScore: '45' })
    ).toEqual({ type: 'clear' });

    expect(
      resolveScorerKeyAction({ key: 'c' }, { ...defaultState, inputScore: '45' })
    ).toEqual({ type: 'clear' });

    expect(
      resolveScorerKeyAction({ key: 'C' }, { ...defaultState, inputScore: '45' })
    ).toEqual({ type: 'clear' });
  });

  it('resolves Undo with Ctrl+Z / Cmd+Z (undo_to_input when empty, clear when typing)', () => {
    const actionCtrl = resolveScorerKeyAction(
      { key: 'z', ctrlKey: true },
      { ...defaultState, inputScore: '', canUndo: true }
    );
    expect(actionCtrl).toEqual({ type: 'undo_to_input' });

    const actionCmd = resolveScorerKeyAction(
      { key: 'Z', metaKey: true },
      { ...defaultState, inputScore: '', canUndo: true }
    );
    expect(actionCmd).toEqual({ type: 'undo_to_input' });

    const actionTyping = resolveScorerKeyAction(
      { key: 'z', ctrlKey: true },
      { ...defaultState, inputScore: '45', canUndo: true }
    );
    expect(actionTyping).toEqual({ type: 'clear' });
  });

  it('resolves Redo with Ctrl+Shift+Z, Cmd+Shift+Z, and Ctrl+Y', () => {
    const actionCtrl = resolveScorerKeyAction(
      { key: 'z', ctrlKey: true, shiftKey: true },
      { ...defaultState, canRedo: true }
    );
    expect(actionCtrl).toEqual({ type: 'redo' });

    const actionCmd = resolveScorerKeyAction(
      { key: 'Z', metaKey: true, shiftKey: true },
      { ...defaultState, canRedo: true }
    );
    expect(actionCmd).toEqual({ type: 'redo' });

    const actionCtrlY = resolveScorerKeyAction(
      { key: 'y', ctrlKey: true },
      { ...defaultState, canRedo: true }
    );
    expect(actionCtrlY).toEqual({ type: 'redo' });

    expect(
      resolveScorerKeyAction(
        { key: 'z', ctrlKey: true, shiftKey: true },
        { ...defaultState, canRedo: false }
      )
    ).toBeNull();
  });

  it('does not trigger Undo with Ctrl+Z if canUndo is false', () => {
    const action = resolveScorerKeyAction(
      { key: 'z', ctrlKey: true },
      { ...defaultState, canUndo: false }
    );
    expect(action).toBeNull();
  });

  it('resolves Undo with U key or numpad minus when input is empty', () => {
    expect(
      resolveScorerKeyAction({ key: 'u' }, { ...defaultState, canUndo: true })
    ).toEqual({ type: 'undo' });

    expect(
      resolveScorerKeyAction({ key: 'U' }, { ...defaultState, canUndo: true })
    ).toEqual({ type: 'undo' });

    expect(
      resolveScorerKeyAction(
        { key: '-', code: 'NumpadSubtract' },
        { ...defaultState, inputScore: '', canUndo: true }
      )
    ).toEqual({ type: 'undo' });
  });

  it('does not trigger Undo with minus key if inputScore has digits', () => {
    expect(
      resolveScorerKeyAction(
        { key: '-', code: 'NumpadSubtract' },
        { ...defaultState, inputScore: '60', canUndo: true }
      )
    ).toBeNull();
  });

  it('resolves Bust with B key or numpad plus when input is empty', () => {
    expect(
      resolveScorerKeyAction({ key: 'b' }, defaultState)
    ).toEqual({ type: 'bust' });

    expect(
      resolveScorerKeyAction({ key: 'B' }, defaultState)
    ).toEqual({ type: 'bust' });

    expect(
      resolveScorerKeyAction(
        { key: '+', code: 'NumpadAdd' },
        { ...defaultState, inputScore: '' }
      )
    ).toEqual({ type: 'bust' });
  });

  it('dismisses Leg Won modal with Enter, Space, or Escape', () => {
    const legState = { ...defaultState, hasLegWonData: true };

    expect(resolveScorerKeyAction({ key: 'Enter' }, legState)).toEqual({
      type: 'dismiss_leg_won',
    });
    expect(resolveScorerKeyAction({ key: ' ', code: 'Space' }, legState)).toEqual({
      type: 'dismiss_leg_won',
    });
    expect(resolveScorerKeyAction({ key: 'Escape' }, legState)).toEqual({
      type: 'dismiss_leg_won',
    });
    // Digits are blocked while leg won is displayed
    expect(resolveScorerKeyAction({ key: '5' }, legState)).toBeNull();
  });

  it('blocks all actions when isModalOpen is true', () => {
    const modalState = { ...defaultState, isModalOpen: true, inputScore: '60' };

    expect(resolveScorerKeyAction({ key: '5' }, modalState)).toBeNull();
    expect(resolveScorerKeyAction({ key: 'Enter' }, modalState)).toBeNull();
    expect(resolveScorerKeyAction({ key: 'Backspace' }, modalState)).toBeNull();
    expect(resolveScorerKeyAction({ key: 'u' }, modalState)).toBeNull();
  });

  it('does not interfere with standard browser shortcuts', () => {
    // Cmd+C (copy), Cmd+V (paste), Cmd+R (reload), Ctrl+A (select all)
    expect(resolveScorerKeyAction({ key: 'c', metaKey: true }, defaultState)).toBeNull();
    expect(resolveScorerKeyAction({ key: 'v', metaKey: true }, defaultState)).toBeNull();
    expect(resolveScorerKeyAction({ key: 'r', metaKey: true }, defaultState)).toBeNull();
    expect(resolveScorerKeyAction({ key: 'a', ctrlKey: true }, defaultState)).toBeNull();
  });

  it('resolves + as plus digit when inputScore is not empty', () => {
    expect(
      resolveScorerKeyAction({ key: '+' }, { ...defaultState, inputScore: '60' })
    ).toEqual({ type: 'digit', digit: '+' });

    expect(
      resolveScorerKeyAction(
        { key: '+', code: 'NumpadAdd' },
        { ...defaultState, inputScore: 'T20' }
      )
    ).toEqual({ type: 'digit', digit: '+' });
  });

  it('resolves = for remaining score mode', () => {
    expect(resolveScorerKeyAction({ key: '=' }, defaultState)).toEqual({
      type: 'digit',
      digit: '=',
    });
    expect(
      resolveScorerKeyAction({ key: '=', code: 'NumpadEqual' }, defaultState)
    ).toEqual({ type: 'digit', digit: '=' });
  });

  it('resolves dart modifier keys T, D, S', () => {
    expect(resolveScorerKeyAction({ key: 't' }, defaultState)).toEqual({
      type: 'digit',
      digit: 'T',
    });
    expect(resolveScorerKeyAction({ key: 'D' }, defaultState)).toEqual({
      type: 'digit',
      digit: 'D',
    });
    expect(resolveScorerKeyAction({ key: 's' }, defaultState)).toEqual({
      type: 'digit',
      digit: 'S',
    });
  });

  it('resolves column navigation via Tab and Arrow keys', () => {
    expect(resolveScorerKeyAction({ key: 'Tab' }, defaultState)).toEqual({
      type: 'toggle_column',
    });
    expect(resolveScorerKeyAction({ key: 'ArrowRight' }, defaultState)).toEqual({
      type: 'switch_column',
      column: 'toGo',
    });
    expect(resolveScorerKeyAction({ key: 'ArrowLeft' }, defaultState)).toEqual({
      type: 'switch_column',
      column: 'scored',
    });

    // Does not re-trigger column switch if focus is already in that column
    expect(
      resolveScorerKeyAction({ key: 'ArrowLeft' }, { ...defaultState, inputColumn: 'scored', inputScore: '60' })
    ).toBeNull();
    expect(
      resolveScorerKeyAction({ key: 'ArrowRight' }, { ...defaultState, inputColumn: 'toGo', inputScore: '241' })
    ).toBeNull();
    expect(
      resolveScorerKeyAction({ key: 'ArrowRight' }, { ...defaultState, inputColumn: 'scored', inputScore: '60' })
    ).toEqual({
      type: 'switch_column',
      column: 'toGo',
    });
    expect(
      resolveScorerKeyAction({ key: 'ArrowLeft' }, { ...defaultState, inputColumn: 'toGo', inputScore: '241' })
    ).toEqual({
      type: 'switch_column',
      column: 'scored',
    });
  });
});
