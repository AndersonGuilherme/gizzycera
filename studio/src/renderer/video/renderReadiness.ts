import type { VideoDocument } from '../../shared/video.ts';

/** Why "Gerar vídeo" is off: voices missing, check errors, a montage that failed, or another render running. */
export type BlockReason = 'voices' | 'check' | 'montage' | 'busy';
/** `count` and `lines` (their numbers, "2, 4") say how many and which, when that applies. */
export type Blocker = Readonly<{ reason: BlockReason; count: number; lines: string }>;

const numbersOf = (document: VideoDocument, ids: readonly string[]) => {
  const numbers = new Map(document.lines.map(({ lineId, number }) => [lineId, number]));
  return ids.map((lineId) => String(numbers.get(lineId) ?? lineId)).join(', ');
};

// The montage failed for something other than missing voices (those are told on their own).
const montageFailed = (document: VideoDocument) => document.montage === null && document.missing.voices.length === 0;

/**
 * Everything that keeps the video from being made now, in the order to fix it. The missing voices are core's own count
 * (a line the person recorded is made from the take, so it is not missing): exact, by line number.
 */
export function renderBlockers(document: VideoDocument, otherRunning: boolean): readonly Blocker[] {
  const { voices } = document.missing;
  const all: ReadonlyArray<Blocker | false> = [
    voices.length > 0 && { reason: 'voices', count: voices.length, lines: numbersOf(document, voices) },
    document.check.errors.length > 0 && { reason: 'check', count: document.check.errors.length, lines: '' },
    montageFailed(document) && { reason: 'montage', count: 0, lines: '' },
    otherRunning && { reason: 'busy', count: 0, lines: '' },
  ];
  return all.filter((blocker): blocker is Blocker => blocker !== false);
}
