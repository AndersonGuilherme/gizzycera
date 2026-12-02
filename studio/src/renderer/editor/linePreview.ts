import type { VoiceLine, VoiceState } from '../../shared/voices.ts';

/** What can be heard of a line in the script editor: its audio (null: not made), its state and the next line's audio. */
export type LinePreview = Readonly<{ audio: string | null; state: VoiceState; next: string | null }>;
/** One step of "fala → pausa → próxima": play an audio, or wait some seconds. */
export type PreviewStep = Readonly<{ play: string }> | Readonly<{ wait: number }>;

/** The project pauses between lines offered (seconds): core's general and kids pauses, then slower ones. */
export const PAUSE_CHOICES = [0.2, 0.25, 0.35, 0.5, 0.75] as const;

/** A line's preview from the Voices document (a line not in it yet has nothing made). */
const NOTHING: LinePreview = { audio: null, state: 'missing', next: null };

export function previewOf(lines: readonly VoiceLine[], lineId: string): LinePreview {
  const at = lines.findIndex((line) => line.lineId === lineId);
  const line = lines[at];
  if (!line) return NOTHING;
  return { audio: line.audio, state: line.state, next: lines[at + 1]?.audio ?? null };
}

/** The steps of "fala → pausa → próxima" (just the line when the next has no audio; nothing without the line's own). */
export function previewSteps(preview: LinePreview, pause: number): readonly PreviewStep[] {
  if (!preview.audio) return [];
  return preview.next ? [{ play: preview.audio }, { wait: pause }, { play: preview.next }] : [{ play: preview.audio }];
}
