import { downloadModel } from '../qwen/modelDownload.ts';

// Kokoro-82M (hexgrad, Apache-2.0), the ONNX export of onnx-community, run LOCALLY on the CPU with ONNX Runtime (no
// Python, no GPU). Its pt-BR voices are trained on Brazilian Portuguese (espeak-ng pt-br phonemes): pf_dora (female),
// pm_alex and pm_santa (male). Only the files used are downloaded from the pinned commit (~330 MB), each checked against
// the full sha256 written below (the LFS sha256 of that commit's tree for the weights and voices).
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

/** The sha256 of each file Kokoro uses, at the pinned commit. */
export const KOKORO_HASHES: Readonly<Record<string, string>> = {
  'onnx/model.onnx': '8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb',
  'tokenizer.json': '77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34',
  'voices/pf_dora.bin': '3da7b5b2d91847ebf5646f57631af6ececae3c29a89cd300f06edf9aa6cfe9ee',
  'voices/pm_alex.bin': '0175c753f59c54e7fd5a995bedef0c5ff2fb67e0043dd3dcb2ae74ec2acbeb2a',
  'voices/pm_santa.bin': '8b012db3185778afe2e45a62cbad69db73021774fe68dda634bcc748a982eede',
};

export const KOKORO_FILES = ['onnx/model.onnx', 'tokenizer.json', ...KOKORO_VOICES.map((voice) => `voices/${voice}.bin`)];

// The done marker keeps the commit: a later pin downloads the files again.
const SETTINGS = { only: KOKORO_FILES, revision: KOKORO_MODEL.revision, label: 'Kokoro (pt-BR)', hashes: KOKORO_HASHES };

/** Downloads Kokoro once (the CLI, on its first line); returns its folder. */
export function ensureKokoro(modelsDir: string, log: (message: string) => void = console.log): Promise<string> {
  return downloadModel(KOKORO_MODEL.repo, modelsDir, { ...SETTINGS, log });
}
