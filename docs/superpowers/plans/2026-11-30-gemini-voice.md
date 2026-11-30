# Gemini voice provider Implementation Plan (direction-and-pace, last plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** People with a Gemini key can pick Gemini (`gemini-3.8-flash-tts`) as the project voice, with one Gemini prebuilt voice per character. They see the cost and confirm it before anything is generated, the key is never shown, and the pace correction and audience pauses apply as they do for every generated voice. Without a key, the option shows but is disabled, with a hint.

**Architecture:** A new `GeminiVoice` adapter sits beside `ElevenLabsVoice` and `FishVoice`. It makes one `generateContent` call per line, using the shared retry helper and the existing PCM decoder at the rate the answer states. The line's delivery style is built the way Qwen's is (`deliveryStyle`) and goes in `speech_metadata.style`. Cost is token-based (prompt tokens plus audio tokens), so it lives in its own small domain module. The Studio passes `gemini` through the paid-voice paths that already exist (key read in main, confirm dialog, `voiceKeys`). The cast editor gets a picker over the static voice table and a disabled option when no key is saved.

**Tech Stack:** TypeScript (Node 22 type stripping), node:test, zod 4, Electron + React (Studio).

**Spec:** `docs/superpowers/specs/2026-11-29-direction-and-pace-design.md`, sections "Added 2026-11-29: Gemini voice provider (user)", "Order update (user, 2026-11-29)" and "Run to the end (user, 2026-11-30)".

**Concurrency:** the TV cuts plan (`2026-11-30-tv-cuts.md`) runs on `main` at the same time. Do **not** touch shots, camera, timeline, `VideoProps`, `ScenarioView`, check rules, the AI script schema and guides, the Studio script editor or the video screen, or `projectSchema.ts`/`Project.ts` (the provider enum already flows from `ProjectVoice.ts`). Commit only your own paths: `git add <new files>` then `git commit -- <paths>`, never a bare `git commit` or `git add -A`. Pull/rebase is not needed (same working tree), but run `git status` before each commit and make sure only this task's files are listed in the command.

## Global Constraints
- English code; files ≤150 lines, functions ≤20 lines, max-depth 1, no `else` (ESLint calisthenics); layered (domain → application → infrastructure/presentation). `npm run lint` and `npm run typecheck` must be clean in `core/` and `studio/`.
- Model id `gemini-3.8-flash-tts` (default; `GIZZY_GEMINI_VOICE_MODEL` overrides it). Endpoint `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`, key in the `x-goog-api-key` header, never in the URL.
- Request body, one speaker per line: `{ contents: [{ role: 'user', parts: [{ text, speech_metadata: { style } }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { languageCode, voiceConfig: { prebuiltVoiceConfig: { voiceName } } } } }`. `speech_metadata` is omitted when there is no style.
- Answer: `candidates[0].content.parts[].inlineData` = base64 raw PCM 16-bit mono, with the rate in `mimeType` (`rate=24000`).
- The key is never logged, printed, put in an error message, or sent to the renderer. Main reads it only to pass it to core, or to answer a yes/no "has a key".
- Cost is shown and confirmed before generating (Studio: the same dialogs as ElevenLabs and Fish). Cancelling stops the run between lines (as today).
- Every generated voice gets the pace correction and the audience pauses. That already happens in `GenerateVoices.processed()` and must not be bypassed. Recordings are never sped up (`OwnRecordingFirst` wrap stays).
- Projects whose provider is not `gemini` must keep byte-identical voice hashes.
- UI text goes through i18n (`studio/src/shared/i18n/media.{pt-BR,en}.json`) in pt-BR and en. Core messages stay in pt-BR, as the other adapters' messages are.
- Tests never touch the network: a fake `fetch`, as in `core/test/infrastructure/voice/external/externalVoices.test.ts`.
- Gemini is a paid voice. Apart from the single 2-line smoke in Task 6, do not generate with it. The full Fofo episode is voiced with it once, at the very end, outside this plan.

