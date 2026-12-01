import type { Audience } from '../project/Audience.ts';

// The silence between one line and the next: without it the lines run into each other (user, 2026-11-28).
/** Seconds of silence after a line when the project says neither `voice.linePause` nor an audience. */
export const DEFAULT_LINE_PAUSE = 0.5;
// An audience gets a tight, conversational rhythm (the reference channel answers in ~0.3 s; user found 0.35/0.45 still dragging, 2026-11-29): general the tightest, kids a little more room.
const AUDIENCE_LINE_PAUSE: Readonly<Record<Audience, number>> = { general: 0.2, kids: 0.25 };
// A question or an exclamation is answered after a longer breath; a new scene gets a beat more.
const STRONG_ENDING = /[?!]["'”»)\]]*\s*$/u;
const STRONG_FACTOR = 1.3;
const NEW_SCENE_SECONDS = 0.3;

// `silence`: a silent line is its own pause (the next line follows it straight away).
type Spoken = Readonly<{ text(): string; silence?(): number | undefined }>;
export type PauseContext = Readonly<{ linePause: number; nextOpensScene: boolean }>;

const rounded = (seconds: number) => Math.round(seconds * 1000) / 1000;

/** The line pause of a project: its own `voice.linePause` wins; else the one of its audience; else the default. */
export function linePauseOf(linePause: number | undefined, audience: Audience | undefined): number {
  if (linePause !== undefined) return linePause;
  return audience === undefined ? DEFAULT_LINE_PAUSE : AUDIENCE_LINE_PAUSE[audience];
}

export function pauseAfter(line: Spoken, { linePause, nextOpensScene }: PauseContext): number {
  if (line.silence?.() !== undefined) return 0;
  const base = STRONG_ENDING.test(line.text()) ? linePause * STRONG_FACTOR : linePause;
  return rounded(base + (nextOpensScene && linePause > 0 ? NEW_SCENE_SECONDS : 0));
}
