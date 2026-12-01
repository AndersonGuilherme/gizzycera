import type { CharacterJson, SegmentJson, VideoProps } from '../timeline/VideoProps.ts';
import { VideoClock } from '../video/VideoClock.ts';
import { BLOCK_CAPTIONS } from './captionLayouts.ts';
import { captionWords } from './captionWords.ts';

type Entry = Readonly<{ text: string; start: number; end: number }>;

const pad = (number: number, width = 2): string => String(number).padStart(width, '0');

// hh:mm:ss,mmm, as in the motor's `toSrt`.
function timestamp(seconds: number): string {
  const milliseconds = Math.round(seconds * 1000);
  const hours = pad(Math.floor(milliseconds / 3_600_000));
  const minutes = pad(Math.floor(milliseconds / 60_000) % 60);
  return `${hours}:${minutes}:${pad(Math.floor(milliseconds / 1000) % 60)},${pad(milliseconds % 1000, 3)}`;
}

// The name goes before the text only for characters with a body (a dialogue); the narrator speaks without a name.
function prefixOf(speaker: string, cast: readonly CharacterJson[]): string {
  const character = cast.find((member) => member.id === speaker);
  return character?.rig === undefined ? '' : `${character.name}: `;
}

// The video starts with a still lead-in: the segment starts where `VideoClock` puts it, as the mp4 plays it.
function segmentEntries(segment: SegmentJson, props: VideoProps): Entry[] {
  const clock = VideoClock.forProps(props);
  const offset = clock.toVideo(segment.start) / props.fps;
  const prefix = prefixOf(segment.speaker, props.cast);
  const caption = BLOCK_CAPTIONS.caption(captionWords(segment.words, segment.lineDuration));
  const entries = caption.cues().map((cue) => ({ text: `${prefix}${cue.text}`, start: offset + cue.start.value(), end: offset + cue.end.value() }));
  return translated(entries, segment.translation, { start: offset, end: offset + segment.lineDuration / props.fps });
}

// A translated line: the translation as the second line of each cue; a silent one (no cue) gets a cue of its own.
function translated(entries: Entry[], translation: string | undefined, line: Omit<Entry, 'text'>): Entry[] {
  if (translation === undefined) return entries;
  if (entries.length === 0) return [{ text: translation, ...line }];
  return entries.map((entry) => ({ ...entry, text: `${entry.text}\n${translation}` }));
}

/**
 * The `.srt` (YouTube and any player). Both formats use sentence blocks (as the lesson caption): a 3-word group per cue
 * would be unreadable in a player. Each block goes from the real start of its first word to the start of the next block
 * (the last one, to the end of its last word).
 */
export function srtOf(props: VideoProps): string {
  const entries = props.segments.flatMap((segment) => segmentEntries(segment, props));
  return entries.map((entry, index) => `${index + 1}\n${timestamp(entry.start)} --> ${timestamp(entry.end)}\n${entry.text}\n`).join('\n');
}
