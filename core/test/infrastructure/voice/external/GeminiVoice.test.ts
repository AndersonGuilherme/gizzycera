import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { VoiceRequest } from '../../../../src/application/ports/VoiceProvider.ts';
import { geminiVoiceCost } from '../../../../src/domain/ai/geminiVoicePrice.ts';
import { Language } from '../../../../src/domain/values/Language.ts';
import { GeminiVoice } from '../../../../src/infrastructure/voice/external/GeminiVoice.ts';
import { externalSettings } from '../../../../src/infrastructure/voice/external/externalSettings.ts';

const KEY = 'sk-secreta-123';
const request: VoiceRequest = { lineId: '1', text: 'Oi. Tudo bem, Ana?', voice: 'Puck', language: Language.PORTUGUESE };
type Call = { url: string; init: RequestInit };

// PCM 16-bit little endian: 0, half, -half, full.
const PCM = Buffer.from(Int16Array.from([0, 16384, -16384, 32767]).buffer);

function fakeFetch(responses: Array<Response | Error>) {
  const calls: Call[] = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const next = responses.shift() ?? audioAnswer(PCM, 24000);
    if (next instanceof Error) throw next;
    return next;
  };
  return { calls, fetch: fetch as typeof globalThis.fetch };
}

function waits() {
  const delays: number[] = [];
  return { delays, wait: async (milliseconds: number) => void delays.push(milliseconds) };
}

const audioAnswer = (pcm: Buffer, rate: number) => Response.json({
  candidates: [{ content: { parts: [{ inlineData: { mimeType: `audio/L16;codec=pcm;rate=${rate}`, data: pcm.toString('base64') } }] } }],
});

const settings = externalSettings({});
const bodyOf = (call: Call | undefined) => JSON.parse(String(call?.init.body));

