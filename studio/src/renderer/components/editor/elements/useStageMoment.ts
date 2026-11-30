import { LIBRARY_ENTRIES } from 'gizzycera-core/src/presentation/studio/index.ts';
import { namesLanguageOf, sceneAt } from '../../../editor/sceneElements.ts';
import { armedOn, heldBy, touchableOn, type StageElement } from '../../../editor/stageCast.ts';
import type { EditorCastMember, LineJson, Vocabulary } from '../../../../shared/script.ts';
import type { ContactLists } from '../../../editor/contactChanges.ts';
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

// Who touches in the line's touch, as written (none: no touch yet).
const toucherOf = (touch: unknown): string | undefined => (typeof touch === 'object' && touch !== null && typeof (touch as { by?: unknown }).by === 'string' ? (touch as { by: string }).by : undefined);

type At = Readonly<{ lines: readonly LineJson[]; index: number; scene: unknown }>;

/** The contacts' lists: who touches (arms), who is touched (an extra too), how, where and with what held prop. */
function contactLists({ lines, index, scene }: At, cast: readonly EditorCastMember[], vocabulary: Vocabulary): ContactLists {
  const line = lines[index]!;
  return {
    armed: armedOn(line, scene, cast),
    touchable: touchableOn(line, scene, cast),
    kinds: vocabulary.touchKinds,
    anchors: vocabulary.bodyAnchors,
    held: heldBy(lines, index, toucherOf(line.touch)),
  };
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
    movable, away: awayIdsAt(script.lines, index),
    hands: handsOn(line, scene, document.cast),
    characters: charactersOn(line, scene, document.cast),
    holdable: holdableIds(line, LIBRARY_ENTRIES, scene),
    openable: openableIds(line, LIBRARY_ENTRIES, scene),
    lightable: lightableIds(line, LIBRARY_ENTRIES, scene),
    ...contactLists({ lines: script.lines, index, scene }, document.cast, vocabulary),
    /** Where a move, a throw or a point can aim: a named place or something on stage. */
    targets: [...vocabulary.elementPositions, ...movable],
    names: namesOf([...stageElementsOf(line, sceneAt(script.lines, index)?.scene), ...stageElementsOf(line, scene)], document.cast, namesLanguageOf(document.language)),
  };
  const set = (field: Exclude<StageField, 'moves'>, value: unknown) => update((current) => withStageField(current, field, value), `${index}.${field}`);
  return { ...access, stage, set };
}

export type StageMoment = ReturnType<typeof useStageMoment>;
