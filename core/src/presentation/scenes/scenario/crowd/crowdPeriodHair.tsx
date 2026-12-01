import type { FC } from 'react';
import type { CrowdColors } from './crowdLook.ts';

/** What a period hair shape draws around the head (the head's radius is 36, its centre at 0, 0). */
type Hair = Readonly<{ look: CrowdColors; side: -1 | 1; back?: boolean }>;

// A hood: its cowl rises around the head behind it, its rim frames the face down to the chin.
const HoodBehind: FC<Hair> = ({ look }) => <ellipse cx={0} cy={-2} rx={46} ry={47} fill={look.cover} />;
const HoodRim: FC<Hair> = ({ look }) => (
  <path d="M-42 20 C-46 -30 -24 -47 0 -47 C24 -47 46 -30 42 20 C38 6 33 -8 27 -14 C16 -23 -16 -23 -27 -14 C-33 -8 -38 6 -42 20 Z" fill={look.cover} />
);

// A linen veil: falling behind the head to the shoulders, and a band over the brow.
const VeilBehind: FC<Hair> = ({ look }) => <path d="M-42 -16 C-50 20 -46 40 -36 46 L36 46 C46 40 50 20 42 -16 Z" fill={look.cover} />;
const VeilBand: FC<Hair> = ({ look }) => (
  <path d="M-40 6 C-42 -32 -20 -44 0 -44 C20 -44 42 -32 40 6 C34 -10 18 -20 0 -20 C-18 -20 -34 -10 -40 6 Z" fill={look.cover} />
);

// A tonsure: a ring of hair around a bare crown; from behind, the bare crown shows on the top of the hair.
const Tonsure: FC<Hair> = ({ look, back }) => (back
  ? <ellipse cx={0} cy={-20} rx={17} ry={11} fill={look.skin} />
  : <path d="M-37 2 C-37 -12 -31 -20 -21 -23 C-11 -25 11 -25 21 -23 C31 -20 37 -12 37 2 C30 -7 16 -11 0 -11 C-16 -11 -30 -7 -37 2 Z" fill={look.hair} />);

/** Behind the head: a hood's cowl, a veil's fall, nothing for a tonsure. */
export const PERIOD_BEHIND: readonly FC<Hair>[] = [HoodBehind, VeilBehind, () => null];
/** Over the head: a hood's rim, a veil's band, a tonsure's ring. */
export const PERIOD_OVER: readonly FC<Hair>[] = [HoodRim, VeilBand, Tonsure];
