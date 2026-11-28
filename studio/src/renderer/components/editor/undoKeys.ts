// Ctrl+Z undoes, Ctrl+Shift+Z or Ctrl+Y redoes (⌘ on a Mac), in the text boxes too: the editor keeps one history.
const ACTIONS: Readonly<Record<string, (shift: boolean) => 'undo' | 'redo'>> = { KeyZ: (shift) => (shift ? 'redo' : 'undo'), KeyY: () => 'redo' };

export type UndoKey = Readonly<{ code: string; control: boolean; shift: boolean; dialogOpen: boolean }>;

/** What a key does to the history; nothing while a dialog is open (the AI's run lands on the script as it is). */
export function undoKeyAction(key: UndoKey): 'undo' | 'redo' | null {
  const action = ACTIONS[key.code];
  if (!action || !key.control || key.dialogOpen) return null;
  return action(key.shift);
}
