import { VECTOR_BACKGROUNDS } from '../../../domain/scenario/BackgroundSource.ts';
import type { Idea } from '../../../domain/idea/Idea.ts';
import type { RevisionKind, ScriptRevision } from '../../../domain/idea/ScriptRevision.ts';
import { scriptOutputTokens } from '../../../domain/idea/speechPace.ts';
import type { CastFile } from '../../ports/ProjectFolder.ts';
import type { ScenePreset } from '../../ports/ScriptMaterials.ts';
import type { TextRequest } from '../../ports/TextProvider.ts';
import type { PartContext } from './episodeContext.ts';
import { EPISODE_ANSWER_LINES, EPISODE_TASKS, partContextSection } from './episodeTasks.ts';
import type { ScriptShape } from './revisionMerge.ts';
import { dataJson } from './revisionShapes.ts';

/** What a revision's prompt is built from: the project as it is, its idea when it has one, and the materials. */
export type RevisionSources = Readonly<{
  project: Readonly<Record<string, unknown>>;
  cast: readonly CastFile[];
  idea?: Idea;
  script: ScriptShape;
  guide: string;
  reference: string;
  scenePresets: readonly ScenePreset[];
  /** The props, animals, positions and paths a scene may use (see `libraryReference`). */
  library: string;
  /** The music tracks the AI may choose and how (see `musicReference`); empty when none is offered. */
  music: string;
  /** For a part: the earlier parts, which replace the current script.json (see `episodeContext`). */
  part?: PartContext;
  /** The knowledge base's section for the project (see `knowledgeSection`); absent: the prompt has none. */
  knowledge?: string;
}>;

const LANGUAGE_NAMES: Readonly<Record<string, string>> = { 'pt-BR': 'Brazilian Portuguese (pt-BR)', en: 'English (en)' };
// Each line of a partial answer is a JSON object with its scene and beats: room for that, and a margin.
const TOKENS_PER_LINE = 700;
const BASE_TOKENS = 2_000;
const MAX_TOKENS = 32_000;

function system(project: Readonly<Record<string, unknown>>): string {
  return [
    'You edit scripts for Gizzycera, an engine that turns a JSON script into an animated video with voices, characters and captions.',
    'Answer with a single JSON object and nothing else (no comments, no Markdown), in the shape the task asks for.',
    'Originality: everything must be original. Never imitate, copy or reference any specific existing video, channel, creator, show, film, game or character.',
    `Every text that is spoken or shown (lines, chapters, labels) is in ${LANGUAGE_NAMES[String(project.language)] ?? String(project.language)}.`,
  ].join('\n');
}

function ideaLines(idea: Idea | undefined): string[] {
  if (!idea) return [];
  const json = idea.toJson();
  return [`- target duration: ${json.targetSeconds} s (about ${idea.targetWords()} words of speech in total)`, `- theme: ${json.theme}`, `- audience: ${json.audience}`, `- tone: ${json.tone}`];
}

const castLine = (character: CastFile) =>
  `- ${character.id}: ${String(character.name ?? character.id)} (${character.rig ? `rig ${JSON.stringify(character.rig)}` : 'voice only, never on stage'})`;

function projectSection(sources: RevisionSources): string {
  const { project } = sources;
  const profile = [`- title: ${String(project.title ?? '')}`, `- format: ${String(project.format)}`, `- aspect: ${String(project.aspect)}`, `- language: ${String(project.language)}`];
  const cast = ['# Cast (only these ids may speak or be on stage; the cast does not change)', ...sources.cast.map(castLine)];
  return [`# Project`, ...profile, ...ideaLines(sources.idea), '', ...cast].join('\n');
}

const sceneLine = (preset: ScenePreset) => `- ${preset.id} (${preset.name}): ${JSON.stringify(preset.scene)}`;

function referenceSection(sources: RevisionSources): string {
  return [
    `# Format guide\n<format-guide>\n${sources.guide.replace(/^#/gm, '###')}\n</format-guide>`,
    sources.knowledge,
    `# JSON schema (the "script" part describes script.json and its lines; shared parts are under "$defs"; no object takes keys beyond the ones its schema lists)\n${sources.reference}`,
    `# Vector backgrounds: ${VECTOR_BACKGROUNDS.join(', ')}`,
    ['# Scene presets (a line\'s "scene" may copy one and fill "characters")', ...sources.scenePresets.map(sceneLine)].join('\n'),
    sources.library,
    sources.music,
  ].filter(Boolean).join('\n\n');
}

const CHOSEN = (revision: ScriptRevision) => revision.lineIds().join(', ');

// What each kind asks, and the shape of its answer.
const TASKS: Readonly<Record<RevisionKind, (revision: ScriptRevision, sources: RevisionSources) => string>> = {
  whole: () => 'Write the whole script again from the project and its idea, replacing the current one. Answer {"chapters": [...], "lines": [...]}: the complete new script.json.',
  continue: (revision) => `Continue the story: write exactly ${revision.count()} new line(s) that come after the last line, in an existing chapter. Answer {"lines": [...]} with only the new lines (their ids are given afterwards).`,
  rewrite: (revision) => `Rewrite the lines ${CHOSEN(revision)}. Keep each id; anything of the line may change. Answer {"lines": [...]} with only those lines, whole.`,
  stage: (revision) => [
    `Stage the lines ${CHOSEN(revision)}: choose their scene, pose, expression, look, a shot (only where the moment needs it) and beats (put [brackets] around the words a beat starts on).`,
    'You may add elements from the scene elements library: props and extras in a scene, and moves, hold, give, throw, point, wind, lights and open on a line or a beat (by element id), and the contact the words describe: touch, highFive, holdHands, release and hug (friendly, kids-safe, at most one per line).',
    'Never change the words, and never add cast members (an animal that is not in the cast is an extra and does not talk).',
    'Answer {"lines": [...]} with only those lines, whole, same ids (a staging field a line leaves out is removed from it).',
  ].join(' '),
  ...EPISODE_TASKS,
};

function taskSection(revision: ScriptRevision, sources: RevisionSources): string {
  const request = revision.instruction() ? [`The author asks:\n<author-request>\n${revision.instruction()}\n</author-request>`] : [];
  const scriptOnly = "The project's fields (title, format, aspect, language, motion, voice) are not part of the answer: only the script changes (where the guide says to set one in project.json, the project already has its own).";
  return ['# Task', TASKS[revision.kind()](revision, sources), ...request, scriptOnly, 'The result must still pass the check: every speaker and every character on stage in the cast, and every value from the schema.'].join('\n');
}

function outputTokens(revision: ScriptRevision, idea: Idea | undefined): number {
  if (revision.kind() === 'whole') return scriptOutputTokens(idea?.targetSeconds() ?? 60);
  const lines = Math.max(revision.count(), revision.lineIds().length, EPISODE_ANSWER_LINES[revision.kind()] ?? 0);
  return Math.min(MAX_TOKENS, BASE_TOKENS + lines * TOKENS_PER_LINE);
}

/** The request for a revision: the rules, the project and its cast, the guide and schema, the current script, the task. */
export function revisionRequest(revision: ScriptRevision, sources: RevisionSources): TextRequest {
  const current = sources.part ? partContextSection(sources.part, sources.script) : `# Current script.json\n${dataJson(sources.script)}`;
  const prompt = [projectSection(sources), referenceSection(sources), current, taskSection(revision, sources)].join('\n\n');
  return { system: system(sources.project), prompt, maxTokens: outputTokens(revision, sources.idea), json: true, stablePrefix: prompt.length };
}
