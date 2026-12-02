/**
 * A part of the knowledge section: `order` is where it is read, `priority` how early it gets room (0 first), `kind`
 * what the left-out count names.
 */
export type Piece = Readonly<{ kind: 'document' | 'lesson' | 'other'; order: number; priority: number; text: string }>;
export type Fitting = Readonly<{ kept: readonly Piece[]; left: Readonly<{ lessons: number; documents: number }> }>;

const SEPARATOR = 2;
const byPriority = (first: Piece, second: Piece) => first.priority - second.priority || first.order - second.order;

type Taken = Readonly<{ kept: readonly Piece[]; used: number; full: boolean }>;

// Pieces are taken in priority order until one does not fit: after that nothing less important gets in, so a small
// low-severity lesson never takes the place of a bigger document that matters more.
function take(taken: Taken, piece: Piece, room: number): Taken {
  const size = piece.text.length + SEPARATOR;
  if (taken.full || taken.used + size > room) return { ...taken, full: true };
  return { kept: [...taken.kept, piece], used: taken.used + size, full: false };
}

/** The pieces that fit `room` characters, taken by priority and returned in reading order; the left-out ones counted. */
export function fitting(pieces: readonly Piece[], room: number): Fitting {
  const { kept } = [...pieces].sort(byPriority).reduce<Taken>((taken, piece) => take(taken, piece, room), { kept: [], used: 0, full: false });
  const left = pieces.filter((piece) => !kept.includes(piece));
  const counted = (kind: Piece['kind']) => left.filter((piece) => piece.kind === kind).length;
  return { kept: [...kept].sort((first, second) => first.order - second.order), left: { lessons: counted('lesson'), documents: counted('document') } };
}
