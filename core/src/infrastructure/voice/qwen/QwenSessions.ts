import { join } from 'node:path';
import * as ort from 'onnxruntime-node';
import type { VoiceDevice } from '../../gpu/gpuDevice.ts';

/** Where the voice runs (gizzycera.config.json): `threads` 0 lets ONNX Runtime choose. */
export type DeviceSettings = Readonly<{ device: VoiceDevice; threads: number }>;

const PROVIDERS: Readonly<Record<VoiceDevice, ort.InferenceSession.ExecutionProviderConfig[]>> = {
  cpu: ['cpu'],
  cuda: [{ name: 'cuda', deviceId: 0 }, 'cpu'],
  // Device 0: Windows' default adapter (the card driving the main screen).
  dml: [{ name: 'dml', deviceId: 0 }, 'cpu'],
};

/** DirectML refuses the memory pattern and parallel execution (ONNX Runtime's DirectML page); the others keep it. */
export function sessionOptions({ device, threads }: DeviceSettings): ort.InferenceSession.SessionOptions {
  return {
    graphOptimizationLevel: 'all', executionMode: 'sequential', logSeverityLevel: 3, enableMemPattern: device !== 'dml',
    intraOpNumThreads: threads, interOpNumThreads: 1, executionProviders: PROVIDERS[device],
  };
}

async function outputOf(session: ort.InferenceSession, codes: ort.Tensor): Promise<Float32Array> {
  const outputs = await session.run({ [session.inputNames[0]]: codes });
  return outputs[session.outputNames[0]].data as Float32Array;
}

type Sessions = Readonly<{ decode: ort.InferenceSession; predictor: ort.InferenceSession; vocoder: ort.InferenceSession }>;

/**
 * The three ONNX graphs: talker decode (also used for the prefill, one position at a time, so the talker weights are
 * loaded once), code predictor and vocoder. The vocoder tries the GPU; on a failure there (the Pad node of the export
 * fails with some shapes on CUDA; DirectML may refuse an operator) it is opened again on the CPU and stays there.
 */
export class QwenSessions {
  readonly #sessions: Sessions;
  readonly #vocoderOnCpu: (() => Promise<ort.InferenceSession>) | undefined;
  #cpuVocoder: ort.InferenceSession | undefined;

  private constructor(sessions: Sessions, vocoderOnCpu: (() => Promise<ort.InferenceSession>) | undefined) {
    this.#sessions = sessions;
    this.#vocoderOnCpu = vocoderOnCpu;
  }

  static async load(folder: string, settings: DeviceSettings): Promise<QwenSessions> {
    const options = sessionOptions(settings);
    const open = (file: string, extra: ort.InferenceSession.SessionOptions = {}) => ort.InferenceSession.create(join(folder, file), { ...options, ...extra });
    // Severity 4 on the vocoder: an expected GPU failure (it goes to the CPU) does not clutter the terminal.
    const [decode, predictor, vocoder] = await Promise.all([open('talker_decode.onnx'), open('code_predictor.onnx'), open('vocoder.onnx', { logSeverityLevel: 4 })]);
    const onCpu = settings.device === 'cpu' ? undefined : () => open('vocoder.onnx', { executionProviders: ['cpu'], enableMemPattern: true });
    return new QwenSessions({ decode, predictor, vocoder }, onCpu);
  }

  decode(): ort.InferenceSession {
    return this.#sessions.decode;
  }

  predictor(): ort.InferenceSession {
    return this.#sessions.predictor;
  }

  /** 16 codes per frame ([1, 16, frames]) → 24 kHz samples. */
  async vocode(codes: ort.Tensor): Promise<Float32Array> {
    if (this.#cpuVocoder) return outputOf(this.#cpuVocoder, codes);
    try {
      return await outputOf(this.#sessions.vocoder, codes);
    } catch (error) {
      return this.#onCpu(error, codes);
    }
  }

  async #onCpu(error: unknown, codes: ort.Tensor): Promise<Float32Array> {
    if (!this.#vocoderOnCpu) throw error;
    this.#cpuVocoder = await this.#vocoderOnCpu();
    return outputOf(this.#cpuVocoder, codes);
  }
}
