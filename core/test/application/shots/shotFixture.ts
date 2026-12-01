import type { RecordedVoice } from '../../../src/application/ports/VoiceStore.ts';
import { BuildTimeline } from '../../../src/application/use-cases/BuildTimeline.ts';
import type { ShotFacts } from '../../../src/application/use-cases/shots/timelineShots.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Character } from '../../../src/domain/cast/Character.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { Audience } from '../../../src/domain/project/Audience.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line, type Beat } from '../../../src/domain/script/Line.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import type { ScenarioScene, Scene } from '../../../src/domain/script/Scene.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import type { StageChanges } from '../../../src/domain/script/StageElements.ts';
import type { Pacing } from '../../../src/domain/shot/Pacing.ts';
import type { ShotRequest } from '../../../src/domain/shot/ShotType.ts';
import type { VideoProps } from '../../../src/domain/timeline/VideoProps.ts';
import type { InsertJson } from '../../../src/domain/script/Insert.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { InMemoryVoiceStore } from '../../doubles/InMemoryVoiceStore.ts';

/** A line of a shot test: `a` speaks by default; `scene` opens a new scene there. */
export type ShotTestLine = Readonly<{ speaker?: string; text?: string; scene?: Scene; beats?: Beat[]; shot?: ShotRequest; insert?: InsertJson } & StageChanges>;
export type ShotSetup = Readonly<{ audience?: Audience; pacing?: Pacing; aspect?: string }>;

const TEXT = 'Olha só o que tem aqui no campo hoje.';
/** Each line's voice: 2.5 s. */
const VOICE_FRAMES = 75;

/** `a` and `b` on the test rig (with hands), and a narrator without a rig. */
const member = (id: string, rig?: string): Character =>
  Character.of(CharacterId.of(id), { name: id.toUpperCase(), ...(rig ? { rig } : {}), parameters: {}, voice: { id: 'vivian' }, defaultExpression: 'neutral' });
const CAST = Cast.of([member('a', 'test'), member('b', 'test'), member('narrator')]);

/** The field with `a` at the left and `b` at the right. */
export const PAIR: ScenarioScene = {
  type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'a', position: 'left' }, { character: 'b', position: 'right' }],
};

/** `count` lines on `scene`, the speakers alternating a, b, a…; `extra` adds to line i (from 0). */
export function dialogue(count: number, scene: Scene = PAIR, extra: Readonly<Record<number, ShotTestLine>> = {}): ShotTestLine[] {
  return Array.from({ length: count }, (_unused, index) => ({ speaker: index % 2 === 0 ? 'a' : 'b', ...(index === 0 ? { scene } : {}), ...extra[index] }));
}

const lineOf = ({ speaker = 'a', text = TEXT, ...data }: ShotTestLine, index: number): Line =>
  Line.of(CharacterId.of(speaker), { id: String(index + 1), chapter: Chapter.of(1), text, ...data });

export function shotProject(lines: readonly ShotTestLine[], setup: ShotSetup = {}): Project {
  const { audience, pacing, aspect = '16:9' } = setup;
  const profile = { title: 'Planos', format: 'story' as const, language: Language.PORTUGUESE, aspect: AspectRatio.of(aspect), voice: { provider: 'qwen' as const } };
  return Project.of({ ...profile, ...(audience ? { audience } : {}), ...(pacing ? { pacing } : {}) }, {
    cast: CAST, script: Script.of(['Abertura'], Lines.of(lines.map(lineOf))), warnings: [],
  });
}

export const shotFacts = (rigs = new FakeRigCatalog()): ShotFacts => ({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new FakeSceneLibrary() });

const voice = (lineId: string): RecordedVoice => ({
  file: `voice/${lineId}.wav`, hash: 'h', durationSeconds: VOICE_FRAMES / 30 + 0.01, envelope: Array(VOICE_FRAMES).fill(0.5), visemes: 'A'.repeat(VOICE_FRAMES),
});

/** The project's video props, built with the shot facts (`shots` false: built as before this feature). */
export function built(project: Project, shots: ShotFacts | false = shotFacts()): Promise<VideoProps> {
  const store = new InMemoryVoiceStore();
  project.script().lines().each().forEach((line) => store.records.set(line.id(), voice(line.id())));
  return new BuildTimeline({ store, ...(shots ? { shots } : {}) }).run(project);
}
