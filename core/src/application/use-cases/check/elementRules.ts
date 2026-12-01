import type { Line } from '../../../domain/script/Line.ts';
import type { ElementChange, ExtraInScene, PropInScene, StageChanges } from '../../../domain/script/StageElements.ts';
import type { StoryScreen } from '../../../domain/script/StoryScreens.ts';
import { closeMatches } from '../../../domain/stage/closeMatches.ts';
import type { StageState } from '../../../domain/stage/StageState.ts';
import type { SceneLibrary } from '../../ports/SceneLibrary.ts';
import type { LineRule, ProjectRule } from './CheckRule.ts';
import { addedProblems, changesOf, stagedLine, stageWalk, type StagedLine } from './stageWalk.ts';

type ItemKind = 'prop' | 'animal';
/** A library item a line names: its library id (`named` when the line wrote it), the colours and the motion it asks for. */
type Named = Readonly<{ kind: ItemKind; id: string; named: boolean; colors?: Readonly<Record<string, string>>; motion?: string }>;
type ItemFacts = Readonly<{ colors: readonly string[]; motions: readonly string[] }>;
type AnyChange = ElementChange<PropInScene> & ElementChange<ExtraInScene>;
type Kind = Readonly<{
  noun: string;
  facts: (library: SceneLibrary, id: string) => ItemFacts | undefined;
  ids: (library: SceneLibrary) => string[];
  /** Where to look when nothing is close. */
  elsewhere: (library: SceneLibrary) => string;
  written: (change: AnyChange) => string | undefined;
  onStage: (stage: StageState, id: string) => string | undefined;
}>;

const KINDS: Readonly<Record<ItemKind, Kind>> = {
  prop: {
    noun: 'objeto',
    facts: (library, id) => {
      const facts = library.prop(id);
      return facts && { colors: Object.keys(facts.colors), motions: Object.keys(facts.motions) };
    },
    ids: (library) => library.props().map(({ id }) => id),
    elsewhere: () => 'veja a lista em core/library/props',
    written: (change) => change.prop,
    onStage: (stage, id) => stage.prop(id)?.prop,
  },
  animal: {
    noun: 'animal',
    facts: (library, id) => library.animal(id),
    ids: (library) => library.animals().map(({ id }) => id),
    elsewhere: (library) => `animais: ${library.animals().map(({ id }) => id).join(', ') || 'nenhum ainda'}`,
    written: (change) => change.animal,
    onStage: (stage, id) => stage.extra(id)?.animal,
  },
};

function unknownMessage(library: SceneLibrary, item: Named): string {
  const close = closeMatches(item.id, KINDS[item.kind].ids(library));
  const hint = close.length > 0 ? `parecidos: ${close.join(', ')}` : KINDS[item.kind].elsewhere(library);
  return `${KINDS[item.kind].noun} "${item.id}" não existe na biblioteca (${hint})`;
}

function colorMessages(noun: string, item: Named, facts: ItemFacts): string[] {
  const hint = facts.colors.length > 0 ? `use ${facts.colors.join(', ')}` : `o ${noun} não tem cores`;
  const unknown = Object.keys(item.colors ?? {}).filter((key) => !facts.colors.includes(key));
  return unknown.map((key) => `cor "${key}" desconhecida no ${noun} "${item.id}" (${hint})`);
}

function motionMessages(noun: string, item: Named, facts: ItemFacts): string[] {
  const { motion } = item;
  if (motion === undefined || facts.motions.includes(motion)) return [];
  return [`o ${noun} "${item.id}" não tem o movimento "${motion}" (tem: ${facts.motions.join(', ') || 'nenhum'})`];
}

function itemMessages(library: SceneLibrary, item: Named): string[] {
  const { noun, facts: factsOf } = KINDS[item.kind];
  const facts = factsOf(library, item.id);
  if (facts === undefined) return item.named ? [unknownMessage(library, item)] : [];
  return [...colorMessages(noun, item, facts), ...motionMessages(noun, item, facts)];
}

const placedProp = ({ prop, colors, motion }: PropInScene): Named => ({ kind: 'prop', id: prop, named: true, colors, motion });
const placedExtra = ({ animal, colors, motion }: ExtraInScene): Named => ({ kind: 'animal', id: animal, named: true, colors, motion });

/** An edit without `prop`/`animal` checks against the item already on stage under that id (before or during the line). */
function changed(kind: ItemKind, change: AnyChange, stages: readonly StageState[]): Named[] {
  if (change.remove) return [];
  const { written: writtenIn, onStage: onStageOf } = KINDS[kind];
  const written = writtenIn(change);
  const onStage = stages.map((stage) => onStageOf(stage, change.id)).find(Boolean);
  const id = written ?? onStage;
  return id === undefined ? [] : [{ kind, id, named: written !== undefined, colors: change.colors, motion: change.motion }];
}

function changedItems(changes: StageChanges, stages: readonly StageState[]): Named[] {
  const props = (changes.props ?? []).flatMap((change) => changed('prop', change as AnyChange, stages));
  return [...props, ...(changes.extras ?? []).flatMap((change) => changed('animal', change as AnyChange, stages))];
}

function sceneItems(line: Line): Named[] {
  const scene = line.scene();
  if (scene?.type !== 'scenario') return [];
  return [...(scene.props ?? []).map(placedProp), ...(scene.extras ?? []).map(placedExtra)];
}

// The drawing a phone photo shows is a library prop too (in the line's scene's screen, or a beat's).
function photoItems(line: Line): Named[] {
  const scene = line.scene();
  const screens = [scene?.type === 'scenario' ? scene.screen : undefined, ...line.beats().map((beat) => beat.screen as StoryScreen | undefined)];
  return screens.flatMap((screen) => (screen?.kind === 'phone' && screen.photo ? [{ kind: 'prop', id: screen.photo.drawing, named: true } as const] : []));
}

/** Every prop and extra a line places or changes (in its scene, its own changes and its beats), and every phone photo's drawing, must be in the library. */
export function elementIdRule(library: SceneLibrary): LineRule {
  return ({ project, line }) => {
    const staged = stagedLine(project, line);
    const stages = staged === undefined ? [] : [staged.before, staged.after];
    const items = [...sceneItems(line), ...photoItems(line), ...changesOf(line).flatMap((changes) => changedItems(changes, stages))];
    return [...new Set(items.flatMap((item) => itemMessages(library, item)))];
  };
}

const problemsOf = (staged: StagedLine) => addedProblems(staged).map((message) => ({ line: staged.line.id(), message }));

/** The stage problems each line adds: ids not on stage, repeated, named like a position, incomplete new elements. */
export const stageReferenceRule: ProjectRule = (project) => stageWalk(project).flatMap(problemsOf);
