// Part of the composition point (see composition.ts): the AI's next part and episode blocks, saved into the project folder.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RevisionResult } from '../../../application/use-cases/script/ReviseScript.ts';
import type { IdeaJson } from '../../../domain/idea/Idea.ts';
import { ScriptRevision } from '../../../domain/idea/ScriptRevision.ts';
import type { Reviser, ReviseRequest, Revised } from '../commands/episodeCall.ts';
import type { AiOverrides } from './aiOverrides.ts';
import { defaultTextProvider, projectFolder, scriptReviserWith } from './script.ts';
import { textProviderOf } from './text.ts';

async function saved(folder: string, result: RevisionResult): Promise<Revised> {
  const files = projectFolder();
  const stored = await files.storedProject(folder);
  const idea = stored.idea === undefined ? {} : { idea: stored.idea as IdeaJson };
  await files.save(folder, { ...idea, project: stored.project, cast: stored.cast, script: result.script, ...(result.episode ? { episode: result.episode } : {}) });
  const { lines } = result.script;
  return { lines: lines.length, parts: result.episode?.parts.length ?? 0, repairs: result.repairs, usage: result.usage };
}

/** The revision of a folder's script by the chosen text AI (the first one with a key when none is chosen); `run` saves script.json and episode.json. */
export async function revise({ kind, folder, provider, suggestions }: ReviseRequest, overrides: AiOverrides = {}): Promise<Reviser> {
  const name = provider ?? defaultTextProvider(overrides);
  const text = textProviderOf(name, overrides);
  const reviser = scriptReviserWith(text);
  const revision = ScriptRevision.fromJson({ kind, ...(suggestions === undefined ? {} : { suggestions }) });
  const target = { folder, script: JSON.parse(await readFile(join(folder, 'script.json'), 'utf8')) as unknown };
  return {
    provider: name, model: text.model(),
    estimate: () => reviser.estimate(revision, target),
    run: async () => saved(folder, await reviser.run(revision, target)),
  };
}
