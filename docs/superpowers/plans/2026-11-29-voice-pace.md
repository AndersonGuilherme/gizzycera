# Voice pace Implementation Plan (direction-and-pace, plan 1 of 5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Projects with an `audience` get speech at a natural pace (pt-BR ≥ 2.0 words per spoken second) through leaner delivery, shorter pauses and a measured, pitch-preserving speed correction of generated voices — never of the person's own recordings.

**Architecture:** A new optional project field `audience` picks a speech target per language. The domain gets pure audio tools (spoken-time measure, silence cap, WSOLA time-stretch) composed into one `paced()` step that `GenerateVoices` runs after trimming and before the punctuation pauses. Projects without `audience` behave exactly as today (same hashes, same audio).

**Tech Stack:** TypeScript (Node 22 type stripping), node:test, zod 4, Electron + React (Studio).

**Spec:** `docs/superpowers/specs/2026-11-29-direction-and-pace-design.md` (§1 Voice pace, "Settled after the builder check": Audience, Speech measure, Which voices, Existing projects).

Plans 2–5 (music, shots, series kit/parts, library) come after this one ships, each written against the code as it is then.

## Global Constraints
- English code; ≤150-line files, ≤20-line functions, max-depth 1, no `else` (ESLint calisthenics); layered (domain → application → infrastructure/presentation), `npm run lint` (eslint + depcruise) clean.
- Every new project field optional; a project without `audience` produces byte-identical voice hashes and audio to today.
- UI text through i18n, pt-BR and en; no hard-coded UI strings.
- Speed correction: cap **1.25×**, pitch unchanged, applied to every generated voice (qwen, kokoro, elevenlabs, fish), **never** to own recordings (`recordings/<lineId>.wav` or provider `recording`).
- Speech measure: words ÷ (time from first to last audible sample − internal silences longer than **0.25 s**).
- Silence cap before stretching: internal silences longer than **0.4 s** shortened to **0.4 s**.
- Targets (words per spoken second): general pt-BR **2.2**, en **2.6**; kids pt-BR **2.0**, en **2.3**.
- Commit with `git commit -- <paths>` (after `git add` of new files); never a bare `git commit`.

## Review Focus
1. A line that is one word or only an interjection ("Psiu!", "Ventooooo…") — the measure must not produce a huge factor or divide by ~0; expect no correction when spoken time < 0.6 s or words < 3.
2. Audio that is all silence or shorter than one stretch frame — `stretched()` must return it unchanged, not throw.
3. A line already faster than target — factor stays exactly 1 and the samples are untouched (no resampling artefacts).
4. Changing `audience` on an existing project — every generated line regenerates (hash changes), recorded lines keep their hash.
5. Silence cap followed by punctuation pauses — a sentence pause must end up ≥ the inner pause minimum (the cap must not undo `withPunctuationPauses`).

---

### Task 1: Audience field and speech targets

**Files:**
- Create: `core/src/domain/project/Audience.ts`
- Create: `core/src/domain/speech/SpeechTarget.ts`
- Modify: `core/src/domain/project/Project.ts` (profile + accessor)
- Modify: `core/src/infrastructure/schema/projectSchema.ts:22` (next to `motion`)
- Test: `core/test/domain/speech/SpeechTarget.test.ts`, `core/test/infrastructure/schema/projectSchema.test.ts` (add cases)

**Interfaces:**
- Produces: `AUDIENCES = ['general', 'kids'] as const`, `type Audience`; `Project.audience(): Audience | undefined`; `speechTargetOf(audience: Audience | undefined, language: Language): number | undefined`.

- [ ] **Step 1: Write the failing tests**

```ts
test('the speech target follows audience and language', () => {
  assert.equal(speechTargetOf('general', Language.of('pt-BR')), 2.2);
  assert.equal(speechTargetOf('general', Language.of('en')), 2.6);
  assert.equal(speechTargetOf('kids', Language.of('pt-BR')), 2.0);
  assert.equal(speechTargetOf('kids', Language.of('en')), 2.3);
});
test('a project without audience has no target (today\'s behaviour)', () => {
  assert.equal(speechTargetOf(undefined, Language.of('pt-BR')), undefined);
});
```
Schema: `audience: "kids"` loads and `project.audience() === 'kids'`; `audience: "teens"` is a readable error; absent → `undefined`.

