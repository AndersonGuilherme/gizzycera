import { DomainError } from '../../../domain/DomainError.ts';
import type { Idea } from '../../../domain/idea/Idea.ts';
import type { Audience } from '../../../domain/project/Audience.ts';
import type { ProjectVoice } from '../../../domain/project/Project.ts';
import type { ProjectFiles, ProjectFolder } from '../../ports/ProjectFolder.ts';
import type { ScriptMaterials } from '../../ports/ScriptMaterials.ts';
import { checkIdeaChoices } from './ideaChoices.ts';
import { draftOf } from './scriptDraft.ts';
import { starterAnswer } from './starterAnswer.ts';
import { starterFiles, withoutEpisode } from './starterEpisode.ts';
import { withSeries } from './seriesEntry.ts';

type Dependencies = Readonly<{ materials: ScriptMaterials; folder: ProjectFolder }>;
/** `audience`: who watches, when the person chose it; `series`: the path of its series file (both written to project.json). */
export type StarterTarget = Readonly<{ folder: string; voice?: ProjectVoice; audience?: Audience; series?: string }>;

const DEFAULT_VOICE: ProjectVoice = { provider: 'qwen' };

/** A project to write by hand: from an idea, its cast copied as the AI's would be, and a first line to replace. */
export class StartScript {
  readonly #dependencies: Dependencies;

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  async run(idea: Idea, target: StarterTarget): Promise<ProjectFiles> {
    const { materials, folder } = this.#dependencies;
    const [cast, scenes] = await Promise.all([materials.castPresets(), materials.scenePresets()]);
    checkIdeaChoices(idea, { cast, scenes });
    const draft = draftOf(JSON.stringify(starterAnswer(idea, { cast, scenes })), { idea: withoutEpisode(idea), presets: cast, voice: target.voice ?? DEFAULT_VOICE, audience: target.audience });
    if (!draft.files) throw new DomainError(draft.problems.join('\n'));
    const files = withSeries(starterFiles(draft.files, idea), target.series);
    await folder.save(target.folder, files);
    return files;
  }
}
