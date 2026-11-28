import { join } from 'node:path';
import * as ort from 'onnxruntime-node';
import { usableDevice } from '../../gpu/deviceChoice.ts';
import { ortHasCuda } from '../../gpu/onnxRuntimeCuda.ts';
import { preloadCuda } from '../../gpu/preloadCuda.ts';
import { BpeTokenizer } from './BpeTokenizer.ts';
import { QwenEmbeddings } from './QwenEmbeddings.ts';
import { QwenSessions, type DeviceSettings } from './QwenSessions.ts';
import { predictFrame, type Predictor } from './codePredictor.ts';
import { readModelConfig, readSpeakers, talkerCacheShape, type QwenModelConfig } from './modelConfig.ts';
import { SAMPLES_PER_FRAME } from './qwenModels.ts';
import { seededRandom, sampleToken, type Sampling } from './sampling.ts';
import { prefill, talkerStep, type TalkerOutput } from './talker.ts';
import { talkerPrefix, type Prefix } from './talkerPrefix.ts';
import { addInto } from './vectors.ts';
import { firstCodeScores } from './firstCodeScores.ts';

export type GenerateOptions = Readonly<{
  speaker: string; language?: string; instruct?: string; seed?: number; temperature?: number; topK?: number; repetitionPenalty?: number; maxFrames?: number;
  /** The code predictor's temperature (official `subtalker_temperature`); by default the same as `temperature`. */
  predictorTemperature?: number;
  /** The text trails one token per frame (the motor's way) instead of being read whole first (the official default). */
  streaming?: boolean;
}>;
/** Where and how the model runs; with `cuda`, the NVIDIA libraries of `modelsDir` are preloaded first. */
export type LoadSettings = DeviceSettings & Readonly<{ modelsDir: string }>;
type Parts = Readonly<{ config: QwenModelConfig; tokenizer: BpeTokenizer; embeddings: QwenEmbeddings; sessions: QwenSessions; speakers: Readonly<Record<string, number>> }>;
type Run = Readonly<{ prefix: Prefix; sampling: Sampling; predictor: Sampling; penalty: number; maxFrames: number }>;

type Generation = Readonly<{ talker: TalkerOutput; frames: number[][]; ended: boolean }>;

const FRAME_GROUPS = 16;

// The official sampling defaults (generation_config.json): temperature 0.9, top 50, repetition penalty 1.05; at most
// 12 frames per prompt token (the motor's limit; the role and closing tokens count, as they did).
const PROMPT_TOKENS = 8;
const DEFAULTS = { temperature: 0.9, topK: 50, repetitionPenalty: 1.05, seed: 1 };
// An option passed as undefined keeps its default.
const definedOf = (options: GenerateOptions) => Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)) as GenerateOptions;
function runOf(prefix: Prefix, requested: GenerateOptions): Run {
  const options = { ...DEFAULTS, ...definedOf(requested) };
  const sampling = { temperature: options.temperature, topK: options.topK, random: seededRandom(options.seed) };
  const predictor = { ...sampling, temperature: options.predictorTemperature ?? options.temperature };
  const maxFrames = options.maxFrames ?? Math.max(60, (prefix.textTokens + PROMPT_TOKENS) * 12);
  return { prefix, sampling, predictor, penalty: options.repetitionPenalty, maxFrames };
}

/** The local Qwen3-TTS: text in, 24 kHz mono samples out. */
export class Qwen3Tts {
  readonly #parts: Parts;

  private constructor(parts: Parts) {
    this.#parts = parts;
  }

  static async load(folder: string, requested: LoadSettings): Promise<Qwen3Tts> {
    const settings = { ...requested, device: usableDevice(requested.device, ortHasCuda, (message) => console.warn(`AVISO: ${message}`)) };
    if (settings.device === 'cuda') preloadCuda(settings.modelsDir);
    const config = readModelConfig(folder);
    const sessions = await QwenSessions.load(folder, settings);
    const parts = { config, sessions, speakers: readSpeakers(folder), tokenizer: new BpeTokenizer(join(folder, 'tokenizer')) };
    return new Qwen3Tts({ ...parts, embeddings: QwenEmbeddings.load(folder, config) });
  }

