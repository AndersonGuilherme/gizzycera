// The small part of Markdown the knowledge base's guides use, read into plain blocks: the window draws them as React
// elements (never as HTML), so a guide can show any text safely.

export type Span = Readonly<{ text: string; bold?: true; italic?: true; code?: true }>;
export type Block =
  | Readonly<{ kind: 'heading'; level: number; text: string }>
  | Readonly<{ kind: 'paragraph'; text: string }>
  | Readonly<{ kind: 'list'; ordered: boolean; items: readonly string[] }>
  | Readonly<{ kind: 'table'; rows: readonly (readonly string[])[] }>;

const HEADING = /^(#{1,6})\s+(.*)$/;
const ITEM = /^\s*([-*]|\d+\.)\s+(.*)$/;
const SEPARATOR = /^\|[\s:|-]+\|$/;

const cellsOf = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());

function listOf(lines: readonly string[]): Block {
  const items = lines.reduce<string[]>((all, line) => {
    const item = ITEM.exec(line);
    if (item) return [...all, item[2]!.trim()];
    return [...all.slice(0, -1), `${all.at(-1) ?? ''} ${line.trim()}`.trim()];
  }, []);
  return { kind: 'list', ordered: /^\s*\d+\./.test(lines[0]!), items };
}

// One chunk (lines between blank lines): a heading (and whatever follows it), a table, a list or a paragraph.
function chunkBlocks(lines: readonly string[]): readonly Block[] {
  const heading = HEADING.exec(lines[0]!);
  if (heading) return [{ kind: 'heading', level: heading[1]!.length, text: heading[2]!.trim() }, ...(lines.length > 1 ? chunkBlocks(lines.slice(1)) : [])];
  if (lines[0]!.trim().startsWith('|')) return [{ kind: 'table', rows: lines.filter((line) => !SEPARATOR.test(line.trim())).map(cellsOf) }];
  if (ITEM.test(lines[0]!)) return [listOf(lines)];
  return [{ kind: 'paragraph', text: lines.map((line) => line.trim()).join(' ') }];
}

/** The blocks of a Markdown text, in order. */
export function blocksOf(text: string): readonly Block[] {
  const chunks = text.replace(/\r\n/g, '\n').split(/\n\s*\n/).map((chunk) => chunk.split('\n').filter((line) => line.trim() !== ''));
  return chunks.filter((lines) => lines.length > 0).flatMap(chunkBlocks);
}

const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/;

// Each inline mark: its delimiter and the span flag it sets.
const MARKS = [{ mark: '**', flag: { bold: true } }, { mark: '`', flag: { code: true } }, { mark: '*', flag: { italic: true } }] as const;

function spanOf(piece: string): Span {
  const marked = MARKS.find(({ mark }) => piece.length > 2 * mark.length && piece.startsWith(mark) && piece.endsWith(mark));
  return marked ? { text: piece.slice(marked.mark.length, -marked.mark.length), ...marked.flag } : { text: piece };
}

/** The bold, italic and code pieces of a line of text, in order (anything else is plain text). */
export const spansOf = (text: string): readonly Span[] => text.split(INLINE).filter((piece) => piece !== '').map(spanOf);
