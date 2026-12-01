// How the AI's script lands on the script being edited: on the CURRENT one (a scenario image linked during the run, or
// any other change, is kept), taking from the answer only what the revision asked for. Pure, tested under Node.
import type { LineJson, ScriptJson } from '../../shared/script.ts';
import type { RevisionFields, RevisionKind } from '../../shared/scriptAi.ts';
import { nextLineId } from './scriptEdits.ts';

type Scene = Readonly<{ type?: unknown; background?: Readonly<Record<string, unknown>> }>;
/** `sent`: the script the AI was given; `current`: the editor's script now; `revised`: the AI's whole script. */
export type Landing = Readonly<{ sent: ScriptJson; current: ScriptJson; revised: ScriptJson }>;
/** The script to put in as one step, and whether the editor's script changed while the AI worked. */
export type Landed = Readonly<{ script: ScriptJson; changed: boolean }>;

const sceneOf = (line: LineJson | undefined): Scene | undefined => (line?.scene && typeof line.scene === 'object' ? (line.scene as Scene) : undefined);
const imageOf = (line: LineJson | undefined) => sceneOf(line)?.background?.image;

// A new scenario line keeps the image the current line with its id had (the AI never writes image paths).
function withLink(line: LineJson, current: ScriptJson): LineJson {
  const image = imageOf(current.lines.find(({ id }) => id === line.id));
  const scene = sceneOf(line);
  if (image === undefined || scene?.type !== 'scenario' || scene.background?.image !== undefined) return line;
  return { ...line, scene: { ...scene, background: { ...scene.background, image } } };
}

// The appended lines, each with a free id in the current script (it may have taken theirs meanwhile).
function appended(landing: Landing): ScriptJson {
  const added = landing.revised.lines.slice(landing.sent.lines.length);
  return added.reduce<ScriptJson>((script, line) => {
    const free = script.lines.some(({ id }) => id === line.id) ? nextLineId(script) : line.id;
    return { ...script, lines: [...script.lines, { ...line, id: free }] };
  }, landing.current);
}

function replaced(landing: Landing, ids: readonly string[]): ScriptJson {
  const byId = new Map(landing.revised.lines.filter(({ id }) => ids.includes(id)).map((line) => [line.id, withLink(line, landing.current)]));
  return { ...landing.current, lines: landing.current.lines.map((line) => byId.get(line.id) ?? line) };
}

function whole(landing: Landing): ScriptJson {
  return { ...landing.revised, lines: landing.revised.lines.map((line) => withLink(line, landing.current)) };
}

// A part goes in before the closing and the blocks replace the old ones (their episode.json matches the AI's script):
// like a new script, they land whole.
const WHOLE_KINDS: readonly RevisionKind[] = ['whole', 'part', 'blocks'];

/** Whether the AI's script replaces the current one whole (what changed meanwhile, but the image links, is not kept). */
export const landsWhole = (kind: RevisionKind): boolean => WHOLE_KINDS.includes(kind);

/** The AI's answer put on the current script: new lines appended, chosen lines replaced by id, or a new script whole. */
export function landedScript(revision: RevisionFields, landing: Landing): Landed {
  const changed = JSON.stringify(landing.current) !== JSON.stringify(landing.sent);
  if (revision.kind === 'continue') return { script: appended(landing), changed };
  if (landsWhole(revision.kind)) return { script: whole(landing), changed };
  return { script: replaced(landing, revision.lineIds ?? []), changed };
}
