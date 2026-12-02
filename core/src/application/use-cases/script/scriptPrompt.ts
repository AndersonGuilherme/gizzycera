import { VECTOR_BACKGROUNDS } from '../../../domain/scenario/BackgroundSource.ts';
import type { Idea } from '../../../domain/idea/Idea.ts';
import { scriptOutputTokens } from '../../../domain/idea/speechPace.ts';
import type { TextRequest } from '../../ports/TextProvider.ts';
import type { CastPreset, ScenePreset } from '../../ports/ScriptMaterials.ts';

/** Everything the prompt is built from besides the idea (all read from data: guides, schemas, presets, rigs). */
export type PromptMaterials = Readonly<{
  guide: string;
  reference: string;
  castPresets: readonly CastPreset[];
  scenePresets: readonly ScenePreset[];
  rigs: string;
  voices: readonly string[];
  /** The props, animals, positions and paths a scene may use (see `libraryReference`). */
  library: string;
  /** The music tracks the AI may choose and how (see `musicReference`); empty when none is offered. */
  music: string;
  /** The long-episode guide, when the idea is an episode: it joins the format guide. */
  episodeGuide?: string;
  /** The knowledge base's section for the project (see `knowledgeSection`); absent: the prompt has none. */
  knowledge?: string;
}>;

const LANGUAGE_NAMES = { 'pt-BR': 'Brazilian Portuguese (pt-BR)', en: 'English (en)' } as const;

function system(idea: Idea): string {
  return [
    'You write scripts for Gizzycera, an engine that turns a JSON script into an animated video with voices, characters and captions.',
    'Answer with a single JSON object and nothing else (no comments, no Markdown), following the answer schema you are given.',
    'Originality: everything must be original. Never imitate, copy or reference any specific existing video, channel, creator, show, film, game or character; create your own characters, plot, jokes and lines.',
    `Every text that is spoken or shown (lines, chapters, title, labels) is in ${LANGUAGE_NAMES[idea.language().code()]}.`,
  ].join('\n');
}

function choiceLine(names: readonly string[], chosen: string, free: string): string {
  return names.length > 0 ? `${chosen}: ${names.join(', ')}` : free;
}

function ideaSection(idea: Idea): string {
  const json = idea.toJson();
  return [
    '# Idea',
    `- format: ${json.format}`,
    `- aspect: ${json.aspect}`,
    `- target duration: ${json.targetSeconds} s (about ${idea.targetWords()} words of speech in total)`,
    `- theme: ${json.theme}`,
    `- audience: ${json.audience}`,
    `- tone: ${json.tone}`,
    `- language: ${json.language}`,
    `- cast: ${choiceLine(idea.castIds(), 'use these cast presets', 'choose from the cast presets below or create new characters')}`,
    `- scenes: ${choiceLine(idea.sceneNames(), 'use these backgrounds or scene presets', 'choose the backgrounds and scene presets that fit')}`,
  ].join('\n');
}

// A whole episode also answers with its blocks; the parts between the title and the closing are cut by themselves.
const BLOCKS_LINE = '"episode" (a whole long episode) gives the blocks as line ranges: { "hook", "title", "closing" }, each { "from", "to" } line ids; the parts between the title and the closing are cut by themselves at scene openings.';

function answerSection(idea: Idea, reference: string): string {
  return [
    '# Answer',
    'A JSON object with "project" ({ "title", optional "captionStyle", optional "motion": "gentle" for children or a sensitive audience }), "cast" and "script".',
    '"cast" lists everyone who speaks or appears: a cast preset id as a string, or a whole new character object (a narrator has no "rig").',
    'The video cuts by itself at the audience\'s pacing: name a "shot" only where the story needs one, and avoid camera moves (zoom, pan, follow) on scenes that should cut.',
    '"script" is the script.json: "chapters" and "lines". Every "speaker" and scene "characters[].character" must be in "cast".',
    ...(idea.episode()?.mode === 'whole' ? [BLOCKS_LINE] : []),
    'JSON schema of the answer (parts shared by lines, scenes and beats are under "$defs"). No object takes keys beyond the ones its schema lists.',
    reference,
  ].join('\n');
}

const castLine = (preset: CastPreset) =>
  `- ${preset.id}: ${preset.name}, ${preset.personality} (rig ${preset.rig ?? 'none: voice only'}, voice ${preset.voice})`;

// The requested scene presets, or all of them; each with its scene JSON, which is copied into a line's "scene".
function scenePresetsOf(idea: Idea, presets: readonly ScenePreset[]): readonly ScenePreset[] {
  const names = idea.sceneNames();
  return names.length > 0 ? presets.filter(({ id }) => names.includes(id)) : presets;
}

const sceneLine = (preset: ScenePreset) =>
  `- ${preset.id} (${preset.name}: ${preset.description}): ${JSON.stringify(preset.scene)}`;

function librarySection(idea: Idea, materials: PromptMaterials): string {
  return [
    '# Cast presets',
    ...materials.castPresets.map(castLine),
    '# Rigs and parameters (for new characters)',
    materials.rigs,
    `# Voices: ${materials.voices.join(', ')}`,
    `# Vector backgrounds: ${VECTOR_BACKGROUNDS.join(', ')}`,
    '# Scene presets (copy the JSON into the line\'s "scene" and fill "characters")',
    ...scenePresetsOf(idea, materials.scenePresets).map(sceneLine),
    materials.library,
    materials.music,
  ].filter(Boolean).join('\n');
}

// The guide is data: wrapped in tags and with its headings pushed two levels down, so they never read as sections
// of the prompt itself.
function guideSection(guide: string, episodeGuide?: string): string {
  const joined = episodeGuide ? `${guide}\n\n${episodeGuide}` : guide;
  return `# Format guide\n<format-guide>\n${joined.replace(/^#/gm, '###')}\n</format-guide>`;
}

/** The request for a script: the rules (system), then the idea, the format guide, the answer schema and the presets. */
export function scriptRequest(idea: Idea, materials: PromptMaterials): TextRequest {
  const knowledge = materials.knowledge === undefined ? [] : [materials.knowledge];
  const sections = [ideaSection(idea), guideSection(materials.guide, materials.episodeGuide), ...knowledge, answerSection(idea, materials.reference), librarySection(idea, materials)];
  const prompt = sections.join('\n\n');
  // The whole first prompt is resent by every repair: providers that cache read it back.
  return { system: system(idea), prompt, maxTokens: scriptOutputTokens(idea.targetSeconds()), json: true, stablePrefix: prompt.length };
}

/** The answer a repair corrects and the output limit of the repair. */
export type PreviousAnswer = Readonly<{ answer: string; maxTokens: number }>;

/** The same request with the previous answer and its problems: the AI answers again with the whole corrected JSON. */
export function repairRequest(base: TextRequest, previous: PreviousAnswer, problems: readonly string[]): TextRequest {
  const repair = [
    '# Your previous answer',
    `<previous-answer>\n${previous.answer}\n</previous-answer>`,
    '# Problems found by the validation (fix every one and keep what was right)',
    ...problems.map((problem) => `- ${problem}`),
    'Answer again with the whole corrected JSON object.',
  ];
  return { ...base, prompt: `${base.prompt}\n\n${repair.join('\n')}`, maxTokens: previous.maxTokens };
}
