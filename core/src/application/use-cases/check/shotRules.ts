import { Placement } from '../../../domain/scenario/Placement.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { cameraCuesOf, isMove } from '../../../domain/script/CameraCues.ts';
import type { Line } from '../../../domain/script/Line.ts';
import { presetOf, type PacePreset } from '../../../domain/shot/Pacing.ts';
import { Fps } from '../../../domain/values/Time.ts';
import { frameShot, type ShotGeometry } from '../../../domain/shot/ShotFraming.ts';
import type { ShotRequest, ShotType } from '../../../domain/shot/ShotType.ts';
import { keepOutOf } from '../shots/shotKeepOut.ts';
import { namesAShot } from '../shots/shotLines.ts';
import { placedOf, standing, turnsOf } from '../shots/shotFigures.ts';
import { elementsAt } from '../shots/shotStage.ts';
import type { ShotFacts } from '../shots/timelineShots.ts';
import { spotsOr } from './characterRules.ts';
import type { StageFacts } from './checkAnchors.ts';
import { placedAt, runOf, type Placed } from './shotPlacement.ts';
import type { LineRule, Problem, ProjectRule } from './CheckRule.ts';
import { beatFractions, estimatedRuns, type EstimatedRun } from './stageTracks.ts';

/** The characters each shot type frames (a prop or an animal for an insert). */
const WHO_COUNT: Readonly<Record<ShotType, number>> = { wide: 0, close: 1, medium: 1, reaction: 1, two: 2, insert: 1 };

/** A shot a line asks for and where, as a fraction of the line (its own at 0, a beat's where the beat falls). */
type Asked = Readonly<{ request: ShotRequest; at: number }>;

/** The shots a line asks for: its own, then each beat's. */
function askedBy(line: Line): Asked[] {
  const fractions = beatFractions(line);
  const own = line.shot();
  const beats = line.beats().map((beat, order) => ({ request: beat.shot as ShotRequest | undefined, at: fractions[order] ?? 0 }));
  return [...(own ? [{ request: own, at: 0 }] : []), ...beats.flatMap(({ request, at }) => (request ? [{ request, at }] : []))];
}

const whoOf = (request: ShotRequest): string[] => [request.who ?? []].flat();

/** A shot with the run frame it starts at: the line's start, or where its beat falls. */
type Shot = Readonly<{ request: ShotRequest; frame: number }>;

const shotsOf = (at: Placed, line: Line): Shot[] =>
  askedBy(line).map(({ request, at: fraction }) => ({ request, frame: at.start + Math.round(fraction * (at.end - at.start)) }));

const isElement = (at: Placed, who: string, frame: number): boolean => {
  const view = at.frames.at(frame);
  return [...view.props, ...view.extras].some(({ id }) => id === who);
};

/** On screen at the frame: a character with its feet inside the frame width, or a prop or extra the stage shows. */
function onStage(project: Project, at: Placed, frame: number): (who: string) => boolean {
  return (who) => {
    const feet = at.frames.feet(frame).get(who);
    return feet === undefined ? isElement(at, who, frame) : feet.x >= 0 && feet.x <= project.aspect().width();
  };
}

function insertProblems(at: Placed, shot: Shot): string[] {
  const who = whoOf(shot.request);
  const fine = who.length === 1 && isElement(at, who[0]!, shot.frame);
  return fine ? [] : ['plano "insert" precisa de um objeto ou animal da cena em "who"'];
}

function requestProblems(project: Project, at: Placed, shot: Shot): string[] {
  const { type } = shot.request;
  const who = whoOf(shot.request);
  if (type === 'insert') return insertProblems(at, shot);
  if (type === 'two' && who[0] === who[1]) return ['um plano de dois precisa de dois personagens diferentes'];
  if (who.length !== WHO_COUNT[type]) return [`plano "${type}" precisa de ${WHO_COUNT[type]} personagem(ns) em "who"`];
  const present = onStage(project, at, shot.frame);
  return who.filter((one) => !present(one)).map((one) => `plano "${type}": "${one}" não está em cena nesta fala`);
}

