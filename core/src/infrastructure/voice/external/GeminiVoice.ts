import { z } from 'zod';
import type { VoiceRequest, VoiceProvider } from '../../../application/ports/VoiceProvider.ts';
import type { CostEstimate } from '../../../domain/ai/CostEstimate.ts';
import { geminiVoiceCost } from '../../../domain/ai/geminiVoicePrice.ts';
import type { Audio } from '../../../domain/speech/Audio.ts';
import { withoutNoiseTail } from '../../../domain/speech/NoiseTail.ts';
import type { Language } from '../../../domain/values/Language.ts';
import { sendWithRetries, ServiceHttpError } from '../../http/serviceRequest.ts';
import { GEMINI_VOICES, isGeminiVoice } from './geminiVoices.ts';
import type { ExternalSettings } from './externalSettings.ts';
import { pcm16, SERVICE_RATE, type ServiceDependencies } from './serviceRequest.ts';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';

// The audio comes as an inline part; a blocked line has no audio part, only a finishReason.
const PART = z.object({ inlineData: z.object({ mimeType: z.string(), data: z.string() }).optional() });
const ANSWER = z.object({
  candidates: z.array(z.object({ finishReason: z.string().optional(), content: z.object({ parts: z.array(PART).optional() }).optional() })).optional(),
});

const LANGUAGE_CODES: Readonly<Record<ReturnType<Language['code']>, string>> = { 'pt-BR': 'pt-BR', en: 'en-US' };

const languageCodeOf = (language: Language): string => LANGUAGE_CODES[language.code()];

function body(request: VoiceRequest) {
  const style = request.style ? { speech_metadata: { style: request.style } } : {};
  const speechConfig = { languageCode: languageCodeOf(request.language), voiceConfig: { prebuiltVoiceConfig: { voiceName: request.voice } } };
  return {
    contents: [{ role: 'user', parts: [{ text: request.text, ...style }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig },
  };
}

const rateOf = (mimeType: string): number => Number(/rate=(\d+)/.exec(mimeType)?.[1] ?? SERVICE_RATE);

type Candidate = NonNullable<z.infer<typeof ANSWER>['candidates']>[number];

const inlineOf = (candidate: Candidate | undefined) => candidate?.content?.parts?.find((part) => part.inlineData)?.inlineData;
const reasonOf = (candidate: Candidate | undefined): string => candidate?.finishReason ?? 'ausente';

function audioOf(json: unknown): Audio {
  const candidate = ANSWER.parse(json).candidates?.[0];
  const inline = inlineOf(candidate);
  if (inline?.data) return withoutNoiseTail(pcm16(Buffer.from(inline.data, 'base64'), rateOf(inline.mimeType)));
  throw new Error(`gemini: a resposta não trouxe áudio (finishReason ${reasonOf(candidate)})`);
}

// An error answer may echo the key: blank it before the message is built (the message holds the first 300 characters).
function withoutKey(error: unknown, apiKey: string): unknown {
  if (!(error instanceof ServiceHttpError)) return error;
  return new ServiceHttpError('gemini', error.status, apiKey ? error.body.replaceAll(apiKey, '***') : error.body);
}

/** Google Gemini speech (paid): the cast `voice.id` is one of the prebuilt voice names; the key goes in a header. */
export class GeminiVoice implements VoiceProvider {
  readonly #dependencies: ServiceDependencies;
  readonly #settings: ExternalSettings;

  constructor(dependencies: ServiceDependencies, settings: ExternalSettings) {
    this.#dependencies = dependencies;
    this.#settings = settings;
  }

  async generate(request: VoiceRequest): Promise<Audio> {
    if (!isGeminiVoice(request.voice)) {
      throw new Error(`a voz "${request.voice}" não é uma voz do Gemini; escolha uma de: ${GEMINI_VOICES.join(', ')}`);
    }
    const { fetch, key, wait } = this.#dependencies;
    const apiKey = key(); // read once, before sending: a missing key is not a network failure to retry
    const url = `${API}/${encodeURIComponent(this.#settings.geminiModel)}:generateContent`;
    const headers = { 'x-goog-api-key': apiKey, 'content-type': 'application/json' };
    const send = () => fetch(url, { method: 'POST', headers, body: JSON.stringify(body(request)) });
    const response = await sendWithRetries('gemini', send, wait).catch((error: unknown) => {
      throw withoutKey(error, apiKey);
    });
    return audioOf(await response.json());
  }

  // The model changes the audio: changing it generates the lines again.
  async fingerprint(): Promise<string> {
    return JSON.stringify([this.#settings.geminiModel]);
  }

  // What the service bills: the style and the text as prompt, the text as the speech.
  estimate(request: VoiceRequest): CostEstimate {
    const prompt = [request.style, request.text].filter(Boolean).join(' ');
    return geminiVoiceCost(this.#settings.geminiModel, { prompt, spoken: request.text });
  }
}