  availableSpeakers(): string[] {
    return Object.keys(this.#parts.speakers);
  }

  async generate(text: string, options: GenerateOptions): Promise<Float32Array> {
    const speaker = this.#speakerId(options.speaker);
    const language = (options.language ?? 'portuguese').toLowerCase();
    const prefix = talkerPrefix(this.#parts, { text, speaker, language, instruct: options.instruct, streaming: options.streaming });
    const frames = await this.#frames(runOf(prefix, options));
    if (!frames.length) return new Float32Array(0);
    return this.#vocode(frames);
  }

  #speakerId(name: string): number {
    const id = this.#parts.speakers[name.toLowerCase()];
    if (id === undefined) throw new Error(`voz "${name}" não existe; disponíveis: ${this.availableSpeakers().join(', ')}`);
    return id;
  }

  // Frame by frame: group 0 from the talker, groups 1–15 from the code predictor, until the end-of-speech code.
  async #frames(run: Run): Promise<number[][]> {
    const { config, sessions } = this.#parts;
    let state: Generation = { talker: await prefill(sessions.decode(), run.prefix.rows, talkerCacheShape(config)), frames: [], ended: false };
    for (let step = 0; step < run.maxFrames && !state.ended; step++) state = await this.#step(state, { run, step });
    return state.frames;
  }

  async #step(state: Generation, { run, step }: Readonly<{ run: Run; step: number }>): Promise<Generation> {
    const { config, sessions, embeddings } = this.#parts;
    const firstCode = this.#firstCode(state.talker.logits, { run, frames: state.frames, step });
    if (firstCode === config.talker.codec_eos_token_id) return { ...state, ended: true };
    const predictor: Predictor = { session: sessions.predictor(), embeddings, config };
    const hidden = state.talker.hidden.slice(state.talker.hidden.length - config.talker.hidden_size);
    const codes = await predictFrame(predictor, { hidden, firstCode }, run.predictor);
    const talker = await this.#next(state.talker, { codes, run, step });
    return { talker, frames: [...state.frames, codes], ended: false };
  }

  // Group 0, from the scores the official generate() samples from (see firstCodeScores).
  #firstCode(logits: Float32Array, { run, frames, step }: Readonly<{ run: Run; frames: number[][]; step: number }>): number {
    const used = frames.map(([code]) => code);
    return sampleToken(firstCodeScores(logits, { config: this.#parts.config, used, penalty: run.penalty, step }), run.sampling);
  }

  // The next talker input: the 16 code embeddings plus the next text token (or tts_pad once the text is over).
  #next(talker: TalkerOutput, { codes, run, step }: Readonly<{ codes: number[]; run: Run; step: number }>): Promise<TalkerOutput> {
    const { embeddings, sessions } = this.#parts;
    const embedding = new Float32Array(embeddings.codec(codes[0]));
    codes.slice(1).forEach((code, group) => addInto(embedding, embeddings.predictorCode(group, code)));
    addInto(embedding, run.prefix.trailing[step] ?? run.prefix.pad);
    return talkerStep(sessions.decode(), { embedding, position: run.prefix.rows.length + step, cache: talker.cache });
  }

  async #vocode(frames: readonly number[][]): Promise<Float32Array> {
    const count = frames.length;
    const flat = new BigInt64Array(FRAME_GROUPS * count);
    frames.forEach((codes, frame) => codes.forEach((code, group) => (flat[group * count + frame] = BigInt(code))));
    const audio = await this.#parts.sessions.vocode(new ort.Tensor('int64', flat, [1, FRAME_GROUPS, count]));
    if (audio.length !== count * SAMPLES_PER_FRAME) console.warn(`aviso: vocoder devolveu ${audio.length} amostras (esperado ${count * SAMPLES_PER_FRAME})`);
    return audio;
  }
}
