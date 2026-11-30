import { Placement } from '../../../domain/scenario/Placement.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { cameraCuesOf, isMove } from '../../../domain/script/CameraCues.ts';
import type { Line } from '../../../domain/script/Line.ts';
import { presetOf } from '../../../domain/shot/Pacing.ts';
import { frameShot, type ShotGeometry } from '../../../domain/shot/ShotFraming.ts';
import type { ShotRequest, ShotType } from '../../../domain/shot/ShotType.ts';
import type { StageFrames } from '../../../domain/stage/StageFrames.ts';
import { keepOutOf } from '../shots/shotKeepOut.ts';
import { namesAShot } from '../shots/shotLines.ts';
import { placedOf, standing, turnsOf } from '../shots/shotFigures.ts';
import { elementsAt } from '../shots/shotStage.ts';
import type { ShotFacts } from '../shots/timelineShots.ts';
import { spotsOr } from './characterRules.ts';
import { plannedRun, type StageFacts } from './checkAnchors.ts';
import type { LineRule, Problem, ProjectRule } from './CheckRule.ts';
import { estimatedRuns, type EstimatedRun } from './stageTracks.ts';

/** The characters each shot type frames (a prop or an animal for an insert). */
const WHO_COUNT: Readonly<Record<ShotType, number>> = { wide: 0, close: 1, medium: 1, reaction: 1, two: 2, insert: 1 };

/** The shots a line asks for: its own, then each beat's. */
const requestsOf = (line: Line): ShotRequest[] => [line.shot(), ...line.beats().map((beat) => beat.shot as ShotRequest | undefined)].filter((shot) => shot !== undefined);

const whoOf = (request: ShotRequest): string[] => [request.who ?? []].flat();

/** The run of the line and where the line starts in it (frames at 30 fps from the run start). */
type Placed = Readonly<{ run: EstimatedRun; frames: StageFrames; start: number }>;

function placedAt(project: Project, line: Line, facts: StageFacts): Placed | undefined {
  const run = estimatedRuns(project).find(({ lines }) => lines.includes(line));
  if (run === undefined) return undefined;
  return { run, frames: plannedRun(project, run, facts), start: run.ends[run.lines.indexOf(line) - 1] ?? 0 };
}

const isElement = (at: Placed, who: string): boolean => {
  const view = at.frames.at(at.start);
  return [...view.props, ...view.extras].some(({ id }) => id === who);
};

/** On screen at the line start: a character with its feet inside the frame width, or a prop or extra the stage shows. */
function onStage(project: Project, at: Placed, who: string): boolean {
  const feet = at.frames.feet(at.start).get(who);
  if (feet !== undefined) return feet.x >= 0 && feet.x <= project.aspect().width();
  return isElement(at, who);
}


function insertProblems(at: Placed, who: readonly string[]): string[] {
  const fine = who.length === 1 && isElement(at, who[0]!);
  return fine ? [] : ['plano "insert" precisa de um objeto ou animal da cena em "who"'];
}

function requestProblems(project: Project, at: Placed, request: ShotRequest): string[] {
  const { type } = request;
  const who = whoOf(request);
  if (type === 'insert') return insertProblems(at, who);
  if (who.length !== WHO_COUNT[type]) return [`plano "${type}" precisa de ${WHO_COUNT[type]} personagem(ns) em "who"`];
  return who.filter((one) => !onStage(project, at, one)).map((one) => `plano "${type}": "${one}" não está em cena nesta fala`);
}

/** A shot whose `who` has the wrong count, or whose characters (or prop) are not on stage when the line starts. */
export function shotErrorRule(facts: StageFacts): LineRule {
  return ({ project, line }) => {
    const requests = requestsOf(line);
    const at = requests.length === 0 ? undefined : placedAt(project, line, facts);
    return at === undefined ? [] : requests.flatMap((request) => requestProblems(project, at, request));
  };
}

/** The figures and elements a shot sees at the line start (the stage as the run's estimate has it). */
function geometryAt(project: Project, at: Placed, facts: StageFacts): ShotGeometry {
  const spots = spotsOr(() => Placement.for(at.run.base.characters, project.aspect(), at.run.base.together));
  const [feet, sides] = [at.frames.feet(at.start), turnsOf(at.frames, at.run)(at.start)];
  const figures = placedOf(project, spots, facts.rigs).map((placed) => standing(placed, { feet: feet.get(placed.spot.character), side: sides.get(placed.spot.character) }));
  return { figures, elements: elementsAt(facts, at.frames, at.start) };
}

function fellMessages(placed: Parameters<LineRule>[0], facts: ShotFacts): string[] {
  const { project, line } = placed;
  const at = placedAt(project, line, facts);
  const requests = requestsOf(line).filter((request) => at !== undefined && requestProblems(project, at, request).length === 0);
  if (at === undefined || requests.length === 0) return [];
  const [geometry, keepOut] = [geometryAt(project, at, facts), keepOutOf(project, facts)([line], at.run.lines[0]!)];
  return requests.filter((request) => frameShot({ type: request.type, who: whoOf(request) }, geometry, { aspect: project.aspect(), keepOut }).fell)
    .map((request) => `plano "${request.type}" de ${whoOf(request).join(' e ')} deixaria o rosto sob o texto ou fora do quadro: vira plano geral`);
}

const targetMessages = ({ project, line }: Parameters<LineRule>[0]): string[] => {
  const run = estimatedRuns(project).find(({ lines }) => lines.includes(line));
  const targeted = cameraCuesOf([line]).some(({ camera }) => isMove(camera) && camera.target !== undefined);
  return targeted && run?.lines.some(namesAShot) ? ['câmera com alvo dentro de um plano fechado é ignorada'] : [];
};

/** A named shot that falls back to wide, and a camera move with a target inside a run with named shots. */
export function shotWarningRule(facts: ShotFacts): LineRule {
  return (placed) => [...fellMessages(placed, facts), ...targetMessages(placed)];
}

function cutsOffProblem(run: EstimatedRun): Problem[] {
  const moves = cameraCuesOf(run.lines).filter(({ camera }) => isMove(camera));
  if (moves.length === 0 || run.lines.some(namesAShot)) return [];
  const message = `esta cena tem movimento de câmera (${moves[0]!.camera.type}): os cortes automáticos ficam desligados nela (tire o movimento ou dê um "shot" a uma fala)`;
  return [{ line: run.lines[0]!.id(), message }];
}

/** A run with a camera move and no named shot has no automatic cuts: said once, on its opening line, when the pacing cuts. */
export const cutsOffWarningRule: ProjectRule = (project) =>
  presetOf(project.pacing(), project.motion()) === undefined ? [] : estimatedRuns(project).flatMap(cutsOffProblem);
