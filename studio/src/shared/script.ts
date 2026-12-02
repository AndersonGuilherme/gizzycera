// The script editor: the document it edits, the problems the check finds and the lists its pickers offer.
import type { MusicChoice } from './music.ts';
import type { StageBrief } from './projects.ts';

/** A line of script.json as the editor keeps it: the known fields, plus any other the file has (kept as they are). */
export type LineJson = Readonly<Record<string, unknown>> & Readonly<{ id: string; chapter: number; speaker: string; text: string }>;
export type ScriptJson = Readonly<{ chapters: readonly string[]; lines: readonly LineJson[] }>;

/** Someone of the cast: `body` false for a voice without a body (the narrator). */
/** `hands`: its rig has hands (it can hold, give and throw); an animal or the narrator has none. */
/** `rig` and `parameters`: how the member is drawn (absent for a voice without a body); an animal made to talk is found by them. */
export type EditorCastMember = Readonly<{ id: string; name: string; body: boolean; hands: boolean; rig?: string; parameters?: Readonly<Record<string, string | number | boolean>> }>;

/** What the editor opens: the project's profile, its cast and its script as JSON (a broken script still opens). */
export type ScriptDocument = Readonly<{
  folder: string;
  title: string;
  format: string;
  aspect: string;
  language: string;
  cast: readonly EditorCastMember[];
  script: ScriptJson;
  /** Who watches (project.json `audience`) and the project's own pause between lines (`voice.linePause`), when set. */
  audience?: 'general' | 'kids';
  linePause?: number;
  /** The project's music bed (project.json `music`), when set (none: the audience's default track). */
  music?: MusicChoice;
  /** The AI's self-review of the script (output/revisao-do-roteiro.md, Markdown in pt-BR), when "Gerar com IA" wrote one. */
  review?: string;
}>;

/** A problem of the check: `line` is the index of the line (null: the whole project), `field` the line's field, if known. */
export type EditorProblem = Readonly<{ line: number | null; field: string | null; message: string }>;
/**
 * A move the last check planned: the line, who, the path and target it saw (to tell when it is stale) and its safe
 * minimum in seconds (rounded up as the check shows it: following it passes). Core's own type is `MoveMinimum`.
 */
export type CheckedMove = Readonly<{ line: number; who: string; path: string; to?: unknown; seconds: number }>;
/** After each save: the check (errors and warnings), the stages (core's ProjectStages) and the moves' safe minimums. */
export type EditorReport = Readonly<{ errors: readonly EditorProblem[]; warnings: readonly EditorProblem[]; stages: readonly StageBrief[]; moves?: readonly CheckedMove[] }>;

/** One problem of a scene checked alone: the field inside the scene and the message. */
export type SceneProblem = Readonly<{ path: string; message: string }>;

/** The lists the editor's pickers offer, from core's domain. */
export type Vocabulary = Readonly<{
  poses: readonly string[];
  expressions: readonly string[];
  looks: readonly string[];
  sounds: readonly string[];
  sceneTypes: readonly string[];
  backgrounds: readonly string[];
  positions: readonly string[];
  directions: readonly string[];
  cameraMoves: readonly string[];
  effects: readonly string[];
  cardVariants: readonly string[];
  terminalTones: readonly string[];
  /** Where a prop or an animal stands (`far-left`…`sky-right`). */
  elementPositions: readonly string[];
  paths: readonly string[];
  lights: readonly string[];
  propLayers: readonly string[];
  windSides: readonly string[];
  /** How a touch reaches (`tickle`, `poke`, `touch`, `pat`) and the body points it can reach. */
  touchKinds: readonly string[];
  bodyAnchors: readonly string[];
  /** The named shots a line can ask (`wide`…`reaction`) and the cut paces of a project (`calm`, `lively`, `tv`). */
  shotTypes: readonly string[];
  pacings: readonly string[];
  /** The background crowds of a scenario (`classroom`…`festival`) and their moods (`calm`, `sad`, `cheering`). */
  crowdPresets: readonly string[];
  crowdMoods: readonly string[];
}>;
