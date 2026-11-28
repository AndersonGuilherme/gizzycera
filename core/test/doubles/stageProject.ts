import type { MotionMode } from '../../src/domain/camera/MotionMode.ts';
import { Cast } from '../../src/domain/cast/Cast.ts';
import { Character } from '../../src/domain/cast/Character.ts';
import { Project } from '../../src/domain/project/Project.ts';
import { Chapter } from '../../src/domain/script/Chapter.ts';
import type { Pose } from '../../src/domain/cast/PoseAndExpression.ts';
import { Line, type Beat, type Reaction } from '../../src/domain/script/Line.ts';
import { Lines } from '../../src/domain/script/Lines.ts';
import type { Scene } from '../../src/domain/script/Scene.ts';
import { Script } from '../../src/domain/script/Script.ts';
import type { StageChanges } from '../../src/domain/script/StageElements.ts';
import { AspectRatio } from '../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../src/domain/values/CharacterId.ts';
import { Language } from '../../src/domain/values/Language.ts';

export type StageTestLine = Readonly<{ speaker?: string; text?: string; scene?: Scene; beats?: Beat[]; pose?: Pose; reaction?: Reaction } & StageChanges>;

const TEXT = 'Olha só o que tem aqui no campo hoje.';

function member(id: string, name: string, rig?: string): Character {
  return Character.of(CharacterId.of(id), { name, ...(rig ? { rig } : {}), parameters: {}, voice: { id: 'vivian' }, defaultExpression: 'neutral' });
}

/** 'nina' and 'pino' on the rig 'test' (with hands), 'miau' on 'test-animal' (no hands) and 'narrator' without a rig. */
const CAST = Cast.of([member('nina', 'Nina', 'test'), member('pino', 'Pino', 'test'), member('miau', 'Miau', 'test-animal'), member('narrator', 'Narrador')]);

function lineOf({ speaker = 'nina', text = TEXT, ...data }: StageTestLine, index: number): Line {
  return Line.of(CharacterId.of(speaker), { id: String(index + 1), chapter: Chapter.of(1), text, ...data });
}

/** A story whose lines carry the given scenes and stage changes (lines are numbered from "1"). */
export function stageProject(lines: readonly StageTestLine[], options: Readonly<{ aspect?: string; motion?: MotionMode }> = {}): Project {
  const { aspect = '16:9', motion } = options;
  return Project.of(
    { title: 'Palco', format: 'story', language: Language.PORTUGUESE, aspect: AspectRatio.of(aspect), voice: { provider: 'qwen' }, ...(motion ? { motion } : {}) },
    { cast: CAST, script: Script.of(['Abertura'], Lines.of(lines.map(lineOf))), warnings: [] },
  );
}