- [ ] **Step 2: Run** `cd core && node --test test/domain/speech/SpeechTarget.test.ts` → FAIL (module not found).
- [ ] **Step 3: Implement** the two modules, `audience?: Audience` in `ProjectProfile` with the doc comment "Optional: who watches (general or kids); it sets the speech pace target, and later the cut pace and music level. Without it, today's behaviour.", `audience()` accessor, `audience: z.enum(AUDIENCES).optional()` in the schema. Use the real `Language` factory the code already has (check `domain/values/Language.ts` for its name).
- [ ] **Step 4: Run** the tests above and `npm test` → PASS.
- [ ] **Step 5: Commit** `feat(core): project audience and speech pace targets`.

### Task 2: Spoken-time measure and silence cap

**Files:**
- Create: `core/src/domain/speech/SpeechRate.ts`
- Test: `core/test/domain/speech/SpeechRate.test.ts`

**Interfaces:**
- Consumes: `Audio` (`samples()`, `rate()`, `Audio.of`).
- Produces: `spokenSeconds(audio: Audio): number`; `wordsPerSpokenSecond(text: string, audio: Audio): number | undefined` (undefined when words < 3 or spoken < 0.6 s); `cappedSilences(audio: Audio, longest: number): Audio`; constants `MEASURED_GAP = 0.25`, `SILENCE_CAP = 0.4`.

Silence detection: 10 ms frames, RMS below 3% of the loudest frame = quiet (same idea as `PunctuationPauses.loudness`; extract a shared `quietFrames(audio): boolean[]` into `core/src/domain/speech/Quiet.ts` and make `PunctuationPauses` use it if it stays under the line limits — otherwise keep both, same constants).

- [ ] **Step 1: Write the failing tests** (use the `speech([...ms])` helper pattern from `PunctuationPauses.test.ts`, RATE 1000):

```ts
test('spoken time skips the ends and gaps over 0.25 s, keeps shorter gaps', () => {
  const audio = speech([0, 200, 1000, 500, 1000, 100, 500, 300]); // leading/trailing silence, a 0.5 s and a 0.1 s gap
  assert.ok(Math.abs(spokenSeconds(audio) - 2.6) < 0.03);
});
test('words per spoken second', () => {
  assert.ok(Math.abs(wordsPerSpokenSecond('um dois tres quatro', speech([1000, 500, 1000]))! - 2) < 0.05);
});
test('too short or too few words: no measure', () => {
  assert.equal(wordsPerSpokenSecond('Psiu!', speech([400])), undefined);
  assert.equal(wordsPerSpokenSecond('um dois tres', speech([500])), undefined);
});
test('silences longer than the cap shrink to it; shorter ones and the voice stay', () => {
  const capped = cappedSilences(speech([300, 900, 300, 200, 300]), 0.4);
  assert.equal(capped.samples().length, 300 + 400 + 300 + 200 + 300);
});
test('all silence stays as it is', () => {
  const silent = Audio.of(new Float32Array(500), 1000);
  assert.equal(cappedSilences(silent, 0.4).samples().length, 500);
});
```
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Shorten a long gap by keeping its first and last `longest/2` seconds (no click: the kept edges are already quiet).
- [ ] **Step 4: Run** the file and `npm test` → PASS.
- [ ] **Step 5: Commit** `feat(core): spoken-time measure and silence cap`.

### Task 3: Pitch-preserving time-stretch (WSOLA)

**Files:**
- Create: `core/src/domain/speech/TimeStretch.ts`
- Test: `core/test/domain/speech/TimeStretch.test.ts`

**Interfaces:**
- Produces: `stretched(audio: Audio, speed: number): Audio` — `speed` > 1 is faster/shorter; `speed === 1` returns the same `Audio` instance.

Algorithm (WSOLA): frame 30 ms Hann window, synthesis hop = frame/2, analysis hop = synthesis hop × speed; for each output frame search ±10 ms around the nominal analysis position for the offset whose frame best cross-correlates with the natural continuation of the previous one; overlap-add; normalise by the summed window. Audio shorter than two frames is returned unchanged.

- [ ] **Step 1: Write the failing tests**