## Review Focus
1. **The character's voice id is still a Qwen id** (`vivian`) after the project switches to Gemini. Expected: no network call, and a readable pt-BR error naming the character's voice and listing the Gemini voices. Task 2's test pins it.
2. **The answer is HTTP 200 but has no audio part** (safety block, `finishReason: "OTHER"`, text-only answer). Expected: a readable error that includes `finishReason`, never a crash on `undefined` or an empty WAV. Task 2's test pins it.
3. **An error status from Google** (400 bad voice, 403 bad key, 429). Expected: 429/5xx are retried by `sendWithRetries`, and the final error message never contains the key. Task 2's test pins it (it asserts the key is absent from `error.message`).
4. **A project that is not on Gemini.** Expected: hashes are unchanged for qwen/kokoro/elevenlabs/fish/recording, and a Gemini project uses the paced delivery style unless `voice.emotion` is `false`. Task 3's test pins it.
5. **No Gemini key in the Studio, but the project already uses Gemini** (key removed later). Expected: the option shows as selected and disabled, with the hint. "Gerar vozes" fails with the existing `voices.noKey` message and nothing is billed. Task 4's and Task 5's tests pin it.

---

### Task 1: Gemini voices, model setting and token price

**Files:**
- Create: `core/src/infrastructure/voice/external/geminiVoices.ts`
- Create: `core/src/domain/ai/geminiVoicePrice.ts`
- Modify: `core/src/domain/ai/voicePrices.ts:22,47,54` (the table, `priceOf` and `voiceCostEstimate` take `CharacterPricedVoice`)
- Modify: `core/src/infrastructure/voice/external/externalSettings.ts:3,28-35` (`geminiModel`)
- Test: `core/test/domain/ai/geminiVoicePrice.test.ts`; `core/test/infrastructure/voice/external/externalVoices.test.ts:48` (settings `deepEqual` gains `geminiModel`)

**Interfaces:**
- Produces:
  - `GEMINI_VOICES: readonly string[]` (canonical capitalised names) and `isGeminiVoice(name: string): boolean`.
  - `GEMINI_AUDIO_TOKENS_PER_SECOND = 25` and `ESTIMATED_CHARACTERS_PER_SECOND = 12`.
  - `type GeminiBilled = Readonly<{ prompt: string; spoken: string }>`.
  - `geminiVoiceTokens(billed: GeminiBilled): Readonly<{ input: number; output: number }>`.
  - `geminiVoiceCost(model: string, billed: GeminiBilled): CostEstimate`.
  - `ExternalSettings.geminiModel: string`.
  - `type CharacterPricedVoice = Exclude<VoiceProviderName, 'gemini'>` in `voicePrices.ts`: these voices are priced by their text, and Gemini is priced by tokens in `geminiVoicePrice.ts`. Task 3 adds `gemini` to `VOICE_PROVIDERS`, and the type compiles both before and after that.

Voice table: the 30 prebuilt voices on the Gemini speech-generation docs: Zephyr, Puck, Charon, Kore, Fenrir, Leda, Orus, Aoede, Callirrhoe, Autonoe, Enceladus, Iapetus, Umbriel, Algieba, Despina, Erinome, Algenib, Rasalgethi, Laomedeia, Achernar, Alnilam, Schedar, Gacrux, Pulcherrima, Achird, Zubenelgenubi, Vindemiatrix, Sadachbia, Sadaltager, Sulafat. Before writing the table, open `https://ai.google.dev/gemini-api/docs/speech-generation` (Voice options) and match it to that list, adding or removing names as it shows. Put a `// checked on <date>` comment above the table. Order it with the two smoke voices first (`Leda`, `Puck`), then the rest as the docs list them.

Token estimate (an upper bound, like the other estimates). The input is `estimatedTokens(prompt)` from `ModelPrice.ts`, where `prompt` is the style plus the text. The output is `Math.ceil((1 + [...spoken].length / ESTIMATED_CHARACTERS_PER_SECOND) * GEMINI_AUDIO_TOKENS_PER_SECOND)`: 1 s for the voice's own lead-in and tail, plus 12 characters per second, which is slower than real pt-BR speech.

