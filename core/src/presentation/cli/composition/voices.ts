// Part of the composition point (see composition.ts): one voice adapter per `voice.provider`.
import { homedir } from 'node:os';
import type { VoiceProvider } from '../../../application/ports/VoiceProvider.ts';
import type { Project, VoiceProviderName } from '../../../domain/project/Project.ts';
import { apiKeyOf, type ExternalService } from '../../../infrastructure/voice/external/apiKey.ts';
import { ElevenLabsVoice } from '../../../infrastructure/voice/external/ElevenLabsVoice.ts';
import { externalSettings } from '../../../infrastructure/voice/external/externalSettings.ts';
import { GeminiVoice } from '../../../infrastructure/voice/external/GeminiVoice.ts';
import { FishVoice } from '../../../infrastructure/voice/external/FishVoice.ts';
import type { ServiceDependencies } from '../../../infrastructure/voice/external/serviceRequest.ts';
import { realWait } from '../../../infrastructure/http/serviceRequest.ts';
import { LazyVoice } from '../../../infrastructure/voice/LazyVoice.ts';
import { OwnRecordingFirst } from '../../../infrastructure/voice/OwnRecordingFirst.ts';
import { RecordingVoice } from '../../../infrastructure/voice/RecordingVoice.ts';
import type { Listener } from '../../../infrastructure/alignment/WhisperAligner.ts';
import { installConfig } from './install.ts';

const warn = (message: string) => console.log(`AVISO: ${message}`);

// QwenVoice loads onnxruntime-node (and the model): it is imported only when a line is generated, so check, build,
// render and sheet start fast and never touch the GPU. With a listener (Whisper), a take with missing words is redone.
async function qwenVoice(project: Project, listener: Listener | undefined): Promise<VoiceProvider> {
  const { QwenVoice } = await import('../../../infrastructure/voice/QwenVoice.ts');
  const { RetakeOnMissingWords } = await import('../../../infrastructure/voice/RetakeOnMissingWords.ts');
  const voice = new QwenVoice(installConfig(), project.voice().model);
  return listener ? new RetakeOnMissingWords(voice, listener, warn) : voice;
}

/** The local pt-BR voice (Kokoro, CPU), downloaded on its first line (~330 MB); imported only when a line is made. */
export async function kokoroVoice(): Promise<VoiceProvider> {
  const { KokoroVoice } = await import('../../../infrastructure/voice/kokoro/KokoroVoice.ts');
  const { KokoroTts } = await import('../../../infrastructure/voice/kokoro/KokoroTts.ts');
  const { ensureKokoro } = await import('../../../infrastructure/voice/kokoro/kokoroModel.ts');
  const { modelsDir, threads } = installConfig();
  return new KokoroVoice(async () => KokoroTts.load(await ensureKokoro(modelsDir), threads));
}

/** A paid voice's key (the Studio's own key store; absent: the environment or ~/.config/gizzycera); throws a readable error without one. */
export type VoiceKeys = (service: ExternalService) => string;

const cliVoiceKeys: VoiceKeys = (name) => apiKeyOf(name, { env: process.env, home: homedir() });

// The key is read only when a line is generated (check and build need none) and never printed.
function service(name: ExternalService, keys: VoiceKeys): ServiceDependencies {
  return { fetch, key: () => keys(name), wait: realWait };
}

type Source = Readonly<{ folder: string; project: Project; keys: VoiceKeys; listener?: Listener }>;
/** `keys`: where the paid voices' keys come from (the CLI's by default). */
export type VoiceExtras = Readonly<{ keys?: VoiceKeys; listener?: Listener }>;

const PROVIDERS: Readonly<Record<VoiceProviderName, (source: Source) => VoiceProvider>> = {
  qwen: ({ project, listener }) => new LazyVoice(() => qwenVoice(project, listener)),
  kokoro: () => new LazyVoice(kokoroVoice),
  recording: ({ folder }) => new RecordingVoice(folder),
  elevenlabs: ({ keys }) => new ElevenLabsVoice(service('elevenlabs', keys), externalSettings(process.env)),
  fish: ({ keys }) => new FishVoice(service('fish', keys), externalSettings(process.env)),
  gemini: ({ keys }) => new GeminiVoice(service('gemini', keys), externalSettings(process.env)),
};

/**
 * The project voice; a line the person recorded (`recordings/<id>.wav`) comes from that take, whatever the voice.
 * `listener`: the Whisper that checks each local take for missing words (absent: no check).
 */
export function voiceOf(folder: string, project: Project, { keys = cliVoiceKeys, listener }: VoiceExtras = {}): VoiceProvider {
  const provider = project.voice().provider;
  const voice = PROVIDERS[provider]({ folder, project, keys, listener });
  return provider === 'recording' ? voice : new OwnRecordingFirst(voice, folder);
}