```ts
const sine = (hz: number, seconds: number, rate = 24000) =>
  Audio.of(Float32Array.from({ length: seconds * rate }, (_v, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / rate)), rate);
const zeroCrossingsPerSecond = (audio: Audio) => { /* count sign changes / duration */ };

test('1.25× makes it 20% shorter', () => {
  assert.ok(Math.abs(stretched(sine(200, 2), 1.25).duration().value() - 1.6) < 0.02);
});
test('the pitch stays: same zero crossings per second', () => {
  const ratio = zeroCrossingsPerSecond(stretched(sine(200, 2), 1.25)) / zeroCrossingsPerSecond(sine(200, 2));
  assert.ok(Math.abs(ratio - 1) < 0.03);
});
test('speed 1 is the same audio', () => {
  const audio = sine(200, 1);
  assert.equal(stretched(audio, 1), audio);
});
test('audio shorter than two frames is unchanged', () => {
  const tiny = sine(200, 0.04);
  assert.equal(stretched(tiny, 1.25).samples().length, tiny.samples().length);
});
test('no clipping: peak stays within the input peak + 5%', () => { /* max |sample| ≤ 0.525 */ });
```
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** within the calisthenics limits (split search, overlap-add and window into small functions).
- [ ] **Step 4: Run** → PASS; also run on a real voice: `node -e` script in the scratchpad that loads `~/giz/galeria/vozes/1-psiu__C-depois-qwen-aiden.wav` (wav reader in `infrastructure/voice/wav.ts`), stretches 1.25×, writes `~/giz/galeria/vozes/ritmo/psiu-1.25x.wav`; listen-check is the user's (Task 6).
- [ ] **Step 5: Commit** `feat(core): pitch-preserving time-stretch (WSOLA)`.

### Task 4: The pace correction step

**Files:**
- Create: `core/src/domain/speech/PaceCorrection.ts`
- Test: `core/test/domain/speech/PaceCorrection.test.ts`

**Interfaces:**
- Consumes: Task 2 (`cappedSilences`, `wordsPerSpokenSecond`, `SILENCE_CAP`), Task 3 (`stretched`).
- Produces: `type Paced = Readonly<{ audio: Audio; factor: number; wordsPerSecond?: number }>`; `paced(audio: Audio, text: string, target: number): Paced`; `MAX_SPEEDUP = 1.25`; `isStillSlow(paced: Paced, target: number): boolean` (true when `wordsPerSecond` after correction < 0.85 × target).

Order: cap silences → measure → `factor = clamp(target / rate, 1, 1.25)` (rounded to 0.01) → stretch → re-measure for `wordsPerSecond`. No measure (short line) → factor 1, silences still capped.