Price table: `GEMINI_VOICE_PRICES: Readonly<Record<string, ModelPrice>>`. Copy `gemini-3.8-flash-tts`'s input (text) and output (audio) dollars per million tokens from `https://ai.google.dev/gemini-api/docs/pricing`, standard (paid) tier, with `// checked on <date>`. If the page does not list that model, leave the table empty: the cost is then `CostEstimate.UNKNOWN` (the Studio shows "desconhecido" and still asks). Say so in the task report.

- [ ] **Step 1: Write the failing tests**

```ts
test('the audio tokens assume 12 characters per second plus 1 s, at 25 tokens per second; the prompt at 4 characters per token', () => {
  assert.deepEqual(geminiVoiceTokens({ prompt: 'a'.repeat(40), spoken: 'Oi. Tudo bem, Ana?' }), { input: 10, output: 63 });
  assert.deepEqual(geminiVoiceTokens({ prompt: '', spoken: '' }), { input: 0, output: 25 });
});
test('a model off the price table has an unknown cost; a listed one costs its tokens at its price', () => {
  assert.equal(geminiVoiceCost('gemini-0-tts', { prompt: 'x', spoken: 'x' }).isKnown(), false);
  for (const [model, price] of Object.entries(GEMINI_VOICE_PRICES)) {
    const billed = { prompt: 'Com alegria. Oi!', spoken: 'Oi!' };
    const { input, output } = geminiVoiceTokens(billed);
    assert.equal(geminiVoiceCost(model, billed).dollars(), price.costOf(input, output).dollars());
  }
});
test('the Gemini voices are a static table; names are matched exactly', () => {
  assert.ok(GEMINI_VOICES.includes('Puck') && GEMINI_VOICES.includes('Leda'));
  assert.equal(isGeminiVoice('Puck'), true);
  assert.equal(isGeminiVoice('vivian'), false);
  assert.equal(isGeminiVoice('puck'), false);
});
```
Settings: `externalSettings({})` deep-equals `{ elevenLabsModel: 'eleven_multilingual_v2', fishModel: 's1', geminiModel: 'gemini-3.8-flash-tts', pauses: { sentence: 0.15, comma: 0 } }`, and `externalSettings({ GIZZY_GEMINI_VOICE_MODEL: 'gemini-x-tts' }).geminiModel === 'gemini-x-tts'`.

- [ ] **Step 2: Run** `cd core && node --test test/domain/ai/geminiVoicePrice.test.ts test/infrastructure/voice/external/externalVoices.test.ts`. Expected: FAIL (module not found; settings `deepEqual` differs).
- [ ] **Step 3: Implement** the two modules, `geminiModel: env.GIZZY_GEMINI_VOICE_MODEL ?? 'gemini-3.8-flash-tts'` (it has no motor name), and the `CharacterPricedVoice` narrowing in `voicePrices.ts`.
- [ ] **Step 4: Run** the tests above, then `npm test && npm run lint && npm run typecheck` in `core/`. Expected: PASS.
- [ ] **Step 5: Commit** `git add core/src/infrastructure/voice/external/geminiVoices.ts core/src/domain/ai/geminiVoicePrice.ts core/test/domain/ai/geminiVoicePrice.test.ts && git commit -m "feat(core): Gemini voice table, model setting and token price" -- <those paths> core/src/domain/ai/voicePrices.ts core/src/infrastructure/voice/external/externalSettings.ts core/test/infrastructure/voice/external/externalVoices.test.ts`

### Task 2: GeminiVoice adapter

**Files:**
- Create: `core/src/infrastructure/voice/external/GeminiVoice.ts`
- Modify: `core/src/infrastructure/voice/external/serviceRequest.ts:11` (export `pcm16(bytes: Buffer, rate: number = SERVICE_RATE): Audio`)
- Test: `core/test/infrastructure/voice/external/GeminiVoice.test.ts` (new file: `externalVoices.test.ts` is already 170 lines; copy its `fakeFetch`/`waits` helpers in)

