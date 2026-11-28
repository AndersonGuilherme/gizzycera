import { LIBRARY_ENTRIES } from 'gizzycera-core/src/presentation/studio/index.ts';
import { namesLanguageOf, sceneAt } from '../../../editor/sceneElements.ts';
import type { StageElement } from '../../../editor/stageCast.ts';
import type { EditorCastMember } from '../../../../shared/script.ts';
import {
  awayIdsAt, charactersOn, handsOn, holdableIds, lightableIds, movableIds, openableIds, stageElementsOf, stageSceneAt, withStageField, type StageField,
} from '../../../editor/stageChanges.ts';
import { useLine } from '../lineAccess.ts';

/**
 * The name of each id on stage: a library item's in the project language (what left the stage too: the scene's opening
 * still lists it), a character's from the cast.
 */
function namesOf(elements: readonly StageElement[], cast: readonly EditorCastMember[], language: 'pt-BR' | 'en'): Readonly<Record<string, string>> {
  const library = elements.map(({ kind, id, libraryId }) => [id, LIBRARY_ENTRIES.find((entry) => entry.kind === kind && entry.id === libraryId)?.names[language] ?? id]);
  return Object.fromEntries([...library, ...cast.map(({ id, name }) => [id, name])]);
}

/**
 * What "Neste momento" offers on a line: who and what is on stage when it starts (with the names people know them by),
 * and its changes. A change of one field is keyed by line and field (sliding the wind or picking again is one step to
 * undo); an addition or a removal is its own.
 */
export function useStageMoment(index: number) {
  const access = useLine(index);
  const { line, script, document, vocabulary, update } = access;
  const scene = stageSceneAt(script.lines, index);
  const movable = movableIds(line, scene, document.cast);
  const stage = {
    movable,
    away: awayIdsAt(script.lines, index),
    hands: handsOn(line, scene, document.cast),
    characters: charactersOn(line, scene, document.cast),
    holdable: holdableIds(line, LIBRARY_ENTRIES, scene),
    openable: openableIds(line, LIBRARY_ENTRIES, scene),
    lightable: lightableIds(line, LIBRARY_ENTRIES, scene),
    /** Where a move, a throw or a point can aim: a named place or something on stage. */
    targets: [...vocabulary.elementPositions, ...movable],
    names: namesOf([...stageElementsOf(line, sceneAt(script.lines, index)?.scene), ...stageElementsOf(line, scene)], document.cast, namesLanguageOf(document.language)),
  };
  const set = (field: Exclude<StageField, 'moves'>, value: unknown) => update((current) => withStageField(current, field, value), `${index}.${field}`);
  return { ...access, stage, set };
}

export type StageMoment = ReturnType<typeof useStageMoment>;
