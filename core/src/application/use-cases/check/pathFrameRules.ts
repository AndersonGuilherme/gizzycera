import type { Project } from '../../../domain/project/Project.ts';
import { Stance } from '../../../domain/scenario/Stance.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import type { StageChanges, Target } from '../../../domain/script/StageElements.ts';
import { PropFrame } from '../../../domain/stage/PropFrame.ts';
import type { StageFrames } from '../../../domain/stage/StageFrames.ts';
import type { PlannedMove, StageView } from '../../../domain/stage/StageView.ts';
import type { LineRule, Problem, ProjectRule } from './CheckRule.ts';
import { plannedRun, type StageFacts } from './checkAnchors.ts';
import { estimatedRuns, lineAt } from './stageTracks.ts';
import { changesOf } from './stageWalk.ts';

/** A point a line writes, with the element it belongs to. */
type Written = Readonly<{ who: string; point: Point }>;
/** A prop or an extra, in a scene or a change: what names it and where it is put. */
type Placed = Readonly<{ id?: string; prop?: string; animal?: string; position?: Target }>;

const isPoint = (target: Target | undefined): target is Point => typeof target === 'object';
const inside = (value: number): boolean => value >= 0 && value <= 1;

const placed = (element: Placed): Written[] => {
  const who = element.id ?? element.prop ?? element.animal ?? '';
  return isPoint(element.position) ? [{ who, point: element.position }] : [];
};

function changePoints(changes: StageChanges): Written[] {
  const elements: readonly Placed[] = [...(changes.props ?? []), ...(changes.extras ?? [])];
  const moves = (changes.moves ?? []).flatMap((move) => [...(move.points ?? []), ...(isPoint(move.to) ? [move.to] : [])].map((point) => ({ who: move.who, point })));
  const thrown = changes.throw;
  return [...elements.flatMap(placed), ...moves, ...(thrown && isPoint(thrown.to) ? [{ who: thrown.prop, point: thrown.to }] : [])];
}

/** A point (in `points`, a `to`, a throw's `to`, a prop or extra `position`) outside 0..1: errors. */
export const pathFrameRule: LineRule = ({ line }) => {
  const scene = line.scene();
  const elements: readonly Placed[] = scene?.type === 'scenario' ? [...(scene.props ?? []), ...(scene.extras ?? [])] : [];
  const written = [...elements.flatMap(placed), ...changesOf(line).flatMap(changePoints)];
  const outside = written.filter(({ point }) => !inside(point.x) || !inside(point.y));
  return [...new Set(outside.map(({ who, point }) => `o ponto (${point.x}, ${point.y}) de "${who}" sai do quadro (x e y vão de 0 a 1)`))];
};

// Inner samples of a move (its ends are where the line leaves it, which the frame warning of the line's end judges).
const SAMPLES = 64;

type Span = Readonly<{ top: number; bottom: number }>;
type Planned = Readonly<{ project: Project; frames: StageFrames; facts: StageFacts }>;

const spanOfBox = (box: Readonly<{ y: number; height: number }>): Span => ({ top: box.y, bottom: box.y + box.height });

function propSpan(view: StageView, who: string, facts: StageFacts): Span | undefined {
  const prop = view.props.find(({ id }) => id === who);
  const propFacts = prop && facts.library.prop(prop.prop);
  return propFacts && spanOfBox(PropFrame.of(propFacts).rectangleFor(prop!.ground, prop!.height));
}

function extraSpan(view: StageView, who: string, facts: StageFacts): Span | undefined {
  const extra = view.extras.find(({ id }) => id === who);
  const animal = extra && facts.library.animal(extra.animal);
  const stance = animal && facts.rigs.stance(animal.rig, animal.parameters);
  return stance && spanOfBox(Stance.of(stance).boxFor(extra!.spot));
}

/** The top and bottom of the element's drawing in this frame; none when it is not drawn (or is a character). */
const spanOf = (view: StageView, who: string, facts: StageFacts): Span | undefined => propSpan(view, who, facts) ?? extraSpan(view, who, facts);

function offFrame(point: Point, project: Project): boolean {
  const aspect = project.aspect();
  return point.x < 0 || point.x > aspect.width() || point.y < 0 || point.y > aspect.height();
}

/** Where the drawing of a move crosses the top or the bottom of the frame on its way; nothing for a path meant to leave. */
function crossing({ project, frames, facts }: Planned, move: PlannedMove): string | undefined {
  if (offFrame(move.path.start(), project) || move.path.leavesFrame()) return undefined;
  const steps = Array.from({ length: SAMPLES - 1 }, (_empty, index) => move.start + (move.frames * (index + 1)) / SAMPLES);
  const spans = steps.flatMap((frame) => spanOf(frames.at(frame), move.who, facts) ?? []);
  if (spans.some(({ top }) => top < 0)) return 'por cima';
  return spans.some(({ bottom }) => bottom > project.aspect().height()) ? 'por baixo' : undefined;
}

/**
 * A path that ends inside the frame but whose drawing leaves it on the way (an arc or a bounce toward a high target,
 * F26): warnings.
 */
export function pathPeakRule(dependencies: StageFacts): ProjectRule {
  return (project) => estimatedRuns(project).flatMap((run) => {
    const frames = plannedRun(project, run, dependencies);
    return frames.moves().flatMap((move): Problem[] => {
      const side = crossing({ project, frames, facts: dependencies }, move);
      const message = `o trajeto de "${move.who}" sai do quadro ${side} no meio do movimento: aproxime o destino ou use outro trajeto`;
      return side === undefined ? [] : [{ line: lineAt(run, move.start).id(), message }];
    });
  });
}