**Interfaces:**
- Consumes: `ServiceDependencies`, `sendWithRetries`, `ExternalSettings.geminiModel`, `isGeminiVoice`, `GEMINI_VOICES`, `geminiVoiceCost` (Task 1).
- Produces: `class GeminiVoice implements VoiceProvider`, with `constructor(dependencies: ServiceDependencies, settings: ExternalSettings)`, `generate(request)`, `fingerprint()` (returns `JSON.stringify([settings.geminiModel])`) and `estimate(request)` (returns `geminiVoiceCost(model, { prompt: [style, text].filter(Boolean).join(' '), spoken: text })`).

Behaviour:
- The voice is checked before the key is read and before any call. If it is not a Gemini voice, throw `new Error(`a voz "${voice}" não é uma voz do Gemini; escolha uma de: ${GEMINI_VOICES.join(', ')}`)`.
- `languageCode`: `pt-BR` stays `pt-BR`, and `en` becomes `en-US` (a small `Record` keyed by `Language['code']`).
- The URL encodes the model with `encodeURIComponent`. Headers are `{ 'x-goog-api-key': key, 'content-type': 'application/json' }`.
- The answer is parsed with zod, like `geminiImageApi.ts`: `candidates[].content.parts[].inlineData{ mimeType, data }` and `candidates[].finishReason?`. The first part with `inlineData` is decoded with `pcm16(Buffer.from(data, 'base64'), rate)`, where `rate` comes from `/rate=(\d+)/` in `mimeType` and defaults to `24000`.
- No audio part: throw `new Error(`gemini: a resposta não trouxe áudio (finishReason ${reason ?? 'ausente'})`)`. There is no retry, because it is a paid call and the person can make the line again.

- [ ] **Step 1: Write the failing tests** (a `Response` holding `{ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: PCM.toString('base64') } }] } }] }`):

```ts
test('Gemini: one generateContent call with the key in a header, the voice and the style, PCM at the stated rate', async () => {
  const { calls, fetch } = fakeFetch([audioAnswer(PCM, 24000)]);
  const voice = new GeminiVoice({ fetch, key: () => KEY, wait: waits().wait }, settings);
  const audio = await voice.generate({ ...request, voice: 'Puck', style: 'Com alegria.' });
  assert.equal(calls[0]?.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent');
  assert.equal((calls[0]?.init.headers as Record<string, string>)['x-goog-api-key'], KEY);
  assert.ok(!calls[0]?.url.includes(KEY));
  assert.deepEqual(JSON.parse(String(calls[0]?.init.body)), {
    contents: [{ role: 'user', parts: [{ text: 'Oi. Tudo bem, Ana?', speech_metadata: { style: 'Com alegria.' } }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { languageCode: 'pt-BR', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } } },
  });
  assert.equal(audio.rate(), 24000);
  assert.deepEqual([...audio.samples()], [0, 0.5, -0.5, 32767 / 32768]);
});
test('Gemini: without a style there is no speech_metadata; English asks for en-US; another rate is kept', async () => { /* body.contents[0].parts[0] deepEquals { text }; languageCode 'en-US'; audioAnswer(PCM, 16000) → audio.rate() === 16000 */ });
test('Gemini: a voice that is not a Gemini voice fails before the key is read or any call', async () => {
  const { calls, fetch } = fakeFetch([]);
  const voice = new GeminiVoice({ fetch, key: () => assert.fail('key read'), wait: waits().wait }, settings);
  await assert.rejects(voice.generate({ ...request, voice: 'vivian' }), /"vivian" não é uma voz do Gemini; escolha uma de: .*Puck/);
  assert.equal(calls.length, 0);
});
test('Gemini: an answer without audio is a readable error with its finishReason', async () => {
  const { fetch } = fakeFetch([Response.json({ candidates: [{ finishReason: 'OTHER', content: { parts: [{ text: 'hm' }] } }] })]);
  await assert.rejects(new GeminiVoice({ fetch, key: () => KEY, wait: waits().wait }, settings).generate({ ...request, voice: 'Leda' }), /não trouxe áudio \(finishReason OTHER\)/);
});
test('Gemini: 429 is retried; a 403 fails at once and its message never holds the key', async () => {
  // [429, audio] → audio, delays [2000]; [403 { error: { message: 'API key not valid' } }] → rejects, message !includes KEY
});
test('Gemini: the estimate bills the style and the text as prompt, the text as speech; the fingerprint is the model', async () => {
  const voice = new GeminiVoice({ fetch: fakeFetch([]).fetch, key: () => KEY, wait: waits().wait }, settings);
  const styled = { ...request, voice: 'Puck', style: 'Com alegria.' };
  assert.deepEqual(voice.estimate(styled), geminiVoiceCost('gemini-3.8-flash-tts', { prompt: 'Com alegria. Oi. Tudo bem, Ana?', spoken: 'Oi. Tudo bem, Ana?' }));
  assert.equal(await voice.fingerprint(), '["gemini-3.8-flash-tts"]');
});
```

