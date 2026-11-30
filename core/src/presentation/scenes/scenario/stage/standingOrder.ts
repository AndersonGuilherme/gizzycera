import type { ReactNode } from 'react';

/** One thing drawn on the ground (a character, an animal, a reaching arm): `id` its own, `feet` its feet's y (px). */
export type Standing = Readonly<{ key: string; id: string; feet: number; node: ReactNode }>;
/**
 * A character drawn right behind `target` for the run: one that touches it, with its reaching arm (and what that hand
 * holds) drawn apart over it; or the back one of a hug, with no arm apart (its arms stay behind the front body).
 */
export type Layering = Readonly<{ actor: string; target: string; arm?: Standing }>;

/** Whether following the targets on from `actor` comes back to it (two who touch each other). */
function circular(actor: string, targets: ReadonlyMap<string, string>): boolean {
  const path = [...targets.keys()].reduce<string[]>((walked) => {
    const next = targets.get(walked.at(-1)!);
    return next === undefined || walked.includes(next) ? walked : [...walked, next];
  }, [actor]);
  return targets.get(path.at(-1)!) === actor;
}

/** `host`: the entry an arm is drawn right over. */
type Plan = Readonly<{ byId: ReadonlyMap<string, Standing>; behind: readonly Layering[]; layers: readonly Layering[]; host: (layer: Layering) => string }>;

/** An entry with the bodies tucked behind it first, then the arms drawn over it. */
function placed(entry: Standing, plan: Plan): Standing[] {
  const backs = plan.behind.filter(({ target }) => target === entry.id).flatMap(({ actor }) => plan.byId.get(actor) ?? []);
  const arms = plan.layers.filter((layer) => plan.host(layer) === entry.id).flatMap(({ arm }) => arm ?? []);
  return [...backs.flatMap((back) => placed(back, plan)), entry, ...arms];
}

type Hosting = Readonly<{ drawn: ReadonlySet<string>; targets: ReadonlyMap<string, string>; order: readonly string[] }>;

/**
 * Whom an arm is drawn over: its target; two who reach each other, the one drawn later (both arms over both bodies, so
 * each hand shows where they meet); a target not drawn, its own body.
 */
function hostOf(layer: Layering, { drawn, targets, order }: Hosting): string {
  if (!drawn.has(layer.target)) return layer.actor;
  if (!circular(layer.actor, targets)) return layer.target;
  return order.indexOf(layer.actor) > order.indexOf(layer.target) ? layer.actor : layer.target;
}

/**
 * What stands on the ground from back to front by its feet (higher on the frame is farther; at equal feet, in the order
 * given), except that a touching character's body is drawn right behind its target's whatever their feet, and its
 * reaching arm right over the target, under anyone standing in front. Two who reach each other keep their feet order,
 * both arms drawn over both of them.
 */
export function layered(standing: readonly Standing[], layers: readonly Layering[]): Standing[] {
  const byId = new Map(standing.map((entry) => [entry.id, entry]));
  const targets = new Map(layers.filter(({ target }) => byId.has(target)).map(({ actor, target }) => [actor, target]));
  const behind = layers.filter(({ actor }) => targets.has(actor) && !circular(actor, targets));
  const tucked = new Set(behind.map(({ actor }) => actor));
  const roots = standing.filter(({ id }) => !tucked.has(id)).sort((first, second) => first.feet - second.feet);
  const hosting = { drawn: new Set(byId.keys()), targets, order: roots.map(({ id }) => id) };
  return roots.flatMap((entry) => placed(entry, { byId, behind, layers, host: (layer) => hostOf(layer, hosting) }));
}
