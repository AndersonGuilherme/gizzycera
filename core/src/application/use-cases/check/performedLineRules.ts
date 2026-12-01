import type { Line } from '../../../domain/script/Line.ts';
import type { LineRule, PlacedLine } from './CheckRule.ts';

const NARRATOR = 'a fala é feita por um efeito sonoro ("performedBy"), mas quem fala é o narrador, que não aparece em cena';
const VOICE_ONLY = (field: string) => `"${field}" não muda nada numa fala feita por efeito sonoro ("performedBy"): não há voz`;

// The narrator (a character without a drawing) has no body or mouth to perform a sound with.
function narratorWarning({ project, line }: PlacedLine): string[] {
  const speaker = project.cast().character(line.speaker());
  return speaker.rig() === undefined ? [NARRATOR] : [];
}

// The fields only a voice reads.
const voiceFields = (line: Line): string[] =>
  [line.direction() === undefined ? '' : 'direction', line.markedPronunciation() === undefined ? '' : 'pronunciation'].filter(Boolean).map(VOICE_ONLY);

/**
 * A line a sound effect performs (`performedBy.sfx`) is warned when the narrator says it, and when it carries a
 * `direction` or a `pronunciation`: no voice reads them.
 */
export const performedLineRule: LineRule = (placed) => {
  if (placed.line.performedBy()?.sfx === undefined) return [];
  return [...narratorWarning(placed), ...voiceFields(placed.line)];
};
