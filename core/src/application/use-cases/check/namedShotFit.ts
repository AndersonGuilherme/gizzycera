import type { Project } from '../../../domain/project/Project.ts';
import { Placement } from '../../../domain/scenario/Placement.ts';
import type { Line } from '../../../domain/script/Line.ts';
import { frameShot, type ShotFit, type ShotGeometry } from '../../../domain/shot/ShotFraming.ts';
import { framedShot, propOf, type ShotLens, type ShotSpan } from '../../../domain/shot/insertShots.ts';
import type { PlannedShot } from '../../../domain/shot/ShotInput.ts';
import { fastestMotion, insertMoment, motionCap, motionSpots, samplesOf, withElementAt } from '../../../domain/shot/shotSamples.ts';
import type { ShotRequest, ShotType } from '../../../domain/shot/ShotType.ts';
import type { FramedShot } from '../../../domain/shot/shotTightness.ts';
import { visibleShots } from '../../../domain/shot/shotVisibility.ts';
import { widened } from '../../../domain/shot/widenShots.ts';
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

const along = (place: NamedPlace, { shot, to }: ShotSpan): ShotGeometry =>
  geometryAt(place.project, { at: place.at, frames: samplesOf({ from: shot.from, to }) }, place.facts);

/** What a shot sees over its span: every box all along, the prop it frames (`propOf`) at its moment (`insertMoment`). */
function seenBy(place: NamedPlace, span: ShotSpan): ShotGeometry {
  const prop = propOf(span.shot);
  if (prop === undefined) return along(place, span);
  const frame = insertMoment(prop, { from: span.shot.from, to: span.to }, place.at.frames.moves());
  return withElementAt(along(place, span), geometryAt(place.project, { at: place.at, frames: [frame] }, place.facts), prop);
}

/** How a shot of the line frames, as the build frames it: sampled over its span, clear of the line's text, capped by the fastest motion (W5). */
function fitOf(place: NamedPlace, span: ShotSpan): ShotFit {
  const { project, line, at, facts } = place;
  const spotsAt = (frame: number) => motionSpots(at.frames.feet(frame), elementsAt(facts, at.frames, frame));
  const cap = motionCap(fastestMotion(spotsAt, samplesOf({ from: span.shot.from, to: span.to })));
  const scene = { aspect: project.aspect(), keepOut: keepOutOf(project, facts)([line], at.run.lines[0]!), raster: at.run.base.background.image !== undefined };
  return frameShot({ ...span.shot, cap }, seenBy(place, span), scene);
}

const lensOf = (place: NamedPlace): ShotLens => ({
  along: (span) => along(place, span), seen: (span) => seenBy(place, span), fit: (span) => fitOf(place, span), height: place.project.aspect().height(),
});

/**
 * What the build ships for a named shot, framed as the build frames it (on the run's estimate, to the line's end): kept,
 * zoomed out, settled (`framedShot`: an insert too small to read falls back), widened (`widened`) or opened by the
 * visibility floor (`visibleShots`). Alone: no bound from the shots around it.
 */
export function namedShotOutcome(place: NamedPlace, shot: Shot): FramedShot {
  const lens = lensOf(place);
  const planned: PlannedShot = { from: shot.frame, sceneKey: 0, type: shot.request.type, who: whoOf(shot.request), named: true };
  const framed = widened(lens, framedShot(lens, { shot: planned, to: Math.max(place.at.end, shot.frame + 1) }));
  return visibleShots([framed], (one) => lens.fit(one))[0]!;
}

type Framed = Readonly<{ type: ShotType; who: readonly string[] }>;

const nameOf = ({ type, who }: Framed): string => (type === 'wide' ? 'plano geral' : `plano "${type}" de ${who.join(' e ')}`);

/**
 * The word on a named shot: none when the build ships it as asked (zoomed out or not, nothing for the author to fix);
 * what it becomes when the build ships another shot in its place.
 */
export function outcomeMessage(asked: Framed, shipped: Framed): string[] {
  if (shipped.type === asked.type) return [];
  return [`${nameOf(asked)} vira ${nameOf(shipped)}: como pedido, cortaria um rosto na borda, deixaria um rosto sob o texto ou ficaria pequeno demais`];
}
