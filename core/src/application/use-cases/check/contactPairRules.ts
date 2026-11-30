import type { PathKind, StageChanges } from '../../../domain/script/StageElements.ts';
import { holdsPair } from '../../../domain/stage/handHolds.ts';
import type { StageState } from '../../../domain/stage/StageState.ts';
import { armless, partnerIn, type ContactFacts } from './contactFacts.ts';

type Contact = 'touch' | 'highFive' | 'holdHands' | 'hug';
type Paired = Exclude<Contact, 'touch'>;
const PAIRED: readonly Paired[] = ['highFive', 'holdHands', 'hug'];
// The contacts in the order the stage takes them, with what a character does in each.
const DOING: Readonly<Record<Contact, string>> = { touch: 'tocar', highFive: 'bater a mão', holdHands: 'dar as mãos', hug: 'abraçar' };
const CONTACTS = Object.keys(DOING) as Contact[];

/** Who takes part in one of the line's contacts. */
function partsOf(changes: StageChanges, contact: Contact): readonly string[] {
  if (contact === 'touch') return changes.touch === undefined ? [] : [changes.touch.by, changes.touch.target];
  return changes[contact]?.between ?? [];
}

/** A pair of one character twice, or with someone without arms. */
function pairShape(facts: ContactFacts, field: Paired): string[] {
  const pair = facts.changes[field]?.between;
  if (pair === undefined) return [];
  if (pair[0] === pair[1]) return [`"${field}" precisa de dois personagens diferentes: ${pair[0]} está duas vezes`];
  return pair.filter((id) => armless(facts, id)).map((id) => `"${field}" precisa de braços nos dois: ${id} não tem`);
}

/** A character in two contacts of one change: the stage keeps the first and skips the other. */
function twoContacts({ changes }: ContactFacts): string[] {
  return CONTACTS.flatMap((first, index) => CONTACTS.slice(index + 1).flatMap((second) => {
    const shared = partsOf(changes, first).some((id) => partsOf(changes, second).includes(id));
    return shared ? [`um personagem não pode ${DOING[first]} e ${DOING[second]} na mesma fala`] : [];
  }));
}

/** The stage once the change lets go of hands (its release comes before its holds and moves). */
const releasedState = ({ changes, stage }: ContactFacts): StageState => (changes.release === undefined ? stage : stage.apply({ release: changes.release }));

/** Hands taken by one who already holds someone else's: a chain; the stage keeps the first bond. */
function chained(facts: ContactFacts): string[] {
  const pair = facts.changes.holdHands?.between;
  if (pair === undefined || pair[0] === pair[1]) return [];
  const others = releasedState(facts).bonds().filter((bond) => !holdsPair(bond, pair));
  return pair.flatMap((id) => others.filter((bond) => bond.includes(id)).map((bond) => {
    return `${id} já está de mãos dadas com ${partnerIn(bond, id)}: só a primeira mão dada vale (solte antes com "release")`;
  }));
}

// The moves a held partner does not copy (`handHolds`): the pair would come apart.
const UNCOPIED: ReadonlySet<PathKind> = new Set(['arc', 'fall', 'bounce', 'fly-across']);

/** The hands held while the change's moves run: after its own release, holds and hug. */
const heldWhileMoving = (facts: ContactFacts): StageState => {
  const { release, holdHands, hug } = facts.changes;
  return facts.stage.apply({ ...(release && { release }), ...(holdHands && { holdHands }), ...(hug && { hug }) });
};

/** A move of one holding hands that its partner cannot copy, unless the partner moves too. */
function leftBehind(facts: ContactFacts): string[] {
  const moves = facts.changes.moves ?? [];
  const bonds = heldWhileMoving(facts).bonds();
  return moves.filter(({ path }) => UNCOPIED.has(path)).flatMap(({ who, path }) => bonds.flatMap((bond) => {
    const partner = partnerIn(bond, who);
    if (partner === undefined || moves.some((move) => move.who === partner)) return [];
    return [`${who} está de mãos dadas com ${partner}: "${path}" não leva ${partner} junto (use "points" ou solte as mãos antes)`];
  }));
}

/** The errors of a change's pairs: their shape, a character in two contacts, chained hands, a partner left behind. */
export const pairMessages = (facts: ContactFacts): string[] =>
  [...PAIRED.flatMap((field) => pairShape(facts, field)), ...twoContacts(facts), ...chained(facts), ...leftBehind(facts)];
