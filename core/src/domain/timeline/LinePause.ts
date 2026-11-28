// The silence between one line and the next: without it the lines run into each other (user, 2026-11-28).
/** Seconds of silence after a line when the project does not say (`voice.linePause`). */
export const DEFAULT_LINE_PAUSE = 0.5;
// A question or an exclamation is answered after a longer breath; a new scene gets a beat more.
const STRONG_ENDING = /[?!]["'”»)\]]*\s*$/u;
const STRONG_FACTOR = 1.3;
const NEW_SCENE_SECONDS = 0.3;

type Spoken = Readonly<{ text(): string }>;
export type PauseContext = Readonly<{ linePause: number; nextOpensScene: boolean }>;

const rounded = (seconds: number) => Math.round(seconds * 1000) / 1000;

export function pauseAfter(line: Spoken, { linePause, nextOpensScene }: PauseContext): number {
  const base = STRONG_ENDING.test(line.text()) ? linePause * STRONG_FACTOR : linePause;
  return rounded(base + (nextOpensScene && linePause > 0 ? NEW_SCENE_SECONDS : 0));
}
