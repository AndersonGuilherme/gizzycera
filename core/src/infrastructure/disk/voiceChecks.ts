import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { problemLine } from '../../application/ports/ProjectError.ts';
import type { Cast } from '../../domain/cast/Cast.ts';
import type { Line } from '../../domain/script/Line.ts';
import type { Script } from '../../domain/script/Script.ts';
import type { ProblemCollector } from '../schema/errorMessages.ts';
import type { Language } from '../../domain/values/Language.ts';
import { isKokoroVoice, KOKORO_VOICES } from '../voice/kokoro/kokoroModel.ts';
import { isQwenVoice, QWEN_VOICES } from '../voice/qwen/qwenModels.ts';
import { fromWav } from '../voice/wav.ts';
import { realPathInside } from './insideProject.ts';

/** With the qwen provider every cast voice must be a Qwen voice: `produce` would fail on the first line otherwise. */
export function checkQwenVoices(cast: Cast, collector: ProblemCollector): void {
  cast.each().forEach((character) => {
    const { id } = character.voice();
    if (isQwenVoice(id)) return;
    const file = `cast/${character.id().text()}.json`;
    collector.add({ file, path: 'voice.id', message: `a voz "${id}" não existe no Qwen (use ${QWEN_VOICES.join(', ')})` });
  });
}

/** With the kokoro provider the project is in pt-BR (its only language) and every cast voice is a Kokoro voice. */
export function checkKokoroVoices(cast: Cast, language: Language, collector: ProblemCollector): void {
  if (language.code() !== 'pt-BR') collector.add({ file: 'project.json', path: 'voice.provider', message: `a voz kokoro só fala pt-BR (use qwen para ${language.code()})` });
  cast.each().forEach((character) => {
    const { id } = character.voice();
    if (isKokoroVoice(id)) return;
    const file = `cast/${character.id().text()}.json`;
    collector.add({ file, path: 'voice.id', message: `a voz "${id}" não existe no Kokoro (use ${KOKORO_VOICES.join(', ')})` });
  });
}

const exists = (path: string) => access(path).then(() => true, () => false);

// Why the recording cannot be used (a link out of the project, not a WAV, not 16-bit PCM), or nothing when it can.
async function failureOf(folder: string, file: string): Promise<string | undefined> {
  try {
    fromWav(await readFile(realPathInside(folder, file)));
    return undefined;
  } catch (error) {
    return (error as Error).message;
  }
}

async function recordingProblem(folder: string, line: Line): Promise<string | undefined> {
  const file = join('recordings', `${line.id()}.wav`);
  if (!(await exists(join(folder, file)))) return `gravação não encontrada (fala ${line.id()}): grave "${line.pronunciation()}"`;
  const failure = await failureOf(folder, file);
  return failure && `gravação inválida (fala ${line.id()}): ${failure}`;
}

async function recordingWarning(folder: string, line: Line): Promise<string | undefined> {
  const message = await recordingProblem(folder, line);
  return message && problemLine({ file: `recordings/${line.id()}.wav`, path: '', message });
}

/** With recordings, a line whose `recordings/<id>.wav` is missing or not a 16-bit PCM WAV is a warning (a line a sound effect performs needs none). */
export async function recordingWarnings(folder: string, script: Script): Promise<string[]> {
  const voiced = script.lines().each().filter((line) => line.performedBy() === undefined);
  const warnings = await Promise.all(voiced.map((line) => recordingWarning(folder, line)));
  return warnings.filter((text): text is string => text !== undefined);
}
