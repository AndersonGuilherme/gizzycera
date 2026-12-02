// Part of the composition point (see composition.ts): the Studio's voice worker keeps one workshop for its whole life,
// so the local voice (one per model size) and Whisper load once and serve every line made and every sample said.
import type { VoiceProvider } from '../../../application/ports/VoiceProvider.ts';
import type { Project } from '../../../domain/project/Project.ts';
import type { Listener } from '../../../infrastructure/alignment/WhisperAligner.ts';
import { whisperDownloaded } from '../../../infrastructure/alignment/whisperDownload.ts';
import { WhisperListener } from '../../../infrastructure/alignment/WhisperListener.ts';
import { LazyVoice } from '../../../infrastructure/voice/LazyVoice.ts';
import { LocalStandInVoice } from '../../../infrastructure/voice/LocalStandInVoice.ts';
import type { QwenModel } from '../../../infrastructure/voice/qwen/qwenModels.ts';
import { generateVoicesWith, type StudioVoices } from '../composition.ts';
import { voiceSampler, voiceSamplerWith, type SampleVoice } from './casting.ts';
import { installConfig } from './install.ts';

/**
 * `qwen`, `listener`, `configured` and `whisperReady`: other makers (tests); by default the real local voice and
 * Whisper, each loaded on first use, the model size of gizzycera.config.json and whether Whisper is downloaded.
 */
export type WorkshopParts = Readonly<{ qwen?: (model: QwenModel) => VoiceProvider; listener?: Listener; configured?: () => QwenModel; whisperReady?: () => boolean }>;

type Install = Parameters<typeof import('../../../infrastructure/voice/QwenVoice.ts').loadQwen>[0];

const warn = (message: string) => console.warn(`AVISO: ${message}`);

// The Studio never downloads a model while making voices: only a model already downloaded (Settings) is opened. With
// a listener (Whisper), a take with missing words is made again.
async function qwenVoice(model: QwenModel, install: Install, listener: Listener | undefined): Promise<VoiceProvider> {
  const { QwenVoice, loadDownloadedQwen } = await import('../../../infrastructure/voice/QwenVoice.ts');
  const { RetakeOnMissingWords } = await import('../../../infrastructure/voice/RetakeOnMissingWords.ts');
  const voice = new QwenVoice(install, model, loadDownloadedQwen);
  return listener ? new RetakeOnMissingWords(voice, listener, warn) : voice;
}

/**
 * The local voice of one model size, loaded on its first line; a load that fails (a model not downloaded yet) is
 * tried again on the next line: LazyVoice keeps only a load that worked.
 */
export const localQwen = (model: QwenModel, install: Install = installConfig(), listener?: Listener): VoiceProvider =>
  new LazyVoice(() => qwenVoice(model, install, listener));
const configuredModel = (): QwenModel => installConfig().model;
// Whisper is never downloaded while making voices either: without it the words are aligned by the voice's envelope,
// with the same warning as when Whisper cannot load (offline).
const notDownloaded: Listener = { listen: async () => { throw new Error('o Whisper não foi baixado: baixe-o em Configurações'); } };

// Whisper when it is downloaded (checked on each line); before that, a listener that fails (the envelope aligns).
const readyListener = (listener: Listener, whisperReady: () => boolean): Listener =>
  ({ listen: (audio, language) => (whisperReady() ? listener : notDownloaded).listen(audio, language) });

// One voice per real size: no model named is the size gizzycera.config.json names (read once per process, like the CLI).
function voicePerSize(make: (model: QwenModel) => VoiceProvider, configured: () => QwenModel) {
  const local = new Map<QwenModel, VoiceProvider>();
  return (named: QwenModel | undefined): VoiceProvider => {
    const model = named ?? configured();
    const voice = local.get(model) ?? make(model);
    local.set(model, voice);
    return voice;
  };
}

/** `localStandIn`: a paid project voice speaks through the free local voice (the Studio has no key for it, or no AI for voices). */
export type StandIn = Readonly<{ localStandIn?: boolean }>;
const LOCAL_PROVIDERS: readonly string[] = ['qwen', 'kokoro', 'recording'];
const standsIn = (provider: string, { localStandIn }: StandIn): boolean => localStandIn === true && !LOCAL_PROVIDERS.includes(provider);

/** Lines (`lines`, as generateVoicesWith) and samples (`sampler`, as voiceSampler) sharing the loaded models. */
export function voiceWorkshop({ qwen, listener = new WhisperListener(), configured = configuredModel, whisperReady = whisperDownloaded }: WorkshopParts = {}) {
  const ready = readyListener(listener, whisperReady);
  const localVoice = voicePerSize(qwen ?? ((model) => localQwen(model, installConfig(), ready)), configured);
  return {
    lines(folder: string, project: Project, options: Omit<StudioVoices, 'listener'> & StandIn) {
      const { provider, model } = project.voice();
      const standIn = standsIn(provider, options) ? new LocalStandInVoice(localVoice(undefined)) : undefined;
      const voice = options.voice ?? standIn ?? (provider === 'qwen' ? localVoice(model) : undefined);
      return generateVoicesWith(folder, project, { ...options, voice, listener: ready });
    },
    sampler(voice: SampleVoice, options: StandIn = {}) {
      if (standsIn(voice.provider, options)) return voiceSamplerWith(new LocalStandInVoice(localVoice(undefined)));
      return voice.provider === 'qwen' ? voiceSamplerWith(localVoice(voice.model)) : voiceSampler(voice);
    },
  };
}