- [ ] **Step 2: Run** `cd core && node --test test/infrastructure/voice/external/GeminiVoice.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `GeminiVoice.ts` (keep `body()`, `languageCodeOf()` and `audioOf(json)` as module functions so each stays ≤20 lines) and the `pcm16` export. `serviceAudio` keeps calling `pcm16(bytes)` unchanged.
- [ ] **Step 4: Run** the new test plus `externalVoices.test.ts`, then `npm test && npm run lint && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(core): Gemini voice adapter` (`git add` the two new files, then `git commit -- ` those plus `serviceRequest.ts`).

### Task 3: Gemini as a project voice (delivery style, composition, CLI key)

**Files:**
- Modify: `core/src/domain/project/ProjectVoice.ts:1-3,9-10` (add `'gemini'` to `VOICE_PROVIDERS`; the comments say gemini is a paid voice and that `emotion: false` also turns off its per-line style)
- Modify: `core/src/application/use-cases/voiceHash.ts:22-28` (`delivery`: `qwen` **or** `gemini` with `emotion !== false` gets `deliveryStyle(...)`, with `paced: project.audience() !== undefined`; update the comment)
- Modify: `core/src/infrastructure/voice/external/apiKey.ts:4` (`ExternalService = 'elevenlabs' | 'fish' | 'gemini'`)
- Modify: `core/src/presentation/cli/composition/voices.ts:51-57` (`gemini: ({ keys }) => new GeminiVoice(service('gemini', keys), externalSettings(process.env))`)
- Modify: `core/src/presentation/cli/composition/casting.ts:49,59-66` (`castVoices()` adds `gemini: GEMINI_VOICES`; `service` takes `ExternalService`; `SAMPLE_VOICES.gemini`)
- Modify: `README.md` (the voices section gets one line: `voice.provider: "gemini"` with the `GEMINI_API_KEY` or `~/.config/gizzycera/gemini.key` key, a Gemini prebuilt voice name as each character's `voice.id`, paid with the cost shown in `gizzy status`)
- Test: `core/test/application/GenerateVoicesPace.test.ts` (the style and hash cases, beside the audience ones), `core/test/presentation/cli/casting.test.ts` (`castVoices().gemini`), and a new `core/test/presentation/cli/geminiVoiceOf.test.ts` (`voiceOf`)

**Interfaces:**
- Consumes: `GeminiVoice`, `GEMINI_VOICES` (Tasks 1–2).
- Produces: `VoiceProviderName` includes `'gemini'`; `castVoices().gemini: readonly string[]`; `voiceOf()` returns `OwnRecordingFirst(GeminiVoice)` for a gemini project; `SampleVoice.provider` accepts `'gemini'`.

- [ ] **Step 1: Write the failing tests**
  - A gemini project with an audience: `currentVoice(...).request.style` equals `deliveryStyle(line, { style, personality, paced: true }, language)` for the same line. With `voice.emotion: false` it equals the character's raw style.
  - The same project and line with `provider: 'qwen'` and with `provider: 'fish'` keep the hashes they had before this task. Compute them with the current code first and hard-code the two hex strings in the test, so a later change is caught.
  - `voiceOf(folder, geminiProject, { keys: () => 'k' })` is an `OwnRecordingFirst` whose `estimate` for a non-recorded line is known or unknown according to Task 1's table, and is never `CostEstimate.ZERO`.
  - `castVoices().gemini` deep-equals `GEMINI_VOICES`.
- [ ] **Step 2: Run** the touched test files. Expected: FAIL (`'gemini'` not assignable / style is the raw style).
- [ ] **Step 3: Implement** the edits listed under **Files**. No `projectSchema.ts` edit is needed (`z.enum(VOICE_PROVIDERS)`): check that `gizzy check` accepts `"provider": "gemini"` on a copy of `core/test/fixtures/minimal-project`.
- [ ] **Step 4: Run** `npm test && npm run lint && npm run typecheck` in `core/`. Expected: PASS. All existing voice-hash tests stay green, which shows the hashes of non-gemini projects did not change.
- [ ] **Step 5: Commit** `feat(core): Gemini as a project voice, with the paced delivery style` (`-- ` the files above).

### Task 4: Studio main: Gemini through the paid-voice paths

**Files:**
- Modify: `studio/src/shared/cast.ts:12,18` (`CAST_VOICE_PROVIDERS` adds `'gemini'`; `CastCatalog` adds `geminiVoices: readonly string[]`; `CastDocument` adds `geminiKey: boolean`, documented as "a Gemini key is saved, so the Gemini voice can be chosen; never the key itself")
- Modify: `studio/src/main/services/media/castFiles.ts:11` (`PROVIDERS` adds `'gemini'`)
- Modify: `studio/src/main/services/media/VoiceService.ts:19,25` (`keyOf` takes `PaidVoice`; `PAID` adds `'gemini'`)
- Modify: `studio/src/main/services/media/CastService.ts:20,47,119` (`keyOf: (service: PaidVoice) => …`; `needsKey: boolean` in `Dependencies` — `media.ts`'s `shared` already carries it; `read()` sets `geminiKey: !needsKey || (await keyOf('gemini')) !== undefined`)
- Modify: `studio/src/main/ports/MediaCore.ts:15` (`SampleVoice.provider: 'qwen' | PaidVoice`)
- Modify: `studio/src/main/worker/voiceMessages.ts:11` (`z.enum(['qwen', 'elevenlabs', 'fish', 'gemini'])`)
- Modify: `studio/src/main/adapters/media/GizzyMediaCore.ts:25` (`geminiVoices: [...voices.gemini]`)
- Modify: `studio/src/main/composition/media.ts` (only if TS asks: pass `needsKey` to `CastService`)
- Test: `studio/test/main/services/media/CastService.test.ts`, `studio/test/main/services/media/VoiceService.test.ts`, `studio/test/main/worker/voiceMessages.test.ts`

**Interfaces:**
- Consumes: core's `castVoices().gemini` (Task 3).
- Produces: `export type PaidVoice = 'elevenlabs' | 'fish' | 'gemini'` in `studio/src/shared/cast.ts` (used by main and renderer); `CastDocument.geminiKey`; `CastCatalog.geminiVoices`.

- [ ] **Step 1: Write the failing tests**
  - CastService: with `keyOf` answering `undefined` for `'gemini'` and `needsKey: true`, `read(folder).geminiKey === false`. With a key it is `true`. With `needsKey: false` (rehearsal) it is `true`. The document never contains the key string: `assert.ok(!JSON.stringify(document).includes('secret'))`.
  - CastService: `voice(folder, { provider: 'gemini' })` writes `"provider": "gemini"` and no `model`. `sample` on a gemini project asks `keyOf('gemini')`, and the core double receives `{ provider: 'gemini', key: 'secret' }`.
  - VoiceService: generating a gemini project without a key and with `needsKey: true` rejects with the `voices.noKey` text for `gemini`, and `core.generateVoices` is never called. With a key, the job gets `key`.
  - voiceMessages: a sample with `voice: { provider: 'gemini', key: 'k' }` parses.
- [ ] **Step 2: Run** `cd studio && node --test test/main/services/media/CastService.test.ts test/main/services/media/VoiceService.test.ts test/main/worker/voiceMessages.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the edits listed under **Files**, and update the test doubles' `catalog()` to return `geminiVoices: []`.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint` in `studio/`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(studio): Gemini voice through the paid-voice paths` (`-- ` the files above).

