import { useEffect } from 'react';
import { undoKeyAction } from './undoKeys.ts';

// Any modal dialog (the AI's, the tour's card) holds the keys: the history must not move under it.
const dialogOpen = () => document.querySelector('[role="dialog"][aria-modal="true"]') !== null;

/** The undo and redo keys of the whole editor. */
export function useUndoKeys(undo: () => void, redo: () => void): void {
  useEffect(() => {
    const run = { undo, redo };
    const listener = (event: KeyboardEvent) => {
      const action = undoKeyAction({ code: event.code, control: event.ctrlKey || event.metaKey, shift: event.shiftKey, dialogOpen: dialogOpen() });
      if (!action) return;
      event.preventDefault();
      run[action]();
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [undo, redo]);
}
