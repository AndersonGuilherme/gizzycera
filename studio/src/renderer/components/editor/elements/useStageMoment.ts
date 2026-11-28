import { LIBRARY_ENTRIES } from 'gizzycera-core/src/presentation/studio/index.ts';
import { charactersOn, holdableIds, lightableIds, movableIds, openableIds, stageSceneAt, withStageField, type StageField } from '../../../editor/stageChanges.ts';
import { useLine } from '../lineAccess.ts';

/**
 * What "Neste momento" offers on a line: who and what is on stage when it starts, and its changes. A change of one field
 * is keyed by line and field (sliding the wind or picking again is one step to undo); an addition or a removal is its own.
 */
export function useStageMoment(index: number) {
  const access = useLine(index);
  const { line, script, document, vocabulary, update } = access;
  const scene = stageSceneAt(script.lines, index);
  const movable = movableIds(line, scene, document.cast);
  const stage = {
    movable,
    characters: charactersOn(line, scene, document.cast),
    holdable: holdableIds(line, LIBRARY_ENTRIES, scene),
    openable: openableIds(line, LIBRARY_ENTRIES, scene),
    lightable: lightableIds(line, LIBRARY_ENTRIES, scene),
    /** Where a move, a throw or a point can aim: a named place or something on stage. */
    targets: [...vocabulary.elementPositions, ...movable],
  };
  const set = (field: Exclude<StageField, 'moves'>, value: unknown) => update((current) => withStageField(current, field, value), `${index}.${field}`);
  return { ...access, stage, set };
}

export type StageMoment = ReturnType<typeof useStageMoment>;
