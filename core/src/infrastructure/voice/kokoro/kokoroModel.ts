import { downloadModel, modelReady, openDownloadedModel } from '../qwen/modelDownload.ts';
import { modelFolder } from '../qwen/qwenModels.ts';

// Kokoro-82M (hexgrad, Apache-2.0), the ONNX export of onnx-community, run LOCALLY on the CPU with ONNX Runtime (no
// Python, no GPU). Its pt-BR voices are trained on Brazilian Portuguese (espeak-ng pt-br phonemes): pf_dora (female),
// pm_alex and pm_santa (male). Only the files used are downloaded from the pinned commit (~330 MB), each checked
// against that commit's tree (LFS sha256): model.onnx is 8fbea51e…, pf_dora.bin 3da7b5b2…, pm_alex.bin 0175c753…,
// pm_santa.bin 8b012db3….
export const KOKORO_MODEL = {
  repo: 'onnx-community/Kokoro-82M-v1.0-ONNX',
  revision: '1939ad2a8e416c0acfeecc08a694d14ef25f2231',
  megabytes: 327,
} as const;
export const KOKORO_RATE = 24000;

/** The pt-BR voices of Kokoro (its other voices are for other languages). */
export const KOKORO_VOICES = ['pf_dora', 'pm_alex', 'pm_santa'] as const;
export type KokoroVoiceId = (typeof KOKORO_VOICES)[number];
export const isKokoroVoice = (id: string): id is KokoroVoiceId => (KOKORO_VOICES as readonly string[]).includes(id);

export const KOKORO_FILES = ['onnx/model.onnx', 'tokenizer.json', ...KOKORO_VOICES.map((voice) => `voices/${voice}.bin`)];

const SETTINGS = { only: KOKORO_FILES, revision: KOKORO_MODEL.revision, label: 'Kokoro (pt-BR)' };

/** Downloads Kokoro once (the CLI, on its first line); returns its folder. */
export function ensureKokoro(modelsDir: string, log: (message: string) => void = console.log): Promise<string> {
  return downloadModel(KOKORO_MODEL.repo, modelsDir, { ...SETTINGS, log });
}

/** Whether Kokoro was downloaded to the end; its folder without downloading (a readable error when it was not). */
export const kokoroReady = (modelsDir: string): boolean => modelReady(KOKORO_MODEL.repo, modelsDir);
export const openKokoro = (modelsDir: string): string => openDownloadedModel(KOKORO_MODEL.repo, modelsDir);
export const kokoroFolder = (modelsDir: string): string => modelFolder(KOKORO_MODEL.repo, modelsDir);
