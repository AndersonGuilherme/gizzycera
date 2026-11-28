import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as ort from 'onnxruntime-node';

// Kokoro's style vectors: one per input length (0–509 tokens), 256 numbers each.
const STYLE_SIZE = 256;
/** The most phoneme tokens Kokoro reads at once (its 512 positions minus the two pads). */
export const KOKORO_MOST_TOKENS = 510;

type Vocabulary = Readonly<Record<string, number>>;

/** The ONNX graph of Kokoro, its phoneme vocabulary and the style vectors of each voice (read once). */
export class KokoroTts {
  readonly #session: ort.InferenceSession;
  readonly #vocabulary: Vocabulary;
  readonly #folder: string;
  readonly #styles = new Map<string, Float32Array>();

  private constructor(session: ort.InferenceSession, vocabulary: Vocabulary, folder: string) {
    this.#session = session;
    this.#vocabulary = vocabulary;
    this.#folder = folder;
  }

  static async load(folder: string, threads: number): Promise<KokoroTts> {
    const options: ort.InferenceSession.SessionOptions = { executionProviders: ['cpu'], intraOpNumThreads: threads, graphOptimizationLevel: 'all', logSeverityLevel: 3 };
    const session = await ort.InferenceSession.create(join(folder, 'onnx', 'model.onnx'), options);
    const tokenizer = JSON.parse(readFileSync(join(folder, 'tokenizer.json'), 'utf8')) as { model: { vocab: Vocabulary } };
    return new KokoroTts(session, tokenizer.model.vocab, folder);
  }

  /** The token ids of a phoneme string; symbols outside the vocabulary are left out (as Kokoro's tokenizer does). */
  tokens(phonemes: string): number[] {
    return [...phonemes].flatMap((symbol) => (Object.hasOwn(this.#vocabulary, symbol) ? [this.#vocabulary[symbol]] : []));
  }

  /** At most KOKORO_MOST_TOKENS tokens in one voice: 24 kHz samples. */
  async speak(tokens: readonly number[], voice: string, speed: number): Promise<Float32Array> {
    const ids = BigInt64Array.from([0, ...tokens, 0].map(BigInt));
    const style = this.#style(voice, tokens.length);
    const outputs = await this.#session.run({
      input_ids: new ort.Tensor('int64', ids, [1, ids.length]),
      style: new ort.Tensor('float32', style, [1, STYLE_SIZE]),
      speed: new ort.Tensor('float32', Float32Array.from([speed]), [1]),
    });
    return outputs.waveform.data as Float32Array;
  }

  #style(voice: string, length: number): Float32Array {
    const styles = this.#styles.get(voice) ?? this.#read(voice);
    const row = Math.min(length, KOKORO_MOST_TOKENS - 1);
    return styles.slice(row * STYLE_SIZE, (row + 1) * STYLE_SIZE);
  }

  #read(voice: string): Float32Array {
    const bytes = readFileSync(join(this.#folder, 'voices', `${voice}.bin`));
    const styles = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    this.#styles.set(voice, styles);
    return styles;
  }
}
