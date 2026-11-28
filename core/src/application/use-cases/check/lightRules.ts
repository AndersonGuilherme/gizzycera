import { LIGHT_LIMITS } from '../../../domain/safety/ElementMotion.ts';
import type { StageLight } from '../../../domain/script/StageElements.ts';
import { propIdOf } from '../../../domain/stage/elementList.ts';
import { Fps } from '../../../domain/values/Time.ts';
import type { Problem, ProjectRule } from './CheckRule.ts';
import { secondsText } from './elementMotionRules.ts';
import { HARM } from './motionRules.ts';
import { estimatedRuns, lineAt, type EstimatedRun } from './stageTracks.ts';

const FPS = Fps.DEFAULT.value();

/** One light that really changes (setting it to the light it has is no change): the room's (`source` '') or a prop's. */
type LightChange = Readonly<{ frame: number; line: string; source: string }>;

/** The frames where a run's room light really changes. */
function roomChanges(run: EstimatedRun): LightChange[] {
  const start: Readonly<{ light: StageLight; changes: LightChange[] }> = { light: run.base.lights ?? 'on', changes: [] };
  return run.events.reduce((walk, { frame, changes }) => {
    const light = changes.lights;
    if (light === undefined || light === walk.light) return walk;
    return { light, changes: [...walk.changes, { frame, line: lineAt(run, frame).id(), source: '' }] };
  }, start).changes;
}

/** The frames where a prop's own light (`lit`, on unless false) really switches, by prop id. */
function propChanges(run: EstimatedRun): LightChange[] {
  const lit = new Map((run.base.props ?? []).map((prop) => [propIdOf(prop), prop.lit !== false]));
  return run.events.flatMap(({ frame, changes }) => (changes.props ?? []).flatMap((change): LightChange[] => {
    const was = lit.get(change.id) ?? true;
    lit.set(change.id, change.lit ?? was);
    return change.lit === undefined || change.lit === was ? [] : [{ frame, line: lineAt(run, frame).id(), source: change.id }];
  }));
}

const whatOf = (source: string): string => (source === '' ? 'as luzes mudam' : `a luz de "${source}" muda`);

// Each light source against its own previous change.
function blinks(changes: readonly LightChange[]): Problem[] {
  return changes.flatMap((change, order) => {
    const first = changes.slice(0, order).filter(({ source }) => source === change.source).at(-1);
    const gap = first === undefined ? Infinity : (change.frame - first.frame) / FPS;
    if (gap >= LIGHT_LIMITS.minimumGapSeconds) return [];
    const message = `${whatOf(change.source)} de novo ${secondsText(gap)} s depois (fala ${first!.line}): luz piscando pode causar ${HARM}; deixe ao menos 1 s entre mudanças`;
    return [{ line: change.line, message }];
  });
}

/** Two changes of one light (the room's, or a lamp's or screen's own) closer than `LIGHT_LIMITS.minimumGapSeconds`: errors (W5). */
export const lightsBlinkRule: ProjectRule = (project) => estimatedRuns(project).flatMap((run) => blinks([...roomChanges(run), ...propChanges(run)]));
