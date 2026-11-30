import type { ReactNode } from 'react';

/** One thing drawn on the ground (a character, an animal, a reaching arm): `id` its own, `feet` its feet's y (px). */
export type Standing = Readonly<{ key: string; id: string; feet: number; node: ReactNode }>;
/** A character that touches `target` in the run, and its reaching arm (with what that hand holds), drawn apart. */
export type Layering = Readonly<{ actor: string; target: string; arm: Standing }>;

/** Whether following the targets on from `actor` comes back to it (two who touch each other). */
function circular(actor: string, targets: ReadonlyMap<string, string>): boolean {
  const path = [...targets.keys()].reduce<string[]>((walked) => {
    const next = targets.get(walked.at(-1)!);
    return next === undefined || walked.includes(next) ? walked : [...walked, next];
  }, [actor]);
  return targets.get(path.at(-1)!) === actor;
}

type Plan = Readonly<{ byId: ReadonlyMap<string, Standing>; behind: readonly Layering[]; layers: readonly Layering[] }>;

/** An entry with the bodies tucked behind it first, then the arms that reach it (or, its target not drawn, its own arm). */
function placed(entry: Standing, plan: Plan): Standing[] {
  const backs = plan.behind.filter(({ target }) => target === entry.id).flatMap(({ actor }) => plan.byId.get(actor) ?? []);
  const arms = plan.layers.filter(({ actor, target }) => target === entry.id || (actor === entry.id && !plan.byId.has(target)));
  return [...backs.flatMap((back) => placed(back, plan)), entry, ...arms.map(({ arm }) => arm)];
}

/**
 * What stands on the ground from back to front by its feet (higher on the frame is farther; at equal feet, in the order
 * given), except that a touching character's body is drawn right behind its target's whatever their feet, and its
 * reaching arm right over the target, under anyone standing in front. Two who touch each other keep their feet order.
 */
export function layered(standing: readonly Standing[], layers: readonly Layering[]): Standing[] {
  const byId = new Map(standing.map((entry) => [entry.id, entry]));
  const targets = new Map(layers.filter(({ target }) => byId.has(target)).map(({ actor, target }) => [actor, target]));
  const behind = layers.filter(({ actor }) => targets.has(actor) && !circular(actor, targets));
  const tucked = new Set(behind.map(({ actor }) => actor));
  const roots = standing.filter(({ id }) => !tucked.has(id)).sort((first, second) => first.feet - second.feet);
  return roots.flatMap((entry) => placed(entry, { byId, behind, layers }));
}
