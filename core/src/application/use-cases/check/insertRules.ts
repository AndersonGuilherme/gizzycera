import { InsertLayout } from '../../../domain/insert/insertLayout.ts';
import { Box } from '../../../domain/layout/Box.ts';
import type { Boxes } from '../../../domain/layout/Boxes.ts';
import { SafeArea } from '../../../domain/layout/SafeArea.ts';
import type { Line } from '../../../domain/script/Line.ts';
import type { InsertJson } from '../../../domain/script/Insert.ts';
import { closeMatches } from '../../../domain/stage/closeMatches.ts';
import type { SceneLibrary } from '../../ports/SceneLibrary.ts';
import type { LineRule, PlacedLine } from './CheckRule.ts';
import { gaugeBoxesOf } from './gaugeBoxes.ts';
import { captionBoxes, overlayBoxes, type LayoutDependencies } from './layoutRule.ts';

/** An insert of a line: its own (no `beat`) or a beat's, with the beat's position (from 1). */
type Placed = Readonly<{ beat?: number; insert: InsertJson }>;

const INSERT_GROUP = 'inserts';
const GAUGE_TAG = 'medidor';

/** The inserts a line sets: its own first, then each beat's (a beat's `null` sets none). */
export function insertsOf(line: Line): Placed[] {
  const own = line.insert();
  const beats = line.beats().flatMap((beat, order) => (beat.insert ? [{ beat: order + 1, insert: beat.insert }] : []));
  return [...(own === undefined ? [] : [{ insert: own }]), ...beats];
}

const where = ({ beat }: Placed): string => (beat === undefined ? '' : `beat ${beat}: `);

function unknownMessage(library: SceneLibrary, id: string): string {
  const own = library.props().filter(({ group }) => group === INSERT_GROUP).map((facts) => facts.id);
  const close = closeMatches(id, library.props().map((facts) => facts.id));
  const hint = [`desenhos de insert: ${own.join(', ') || 'nenhum ainda'}`, ...(close.length > 0 ? [`parecidos: ${close.join(', ')}`] : [])];
  return `desenho "${id}" do insert não existe na biblioteca (${hint.join('; ')})`;
}

/** Every drawing an insert names must be in the library: the message lists the `inserts` drawings (any prop may be one). */
export function insertDrawingRule(library: SceneLibrary): LineRule {
  return ({ line }) => insertsOf(line).flatMap((placed) => (placed.insert.drawings ?? [])
    .filter(({ id }) => library.prop(id) === undefined)
    .map(({ id }) => `${where(placed)}${unknownMessage(library, id)}`));
}

// Every box of a list (each overlaps the whole plane).
const PLANE = Box.of('plano', { x: -1e6, y: -1e6, width: 2e6, height: 2e6 });
const each = (boxes: Boxes): Box[] => boxes.overlapping(PLANE);

function insertMessages(placed: Placed, line: PlacedLine, facts: InsertFacts): string[] {
  const { project } = line;
  const above = captionBoxes(facts.dependencies, line).plus(overlayBoxes(line)).plus(gaugeBoxesOf(line));
  const keepOut = each(gaugeBoxesOf(line)).filter(({ label }) => label.startsWith(GAUGE_TAG)).map(({ x, y, width, height }) => ({ x, y, width, height }));
  const sizes = (id: string) => facts.library.prop(id)?.viewBox;
  const shown = InsertLayout.for(placed.insert, project.aspect(), { sizes, keepOut }).boxes();
  const safe = SafeArea.for(project.aspect());
  const covering = each(shown).flatMap((box) => above.overlapping(box).map((other) => `${box.label} cobre ${other.label}`));
  const outside = shown.outsideOf(safe).map((box) => `${box.label} sai da área segura`);
  const overflowing = shown.overflowingTexts().map((box) => `${box.label} não cabe nem com a letra a 60%`);
  return [...covering, ...outside, ...overflowing].map((message) => `${where(placed)}${message}`);
}

type InsertFacts = Readonly<{ dependencies: LayoutDependencies; library: SceneLibrary }>;

/** W2 for an insert: its label and drawings stay clear of the caption, the lesson frame and the gauges, inside the safe area. */
export function insertLayoutRule(facts: InsertFacts): LineRule {
  return (line) => [...new Set(insertsOf(line.line).flatMap((placed) => insertMessages(placed, line, facts)))];
}