test('Gemini: one generateContent call with the key in a header, the voice and the style, PCM at the stated rate', async () => {
  const { calls, fetch } = fakeFetch([audioAnswer(PCM, 24000)]);
  const voice = new GeminiVoice({ fetch, key: () => KEY, wait: waits().wait }, settings);
  const audio = await voice.generate({ ...request, voice: 'Puck', style: 'Com alegria.' });
  assert.equal(calls[0]?.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent');
  assert.equal((calls[0]?.init.headers as Record<string, string>)['x-goog-api-key'], KEY);
  assert.ok(!calls[0]?.url.includes(KEY));
  assert.deepEqual(bodyOf(calls[0]), {
    contents: [{ role: 'user', parts: [{ text: 'Oi. Tudo bem, Ana?', speech_metadata: { style: 'Com alegria.' } }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { languageCode: 'pt-BR', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } } },
  });
  assert.equal(audio.rate(), 24000);
  assert.deepEqual([...audio.samples()], [0, 0.5, -0.5, 32767 / 32768]);
});

test('Gemini: without a style there is no speech_metadata; English asks for en-US; another rate is kept', async () => {
  const { calls, fetch } = fakeFetch([audioAnswer(PCM, 16000)]);
  const voice = new GeminiVoice({ fetch, key: () => KEY, wait: waits().wait }, settings);
  const audio = await voice.generate({ ...request, language: Language.ENGLISH });
  const body = bodyOf(calls[0]);
  assert.deepEqual(body.contents[0].parts[0], { text: 'Oi. Tudo bem, Ana?' });
  assert.equal(body.generationConfig.speechConfig.languageCode, 'en-US');
  assert.equal(audio.rate(), 16000);
});

test('Gemini: a voice that is not a Gemini voice fails before the key is read or any call', async () => {
  const { calls, fetch } = fakeFetch([]);
  const voice = new GeminiVoice({ fetch, key: () => assert.fail('key read'), wait: waits().wait }, settings);
  await assert.rejects(voice.generate({ ...request, voice: 'vivian' }), /"vivian" não é uma voz do Gemini; escolha uma de: .*Puck/);
  assert.equal(calls.length, 0);
});

test('Gemini: an answer without audio is a readable error with its finishReason', async () => {
  const { fetch } = fakeFetch([Response.json({ candidates: [{ finishReason: 'OTHER', content: { parts: [{ text: 'hm' }] } }] })]);
  const voice = new GeminiVoice({ fetch, key: () => KEY, wait: waits().wait }, settings);
  await assert.rejects(voice.generate({ ...request, voice: 'Leda' }), /não trouxe áudio \(finishReason OTHER\)/);
});

test('Gemini: 429 is retried; a 403 fails at once and its message never holds the key', async () => {
  const retried = waits();
  const first = fakeFetch([new Response('slow down', { status: 429 }), audioAnswer(PCM, 24000)]);
  const audio = await new GeminiVoice({ fetch: first.fetch, key: () => KEY, wait: retried.wait }, settings).generate(request);
  assert.equal(audio.rate(), 24000);
  assert.deepEqual(retried.delays, [2000]);
  const denied = fakeFetch([Response.json({ error: { message: 'API key not valid' } }, { status: 403 })]);
  const voice = new GeminiVoice({ fetch: denied.fetch, key: () => KEY, wait: waits().wait }, settings);
  await assert.rejects(voice.generate(request), (error: Error) => !error.message.includes(KEY) && /403/.test(error.message));
  assert.equal(denied.calls.length, 1);
});

test('Gemini: the estimate bills the style and the text as prompt, the text as speech; the fingerprint is the model', async () => {
  const voice = new GeminiVoice({ fetch: fakeFetch([]).fetch, key: () => KEY, wait: waits().wait }, settings);
  const styled = { ...request, voice: 'Puck', style: 'Com alegria.' };
  assert.deepEqual(voice.estimate(styled), geminiVoiceCost('gemini-3.8-flash-tts', { prompt: 'Com alegria. Oi. Tudo bem, Ana?', spoken: 'Oi. Tudo bem, Ana?' }));
  assert.equal(await voice.fingerprint(), '["gemini-3.8-flash-tts"]');
});

test('Gemini: a 403 body that echoes the key has it blanked in the message and in the error body', async () => {
  const echoed = fakeFetch([new Response(`API key ${KEY} is not valid`, { status: 403 })]);
  const voice = new GeminiVoice({ fetch: echoed.fetch, key: () => KEY, wait: waits().wait }, settings);
  await assert.rejects(voice.generate(request), (error: Error & { body?: string }) => {
    return !error.message.includes(KEY) && error.message.includes('API key *** is not valid') && !String(error.body).includes(KEY);
  });
});

test('Gemini: an empty key does not mangle an error body (replacing "" would put *** between every character)', async () => {
  const denied = fakeFetch([new Response('API key not valid', { status: 403 })]);
  const voice = new GeminiVoice({ fetch: denied.fetch, key: () => '', wait: waits().wait }, settings);
  await assert.rejects(voice.generate(request), (error: Error & { body?: string }) => error.body === 'API key not valid');
});

test('Gemini: an audio part with an empty base64 string is the readable "no audio" error', async () => {
  const empty = Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ inlineData: { mimeType: 'audio/L16;rate=24000', data: '' } }] } }] });
  const voice = new GeminiVoice({ fetch: fakeFetch([empty]).fetch, key: () => KEY, wait: waits().wait }, settings);
  await assert.rejects(voice.generate(request), /não trouxe áudio \(finishReason STOP\)/);
});

test('Gemini: the noise burst at the end of the reply is cut from the audio', async () => {
  const rate = 24000;
  const tone = (n: number, level: number) => Array.from({ length: n }, (_, i) => Math.round(level * Math.sin(i / 5) * (0.6 + 0.4 * Math.sin(i / 900))));
  const burst = Array.from({ length: 3840 }, (_, i) => (i % 2 ? 22000 : -22000));
  const pcm = Buffer.from(Int16Array.from([...tone(24000, 9000), ...new Array(2880).fill(0), ...burst]).buffer);
  const { fetch } = fakeFetch([audioAnswer(pcm, rate)]);
  const audio = await new GeminiVoice({ fetch, key: () => KEY, wait: waits().wait }, settings).generate(request);
  assert.ok(audio.samples().length < 24000 + 1200);
  assert.ok(audio.samples().length >= 24000);
});