### Task 5: Studio screens: provider choice, voice picker, confirmation, settings

**Files:**
- Create: `studio/src/renderer/cast/voiceProviders.ts`
- Modify: `studio/src/renderer/components/common/Segmented.tsx` (optional `disabled?: (value: Value) => boolean`, which sets the button's `disabled`)
- Modify: `studio/src/renderer/components/cast/ProjectVoicePanel.tsx:6,10-12` (new `geminiKey: boolean` prop; `disabled={(provider) => unavailableVoice(provider, geminiKey)}`; when `!geminiKey`, a `<p className="muted small" data-testid="gemini-needs-key">` with `cast.geminiNeedsKey`)
- Modify: `studio/src/renderer/components/cast/CastScreen.tsx:64` (pass `geminiKey={document.geminiKey}`; one-attribute change only)
- Modify: `studio/src/renderer/components/cast/VoiceFields.tsx:23-30` (`gemini` → `<Picker label={translate('cast.voiceId')} value={voice.id} options={catalog.geminiVoices} …>`; the free-text field stays for elevenlabs and fish)
- Modify: `studio/src/renderer/media/money.ts:15` (`isPaidVoice` is true for `gemini`; base it on a `PAID_VOICES` list from `shared/cast.ts`)
- Modify: `studio/src/shared/settings.ts:16` (`VOICE_PROVIDERS` adds `'gemini'`) and `studio/src/renderer/components/setup/providers.ts:9` (`gemini.uses` adds `'accounts.voice'`)
- Modify: `studio/src/shared/i18n/media.pt-BR.json`, `media.en.json` (keys below)
- Test: `studio/test/renderer/voiceProviders.test.ts` (new), `studio/test/renderer/money.test.ts:5-7`, `studio/test/main/adapters/JsonAppConfig.test.ts` (a saved `voice: 'gemini'` loads)

**Interfaces:**
- Consumes: `CastDocument.geminiKey`, `CastCatalog.geminiVoices`, `PaidVoice` (Task 4).
- Produces: `unavailableVoice(provider: CastVoiceProvider, geminiKey: boolean): boolean`, which is true only for `gemini` without a key; `PAID_VOICES: readonly PaidVoice[]` in `shared/cast.ts`.

i18n (exact copy):

| key | pt-BR | en |
|---|---|---|
| `voiceProvider.gemini` | `Google Gemini` | `Google Gemini` |
| `cast.voiceHint.gemini` | `Serviço pago: usa a sua chave do Google Gemini e cobra pelo áudio gerado.` | `Paid service: uses your Google Gemini key and bills by the audio made.` |
| `cast.geminiNeedsKey` | `Para usar a voz do Gemini, adicione a sua chave do Gemini em Configurações › Contas de IA.` | `To use the Gemini voice, add your Gemini key in Settings › AI accounts.` |

- [ ] **Step 1: Write the failing tests**

```ts
test('only Gemini without a key is unavailable; the local voices and the other services never are', () => {
  assert.deepEqual(CAST_VOICE_PROVIDERS.map((provider) => unavailableVoice(provider, false)), CAST_VOICE_PROVIDERS.map((provider) => provider === 'gemini'));
  assert.ok(CAST_VOICE_PROVIDERS.every((provider) => !unavailableVoice(provider, true)));
});
test('ElevenLabs, Fish and Gemini are paid voices (asked before they are called); the local voice and a recording are not', () => {
  assert.deepEqual(['elevenlabs', 'fish', 'gemini', 'qwen', 'recording'].map(isPaidVoice), [true, true, true, false, false]);
});
```
The existing `test/shared/translate.test.ts` already checks that pt-BR and en have the same keys. Run it after adding the keys.

- [ ] **Step 2: Run** `cd studio && node --test test/renderer/voiceProviders.test.ts test/renderer/money.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the edits listed under **Files**. The project voice keeps showing a selected Gemini even when it is disabled (the radio has `aria-checked`), so a project that already uses Gemini shows its state honestly.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint` in `studio/`. Expected: PASS. Then launch the Studio in rehearsal mode (the `run` skill, or the repo's usual Studio dev command) and open a project's Cast stage. Check that Gemini is selectable there, because rehearsal counts as having a key, and that the picker lists `Leda` and `Puck`. Then in Settings › AI accounts, check that the voice choice lists Google Gemini and shows the missing-key warning when no key is saved.
- [ ] **Step 5: Commit** `feat(studio): choose the Gemini voice, disabled with a hint without a key` (`git add` the new files, then `git commit -- ` all the paths above).

### Task 6: One real 2-line smoke with the user's key

Paid (cents). Run it once; do not repeat it for retries of unrelated problems.

**Files:**
- No repository files. Output goes to `~/giz/galeria/vozes/gemini/smoke/`.

- [ ] **Step 1: Key for the CLI, never printed.** If `~/.config/gizzycera/gemini.key` does not exist, run `ln -s ~/dev/tchr/.chaves/gemini.key ~/.config/gizzycera/gemini.key`, the same way `elevenlabs.key` and `fish.key` are linked. Do not `cat`, `echo` or `head` the file. Check it only with `test -s ~/.config/gizzycera/gemini.key && echo ok`.
- [ ] **Step 2: Project.** `mkdir -p ~/giz/galeria/vozes/gemini/smoke && cp -r core/test/fixtures/minimal-project ~/giz/galeria/vozes/gemini/smoke/projeto && rm -rf ~/giz/galeria/vozes/gemini/smoke/projeto/voice`. Then set, in `project.json`, `"voice": { "provider": "gemini" }` and `"audience": "kids"`, and in `cast/ana.json`, `"voice": { "id": "Leda" }`.
- [ ] **Step 3: Cost first.** Run `cd core && node src/presentation/cli/gizzy.ts status ~/giz/galeria/vozes/gemini/smoke/projeto`. Expected: the voices stage lists 2 pending lines with a cost of a few cents, or "desconhecido" if Task 1 left the table empty. Note it in the report.
- [ ] **Step 4: Generate.** Run `node src/presentation/cli/gizzy.ts voice ~/giz/galeria/vozes/gemini/smoke/projeto`. Expected: `2 gerada(s), 0 já em dia`, and possibly a slow-line warning. If Google answers 400 about `speech_metadata` (for example, "speaker required"), add `speaker: 'S'` to `speech_metadata` in `GeminiVoice.body()`, update Task 2's body test to match, re-run `npm test`, commit it as `fix(core): Gemini style metadata names its speaker` and run this step once more. Do not try any other workaround without reporting back.
- [ ] **Step 5: Check and keep.** `voice/1.json` and `voice/2.json` have `paceFactor` (audience `kids`), and both WAVs are mono at 24000 Hz (`ffprobe -hide_banner <wav>`). Copy them to `~/giz/galeria/vozes/gemini/smoke/1-oi-eu-sou-a-ana__gemini-Leda.wav` and `2-hoje-vamos__gemini-Leda.wav`. Then run `gizzy status` again: the voices stage is done, and a second `gizzy voice` prints `0 gerada(s), 2 já em dia`, which proves the hash is stable and nothing else is billed.
- [ ] **Step 6: Report** the paths of the two WAVs, the estimated cost against what Google's console shows (if visible), and whether the step 4 fallback was needed. Nothing is committed in this task, unless step 4's fallback commit was needed.
