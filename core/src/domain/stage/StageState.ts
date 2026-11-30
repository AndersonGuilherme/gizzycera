import type { ScenarioScene } from '../script/Scene.ts';
import { isPosition, type ElementChange, type ExtraInScene, type PropInScene, type StageChanges } from '../script/StageElements.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { extraIdOf, extraIn, kindIn, mergedById, notOnStage, omitted, propIdOf, propIn } from './elementList.ts';
import type { ElementKind, HandHold, StageOutcome, StageScene, StageStep } from './elementList.ts';
import { contactSteps } from './contactInteractions.ts';
import { moveSteps } from './moveEnds.ts';
import { interactionSteps } from './stageInteractions.ts';

export type { ElementKind, HandHold } from './elementList.ts';

type ElementList<T> = Readonly<{
  key: 'props' | 'extras';
  idOf: (item: T) => string;
  complete: (change: ElementChange<T>) => boolean;
  incomplete: (id: string) => string;
  /** The element as an edit leaves it. */
  settled: (item: T, change: ElementChange<T>) => T;
}>;

/** One place at a time: an edit that sets `position` drops `at`, and one that sets `at` drops `position`. */
function onePlace(prop: PropInScene, change: ElementChange<PropInScene>): PropInScene {
  if (change.position !== undefined && change.at === undefined) return omitted(prop, 'at');
  if (change.at !== undefined && change.position === undefined) return omitted(prop, 'position');
  return prop;
}

const PROPS: ElementList<PropInScene> = {
  key: 'props',
  idOf: propIdOf,
  complete: (change) => change.prop !== undefined && (change.position !== undefined || change.at !== undefined),
  incomplete: (id) => `"${id}" é novo e precisa de "prop" e "position" (ou "at")`,
  settled: onePlace,
};
const EXTRAS: ElementList<ExtraInScene> = {
  key: 'extras',
  idOf: extraIdOf,
  complete: (change) => change.animal !== undefined && change.position !== undefined,
  incomplete: (id) => `"${id}" é novo e precisa de "animal" e "position"`,
  settled: (extra) => extra,
};

/** Why `id` cannot name a new element: a position name, or an id `taken` by another one. */
function idProblem(id: string, taken: boolean): string | undefined {
  if (isPosition(id)) return `"${id}" é nome de posição: use outro id`;
  if (taken) return `id "${id}" repetido em cena: dê um "id" diferente a cada um`;
  return undefined;
}

function sceneIdProblems(scene: ScenarioScene): string[] {
  const characters = scene.characters.map((character) => character.character);
  const ids = [...characters, ...(scene.props ?? []).map(propIdOf), ...(scene.extras ?? []).map(extraIdOf)];
  const problems = ids.flatMap((id, index) => idProblem(id, ids.indexOf(id) < index) ?? []);
  return [...new Set(problems)];
}

/** A list emptied by removals and exits is left out, as in a scene that never had one. */
function withoutEmptyLists(scene: ScenarioScene): ScenarioScene {
  return (['props', 'extras'] as const).reduce<ScenarioScene>((left, key) => (left[key]?.length === 0 ? omitted(left, key) : left), scene);
}

const problemOf = (message: string | undefined): StageOutcome | undefined => (message === undefined ? undefined : { problem: message });

/** Why the change is skipped, if it is: a removal of an unknown id, or a new element that is incomplete or badly named. */
function rejection<T>(stage: StageScene, list: ElementList<T>, change: ElementChange<T>): StageOutcome | undefined {
  const items = (stage.scene[list.key] ?? []) as readonly T[];
  if (items.some((item) => list.idOf(item) === change.id)) return undefined;
  if (change.remove) return notOnStage(change.id);
  if (!list.complete(change)) return { problem: list.incomplete(change.id) };
  return problemOf(idProblem(change.id, kindIn(stage.scene, change.id) !== undefined));
}

function changeStep<T>(list: ElementList<T>, change: ElementChange<T>): StageStep {
  return (stage) => {
    const rejected = rejection(stage, list, change);
    if (rejected !== undefined) return rejected;
    const items = (stage.scene[list.key] ?? []) as readonly T[];
    const merged = mergedById(items, [change], list.idOf).map((item) => (list.idOf(item) === change.id ? list.settled(item, change) : item));
    return { scene: { ...stage.scene, [list.key]: merged } };
  };
}

function elementSteps(changes: StageChanges): StageStep[] {
  const props = (changes.props ?? []).map((change) => changeStep(PROPS, change));
  return [...props, ...(changes.extras ?? []).map((change) => changeStep(EXTRAS, change))];
}

/**
 * The elements of a scene as its lines change them (spec §7): state persists until a line changes it, and a new
 * scene starts again from `of`. A problem never throws: the event is skipped and its message kept.
 */
export class StageState {
  readonly #stage: StageScene;
  readonly #problems: readonly string[];

  private constructor(stage: StageScene, problems: readonly string[]) {
    this.#stage = stage;
    this.#problems = problems;
  }

  static of(scene: ScenarioScene, aspect: AspectRatio): StageState {
    return new StageState({ scene, aspect }, sceneIdProblems(scene));
  }

  /** Element changes, then hold, give, throw and open, then lights and wind, then the contacts, then the moves' end states. */
  apply(changes: StageChanges): StageState {
    const steps = [...elementSteps(changes), ...interactionSteps(changes), ...contactSteps(changes), ...moveSteps(changes)];
    return steps.reduce<StageState>((state, step) => state.#after(step(state.#stage)), this);
  }

  applyAll(list: readonly StageChanges[]): StageState {
    return list.reduce<StageState>((state, changes) => state.apply(changes), this);
  }

  kindOf(id: string): ElementKind | undefined {
    return kindIn(this.#stage.scene, id);
  }

  prop(id: string): PropInScene | undefined {
    return propIn(this.#stage.scene, id);
  }

  extra(id: string): ExtraInScene | undefined {
    return extraIn(this.#stage.scene, id);
  }

  /** The hands held now (none until a line holds them). */
  bonds(): readonly HandHold[] {
    return this.#stage.bonds ?? [];
  }

  /** Every problem met so far, in order. */
  problems(): readonly string[] {
    return this.#problems;
  }

  /** The scene as it ends: characters, props, extras, lights and wind. */
  toScene(): ScenarioScene {
    return withoutEmptyLists(this.#stage.scene);
  }

  #after(outcome: StageOutcome): StageState {
    if ('problem' in outcome) return new StageState(this.#stage, [...this.#problems, outcome.problem]);
    return new StageState({ ...this.#stage, scene: outcome.scene }, this.#problems);
  }
}
