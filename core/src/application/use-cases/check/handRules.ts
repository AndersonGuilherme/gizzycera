import type { Project } from '../../../domain/project/Project.ts';
import type { PropInScene, StageChanges } from '../../../domain/script/StageElements.ts';
import { GRIP } from '../../../domain/stage/ElementFacts.ts';
import type { StageState } from '../../../domain/stage/StageState.ts';
import type { RigCatalog } from '../../ports/RigCatalog.ts';
import type { SceneLibrary } from '../../ports/SceneLibrary.ts';
import type { Problem, ProjectRule } from './CheckRule.ts';
import { stagedChanges, stageWalk, type StagedChange, type StagedLine } from './stageWalk.ts';

/** A character who must hold a prop (by its id on stage). */
type Grasp = Readonly<{ character: string; prop: string }>;
type Hands = Readonly<{ project: Project; library: SceneLibrary; rigs: RigCatalog }>;

const isCharacter = (stages: readonly StageState[], id: string): boolean => stages.some((stage) => stage.kindOf(id) === 'character');

/** A prop placed at a character's hand (the default anchor). */
function heldInPlace(prop: Pick<PropInScene, 'at'> & Readonly<{ id: string }>, stages: readonly StageState[]): Grasp[] {
  const { at } = prop;
  const onHand = at !== undefined && (at.anchor ?? 'hand') === 'hand' && isCharacter(stages, at.of);
  return onHand ? [{ character: at.of, prop: prop.id }] : [];
}

const givers = ({ give }: StageChanges): Grasp[] =>
  give ? [{ character: give.from, prop: give.prop }, { character: give.to, prop: give.prop }] : [];

/** Who catches a throw aimed at a character. */
function catchers(changes: StageChanges, stages: readonly StageState[]): Grasp[] {
  const thrown = changes.throw;
  const target = thrown?.to;
  if (thrown === undefined || typeof target !== 'string' || !isCharacter(stages, target)) return [];
  return [{ character: target, prop: thrown.prop }];
}

function changeGrasps(changes: StageChanges, stages: readonly StageState[]): Grasp[] {
  const { hold } = changes;
  const placedAtHand = (changes.props ?? []).flatMap((change) => heldInPlace(change, stages));
  return [...(hold ? [hold] : []), ...givers(changes), ...catchers(changes, stages), ...placedAtHand];
}

function sceneGrasps(staged: StagedLine): Grasp[] {
  const scene = staged.line.scene();
  if (scene?.type !== 'scenario') return [];
  return (scene.props ?? []).flatMap((prop) => heldInPlace({ ...prop, id: prop.id ?? prop.prop }, [staged.before]));
}

// No rig (the narrator), or a rig without hands; a name not in the cast is another rule's problem.
function handless(project: Project, rigs: RigCatalog, character: string): boolean {
  const cast = project.cast();
  const member = cast.each().find((each) => each.id().text() === character);
  if (member === undefined) return false;
  const rig = member.rig();
  return rig === undefined || rigs.hand(rig, 'neutral') === undefined;
}

function gripless(library: SceneLibrary, stages: readonly StageState[], prop: string): boolean {
  const item = stages.map((stage) => stage.prop(prop)?.prop).find(Boolean);
  const facts = item === undefined ? undefined : library.prop(item);
  return facts !== undefined && !Object.hasOwn(facts.anchors, GRIP);
}

function graspMessages(hands: Hands, stages: readonly StageState[], grasp: Grasp): string[] {
  const { character, prop } = grasp;
  return [
    ...(handless(hands.project, hands.rigs, character) ? [`${character} não tem mãos para segurar "${prop}"`] : []),
    ...(gripless(hands.library, stages, prop) ? [`o objeto "${prop}" não pode ser segurado (não tem ponto de pegar)`] : []),
  ];
}

/** Who holds, gives, throws or catches with a hand already held (holding hands takes the facing one): it is not free. */
function heldHands({ changes, stage }: StagedChange): string[] {
  const free = changes.release === undefined ? stage : stage.apply({ release: changes.release });
  const held = new Set(free.bonds().flat());
  const busy = [changes.hold?.character, changes.give?.from, changes.give?.to, changes.throw?.character, ...catchers(changes, [stage]).map(({ character }) => character)];
  return busy.filter((id) => id !== undefined && held.has(id)).map((id) => `${id} está de mãos dadas com essa mão`);
}

function lineProblems(hands: Hands, staged: StagedLine): Problem[] {
  const stages = [staged.before, staged.after];
  const grasps = [...sceneGrasps(staged), ...staged.changes.flatMap((changes) => changeGrasps(changes, stages))];
  const held = stagedChanges(staged).flatMap(heldHands);
  const messages = new Set([...grasps.flatMap((grasp) => graspMessages(hands, stages, grasp)), ...held]);
  return [...messages].map((message) => ({ line: staged.line.id(), message }));
}

/**
 * Holding, giving, catching a throw and a prop placed at a hand need a character with hands, free (not holding someone's
 * hand), and a prop with a grip.
 */
export function handRule(library: SceneLibrary, rigs: RigCatalog): ProjectRule {
  return (project) => stageWalk(project).flatMap((staged) => lineProblems({ project, library, rigs }, staged));
}
