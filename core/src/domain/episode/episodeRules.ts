import { DomainError } from '../DomainError.ts';
import { BLOCKS, type EpisodeJson, type LineRange } from './episodeTypes.ts';

type Item = Readonly<{ label: string; range: LineRange }>;
type Positions = ReadonlyMap<string, number>;
type Span = Readonly<{ id: string; start: number; end: number }>;

const unknownId = (label: string, id: string) => new DomainError(`${label}: a fala "${id}" não existe no roteiro`);

function rejectRange(item: Item, positions: Positions): void {
  const { label, range } = item;
  const from = positions.get(range.from);
  const to = positions.get(range.to);
  if (from === undefined) throw unknownId(label, range.from);
  if (to === undefined) throw unknownId(label, range.to);
  if (from > to) throw new DomainError(`${label}: "from" vem depois de "to"`);
}

function spanOf(id: string, range: LineRange, positions: Positions): Span {
  return { id, start: positions.get(range.from) as number, end: positions.get(range.to) as number };
}

function rejectPair(before: Span, after: Span): void {
  if (after.start < before.start) throw new DomainError(`as partes estão fora da ordem do roteiro ("${after.id}" antes de "${before.id}")`);
  if (after.start <= before.end) throw new DomainError(`as partes "${before.id}" e "${after.id}" se sobrepõem`);
}

function rejectRepeatedIds(json: EpisodeJson): void {
  const ids = json.parts.map((part) => part.id);
  const repeated = ids.find((id, index) => ids.indexOf(id) !== index);
  if (repeated !== undefined) throw new DomainError(`id de parte repetido: "${repeated}"`);
}

function blockItems(json: EpisodeJson): readonly Item[] {
  return BLOCKS.flatMap((block) => {
    const range = json.blocks?.[block];
    return range ? [{ label: `bloco ${block}`, range }] : [];
  });
}

function rejectBlockPair(first: Span, second: Span): void {
  if (second.start < first.start) throw new DomainError(`os blocos estão fora da ordem do roteiro ("${second.id}" antes de "${first.id}")`);
  if (first.start > second.end || second.start > first.end) return;
  throw new DomainError(`bloco ${first.id}: se sobrepõe ao bloco ${second.id}`);
}

function rejectBlockOverlaps(spans: readonly Span[]): void {
  spans.forEach((first, index) => spans.slice(index + 1).forEach((second) => rejectBlockPair(first, second)));
}

const startOf = (range: LineRange, positions: Positions) => positions.get(range.from) as number;
const endOf = (range: LineRange, positions: Positions) => positions.get(range.to) as number;

function rejectBlocksAgainstParts(json: EpisodeJson, positions: Positions): void {
  const { blocks, parts } = json;
  if (!blocks || parts.length === 0) return;
  const first = startOf(parts[0]!, positions);
  const last = endOf(parts[parts.length - 1]!, positions);
  const before = [blocks.hook, blocks.title].some((range) => range && endOf(range, positions) >= first);
  if (before) throw new DomainError('o gancho e a abertura vêm antes da primeira parte');
  if (blocks.closing && startOf(blocks.closing, positions) <= last) throw new DomainError('o fecho vem depois da última parte');
}

/** Throws a `DomainError` when the episode structure is wrong for the script's line ids (in script order). */
export function rejectBadStructure(json: EpisodeJson, lineIds: readonly string[]): void {
  const positions: Positions = new Map(lineIds.map((id, index) => [id, index]));
  rejectRepeatedIds(json);
  json.parts.forEach((part) => rejectRange({ label: `parte "${part.id}"`, range: part }, positions));
  const blocks = blockItems(json);
  blocks.forEach((item) => rejectRange(item, positions));
  const spans = json.parts.map((part) => spanOf(part.id, part, positions));
  spans.slice(1).forEach((span, index) => rejectPair(spans[index]!, span));
  rejectBlockOverlaps(blocks.map((item) => spanOf(item.label.slice('bloco '.length), item.range, positions)));
  rejectBlocksAgainstParts(json, positions);
}
