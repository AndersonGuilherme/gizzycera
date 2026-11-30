import { readFileSync } from 'node:fs';
import type { ShotFacts } from '../../../src/application/use-cases/shots/timelineShots.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Character } from '../../../src/domain/cast/Character.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line } from '../../../src/domain/script/Line.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import type { Pacing } from '../../../src/domain/shot/Pacing.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { SCENE_LIBRARY } from '../../../src/presentation/props/SceneLibraryFromCatalog.ts';
import { RigCatalogFromRegistry } from '../../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../../src/presentation/rigs/rigRegistry.ts';
import type { ShotTestLine } from './shotFixture.ts';

/** The bundled characters the calibration reads: Fofo, Nina and Pino (the gizzy rig, as Fofo's episodes draw them) and Lia (lia-style). */
const FILES: Readonly<Record<string, string>> = {
  fofo: 'examples/sneeze-kite/pt-BR/cast/fofo.json',
  nina: 'examples/sneeze-kite/pt-BR/cast/nina.json',
  pino: 'examples/sneeze-kite/pt-BR/cast/pino.json',
  lia: 'examples/coupon-lesson/pt-BR/cast/lia.json',
};
export const REAL_CHARACTERS = Object.keys(FILES);

function characterOf(id: string): Character {
  const json = JSON.parse(readFileSync(new URL(`../../../${FILES[id]}`, import.meta.url), 'utf8')) as { name: string; rig: string; parameters: Record<string, unknown> };
  return Character.of(CharacterId.of(id), { name: json.name, rig: json.rig, parameters: json.parameters as never, voice: { id: 'vivian' }, defaultExpression: 'neutral' });
}

const CAST = Cast.of(REAL_CHARACTERS.map(characterOf));

/** The real rigs and scene library, as the CLI frames shots. */
export const realFacts = (): ShotFacts => ({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new RigCatalogFromRegistry(rigRegistry), library: SCENE_LIBRARY });

const TEXT = 'Olha só o que tem aqui no campo hoje.';

/** A project of the bundled characters (`speaker` defaults to the first on stage, so set it). */
export function realProject(lines: readonly ShotTestLine[], setup: Readonly<{ pacing?: Pacing; aspect?: string }> = {}): Project {
  const profile = { title: 'Calibração', format: 'story' as const, language: Language.PORTUGUESE, aspect: AspectRatio.of(setup.aspect ?? '16:9'), voice: { provider: 'qwen' as const } };
  const script = Script.of(['Abertura'], Lines.of(lines.map(({ speaker = 'nina', text = TEXT, ...data }, index) =>
    Line.of(CharacterId.of(speaker), { id: String(index + 1), chapter: Chapter.of(1), text, ...data }))));
  return Project.of({ ...profile, ...(setup.pacing ? { pacing: setup.pacing } : {}) }, { cast: CAST, script, warnings: [] });
}
