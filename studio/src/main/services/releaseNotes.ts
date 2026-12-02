/** How many lines of "what changed" the notice shows (the release page has the rest). */
const MAX_NOTES = 4;
const ITEM = /^\s*[-*]\s+(.+)$/;

// Markdown down to plain text: a link keeps its words, emphasis and code marks go.
const plain = (text: string): string => text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').trim();

/** The first items of the release notes' lists, as plain text; without a list, its first line of text. */
export function notesOf(body: string): string[] {
  const lines = body.split(/\r?\n/);
  const items = lines.map((line) => ITEM.exec(line)?.[1]).filter((item): item is string => item !== undefined);
  const chosen = items.length > 0 ? items : lines.filter((line) => !line.trim().startsWith('#')).slice(0, 1);
  return chosen.map(plain).filter((note) => note !== '').slice(0, MAX_NOTES);
}
