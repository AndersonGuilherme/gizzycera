import type { InsertDocument } from '../insert/Document.ts';

/** The papers a full-frame insert draws on: all mid-tone, so cutting to one never jumps in brightness (W5). */
export const INSERT_PAPERS = ['board', 'table', 'parchment', 'paper', 'form', 'lens'] as const;
/** The motions of an insert drawing (the whole drawing moves, slowly: W5). */
export const INSERT_MOTIONS = ['sway', 'bob', 'spin', 'flutter'] as const;
/** The corners an insert label sits in (inside the safe area, above the caption). */
export const LABEL_CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
/** At most this many drawings on one insert. */
export const MOST_INSERT_DRAWINGS = 4;
/** The longest insert label, in characters. */
export const LONGEST_INSERT_LABEL = 40;

export type InsertPaper = (typeof INSERT_PAPERS)[number];
export type InsertMotion = (typeof INSERT_MOTIONS)[number];
export type LabelCorner = (typeof LABEL_CORNERS)[number];

/**
 * A library drawing on the insert: `x`/`y` place its centre as shares (0–1) of the room the drawings have (absent: its
 * place in the automatic row or grid), `scale` multiplies its automatic size.
 */
export type InsertDrawing = Readonly<{ id: string; x?: number; y?: number; scale?: number; motion?: InsertMotion }>;

/** A short engine text in a corner (a year, a reading): the art never carries readable text. */
export type InsertLabel = Readonly<{ text: string; corner?: LabelCorner }>;

/**
 * A full-frame insert: a close-up on its own paper that hides the stage for a line (or from a beat), without ending the
 * scene run: the stage, the shots and the gauges go on under it. A `document` writes its pages' words in the engine's
 * own type (print and up to four hands): the art never carries readable text.
 */
export type InsertJson = Readonly<{ paper: InsertPaper; drawings?: readonly InsertDrawing[]; label?: InsertLabel; document?: InsertDocument }>;

/** What a line or a beat sets: an insert, or `null` (a beat only) to take it away. */
export type InsertChange = InsertJson | null;
