import { createContext, useContext } from 'react';
import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import type { CatalogState } from '../../state/useMusicCatalog.ts';
import type { EditorProblem, CheckedMove, ScriptDocument, ScriptJson, Vocabulary } from '../../../shared/script.ts';

/** What every part of the editor reads and how it changes the script (`key`: what is typed, for one undo step). */
export type EditorTools = Readonly<{
  api: GizzyApi;
  document: ScriptDocument;
  script: ScriptJson;
  vocabulary: Vocabulary;
  errors: readonly EditorProblem[];
  warnings: readonly EditorProblem[];
  /** The safe minimum of each move a line asks, from the last check. */
  moves: readonly CheckedMove[];
  /** The music pack, read once for the whole editor (every line's music picker shows it). */
  music: CatalogState;
  edit: (change: (script: ScriptJson) => ScriptJson, key?: string) => void;
  /** The cast changed on disk (a character added from the editor): reads it again, keeping the script and its history. */
  castChanged: () => Promise<void>;
  selected: number | null;
  select: (line: number | null) => void;
  /** Some JSON box holds text that does not parse: that text is not saved. */
  unsaved: boolean;
  markDraft: (key: string, invalid: boolean) => void;
}>;

export const EditorContext = createContext<EditorTools | null>(null);

export function useEditorTools(): EditorTools {
  const tools = useContext(EditorContext);
  if (!tools) throw new Error('useEditorTools outside the editor');
  return tools;
}
