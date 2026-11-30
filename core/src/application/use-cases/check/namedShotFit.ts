import type { Project } from '../../../domain/project/Project.ts';
import { Placement } from '../../../domain/scenario/Placement.ts';
import type { Line } from '../../../domain/script/Line.ts';
import { frameShot, type ShotFit, type ShotGeometry } from '../../../domain/shot/ShotFraming.ts';
import { fastestMotion, insertMoment, motionCap, motionSpots, samplesOf, withElementAt } from '../../../domain/shot/shotSamples.ts';
import type { ShotRequest, ShotType } from '../../../domain/shot/ShotType.ts';
import { isVisible } from '../../../domain/shot/shotVisibility.ts';
import { placedOf, standing, turnsOf } from '../shots/shotFigures.ts';
import { keepOutOf } from '../shots/shotKeepOut.ts';
import { elementsAt } from '../shots/shotStage.ts';
import type { ShotFacts } from '../shots/timelineShots.ts';
import { spotsOr } from './characterRules.ts';
import type { StageFacts } from './checkAnchors.ts';
import type { Placed } from './shotPlacement.ts';

/** A shot with the run frame it starts at: the line's start, or where its beat falls. */
export type Shot = Readonly<{ request: ShotRequest; frame: number }>;
/** A named shot's line, placed in its run, with the facts it is framed with. */
export type NamedPlace = Readonly<{ project: Project; line: Line; at: Placed; facts: ShotFacts }>;

const whoOf = (request: ShotRequest): string[] => [request.who ?? []].flat();

/** The figures and elements a shot sees at each sampled run frame (the stage as the run's estimate has it). */
function geometryAt(project: Project, { at, frames }: Readonly<{ at: Placed; frames: readonly number[] }>, facts: StageFacts): ShotGeometry {
  const spots = spotsOr(() => Placement.for(at.run.base.characters, project.aspect(), at.run.base.together));
  const [placed, turns] = [placedOf(project, spots, facts.rigs), turnsOf(at.frames, at.run)];
  const sampled = frames.map((frame) => {
    const [feet, sides] = [at.frames.feet(frame), turns(frame)];
    const figures = placed.map((one) => standing(one, { feet: feet.get(one.spot.character), side: sides.get(one.spot.character) }));
    return { figures, elements: elementsAt(facts, at.frames, frame) };
  });
  return { figures: sampled.flatMap(({ figures }) => figures), elements: sampled.flatMap(({ elements }) => elements) };
}

/**
 * How a named shot frames, as the build frames it: sampled over its span to the line's end (an insert's element at its
 * moment), clear of the line's text, capped by the fastest motion (W5).
 */
export function namedShotFit(place: NamedPlace, shot: Shot): ShotFit {
  const { project, line, at, facts } = place;
  const span = { from: shot.frame, to: Math.max(at.end, shot.frame + 1) };
  const frames = samplesOf(span);
  const spotsAt = (frame: number) => motionSpots(at.frames.feet(frame), elementsAt(facts, at.frames, frame));
  const asked = { type: shot.request.type, who: whoOf(shot.request), cap: motionCap(fastestMotion(spotsAt, frames)) };
  const scene = { aspect: project.aspect(), keepOut: keepOutOf(project, facts)([line], at.run.lines[0]!), raster: at.run.base.background.image !== undefined };
  const along = geometryAt(project, { at, frames }, facts);
  if (asked.type !== 'insert') return frameShot(asked, along, scene);
  const moment = geometryAt(project, { at, frames: [insertMoment(asked.who[0], span, at.frames.moves())] }, facts);
  return frameShot(asked, withElementAt(along, moment, asked.who[0]!), scene);
}

const zoomText = (fit: ShotFit): string => fit.framing.zoom.toFixed(1).replace('.', ',');

const CLOSE_UPS: ReadonlySet<ShotType> = new Set(['close', 'reaction']);

/** What happens to a named shot that cannot keep as asked: wide, too close to the wide to read (the floor), or zoomed out. */
export function fitMessage({ type, who }: Readonly<{ type: ShotType; who: readonly string[] }>, fit: ShotFit): string[] {
  const shot = `plano "${type}" de ${who.join(' e ')}`;
  if (fit.fell && fit.framing.zoom === 1) return [`${shot} deixaria o rosto sob o texto ou fora do quadro: vira plano geral`];
  if (!isVisible(fit, type)) return [`${shot} ficaria quase igual ao plano geral (zoom ${zoomText(fit)}): ${CLOSE_UPS.has(type) ? 'vira plano médio ou geral' : 'vira plano geral'}`];
  return fit.fell ? [`${shot} deixaria o rosto sob o texto ou fora do quadro: abre para zoom ${zoomText(fit)}`] : [];
}

