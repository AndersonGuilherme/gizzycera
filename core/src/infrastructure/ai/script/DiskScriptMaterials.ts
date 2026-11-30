import { readdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { CastPreset, ScenePreset, ScriptMaterials } from '../../../application/ports/ScriptMaterials.ts';
import type { Audience } from '../../../domain/project/Audience.ts';
import type { Format } from '../../../domain/project/Project.ts';
import type { Language } from '../../../domain/values/Language.ts';
import { CLEAREST_QWEN } from '../../voice/qwen/qwenModels.ts';
import { answerReference, type AnswerOptions } from './answerSchema.ts';

/** `formats/` (the guides), the folders of ready characters and `presets/scenes/`. */
export type MaterialFolders = Readonly<{ formats: string; casts: readonly string[]; scenes: string }>;

type Json = Readonly<Record<string, unknown>>;

const textOf = (value: unknown) => (typeof value === 'string' ? value : '');

async function jsonFiles(folder: string): Promise<{ id: string; json: Json }[]> {
  const files = (await readdir(folder)).filter((file) => file.endsWith('.json')).sort();
  return Promise.all(files.map(async (file) => ({ id: basename(file, '.json'), json: JSON.parse(await readFile(join(folder, file), 'utf8')) as Json })));
}

function castPreset({ id, json }: { id: string; json: Json }): CastPreset {
  const voice = (json.voice ?? {}) as Json;
  const rig = typeof json.rig === 'string' ? { rig: json.rig } : {};
  return { id, name: textOf(json.name), personality: textOf(json.personality), voice: textOf(voice.id), ...rig, json };
}

const scenePreset = ({ id, json }: { id: string; json: Json }): ScenePreset =>
  ({ id, name: textOf(json.name), description: textOf(json.description), scene: json.scene });

/** The guides, presets and answer schema the package ships, read from its folders. */
export class DiskScriptMaterials implements ScriptMaterials {
  readonly #folders: MaterialFolders;

  constructor(folders: MaterialFolders) {
    this.#folders = folders;
  }

  async guide(format: Format, language: Language): Promise<string> {
    return this.#read(format, `guide.${language.code()}.md`);
  }

  // The long episodes are stories: their guides sit with the story format's.
  async episodeGuide(language: Language, audience?: Audience): Promise<string> {
    const files = ['episode', ...(audience === 'kids' ? ['episode-kids'] : [])].map((name) => `${name}.${language.code()}.md`);
    return (await Promise.all(files.map((file) => this.#read('story', file)))).join('\n\n');
  }

  async castPresets(): Promise<readonly CastPreset[]> {
    const folders = await Promise.all(this.#folders.casts.map(jsonFiles));
    return folders.flat().map(castPreset);
  }

  async scenePresets(): Promise<readonly ScenePreset[]> {
    return (await jsonFiles(this.#folders.scenes)).map(scenePreset);
  }

  answerReference(tracks: readonly string[] = [], options: AnswerOptions = {}): string {
    return answerReference(tracks, options);
  }

  /** The voices a generated character may get: the clearest in pt-BR (B1). */
  voices(): readonly string[] {
    return CLEAREST_QWEN;
  }

  async #read(format: Format, file: string): Promise<string> {
    return (await readFile(join(this.#folders.formats, format, file), 'utf8')).trim();
  }
}
