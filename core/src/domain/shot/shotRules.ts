import type { CutContext, PlannedShot, ShotFocus, ShotLine, ShotRule } from './ShotInput.ts';
import type { ShotType } from './ShotType.ts';

type Present = (who: string, frame: number) => boolean;

const shotAt = (cut: CutContext, type: ShotType, who: readonly string[] = []): PlannedShot => ({ from: cut.from, sceneKey: cut.sceneKey, type, who, named: false });

const named: ShotRule = (cut) => {
  if (!cut.request) return undefined;
  const who: readonly string[] = [cut.request.who ?? []].flat();
  return { ...shotAt(cut, cut.request.type, who), named: cut.named };
};

const PAIRED: readonly ShotFocus['kind'][] = ['contact', 'hold-hands'];

const contact: ShotRule = (cut) => {
  const focus = cut.focuses.find((candidate) => PAIRED.includes(candidate.kind));
  return focus && shotAt(cut, 'two', focus.who);
};

const opening: ShotRule = (cut) => (cut.opening ? shotAt(cut, 'wide') : undefined);

const inLastThird = (line: ShotLine, frame: number): boolean => frame >= line.start + ((line.spokenEnd - line.start) * 2) / 3;

/** The next speaker when on stage, else the first other character on stage. */
const listenerOf = (line: ShotLine, next: ShotLine | undefined): string | undefined => {
  const others = line.onStage.filter((who) => who !== line.speaker);
  const wanted = next?.speaker;
  return wanted !== undefined && others.includes(wanted) ? wanted : others[0];
};

const question: ShotRule = (cut) => {
  const line = cut.line;
  if (!line?.question || !inLastThird(line, cut.from)) return undefined;
  const listener = listenerOf(line, cut.next);
  return listener === undefined ? undefined : shotAt(cut, 'reaction', [listener]);
};

const prop: ShotRule = (cut) => {
  if (cut.previous?.type === 'insert') return undefined;
  const focus = cut.focuses.find((candidate) => candidate.kind === 'prop' && !cut.inserted.has(candidate));
  return focus && shotAt(cut, 'insert', focus.who);
};

const lastShotOn = (history: readonly PlannedShot[], who: string): PlannedShot | undefined =>
  history.filter((shot) => shot.who.length === 1 && shot.who[0] === who).at(-1);

const speaker: ShotRule = (cut) => {
  const line = cut.line;
  if (!line?.onStage.includes(line.speaker)) return undefined;
  const type = lastShotOn(cut.history, line.speaker)?.type === 'close' ? 'medium' : 'close';
  return shotAt(cut, type, [line.speaker]);
};

const narrator: ShotRule = (cut) => (cut.speakers.length >= 2 ? shotAt(cut, 'two', cut.speakers.slice(0, 2)) : shotAt(cut, 'wide'));

/** The choice rules, in order: the first that gives a shot wins. */
export const SHOT_RULES: readonly ShotRule[] = [named, contact, opening, question, prop, speaker, narrator];

const widened = (shot: PlannedShot, cut: CutContext): PlannedShot | undefined => {
  if (cut.speakers.length >= 2) return { ...shot, type: 'two', who: cut.speakers.slice(0, 2) };
  return cut.speakers[0] === undefined ? undefined : { ...shot, type: 'medium', who: [cut.speakers[0]] };
};

/** What a shot turns into when it would repeat the previous one. */
const ALTERNATES: Readonly<Record<ShotType, (shot: PlannedShot, cut: CutContext) => PlannedShot | undefined>> = {
  close: (shot) => ({ ...shot, type: 'medium' }),
  medium: (shot) => ({ ...shot, type: 'close' }),
  wide: widened,
  two: (shot) => ({ ...shot, type: 'wide', who: [] }),
  insert: (shot) => ({ ...shot, type: 'wide', who: [] }),
  reaction: (shot, cut) => cut.line && { ...shot, type: 'close', who: [cut.line.speaker] },
};

const sorted = (who: readonly string[]): string => [...who].sort().join('\n');

/** Two shots frame the same way: same type and same characters. */
export function sameShot(left: PlannedShot | undefined, right: PlannedShot | undefined): boolean {
  return left !== undefined && right !== undefined && left.type === right.type && sorted(left.who) === sorted(right.who);
}

const shown = (shot: PlannedShot | undefined, present: Present): PlannedShot | undefined =>
  shot?.who.every((who) => present(who, shot.from)) ? shot : undefined;

/** A rule's shot once settled: dropped when its subject is missing, alternated when it repeats (a named shot is kept as asked). */
const settled = (rule: ShotRule, cut: CutContext, present: Present): PlannedShot | undefined => {
  const shot = shown(rule(cut), present);
  if (!shot || rule === named || !sameShot(shot, cut.previous)) return shot;
  return shown(ALTERNATES[shot.type](shot, cut), present);
};

const wide: ShotRule = (cut) => shotAt(cut, 'wide');

/**
 * The shot of a cut: the first rule whose shot shows its subject, else a wide one.
 * `undefined` when even that repeats the previous shot with no alternate: the cut merges away.
 */
export function chooseShot(cut: CutContext, present: Present): PlannedShot | undefined {
  return SHOT_RULES.reduce<PlannedShot | undefined>((found, rule) => found ?? settled(rule, cut, present), undefined) ?? settled(wide, cut, present);
}