- [ ] **Step 1: Write the failing tests**: slow line (synthetic 4 words over 3 s spoken, target 2.2) → factor 1.25 and `isStillSlow` true; line at 1.9 w/s, target 2.2 → factor ≈ 1.16 and duration shrinks by that ratio ±2%; line at 2.5 w/s → factor 1, samples identical to the capped input; "Psiu!" → factor 1, `wordsPerSecond` undefined.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(core): pace correction (silence cap + capped stretch)`.

### Task 5: Wire it into voice generation (generated voices only)

**Files:**
- Modify: `core/src/application/ports/VoiceProvider.ts` (add optional `recorded?(request: VoiceRequest): Promise<boolean>` — "true when the line comes from the person's own recording: never sped up")
- Modify: `core/src/infrastructure/voice/OwnRecordingFirst.ts`, `core/src/infrastructure/voice/RecordingVoice.ts`, `core/src/infrastructure/voice/LazyVoice.ts` (forward it)
- Modify: `core/src/application/use-cases/GenerateVoices.ts` (`processed` gets the target; report gains `slow: string[]`)
- Modify: `core/src/application/use-cases/voiceHash.ts` (add `target ${n}` to `tuning` only when the project has an audience)
- Modify: `core/src/application/ports/VoiceStore.ts` (`RecordedVoice` gains optional `paceFactor?: number; wordsPerSecond?: number`)
- Modify: `core/src/domain/timeline/LinePause.ts` (`linePauseOf(project voice linePause, audience)`: explicit value wins; else general **0.35**, kids **0.45**, none **0.5** = `DEFAULT_LINE_PAUSE`) and its callers (`GenerateVoices`, `BuildTimeline`, `check/stageTracks.ts`)
- Modify: CLI voices command output and Studio voice progress to show `slow` lines (find where `VoiceReport` is printed: `grep -rn "skipped" core/src/presentation studio/src/main`)
- Test: `core/test/application/GenerateVoices.test.ts` (+ a new `GenerateVoicesPace.test.ts` if the file passes 150 lines), `core/test/domain/timeline/LinePause.test.ts`

**Interfaces:**
- Consumes: Task 1 `speechTargetOf`, `Project.audience()`; Task 4 `paced`, `isStillSlow`.
- Produces: `VoiceReport = { generated: string[]; skipped: string[]; slow: string[] }`; `linePauseOf(linePause: number | undefined, audience: Audience | undefined): number`.

Processing order in `processed()`: `trimmed` → `paced` (only when target defined and not recorded) → `withPunctuationPauses` → `shiftedPitch` → `normalized`.

- [ ] **Step 1: Write the failing tests** (with the test doubles in `core/test/doubles`):
  - project with `audience: 'general'`, a fake voice returning a slow synthetic line → saved record has `paceFactor` 1.25 and the saved audio is shorter than the unpaced one; report `slow` contains the line id.
  - same project, the voice double's `recorded()` returns true → `paceFactor` absent, audio length equals today's processing.
  - project without `audience` → hash equals the hash computed before this change (pin the literal hash from a run on the current code in the test) and no `paceFactor`.
  - changing `audience` from absent to `kids` changes the hash of a generated line; a recorded line's hash also changes only if its fingerprint does (it does not — assert equal).
  - `linePauseOf(undefined, 'general') === 0.35`, `(undefined, 'kids') === 0.45`, `(undefined, undefined) === 0.5`, `(0.8, 'general') === 0.8`.
  - Review Focus 5: a line with a 1 s sentence gap and `audience: 'general'` → after processing, that gap is ≥ `innerPauses(0.35).sentence` (0.28 s) and ≤ 0.4 s.
  - a character with `voice.paceScale: 0.7` (slow turtle) in a `general` pt-BR project gets target 2.2 × 0.7 = 1.54 (schema in `core/src/infrastructure/schema/characterSchema.ts:16`: `paceScale: z.number().min(0.5).max(1.2).optional()`; in the hash only when present).
  - Spec deviation (controller's call): the "slow line" warning comes from voice generation (`report.slow`, shown by CLI and Studio), not from `check` — `check` has no access to the saved voices.
- [ ] **Step 2: Run** `node --test test/application/GenerateVoices*.test.ts test/domain/timeline/LinePause.test.ts` → FAIL.
- [ ] **Step 3: Implement.** `OwnRecordingFirst.recorded` = the recording file exists; `RecordingVoice.recorded` = true; others absent (= false).
- [ ] **Step 4: Run** `npm test && npm run lint` in `core/` → PASS; `cd ../studio && npm run verify` → PASS.
- [ ] **Step 5: Commit** `feat: pace-correct generated voices for projects with an audience`.

### Task 6: Leaner delivery, audience in the Studio, the AI guides, and the ear check

**Files:**
- Modify: `core/src/domain/speech/LineDelivery.ts` — `deliveryStyle(line, speaker, language, paced = false)`: when `paced`, the base style gets the pace words (pt-BR `"em ritmo de conversa animada, sem arrastar as palavras"`, en `"at a lively conversational pace, not drawn out"`); `voiceHash.ts` passes `paced = audience !== undefined`.
- Modify: `core/src/presentation/cli/...` the command that creates a project (`grep -rn "motion" core/src/presentation/cli/commands`) — `--audience general|kids`.
- Modify: `studio/src/shared/video.ts`, `studio/src/main/services/video/VideoService.ts`, `studio/src/renderer/components/video/VideoScreen.tsx`, i18n `video.*.json` — an "Público" segmented control (Geral / Infantil / Não definido) next to the motion one, `video.setAudience` channel writing/removing `audience` in project.json exactly like `setMotion`.
- Modify: `studio/src/renderer/components/idea/NewProjectScreen.tsx` (+ its i18n) — ask the audience for a new project (default Geral; Infantil also sets `motion: gentle`, which the person can change).
- Modify: `core/formats/story/guide.{pt-BR,en}.md`, `core/formats/lesson/guide.{pt-BR,en}.md` — lines of 3–12 words, one idea each; split long speech into an exchange between characters plus the narrator; no instructions asking for slow speech.
- Test: `core/test/domain/speech/LineDelivery.test.ts` (paced words present only when paced), Studio service test for `setAudience` alongside the existing `setMotion` test, studio smoke stays green.

- [ ] **Step 1: Write the failing tests** (LineDelivery paced/unpaced; `setAudience('kids')` writes `audience: "kids"` and `setAudience(undefined)` removes the field).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the code, UI and guide edits.
- [ ] **Step 4: Run** `core: npm test && npm run lint`, `studio: npm run verify` → PASS.
- [ ] **Step 5: Ear and number check (acceptance):** copy the Fofo example project to the scratchpad, set `audience: "kids"`, regenerate voices pt-BR with Qwen v2, render; measure with the `assistir-video` skill (`transcrever.mjs` on the render audio). Expect median ≥ 2.0 words per spoken second and no missing words. Put the render in `~/giz/galeria/cartoon/sneeze-kite-pt-BR-v4-ritmo.mp4` next to v3 for the user to compare by ear. Report numbers.
- [ ] **Step 6: Commit** `feat: audience choice, paced delivery and short-line guides`.