/** A shot whose `who` has the wrong count, or whose characters (or prop) are not on stage where the shot starts. */
export function shotErrorRule(facts: StageFacts): LineRule {
  return ({ project, line }) => {
    const at = askedBy(line).length === 0 ? undefined : placedAt(project, line, facts);
    return at === undefined ? [] : shotsOf(at, line).flatMap((shot) => requestProblems(project, at, shot));
  };
}

/** The figures and elements a shot sees at its frame (the stage as the run's estimate has it). */
function geometryAt(project: Project, { at, shot }: Readonly<{ at: Placed; shot: Shot }>, facts: StageFacts): ShotGeometry {
  const spots = spotsOr(() => Placement.for(at.run.base.characters, project.aspect(), at.run.base.together));
  const [feet, sides] = [at.frames.feet(shot.frame), turnsOf(at.frames, at.run)(shot.frame)];
  const figures = placedOf(project, spots, facts.rigs).map((placed) => standing(placed, { feet: feet.get(placed.spot.character), side: sides.get(placed.spot.character) }));
  return { figures, elements: elementsAt(facts, at.frames, shot.frame) };
}

function fellMessages(placed: Parameters<LineRule>[0], facts: ShotFacts): string[] {
  const { project, line } = placed;
  const at = askedBy(line).length === 0 ? undefined : placedAt(project, line, facts);
  if (at === undefined) return [];
  const keepOut = keepOutOf(project, facts)([line], at.run.lines[0]!);
  return shotsOf(at, line).filter((shot) => requestProblems(project, at, shot).length === 0)
    .filter((shot) => frameShot({ type: shot.request.type, who: whoOf(shot.request) }, geometryAt(project, { at, shot }, facts), { aspect: project.aspect(), keepOut }).fell)
    .map(({ request }) => `plano "${request.type}" de ${whoOf(request).join(' e ')} deixaria o rosto sob o texto ou fora do quadro: vira plano geral`);
}

const targetMessages = ({ project, line }: Parameters<LineRule>[0], facts: ShotFacts): string[] => {
  const run = runOf(project, line, facts.library);
  const targeted = cameraCuesOf([line]).some(({ camera }) => isMove(camera) && camera.target !== undefined);
  return targeted && run?.lines.some(namesAShot) ? ['câmera com alvo dentro de um plano fechado é ignorada'] : [];
};

/** A named shot that falls back to wide, and a camera move with a target inside a run with named shots. */
export function shotWarningRule(facts: ShotFacts): LineRule {
  return (placed) => [...fellMessages(placed, facts), ...targetMessages(placed, facts)];
}

// A run with a move stays on one shot; only a stretch longer than this many of the pace's longest shots is worth a word.
const LONG_UNCUT = 3;

function cutsOffProblem(run: EstimatedRun, preset: PacePreset): Problem[] {
  const moves = cameraCuesOf(run.lines).filter(({ camera }) => isMove(camera));
  const seconds = (run.ends.at(-1) ?? 0) / Fps.DEFAULT.value();
  if (moves.length === 0 || run.lines.some(namesAShot) || seconds <= LONG_UNCUT * preset.max) return [];
  const message = `esta cena tem movimento de câmera (${moves[0]!.camera.type}): os cortes automáticos ficam desligados nela (tire o movimento ou dê um "shot" a uma fala)`;
  return [{ line: run.lines[0]!.id(), message }];
}

/**
 * A run with a camera move and no named shot has no automatic cuts: said once, on its opening line, when the pacing
 * cuts and the run would stay uncut longer than 3 × the pace's longest shot (a short scene with a move is fine as it is).
 */
export const cutsOffWarningRule: ProjectRule = (project) => {
  const preset = presetOf(project.pacing(), project.motion());
  return preset === undefined ? [] : estimatedRuns(project).flatMap((run) => cutsOffProblem(run, preset));
};
