import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GizzyApi } from '../../shared/GizzyApi.ts';
import type { EditorReport, ScriptJson } from '../../shared/script.ts';
import type { EpisodeSaved } from '../editor/episodeLanding.ts';
import { EpisodeUndo, type EpisodeStep } from '../editor/episodeUndo.ts';

/** `script`: the editor's script now (undo and redo change it); `checked`: puts a check made after a save in the editor. */
type Editor = Readonly<{ script: ScriptJson; checked: (report: EditorReport) => void }>;

/**
 * The episode.json of the last part or blocks the AI wrote, saved when it lands and written back when that step is
 * undone or redone (episode.json is not in the editor's history); `failure`: why the last save did not go through.
 */
export function useEpisodeUndo(api: GizzyApi, folder: string, editor: Editor) {
  const [failure, setFailure] = useState<string | null>(null);
  const checked = useRef(editor.checked);
  useEffect(() => void (checked.current = editor.checked), [editor.checked]);
  const undo = useMemo(() => new EpisodeUndo(api, folder, (saved: EpisodeSaved) => {
    setFailure(saved.failure);
    if (saved.report) checked.current(saved.report);
  }), [api, folder]);
  useEffect(() => void undo.follow(editor.script), [undo, editor.script]);
  const land = useCallback((step: EpisodeStep) => void undo.land(step), [undo]);
  const forget = useCallback(() => setFailure(null), []);
  return { failure, land, forget };
}
