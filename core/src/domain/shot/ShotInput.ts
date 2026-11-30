import type { CutPoint } from './CutPoints.ts';
import type { PacePreset } from './Pacing.ts';
import type { ShotRequest, ShotType } from './ShotType.ts';

/** A shot the script names, at a timeline frame. */
export type NamedShot = Readonly<{ frame: number; request: ShotRequest }>;

/**
 * A line, in timeline frames. `onStage` lists the characters with a body in the scene at the line start;
 * `question` is true when the text ends with `?`; `named` holds the line's shot at its start, then its beats' shots.
 */
export type ShotLine = Readonly<{
  start: number;
  spokenEnd: number;
  end: number;
  sceneKey: number;
  speaker: string;
  onStage: readonly string[];
  question: boolean;
  named: readonly NamedShot[];
}>;

/** A stage moment worth framing: `who` is the pair for a contact or a hold, `[elementId]` for a prop. */
export type ShotFocus = Readonly<{ from: number; to: number; kind: 'contact' | 'hold-hands' | 'prop'; who: readonly string[] }>;

/** A scene run, `[from, to)`. `blocked` means it has a camera move and no named shot: it keeps one wide shot. */
export type ShotRun = Readonly<{ sceneKey: number; from: number; to: number; blocked: boolean }>;

/** Everything the planner reads. Without a `preset` it cuts only for the opening and the named shots. */
export type ShotInput = Readonly<{
  runs: readonly ShotRun[];
  lines: readonly ShotLine[];
  points: readonly CutPoint[];
  focuses: readonly ShotFocus[];
  preset?: PacePreset;
  present: (who: string, frame: number) => boolean;
}>;

/** A symbolic shot: where it cuts in, its type and who it frames (`named` when the script asked for it). */
export type PlannedShot = Readonly<{ from: number; sceneKey: number; type: ShotType; who: readonly string[]; named: boolean }>;

/**
 * A cut being chosen: the shot it starts spans `[from, to)`. `request` is the shot asked at this cut (`named` when the
 * script asked for it), `line` the line it falls in and `next` the line after, `speakers` the last distinct speakers
 * on stage (most recent first), `focuses` the stage moments overlapping the shot, `previous` the shot before it in its
 * run, `history` every shot planned so far, and `inserted` the prop focuses that already had their insert.
 */
export type CutContext = Readonly<{
  from: number;
  to: number;
  sceneKey: number;
  opening: boolean;
  request?: ShotRequest;
  named: boolean;
  line?: ShotLine;
  next?: ShotLine;
  speakers: readonly string[];
  focuses: readonly ShotFocus[];
  previous?: PlannedShot;
  history: readonly PlannedShot[];
  inserted: ReadonlySet<ShotFocus>;
}>;

/** A choice rule: the shot for a cut, or `undefined` to let the next rule choose. */
export type ShotRule = (cut: CutContext) => PlannedShot | undefined;
