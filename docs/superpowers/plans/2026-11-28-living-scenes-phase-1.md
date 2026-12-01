# Living Scenes, Phase 1: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Scenario scenes that feel alive. Objects from an in-house vector library (`props`) and library animals (`extras`) appear on stage. They move along safe, eased paths, can be held, given, thrown or pointed at, and react to wind, lights and opening. Four animal body plans draw six animals that can also talk as cast members. The Studio's Script editor gets an "Elementos da cena" gallery, the text AI knows the library, and "O Atchim do Fofo" is remade with kites, wind and an animal extra.

**Architecture:** The script data is JSON types in `domain/script/StageElements.ts`, validated by zod in `infrastructure/schema/stageSchemas.ts`. Element state over time lives in a new `domain/stage/` folder, in two parts:
- `StageState` is a symbolic fold. It needs no geometry, never throws, collects problems and gives the scene the next line inherits.
- `StageFrames` is the per-frame geometry. It is driven by the `StageTrack` that `SceneRuns` builds from the segments' `events`, and it is capped by the motion limits in `domain/safety/ElementMotion.ts`.

Props are SVG files plus JSON sidecars in `core/library/props/`. A build step (`npm run library`) turns them into a typed generated module. A drift test keeps that module equal to the files, and `PropView` draws it with the render-time `ChalkLine`. Animals are new rigs in the rig registry: `quadruped`, `bird`, `swimmer` and `insect`. They reuse the face geometry (eyes, brows, viseme mouths) through a shared `AnimalFace`. The check reads the library through a new `SceneLibrary` port, the same way it reads rigs through `RigCatalog`.

**Tech Stack:** TypeScript run by Node ≥ 22.18 with type stripping, React 18, Remotion 4.0.545, zod 4.6.7, `node:test`, ESLint with the calisthenics rules, dependency-cruiser, and Electron + Vite + `@remotion/player` in `studio/`.

**Spec:** `docs/superpowers/specs/2026-11-28-living-scenes-design.md` covers phase 1, section 7 ("Settled after the builder check") and the "Phases" list. Project rules are in `.superpowers/sdd/2026-11-23-giz-fase-1-nucleo/constraints.md`. The pt→en names are in `glossary.md` in the same folder.

## Global Constraints

- English code, identifiers, file names, JSON keys, comments and commit messages. Text people see stays pt-BR in core: check messages, CLI output and sheet labels. In the Studio it goes through `studio/src/shared/i18n/*.pt-BR.json` and `*.en.json`, and no UI text is hard-coded.
- Layers: `src/domain` imports only `src/domain`, so no React, `node:*` or zod. `src/application` imports only `domain`. `infrastructure` and `presentation` never import each other, except `src/presentation/cli/composition.ts` and `composition/*.ts`. `src/presentation/studio/**` reaches no Node built-in and no `infrastructure`. depcruise (`npm run lint`) fails the build otherwise.
- Calisthenics (eslint): files ≤ 150 lines, functions ≤ 20 lines, ≤ 3 parameters, `max-depth` 1, no `else`, complexity ≤ 6, identifiers ≥ 2 characters (except `x`, `y`), ≤ 2 state fields per domain class. Exceptions only with `// calisthenics-exceção: <motivo>`. Tests (`test/**`) are exempt from `id-length`, `max-lines-per-function` and `max-lines`.
- Erasable TypeScript only: no `enum`, no `namespace`, no parameter properties. Private fields use `#field`. Imports carry the explicit `.ts`/`.tsx` extension. Node cannot load `.tsx`, so `.tsx` files are checked visually with `npx remotion still`, never with `node --test`.
- Registries, not switches: a `Record<Kind, …>` or a registry class, as `effectRegistry`, `backgroundRegistry` and `RigRegistry` do.
- Remotion 4.0.545 renders everything. The Studio's live previews draw the same core components.
- Offline after setup: the vector library ships inside `core/`, with no runtime downloads.
- Motion limits for things inside the frame (spec §7, verbatim): travel speed of a prop or animal ≤ **0.6 frame-widths per second** at the fastest point. Throws may peak at **1.0 for at most 0.4 s**, eased. Moves are always eased in and out. Wind sway is **≤ 1 Hz**, at a gentle angle (**≤ 12°**), ramping in and out. Lights on/off change luminance within the W5 flash guard: one change, no blinking above 3 per second. In `motion: "gentle"`, speeds and wind sway are halved. Object and animal shakes and ambient life are out of phase 1.
- W2 clearance applies to props and animals: nothing may cover faces, captions, the HUD or big text. These are warnings. W5 limits are errors, as today.
- Backward compatible: every new field is optional. A script or `output/props.json` from before this phase renders as before.
- Originality: all art is drawn in-house in the chalk style, and nothing may resemble known characters, brands or designs. The chalk wobble is applied at render time (`ChalkLine`, seeded per instance), never baked into the files.
- Aspect is `9:16` (1080×1920) or `16:9` (1920×1080). FPS = 30. Language is `pt-BR` or `en`.
- Do not touch `motor/` or `courses/`. No outside brand and no personal data in anything committed.
- Every example (`core/test/examples.test.ts`) still passes `check` with **zero errors and zero warnings**.
- Gate: `npm run verify` in `core/`, and also in `studio/` when a task touches it. Install with `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm install`. Commands run in `core/` unless a step says otherwise.
- Commits are local, on branch `estudio/fase-1`. **Never push.** Other agents work in the same tree, so never run a bare `git commit`. Run from the repository root:
  `git add <paths> && git commit -m "<subject>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <paths>`.
  In a commit step, `<the same paths>` means the paths of its `git add` line. A directory path commits only that directory, so check `git status` first for other agents' files in it, and list files instead when it holds any.
- Art checkpoints: at the end of each art batch, contact sheets go to `~/giz/galeria/biblioteca/` and the work for that batch **pauses for the user's approval** (tasks marked CHECKPOINT).

## Review Focus

1. **Projects and props from before this phase.** A script with none of the new fields, and an `output/props.json` whose segments have no `events`, must render exactly as before, with the same resolved scenes, beats and camera clocks. (Tested in Task 5.)
2. **References to elements that are not on stage at that moment.** This covers a `hold` on a prop that already exited, a `moves` entry for an id never placed, a beat change to an unknown id, and a throw to a character not in the scene. The check gives an error naming the line and the id. `BuildTimeline` and the render skip the event and never throw. (Tests in Tasks 4, 9 and 11.)
3. **A move that outlasts its line, or is cut by a new scene.** It keeps going across the lines that inherit the scene. It stops cleanly when a line opens a new scene, and the check warns. (Tests in Tasks 9 and 12.)
4. **Id collisions.** Examples: two `kite` props without `id`, a prop id equal to a character id, an element id spelled like a position (`"left"`). Each gets a readable error asking for a distinct `id`, never a silent merge or a dropped element. (Tests in Tasks 4 and 11.)
5. **The narrow 9:16 frame.** Sky positions under the big text or HUD, ground props beside the caption, and a `scale: 3` tree over the heads give warnings, never errors, and nothing is dropped. (Test in Task 13.)

---

## Shared names (one place to look; each task's Interfaces block is authoritative)

| Name | Where | What |
|---|---|---|
| `PropInScene`, `ExtraInScene`, `ElementChange<T>`, `MoveJson`, `HoldJson`, `GiveJson`, `ThrowJson`, `PointJson`, `WindJson`, `OpenJson`, `Light`, `Place`, `Target`, `StageChanges`, `STAGE_CHANGE_FIELDS`, `ELEMENT_POSITIONS`, `PATH_KINDS`, `PROP_MOTIONS`, `ANIMAL_MOTIONS`, `PROP_LAYERS`, `MOVE_EASINGS`, `LIGHTS`, `CHARACTER_ANCHORS` | `core/src/domain/script/StageElements.ts` | script JSON (Task 1) |
| `ELEMENT_MOTION_LIMITS`, `WIND_LIMITS`, `LIGHT_LIMITS`, `LIGHT_DARKNESS` | `core/src/domain/safety/ElementMotion.ts` | §7 numbers (Task 2) |
| `MoveTiming`, `WindSway`, `LightLevel` | `core/src/domain/stage/` | timing and caps (Task 2) |
| `ElementPlacement`, `MovePath` | `core/src/domain/stage/` | positions and paths (Task 3) |
| `StageState` | `core/src/domain/stage/StageState.ts` | symbolic fold (Task 4) |
| `StageEventJson`, `stageEventsOf`, `StageTrack`, `stillTrack` | `core/src/domain/stage/` | timeline events (Task 5) |
| `PropFacts`, `AnimalFacts`, `ElementLookup`, `PROP_GROUPS`, `BODY_PLANS`, `PartPose`, `PartPoses`, `PropFrame` | `core/src/domain/stage/` | library facts (Task 6) |
| `PropAsset`, `PropArt`, `PropView`, `PROP_ASSETS`, `propAsset` | `core/src/presentation/props/` | art and drawing (Task 6) |
| `PropMotions` | `core/src/domain/stage/PropMotions.ts` | motion presets (Task 7) |
| `SceneLibrary` (port), `SceneLibraryFromCatalog`, `ANIMAL_LIBRARY`, `RigCatalog.hand`, `HandReach` | various | Task 8 |
| `StageFrames`, `StageView`, `StageContext`, `AnchorResolver`, `PlannedMove` | `core/src/domain/stage/` | per-frame geometry (Task 9) |

---

## Engine

### Task 1: Stage element data and its schemas

**Files:**
- Create: `core/src/domain/script/StageElements.ts`
- Modify: `core/src/domain/script/Scene.ts` (`ScenarioScene`), `core/src/domain/script/Line.ts` (`LineData`, `Beat`, new `Line.stageChanges()`)
- Create: `core/src/infrastructure/schema/stageSchemas.ts`
- Modify: `core/src/infrastructure/schema/sceneSchema.ts` (`scenarioSchema`), `core/src/infrastructure/schema/scriptSchema.ts` (`lineSchema`, `beatSchema`)
- Test: `core/test/infrastructure/schema/stageSchemas.test.ts`, `core/test/domain/script/Line.test.ts`

**Interfaces:**
- Consumes: `Point` (`domain/script/SceneElements.ts`), `characterIdSchema`, `colorSchema`, `nonEmptyText` (`infrastructure/schema/refinements.ts`).
- Produces (all in `StageElements.ts`):
  ```ts
  export const ELEMENT_POSITIONS = ['far-left', 'left', 'center', 'right', 'far-right', 'sky-left', 'sky-center', 'sky-right'] as const;
  export const PROP_LAYERS = ['behind', 'front'] as const;
  export const PROP_MOTIONS = ['sway', 'flutter', 'spin', 'bob', 'open', 'light'] as const;
  export const ANIMAL_MOTIONS = ['idle', 'walk', 'hop', 'fly', 'flutter', 'swim'] as const;
  export const PATH_KINDS = ['enter-left', 'enter-right', 'exit-left', 'exit-right', 'arc', 'fly-across', 'fall', 'bounce', 'points'] as const;
  export const MOVE_EASINGS = ['smooth', 'soft'] as const;
  export const LIGHTS = ['on', 'dim', 'off'] as const;
  export const WIND_SIDES = ['left', 'right'] as const;
  export const CHARACTER_ANCHORS = ['hand', 'head', 'feet'] as const;
  export type ElementPosition = (typeof ELEMENT_POSITIONS)[number]; // likewise PropLayer, PropMotion, AnimalMotion, PathKind, MoveEasing, Light, WindSide, CharacterAnchor
  export type Place = ElementPosition | Point;                  // Point: fractions of the frame (x of the width, y of the height), as characters use
  export type Attachment = Readonly<{ of: string; anchor?: string }>; // a character (anchor default "hand") or a prop (one of its anchors)
  export type Target = Place | string;                         // a string that is not a position name is an element id
  export type PropInScene = Readonly<{ prop: string; id?: string; position?: Place; at?: Attachment; scale?: number; colors?: Readonly<Record<string, string>>; motion?: PropMotion; layer?: PropLayer; open?: boolean }>;
  export type ExtraInScene = Readonly<{ animal: string; id?: string; position: Place; scale?: number; direction?: 'left' | 'right'; motion?: AnimalMotion; colors?: Readonly<Record<string, string>> }>;
  export type ElementChange<T> = Partial<T> & Readonly<{ id: string; remove?: true }>;
  export type MoveJson = Readonly<{ who: string; path: PathKind; to?: Target; points?: readonly Point[]; duration?: number; easing?: MoveEasing }>;
  export type HoldJson = Readonly<{ character: string; prop: string }>;
  export type GiveJson = Readonly<{ from: string; to: string; prop: string }>;
  export type ThrowJson = Readonly<{ character: string; prop: string; to?: Target }>;
  export type PointJson = Readonly<{ character: string; at: Target }>;
  export type WindJson = Readonly<{ strength: number; from?: WindSide }>;  // 0 = calm; from default "left"
  export type OpenJson = Readonly<{ prop: string; closed?: boolean }>;
  export type StageChanges = Readonly<{ props?: readonly ElementChange<PropInScene>[]; extras?: readonly ElementChange<ExtraInScene>[]; moves?: readonly MoveJson[]; hold?: HoldJson; give?: GiveJson; throw?: ThrowJson; point?: PointJson; wind?: WindJson; lights?: Light; open?: OpenJson }>;
  export const STAGE_CHANGE_FIELDS = ['props', 'extras', 'moves', 'hold', 'give', 'throw', 'point', 'wind', 'lights', 'open'] as const;
  export function isPosition(target: Target): target is ElementPosition;
  ```
  - `ScenarioScene` gains `props?: readonly PropInScene[]; extras?: readonly ExtraInScene[]; lights?: Light; wind?: WindJson`.
  - `LineData` and `Beat` gain every `StageChanges` field. Stage changes are allowed on a line, where they fire at its start, and on a beat. `Line.stageChanges(): StageChanges` returns only those fields, or `{}`.
  - `stageSchemas.ts` exports `propInSceneSchema`, `extraInSceneSchema`, `windSchema`, `lightsSchema`, and `stageChangeShape` (a plain object of optional zod fields, spread into `lineSchema` and `beatSchema`). `beatSchema` stays `.passthrough()`.

- [ ] **Step 1: Write the failing tests**

```ts
// core/test/infrastructure/schema/stageSchemas.test.ts
import { sceneSchema } from '../../../src/infrastructure/schema/sceneSchema.ts';
import { lineSchema } from '../../../src/infrastructure/schema/scriptSchema.ts';
const line = (extra: object) => lineSchema.safeParse({ id: '01', chapter: 1, speaker: 'nina', text: 'Oi.', ...extra });
const scenario = (extra: object) => sceneSchema.safeParse({ type: 'scenario', background: { vector: 'field' }, characters: [], ...extra });
const messages = (result: { success: boolean; error?: { issues: { message: string }[] } }) => (result.error?.issues ?? []).map(({ message }) => message).join(' | ');

test('a scenario accepts props, extras, lights and wind', () => {
  const result = scenario({
    props: [{ prop: 'kite', id: 'nina-kite', at: { of: 'nina' } }, { prop: 'ball', position: 'far-right', layer: 'front', scale: 0.8, colors: { main: '#e8553f' } }],
    extras: [{ animal: 'cat', position: 'left', motion: 'idle' }], lights: 'dim', wind: { strength: 0.5, from: 'right' },
  });
  assert.equal(result.success, true, messages(result));
});

test('a prop in a scene takes a position or an attachment: one of the two', () => {
  assert.match(messages(scenario({ props: [{ prop: 'ball' }] })), /use "position" ou "at" \(um dos dois\)/);
  assert.match(messages(scenario({ props: [{ prop: 'ball', position: 'left', at: { of: 'nina' } }] })), /use "position" ou "at" \(um dos dois\)/);
});

test('a line and a beat accept stage changes', () => {
  const changes = { moves: [{ who: 'ball', path: 'arc', to: 'sky-center', duration: 2 }], hold: { character: 'nina', prop: 'ball' }, lights: 'off', open: { prop: 'door' } };
  assert.equal(line(changes).success, true);
  assert.equal(line({ text: 'Oi [já].', beats: [{ ...changes, props: [{ id: 'ball', remove: true }] }] }).success, true);
});

test('a "points" path needs two points or more, and the other paths take none', () => {
  assert.match(messages(line({ moves: [{ who: 'ball', path: 'points', points: [{ x: 0.2, y: 0.5 }] }] })), /o trajeto "points" precisa de "points" \(2 ou mais\)/);
  assert.match(messages(line({ moves: [{ who: 'ball', path: 'arc', to: 'left', points: [{ x: 0.2, y: 0.5 }, { x: 0.4, y: 0.5 }] }] })), /"points" só vale com path "points"/);
});

test('wind strength goes from 0 to 1, a scale is above 0 and at most 3, a duration is above 0', () => {
  assert.equal(scenario({ wind: { strength: 1.2 } }).success, false);
  assert.equal(scenario({ props: [{ prop: 'ball', position: 'left', scale: 0 }] }).success, false);
  assert.equal(scenario({ props: [{ prop: 'ball', position: 'left', scale: 3.5 }] }).success, false);
  assert.equal(line({ moves: [{ who: 'ball', path: 'fall', duration: 0 }] }).success, false);
});

test('unknown keys in a prop, an extra or a move are refused', () => {
  assert.equal(scenario({ props: [{ prop: 'ball', position: 'left', speed: 3 }] }).success, false);
  assert.equal(line({ moves: [{ who: 'ball', path: 'fall', fast: true }] }).success, false);
});
```

```ts
// core/test/domain/script/Line.test.ts
test('Line.stageChanges() hands back only the stage fields of the line', () => {
  const line = Line.of(CharacterId.of('nina'), { id: '01', chapter: Chapter.of(1), text: 'Oi.', pose: 'wave', lights: 'off', moves: [{ who: 'ball', path: 'fall' }] });
  assert.deepEqual(line.stageChanges(), { lights: 'off', moves: [{ who: 'ball', path: 'fall' }] });
  assert.deepEqual(Line.of(CharacterId.of('nina'), { id: '02', chapter: Chapter.of(1), text: 'Oi.' }).stageChanges(), {});
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/infrastructure/schema/stageSchemas.test.ts test/domain/script/Line.test.ts`
Expected: FAIL. The new keys are refused by the strict schemas, and `stageChanges` is not a function.

- [ ] **Step 3: Implement the types in `StageElements.ts` and the schemas in `stageSchemas.ts`, then spread `stageChangeShape` into `lineSchema` and `beatSchema` and add the four scenario fields**

Element ids (`id`, `who`, `of`, `character`, `prop`, `from`, `to` when it is an id) use `characterIdSchema` (the same plain-id rules). A string `Target` is `z.union([z.enum(ELEMENT_POSITIONS), characterIdSchema])`. The "one of the two" rule is a `superRefine` on `propInSceneSchema` only: a change in `props` of a beat may omit both, and the check judges new elements in Task 11. The points rule is a `superRefine` on the move schema.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test test/infrastructure/schema/stageSchemas.test.ts test/domain/script/Line.test.ts && npm run verify`
Expected: PASS. `verify` is green, and the answer reference (`answerSchema`) grows by the new fields with no code change there.

- [ ] **Step 5: Commit**

```bash
git add core/src/domain/script/StageElements.ts core/src/domain/script/Scene.ts core/src/domain/script/Line.ts core/src/infrastructure/schema/stageSchemas.ts core/src/infrastructure/schema/sceneSchema.ts core/src/infrastructure/schema/scriptSchema.ts core/test/infrastructure/schema/stageSchemas.test.ts core/test/domain/script/Line.test.ts
git commit -m "stage: props, extras, moves, interactions and reactions in the script data and schemas" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <the same paths>
```

---

### Task 2: Motion limits for things in the frame

**Files:**
- Create: `core/src/domain/safety/ElementMotion.ts`
- Create: `core/src/domain/stage/MoveTiming.ts`, `core/src/domain/stage/WindSway.ts`, `core/src/domain/stage/LightLevel.ts`
- Test: `core/test/domain/stage/MoveTiming.test.ts`, `core/test/domain/stage/WindSway.test.ts`, `core/test/domain/stage/LightLevel.test.ts`

**Interfaces:**
- Consumes: `MotionMode` (`domain/camera/MotionMode.ts`), `MoveEasing` and `Light` (Task 1).
- Produces:
  ```ts
  // ElementMotion.ts: spec §7 values, verbatim
  export const ELEMENT_MOTION_LIMITS = { travelPerSecond: 0.6, throwPeakPerSecond: 1.0, throwFastSeconds: 0.4, nearShare: 0.9, gentleShare: 0.5, autoStretch: 1.25 } as const;
  export const WIND_LIMITS = { hertz: 1, degrees: 12, swayHertz: 0.5, rampSeconds: 1.5, gentleShare: 0.5 } as const;
  export const LIGHT_LIMITS = { rampSeconds: 0.8, minimumGapSeconds: 1 } as const;
  export const LIGHT_DARKNESS = { on: 0, dim: 0.3, off: 0.55 } as const;  // opacity of the night overlay
  // MoveTiming.ts
  export const MOVE_KINDS = ['travel', 'throw'] as const; export type MoveKind = (typeof MOVE_KINDS)[number];
  export type Travel = Readonly<{ distance: number; easing: MoveEasing; kind: MoveKind; mode: MotionMode }>; // distance in frame widths
  export class MoveTiming {
    static minimumSeconds(travel: Travel): number;
    static secondsFor(travel: Travel, asked?: number): number; // asked, raised to the minimum; absent: minimum × autoStretch
    static peakSpeed(travel: Travel, seconds: number): number; // frame widths per second
    static fastSeconds(travel: Travel, seconds: number): number; // time spent above the travel cap (0.6, gentle 0.3)
    static progressAt(easing: MoveEasing, fraction: number): number; // eased 0→1
  }
  // WindSway.ts
  export type WindNow = Readonly<{ strength: number; side: -1 | 1 }>; // side 1 blows toward the right of the screen (wind from the left)
  export class WindSway {
    static of(wind: WindNow, mode: MotionMode): WindSway;
    static rampedStrength(from: number, to: number, since: number): number; // eased over WIND_LIMITS.rampSeconds
    angleAt(seconds: number, phase: number): number; // degrees, positive leans right
  }
  // LightLevel.ts
  export type LightChange = Readonly<{ from: Light; to: Light; since: number }>; // seconds since the change
  export class LightLevel { static darknessOf(light: Light): number; static darknessAt(change: LightChange): number; }
  ```

Easing curves are fixed here. `smooth` is smoothstep `3f² − 2f³`, with peak speed factor 1.5. `soft` is `(1 − cos πf) / 2`, with peak factor π/2. So `peakSpeed = factor × distance / seconds`. The speed cap is 0.6 for travel and 1.0 for throws, and `gentleShare` halves both in gentle mode.

`fastSeconds` has a closed form. For `smooth` it is `seconds × sqrt(1 − 4c)` with `c = cap × seconds / (6 × distance)`, or 0 when `4c ≥ 1`. For `soft` it is `seconds × (1 − (2/π) asin(cap/peak))` when `peak > cap`, else 0.

A travel's minimum is `factor × distance / cap`. A throw's minimum is the shortest duration that satisfies both conditions below. Search upward from the peak bound in steps of 1/30 s. The answer never exceeds the travel minimum.
- `peakSpeed ≤ throwPeakPerSecond`
- `fastSeconds ≤ throwFastSeconds`

`WindSway.angleAt` returns `side × strength × share × 12 × (0.6 + 0.4 × sin(2π × 0.5 × seconds + phase))`, where `share` is 0.5 in gentle mode. `darknessAt` eases from `darknessOf(from)` to `darknessOf(to)` with smoothstep over 0.8 s.

- [ ] **Step 1: Write the failing tests**

```ts
// MoveTiming.test.ts
const travel = (distance: number, extra: Partial<Travel> = {}): Travel => ({ distance, easing: 'smooth', kind: 'travel', mode: 'standard', ...extra });
test('a travel never goes faster than 0.6 frame widths per second', () => {
  assert.equal(MoveTiming.minimumSeconds(travel(0.6)), 1.5);
  assert.ok(Math.abs(MoveTiming.minimumSeconds(travel(0.6, { easing: 'soft' })) - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(MoveTiming.peakSpeed(travel(0.6), 1.5) - 0.6) < 1e-9);
});
test('gentle motion halves the speed', () => assert.equal(MoveTiming.minimumSeconds(travel(0.6, { mode: 'gentle' })), 3));
test('a duration asked too short is raised to the minimum; without one the move takes a comfortable 1.25 × the minimum', () => {
  assert.equal(MoveTiming.secondsFor(travel(0.6), 0.5), 1.5);
  assert.equal(MoveTiming.secondsFor(travel(0.6), 4), 4);
  assert.equal(MoveTiming.secondsFor(travel(0.6)), 1.875);
});
test('a throw may peak at 1.0 but spends at most 0.4 s above 0.6', () => {
  for (const distance of [0.1, 0.3, 0.5, 0.8, 1.2]) {
    const thrown = travel(distance, { kind: 'throw' });
    const seconds = MoveTiming.minimumSeconds(thrown);
    assert.ok(MoveTiming.peakSpeed(thrown, seconds) <= 1.0 + 1e-9, `peak at ${distance}`);
    assert.ok(MoveTiming.fastSeconds(thrown, seconds) <= 0.4 + 1e-9, `fast at ${distance}`);
    assert.ok(seconds <= MoveTiming.minimumSeconds(travel(distance)) + 1e-9, `never slower than a travel at ${distance}`);
  }
  assert.ok(Math.abs(MoveTiming.minimumSeconds(travel(0.3, { kind: 'throw' })) - 0.45) < 1e-9);
});
test('the eased progress starts and ends still', () => {
  assert.equal(MoveTiming.progressAt('smooth', 0), 0); assert.equal(MoveTiming.progressAt('smooth', 1), 1);
  assert.equal(MoveTiming.progressAt('soft', 0.5), 0.5);
});
```

```ts
// WindSway.test.ts
const samples = (sway: WindSway) => Array.from({ length: 301 }, (_v, i) => sway.angleAt(i / 30, 0));
test('wind sways at most 12° and gentle motion halves it', () => {
  assert.ok(Math.max(...samples(WindSway.of({ strength: 1, side: 1 }, 'standard'))) <= 12 + 1e-9);
  assert.ok(Math.max(...samples(WindSway.of({ strength: 1, side: 1 }, 'standard'))) > 11.9);
  assert.ok(Math.max(...samples(WindSway.of({ strength: 1, side: 1 }, 'gentle'))) <= 6 + 1e-9);
  assert.ok(Math.max(...samples(WindSway.of({ strength: 1, side: -1 }, 'standard'))) < 0);
});
test('wind sway repeats every 2 s (0.5 Hz, under the 1 Hz cap)', () => {
  const sway = WindSway.of({ strength: 0.7, side: 1 }, 'standard');
  assert.ok(Math.abs(sway.angleAt(0.3, 1) - sway.angleAt(2.3, 1)) < 1e-9);
  assert.ok(WIND_LIMITS.swayHertz <= WIND_LIMITS.hertz);
});
test('wind ramps in and out over 1.5 s', () => {
  assert.equal(WindSway.rampedStrength(0, 1, 0), 0);
  assert.ok(Math.abs(WindSway.rampedStrength(0, 1, 0.75) - 0.5) < 1e-9);
  assert.equal(WindSway.rampedStrength(0, 1, 1.5), 1);
  assert.equal(WindSway.rampedStrength(1, 0, 3), 0);
});
```

```ts
// LightLevel.test.ts
test('lights off darken the scene by 0.55 over 0.8 s, in one steady change', () => {
  assert.equal(LightLevel.darknessOf('off'), 0.55); assert.equal(LightLevel.darknessOf('dim'), 0.3); assert.equal(LightLevel.darknessOf('on'), 0);
  assert.equal(LightLevel.darknessAt({ from: 'on', to: 'off', since: 0 }), 0);
  assert.ok(Math.abs(LightLevel.darknessAt({ from: 'on', to: 'off', since: 0.4 }) - 0.275) < 1e-9);
  assert.equal(LightLevel.darknessAt({ from: 'on', to: 'off', since: 2 }), 0.55);
  const ramp = Array.from({ length: 25 }, (_v, i) => LightLevel.darknessAt({ from: 'off', to: 'on', since: i / 30 }));
  assert.ok(ramp.every((value, i) => i === 0 || value <= ramp[i - 1]!), 'never reverses inside one change');
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/domain/stage/`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `ElementMotion.ts`, `MoveTiming`, `WindSway` and `LightLevel` with the formulas above**

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test test/domain/stage/ && npm run verify`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add core/src/domain/safety/ElementMotion.ts core/src/domain/stage core/test/domain/stage
git commit -m "safety: motion limits for props and animals (travel, throws, wind sway, lights)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- core/src/domain/safety/ElementMotion.ts core/src/domain/stage core/test/domain/stage
```

---

### Task 3: Element placement and move paths

**Files:**
- Modify: `core/src/domain/scenario/Placement.ts` (new `static soloHeightOf(aspect)`)
- Create: `core/src/domain/stage/ElementPlacement.ts`, `core/src/domain/stage/MovePath.ts`, `core/src/domain/stage/pathShapes.ts` (one entry per `PathKind`, a `Record`)
- Test: `core/test/domain/stage/ElementPlacement.test.ts`, `core/test/domain/stage/MovePath.test.ts`

**Interfaces:**
- Consumes: `Place`, `PathKind`, `ExtraInScene` (Task 1); `Placement.groundOf`, `Spot` (`domain/scenario/Placement.ts`); `Silhouette.through` (`domain/drawing/Silhouette.ts`).
- Produces:
  ```ts
  Placement.soloHeightOf(aspect: AspectRatio): number // spot height of one character alone: sizes[0].height × frame height
  export const BODY_SHARE = (590 - 37) / 630; // a person's drawing inside the shared rig frame (Stance STANDARD: soles 590, head top 37, view box 630)
  export class ElementPlacement {
    static pointOf(place: Place, aspect: AspectRatio): Point;     // video px
    static placeOf(point: Point, aspect: AspectRatio): Point;     // video px → frame fractions
    static characterHeight(aspect: AspectRatio): number;          // soloHeightOf × BODY_SHARE
    static extraSpot(extra: ExtraInScene, id: string, aspect: AspectRatio): Spot; // feet at pointOf(position), height soloHeightOf × (scale ?? 1)
  }
  export type PathRequest = Readonly<{ kind: PathKind; from: Point; to?: Point; points?: readonly Point[]; aspect: AspectRatio }>; // px
  export class MovePath {
    static of(request: PathRequest): MovePath;   // DomainError `o trajeto "arc" precisa de "to"` for arc/bounce without `to`
    pointAt(progress: number): Point;            // by arc length, 0 → start, 1 → end
    length(): number;                            // in frame widths
    start(): Point; end(): Point;
    leavesFrame(): boolean;                      // exits and fly-across end off screen
  }
  ```

Named positions, as frame fractions (both aspects):

| Position | x | y |
|---|---|---|
| `far-left`, `left`, `center`, `right`, `far-right` | 0.1, 0.3, 0.5, 0.7, 0.9 | the ground (`Placement.groundOf`) |
| `sky-left`, `sky-center`, `sky-right` | 0.25, 0.5, 0.75 | 0.24, 0.2, 0.24 |

An extra's side comes from `direction`, otherwise from the frame half (as `Placement` does).

Path shapes (W, H = frame width and height; the off-screen margin is 0.15 W):

| Kind | Geometry |
|---|---|
| `enter-left` / `enter-right` | from (−0.15 W, to.y) / (1.15 W, to.y) to `to` (default: the element's own place) |
| `exit-left` / `exit-right` | from `from` to (−0.15 W, from.y) / (1.15 W, from.y) |
| `arc` | quadratic, control at (midpoint x, min(from.y, to.y) − 0.25 H) |
| `fly-across` | from the frame side nearer `from` (−0.15 W if from.x ≤ W/2, else 1.15 W) at from.y, across to the other side, with a ±0.03 H wave of one period |
| `fall` | straight down to the ground under `from` |
| `bounce` | two hops to `to`: 0.2 H high, then 0.08 H high from 70% of the way |
| `points` | through each point (px), smoothed with `Silhouette.through(points, false)` |

Lengths are measured on a 64-sample polyline.

- [ ] **Step 1: Write the failing tests**

```ts
const WIDE = AspectRatio.of('16:9'); const TALL = AspectRatio.of('9:16');
test('named positions stand on the ground; sky positions float; points are fractions of the frame', () => {
  assert.deepEqual(ElementPlacement.pointOf('center', WIDE), { x: 960, y: 820.8 });
  assert.deepEqual(ElementPlacement.pointOf('far-left', TALL), { x: 108, y: 1315.2 });
  assert.deepEqual(ElementPlacement.pointOf('sky-center', WIDE), { x: 960, y: 216 });
  assert.deepEqual(ElementPlacement.pointOf({ x: 0.5, y: 0.5 }, WIDE), { x: 960, y: 540 });
  assert.deepEqual(ElementPlacement.placeOf({ x: 960, y: 540 }, WIDE), { x: 0.5, y: 0.5 });
});
test('a drawn person is the solo spot height times the body share', () => {
  assert.ok(Math.abs(ElementPlacement.characterHeight(WIDE) - 691.2 * (553 / 630)) < 1e-6);
});
test('an extra stands on its place, faces its direction, scaled from the solo spot', () => {
  const spot = ElementPlacement.extraSpot({ animal: 'cat', position: 'far-right', scale: 0.5, direction: 'left' }, 'cat', WIDE);
  assert.deepEqual(spot, { character: 'cat', x: 1728, y: 820.8, height: 345.6, side: -1 });
});
```

```ts
const path = (kind: PathKind, extra: Partial<PathRequest> = {}) => MovePath.of({ kind, from: { x: 960, y: 800 }, aspect: WIDE, ...extra });
test('an entrance comes from off screen to its place; an exit leaves the frame', () => {
  const entering = path('enter-left', { to: { x: 960, y: 800 } });
  assert.deepEqual(entering.start(), { x: -288, y: 800 }); assert.deepEqual(entering.end(), { x: 960, y: 800 });
  const leaving = path('exit-right');
  assert.equal(leaving.end().x, 1.15 * 1920); assert.ok(Math.abs(leaving.length() - 0.65) < 1e-6); assert.equal(leaving.leavesFrame(), true);
});
test('an arc rises above both ends; a fall lands on the ground; a bounce ends at its target', () => {
  const arc = path('arc', { to: { x: 1500, y: 300 } });
  assert.ok(arc.pointAt(0.5).y < 300);
  assert.equal(path('fall', { from: { x: 400, y: 200 } }).end().y, 820.8);
  assert.deepEqual(path('bounce', { to: { x: 1500, y: 800 } }).end(), { x: 1500, y: 800 });
});
test('fly-across goes away from the side the element is on', () => {
  assert.equal(path('fly-across', { from: { x: 300, y: 300 } }).end().x, 1.15 * 1920);
  assert.equal(path('fly-across', { from: { x: 1500, y: 300 } }).end().x, -0.15 * 1920);
});
test('a points path passes through every point', () => {
  const points = [{ x: 400, y: 400 }, { x: 900, y: 300 }, { x: 1400, y: 500 }];
  const through = path('points', { from: points[0], points });
  for (const point of points) {
    const nearest = Math.min(...Array.from({ length: 201 }, (_v, i) => Math.hypot(through.pointAt(i / 200).x - point.x, through.pointAt(i / 200).y - point.y)));
    assert.ok(nearest < 3, JSON.stringify(point));
  }
});
test('an arc without a target is a readable refusal', () => assert.throws(() => path('arc'), /o trajeto "arc" precisa de "to"/));
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/domain/stage/ElementPlacement.test.ts test/domain/stage/MovePath.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `Placement.soloHeightOf`, `ElementPlacement`, the path-shape registry in `pathShapes.ts` and `MovePath`**

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test test/domain/stage/ test/domain/scenario/Placement.test.ts && npm run verify`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add core/src/domain/scenario/Placement.ts core/src/domain/stage core/test/domain/stage
git commit -m "stage: named element positions and safe move paths" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- core/src/domain/scenario/Placement.ts core/src/domain/stage core/test/domain/stage
```

---

### Task 4: Stage state over the lines (the symbolic fold)

**Files:**
- Create: `core/src/domain/stage/StageState.ts`, `core/src/domain/stage/elementList.ts`, `core/src/domain/stage/stageInteractions.ts`, `core/src/domain/stage/moveEnds.ts`
- Test: `core/test/domain/stage/StageState.test.ts`, `core/test/domain/stage/elementList.test.ts`

**Interfaces:**
- Consumes: Task 1 types, `ElementPlacement` (Task 3), `Placement.for`.
- Produces:
  ```ts
  // elementList.ts
  export const propIdOf = (prop: PropInScene): string => prop.id ?? prop.prop;
  export const extraIdOf = (extra: ExtraInScene): string => extra.id ?? extra.animal;
  export function mergedById<T>(list: readonly T[], changes: readonly ElementChange<T>[], idOf: (item: T) => string): T[];
  // StageState.ts
  export type ElementKind = 'character' | 'prop' | 'extra';
  export class StageState {
    static of(scene: ScenarioScene, aspect: AspectRatio): StageState;
    apply(changes: StageChanges): StageState;
    applyAll(list: readonly StageChanges[]): StageState;
    kindOf(id: string): ElementKind | undefined;
    prop(id: string): PropInScene | undefined;
    extra(id: string): ExtraInScene | undefined;
    problems(): readonly string[];      // every problem met so far, in order
    toScene(): ScenarioScene;           // characters, props, extras, lights and wind as they end
  }
  ```

One `StageChanges` applies in a fixed order:
1. `props` and `extras` merge by id. A change with only an `id` and fields edits the element, and `remove: true` takes it out.
2. `hold`, then `give`, then `throw`, then `open`.
3. `lights` and `wind`. A wind of strength 0 clears the wind.
4. `moves`, which are recorded by their end state. `point` changes no state.

The end states (`moveEnds.ts`):

| Case | End state |
|---|---|
| `exit-*` and `fly-across` | remove the element: a prop, an extra, or a character from `characters` |
| `enter-*` | the element's place becomes `to`, or stays its own |
| `arc`, `bounce` | the place of `to`. A character id as `to` means that character now holds the prop (`at: { of: id }`). A prop or extra id means that element's place. |
| `fall` | the ground under the start: the start's x fraction, at `y = ground / height` |
| `points` | the last point |
| any move of a prop | drops its `at` |

The interactions:
- `hold` sets `at: { of: character, anchor: 'hand' }`.
- `give` sets `at: { of: to }`, and only if the prop is with `from`.
- `throw` with a character `to` sets `at: { of: to }`. With a place `to`, it sets that place. Without `to`, the prop lands on the ground 0.25 W ahead of the thrower, on the side the thrower faces in `Placement`.
- `open` sets `open: !closed`.

A problem never throws: the event is skipped, and its message is kept. The messages (pt-BR, exact):
- `"<id>" não está em cena nesta fala`: an unknown `who`, `prop`, `character`, `from`, `to` id or change id.
- `"<id>" é novo e precisa de "prop" e "position" (ou "at")`. For extras: `"<id>" é novo e precisa de "animal" e "position"`.
- `id "<id>" repetido em cena: dê um "id" diferente a cada um`: a duplicate across characters, props and extras.
- `"<id>" é nome de posição: use outro id`: an element id that is in `ELEMENT_POSITIONS`.
- `"<prop>" não está com <from>`: a give from someone who does not hold it.

- [ ] **Step 1: Write the failing tests**

```ts
const WIDE = AspectRatio.of('16:9');
const FIELD: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }],
  props: [{ prop: 'kite', id: 'k1', at: { of: 'nina' } }, { prop: 'ball', position: 'center' }] };
const stage = (scene: ScenarioScene = FIELD) => StageState.of(scene, WIDE);

test('beat changes edit, add and remove elements by id, keeping the rest', () => {
  const after = stage().apply({ props: [{ id: 'k1', colors: { main: '#ff0000' } }, { id: 'ball', remove: true }, { id: 'b2', prop: 'balloon', position: 'sky-left' }] }).toScene();
  assert.deepEqual(after.props, [{ prop: 'kite', id: 'k1', at: { of: 'nina' }, colors: { main: '#ff0000' } }, { id: 'b2', prop: 'balloon', position: 'sky-left' }]);
});
test('hold, give and throw pass a prop from hand to hand', () => {
  const given = stage().apply({ give: { from: 'nina', to: 'pino', prop: 'k1' } });
  assert.deepEqual(given.prop('k1')?.at, { of: 'pino' });
  const thrown = given.apply({ throw: { character: 'pino', prop: 'k1', to: 'nina' } });
  assert.deepEqual(thrown.prop('k1')?.at, { of: 'nina' });
  assert.deepEqual(stage().apply({ hold: { character: 'pino', prop: 'ball' } }).prop('ball')?.at, { of: 'pino', anchor: 'hand' });
});
test('a throw without a target lands on the ground ahead of the thrower', () => {
  const landed = stage().apply({ throw: { character: 'nina', prop: 'k1' } }).prop('k1');
  assert.equal(landed?.at, undefined);
  // nina stands at 0.28 of the width (two characters in 16:9) and faces right: 0.25 ahead, on the ground line (0.76)
  const { x, y } = landed?.position as { x: number; y: number };
  assert.ok(Math.abs(x - 0.53) < 1e-9 && Math.abs(y - 0.76) < 1e-9);
});
test('moves end where their path ends: exits remove, arcs land on the target, falls reach the ground', () => {
  assert.equal(stage().apply({ moves: [{ who: 'ball', path: 'exit-right' }] }).prop('ball'), undefined);
  assert.equal(stage().apply({ moves: [{ who: 'ball', path: 'arc', to: 'sky-center' }] }).prop('ball')?.position, 'sky-center');
  const fallen = stage({ ...FIELD, props: [{ prop: 'balloon', id: 'b', position: { x: 0.4, y: 0.2 } }] }).apply({ moves: [{ who: 'b', path: 'fall' }] });
  const ground = fallen.prop('b')?.position as { x: number; y: number };
  assert.ok(ground.x === 0.4 && Math.abs(ground.y - 0.76) < 1e-9);
  assert.deepEqual(stage().apply({ moves: [{ who: 'pino', path: 'exit-right' }] }).toScene().characters, [{ character: 'nina', position: 'left' }]);
});
test('lights, wind and open doors persist until changed', () => {
  const night = stage().apply({ lights: 'off', wind: { strength: 0.6, from: 'right' } }).apply({});
  assert.equal(night.toScene().lights, 'off'); assert.deepEqual(night.toScene().wind, { strength: 0.6, from: 'right' });
  assert.equal(night.apply({ wind: { strength: 0 } }).toScene().wind, undefined);
  const door = stage({ ...FIELD, props: [{ prop: 'door', position: 'far-left' }] }).apply({ open: { prop: 'door' } });
  assert.equal(door.prop('door')?.open, true);
});
test('missing, duplicate and position-named ids are problems, and the event is skipped', () => {
  const state = stage().apply({ moves: [{ who: 'ghost', path: 'fall' }] }).apply({ hold: { character: 'nina', prop: 'gone' } });
  assert.deepEqual(state.problems(), ['"ghost" não está em cena nesta fala', '"gone" não está em cena nesta fala']);
  assert.deepEqual(stage({ ...FIELD, props: [{ prop: 'kite', position: 'left' }, { prop: 'kite', position: 'right' }] }).problems(), ['id "kite" repetido em cena: dê um "id" diferente a cada um']);
  assert.deepEqual(stage({ ...FIELD, props: [{ prop: 'kite', id: 'nina', position: 'left' }] }).problems(), ['id "nina" repetido em cena: dê um "id" diferente a cada um']);
  assert.deepEqual(stage({ ...FIELD, props: [{ prop: 'kite', id: 'left', position: 'left' }] }).problems(), ['"left" é nome de posição: use outro id']);
  assert.deepEqual(stage().apply({ props: [{ id: 'new-one' }] }).problems(), ['"new-one" é novo e precisa de "prop" e "position" (ou "at")']);
  assert.deepEqual(stage().apply({ give: { from: 'pino', to: 'nina', prop: 'k1' } }).problems(), ['"k1" não está com pino']);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/domain/stage/StageState.test.ts test/domain/stage/elementList.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `mergedById`, `StageState`, the interactions in `stageInteractions.ts` (a `Record` from interaction field to handler) and the end states in `moveEnds.ts` (a `Record<PathKind, …>`)**

`StageState` keeps two fields: `#scene` (the `ScenarioScene` so far, with the aspect folded into a closure or a small value object) and `#problems`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test test/domain/stage/ && npm run verify`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add core/src/domain/stage core/test/domain/stage
git commit -m "stage: element state that persists across lines (merge by id, hand-offs, move end states)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- core/src/domain/stage core/test/domain/stage
```

---

### Task 5: Stage events on the timeline

**Files:**
- Create: `core/src/domain/stage/StageEvents.ts`, `core/src/domain/stage/StageTrack.ts`
- Modify: `core/src/domain/timeline/Beats.ts` (stage fields are not scene fields), `core/src/domain/timeline/VideoProps.ts` (`SegmentJson.events?`), `core/src/domain/timeline/LineSegment.ts` (`events`, `SegmentContext.aspect`, `sceneAfter` through `StageState`), `core/src/application/use-cases/BuildTimeline.ts` (aspect in the context), `core/src/domain/video/SceneRuns.ts` (`SceneOnScreen.stage`), `core/src/presentation/scenes/SceneRegistry.ts` (`SceneProps.stage?`), `core/src/presentation/remotion/Video.tsx` (passes `stage`), `core/src/presentation/remotion/previewScene.ts` and `ScenePreview.tsx` (optional `events`)
- Create: `core/test/fixtures/minimal-project/expected-segments.json`. This is a snapshot of `BuildTimeline` on the fixture, taken **before** any change.
- Test: `core/test/domain/timeline/Beats.test.ts`, `core/test/domain/stage/StageEvents.test.ts`, `core/test/application/BuildTimeline.test.ts` (add), `core/test/domain/video/SceneRuns.test.ts` (add)

**Interfaces:**
- Consumes: `StageState` (Task 4), `STAGE_CHANGE_FIELDS` and `Line.stageChanges()` (Task 1), `BeatJson`.
- Produces:
  ```ts
  export type StageEventJson = Readonly<{ frame: number; changes: StageChanges }>;        // frame relative to the segment (SegmentJson.events) or to the scene run (StageTrack)
  export function stageEventsOf(line: Line, beats: readonly BeatJson[]): StageEventJson[]; // the line's own changes at frame 0, then each beat that has stage fields, at its frame
  export type StageTrack = Readonly<{ base: ScenarioScene; events: readonly StageEventJson[]; frame: number }>; // frames counted from the run start (video frames)
  export function stillTrack(scene: ScenarioScene, frame: number): StageTrack;           // no events: previews and sheets
  SegmentJson.events?: StageEventJson[];   // absent in props from before this phase
  SegmentContext.aspect: AspectRatio;
  SceneOnScreen.stage?: StageTrack;        // only for a scenario run; base = the run's first segment scene
  SceneProps.stage?: StageTrack;
  ScenePreviewProps.events?: StageEventJson[];
  ```

`SceneRuns.sceneAt` shifts each segment's events into the run: `run frame = clock.toVideo(segment.start + event.frame) − run.from`.

`LineSegment.sceneAfter()` changes for a scenario only. It becomes `StageState.of(beats.appliedTo(scene), aspect).applyAll(events.map(({ changes }) => changes)).toScene()`. A lesson scene is untouched.

`Beats.appliedUntil` and `lastSceneChangeUntil` ignore `STAGE_CHANGE_FIELDS`. The Studio's `BeatScene.tsx` keeps showing those fields in the beat's JSON box, unchanged.

- [ ] **Step 1: Take the snapshot, then write the failing tests**

Run the current `BuildTimeline` on `test/fixtures/minimal-project` with the fixture's voices (as `BuildTimeline.test.ts` does). Write its `segments` to `test/fixtures/minimal-project/expected-segments.json`.

```ts
// Beats.test.ts
test('stage fields in a beat never land in the resolved scene', () => {
  const beats = Beats.fromJson([{ frame: 10, changes: { props: [{ id: 'k', remove: true }], lights: 'off' } }]);
  assert.deepEqual(beats.appliedTo(SCENE), SCENE);
  assert.equal(beats.lastSceneChangeUntil(20), undefined);
});
// StageEvents.test.ts
test('a line fires its own stage changes at its start and each beat at its frame', () => {
  const line = Line.of(NINA, { id: '01', chapter: Chapter.of(1), text: 'Olha [lá].', moves: [{ who: 'ball', path: 'fall' }], beats: [{ hold: { character: 'nina', prop: 'ball' } }] });
  assert.deepEqual(stageEventsOf(line, [{ frame: 12, changes: { hold: { character: 'nina', prop: 'ball' } } }]),
    [{ frame: 0, changes: { moves: [{ who: 'ball', path: 'fall' }] } }, { frame: 12, changes: { hold: { character: 'nina', prop: 'ball' } } }]);
  assert.deepEqual(stageEventsOf(Line.of(NINA, { id: '02', chapter: Chapter.of(1), text: 'Oi.' }), []), []);
});
// BuildTimeline.test.ts (add)
test('a script without stage fields builds the same segments as before, with no events', async () => {
  const props = await buildMinimalProject();
  const expected = JSON.parse(await readFile(new URL('../fixtures/minimal-project/expected-segments.json', import.meta.url), 'utf8'));
  assert.deepEqual(props.segments.map(({ events, ...rest }) => (assert.deepEqual(events, []), rest)), expected);
});
test('the next line inherits the stage as the moves left it', async () => {
  // line 1 opens a field scene with a ball at center and moves it out with exit-right; line 2 inherits
  const props = await buildLines([{ scene: FIELD_WITH_BALL, moves: [{ who: 'ball', path: 'exit-right' }] }, {}]);
  assert.equal((props.segments[1]!.scene as ScenarioScene).props, undefined);
  assert.deepEqual(props.segments[0]!.events, [{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right' }] } }]);
});
// SceneRuns.test.ts (add)
test('a run gathers its segments\' events in run frames; old segments without events give none', () => {
  // two segments on the same sceneKey; the second has an event at its frame 5
  const onScreen = SceneRuns.of(VIDEO_WITH_EVENTS, clock).sceneAt(run, 0);
  assert.deepEqual(onScreen.stage?.events, [{ frame: clock.toVideo(SECOND_START + 5) - run.from, changes: { lights: 'off' } }]);
  assert.deepEqual(SceneRuns.of(OLD_VIDEO, clock).sceneAt(oldRun, 0).stage?.events, []);
});
```

Build the fixtures with the helpers in `test/domain/video/videoFixtures.ts` and `test/application/BuildTimeline.test.ts`, extending them where needed.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/domain/timeline/Beats.test.ts test/domain/stage/StageEvents.test.ts test/application/BuildTimeline.test.ts test/domain/video/SceneRuns.test.ts`
Expected: FAIL. There is no `events`, and `props` leaks into the resolved scene.

- [ ] **Step 3: Implement `stageEventsOf`, `StageTrack`/`stillTrack`, the `Beats` filter, the `LineSegment` and `BuildTimeline` changes, `SceneOnScreen.stage`, and pass `stage` from `Video.tsx` and `ScenePreview.tsx` (`stillTrack` plus the preview's `events`)**

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm run verify`
Expected: PASS, including the snapshot test and `examples.test.ts`.

- [ ] **Step 5: Commit**

```bash
git add core/src/domain/stage core/src/domain/timeline/Beats.ts core/src/domain/timeline/VideoProps.ts core/src/domain/timeline/LineSegment.ts core/src/application/use-cases/BuildTimeline.ts core/src/domain/video/SceneRuns.ts core/src/presentation/scenes/SceneRegistry.ts core/src/presentation/remotion/Video.tsx core/src/presentation/remotion/previewScene.ts core/src/presentation/remotion/ScenePreview.tsx core/test/fixtures/minimal-project/expected-segments.json core/test/domain core/test/application/BuildTimeline.test.ts
git commit -m "stage: stage events on the timeline, and the scene a line inherits keeps the stage" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <the same paths>
```

---

### Task 6: The prop asset format, the library build and `PropView` (with the reference item `ball`)

**Files:**
- Create: `core/src/domain/stage/ElementFacts.ts`, `core/src/domain/stage/PartPose.ts`, `core/src/domain/stage/PropFrame.ts`
- Create: `core/src/presentation/props/PropArt.ts`, `core/src/presentation/props/svgAsset.ts`, `core/src/presentation/props/propPaint.ts`, `core/src/presentation/props/propLibrary.ts`, `core/src/presentation/props/PropView.tsx`
- Create: `core/src/presentation/cli/library/sidecarSchema.ts`, `core/src/presentation/cli/library/buildLibrary.ts`
- Generated (committed): `core/src/presentation/props/library/propLibrary.generated.ts`
- Create: `core/library/props/toys/ball.svg`, `core/library/props/toys/ball.json`
- Create: `core/src/presentation/remotion/LibrarySheet.tsx`. Modify: `core/src/presentation/remotion/Root.tsx` (register `LibrarySheet`).
- Modify: `core/package.json` (script `"library": "node src/presentation/cli/library/buildLibrary.ts"`), `core/eslint.config.js` (ignore `src/**/*.generated.ts`), `core/README.md` ("Para quem desenvolve o motor": a short "Biblioteca de objetos" paragraph with the format below and `npm run library`)
- Test: `core/test/presentation/props/svgAsset.test.ts`, `core/test/presentation/props/buildLibrary.test.ts`, `core/test/presentation/props/propLibrary.test.ts`, `core/test/domain/stage/PropFrame.test.ts`, fixtures `core/test/fixtures/library/props/toys/sample.svg` and `sample.json` (plus broken variants written inside the tests)

**Interfaces:**
- Consumes: `Silhouette.parse`, `Silhouette.ellipse`, `Silhouette.roundedRect`, `ChalkLine`/`CHALK`, `PROP_MOTIONS`, `PROP_LAYERS`, `ANIMAL_MOTIONS`, `Rectangle`, `ParameterValue`, `GalleryGrid`, `sheetParts.tsx` (`BOARD`, `FONT`, `INK`).
- Produces:
  ```ts
  // domain/stage/ElementFacts.ts
  export const PROP_GROUPS = ['home', 'school-office', 'toys', 'food', 'nature', 'transport', 'eras'] as const;
  export const BODY_PLANS = ['quadruped', 'bird', 'swimmer', 'insect'] as const;
  export const GRIP = 'grip';
  export type Names = Readonly<{ 'pt-BR': string; en: string }>;
  export type Tags = Readonly<{ 'pt-BR': readonly string[]; en: readonly string[] }>;
  export type MotionSpec = Readonly<{ parts?: readonly string[]; angle?: number; squeeze?: number }>;
  export type PropFacts = Readonly<{
    id: string; names: Names; group: PropGroup; tags: Tags; size: number /* × a drawn person's height */;
    viewBox: Rectangle; ground: Point; anchors: Readonly<Record<string, Point>>; colors: Readonly<Record<string, string>>;
    motions: Readonly<Partial<Record<PropMotion, MotionSpec>>>; wind?: PropMotion; travel?: PropMotion; layer: PropLayer;
  }>;
  export type AnimalFacts = Readonly<{ id: string; names: Names; group: BodyPlan; tags: Tags; rig: string; parameters: Readonly<Record<string, ParameterValue>>; motions: readonly AnimalMotion[]; travel: AnimalMotion; colors: readonly string[] }>;
  export type ElementLookup = Readonly<{ prop(id: string): PropFacts | undefined; animal(id: string): AnimalFacts | undefined }>;
  // domain/stage/PartPose.ts: what a motion does to one part; '' is the whole item (around `ground`)
  export type PartPose = Readonly<{ rotate?: number; dy?: number; scaleX?: number; opacity?: number }>;
  export type PartPoses = Readonly<Record<string, PartPose>>;
  // domain/stage/PropFrame.ts: like Stance, for a prop drawn `height` px tall with its ground point at `ground`
  export class PropFrame { static of(facts: PropFacts): PropFrame; rectangleFor(ground: Point, height: number): Rectangle; pointFor(ground: Point, height: number, local: Point): Point; groundFor(anchor: string, at: Point, height: number): Point }
  // presentation/props/PropArt.ts
  export type Paint = Readonly<{ slot: string }> | Readonly<{ color: string }> | 'none';
  export type PropShape = Readonly<{ d: string; fill: Paint; stroke?: Readonly<{ paint: Paint; width: number }>; chalk: boolean; opacity?: number }>;
  export type PropPart = Readonly<{ id: string; pivot?: Point; shapes: readonly PropShape[]; parts: readonly PropPart[] }>;
  export type PropArt = Readonly<{ shapes: readonly PropShape[]; parts: readonly PropPart[] }>;
  export type PropAsset = PropFacts & Readonly<{ art: PropArt }>;
  // presentation/props/svgAsset.ts
  export function parsePropSvg(text: string, file: string): Readonly<{ viewBox: Rectangle; art: PropArt; parts: readonly string[]; slots: readonly string[] }>;
  // presentation/cli/library/buildLibrary.ts
  export async function readLibrary(folder: string): Promise<PropAsset[]>;   // sorted by id
  export function libraryModule(assets: readonly PropAsset[]): string;        // the generated file's exact text
  // presentation/props/propLibrary.ts
  export const PROP_ASSETS: readonly PropAsset[]; export function propAsset(id: string): PropAsset | undefined;
  // presentation/props/PropView.tsx
  export type PropViewProps = Readonly<{ asset: PropAsset; height: number; seed: string; chalk: number; colors?: Readonly<Record<string, string>>; poses?: PartPoses; side?: -1 | 1 }>;
  export const PropView: FC<PropViewProps>; // an <svg> `height` px tall, sized by the view box, overflow visible; the caller positions it with PropFrame.rectangleFor
  // presentation/remotion/LibrarySheet.tsx
  export type LibrarySheetProps = Readonly<{ title: string; kind: 'props'; ids: readonly string[] }>; // Task 18 adds kind 'animals'
  ```

**The asset format (the artists' contract):**
- **SVG subset.** The root is `<svg xmlns="http://www.w3.org/2000/svg" viewBox="minX minY width height">`. Allowed elements are `<g id="<part>" data-pivot="x y">` (nesting allowed, ids unique), `<path d>`, `<ellipse cx cy rx ry>`, `<circle cx cy r>` and `<rect x y width height rx?>`. The last three are converted to path data with `Silhouette.ellipse`/`roundedRect`.
- **Paths.** Path data follows `PathData` rules: one `M`, and absolute `M L H V C Q Z` only (lowercase or arc commands are refused).
- **Paint.** `fill` is `var(--c-<slot>)`, `#rrggbb` or `none`. A line is `fill="none"` with `stroke="var(--c-<slot>)"` (or a hex) and a `stroke-width`. `data-chalk="none"` turns a shape's chalk outline off, and `opacity` is allowed. No text, no images, no gradients, no `transform`. Any other element or attribute is an error `<file>: <element> não é aceito (use g, path, ellipse, circle, rect)` or `<file>: atributo "<name>" não é aceito em <element>`.
- **Sidecar `<id>.json`**, validated by `sidecarSchema` (strict):
  ```json
  { "id": "ball", "names": { "pt-BR": "bola", "en": "ball" }, "group": "toys",
    "tags": { "pt-BR": ["brinquedo", "jogo", "futebol"], "en": ["toy", "game", "football"] },
    "size": 0.18, "ground": { "x": 50, "y": 100 }, "anchors": { "grip": { "x": 50, "y": 50 } },
    "colors": { "main": "#e8553f", "accent": "#f6e7c8" }, "motions": { "spin": { "parts": ["ball"] } },
    "travel": "spin", "layer": "front" }
  ```
  `wind`, `travel` and `layer` are optional, and `layer` defaults to `front`. The file name equals `id`, and the folder equals `group`.
- **Build errors** (each names the file): a slot used in the SVG without a default in `colors` gives `cor "<slot>" usada no desenho sem valor em "colors"`. A motion part missing from the SVG gives `o movimento "<motion>" usa a parte "<part>", que o desenho não tem`. An anchor or ground point outside the view box gives `"<name>" fica fora do viewBox`.
- **Drawing.** A shape with a fill draws the fill, then a `ChalkLine` around it in `CHALK`, unless `chalk` is false. A stroke-only shape draws a `ChalkLine` in its stroke paint and width. The seed is `${seed}/${part}/${index}`. The chalk width is passed in px (`chalk`) and converted to prop units by `height / viewBox.height`. A part's pose is applied with `transform` around its `pivot`, and `''` around `ground`.

- [ ] **Step 1: Write the failing tests**

```ts
// svgAsset.test.ts
test('the subset parses: view box, nested parts with pivots, slot paints, circles as path data', async () => {
  const parsed = parsePropSvg(await readFile(SAMPLE_SVG, 'utf8'), 'sample.svg');
  assert.deepEqual(parsed.viewBox, { x: 0, y: 0, width: 100, height: 100 });
  assert.deepEqual(parsed.parts, ['lid', 'knob']);
  assert.deepEqual(parsed.slots.sort(), ['accent', 'main']);
  const knob = parsed.art.parts[0]!.parts[0]!;
  assert.deepEqual(knob.pivot, { x: 50, y: 20 });
  assert.doesNotThrow(() => Silhouette.parse(knob.shapes[0]!.d)); // a <circle> became absolute path data
});
test('anything outside the subset is refused, naming the file', () => {
  assert.throws(() => parsePropSvg('<svg viewBox="0 0 10 10"><text>oi</text></svg>', 'bad.svg'), /bad\.svg: text não é aceito \(use g, path, ellipse, circle, rect\)/);
  assert.throws(() => parsePropSvg('<svg viewBox="0 0 10 10"><path d="m 0 0 l 5 5 z" fill="#ffffff"/></svg>', 'rel.svg'), /rel\.svg/);
  assert.throws(() => parsePropSvg('<svg viewBox="0 0 10 10"><path d="M0 0 L5 5 Z" fill="red"/></svg>', 'red.svg'), /red\.svg/);
  assert.throws(() => parsePropSvg('<svg viewBox="0 0 10 10"><path d="M0 0 L5 5 Z" transform="rotate(4)"/></svg>', 'tr.svg'), /atributo "transform" não é aceito em path/);
});
// buildLibrary.test.ts
test('the library reads each svg with its sidecar into an asset', async () => {
  const [sample] = await readLibrary(FIXTURE_LIBRARY);
  assert.equal(sample!.id, 'sample'); assert.equal(sample!.layer, 'front'); assert.deepEqual(sample!.viewBox, { x: 0, y: 0, width: 100, height: 100 });
});
test('a slot without a default, a motion on a missing part or an anchor outside the view box is a readable error', async () => {
  await assert.rejects(readLibrary(await brokenLibrary({ colors: { main: '#ffffff' } })), /cor "accent" usada no desenho sem valor em "colors"/);
  await assert.rejects(readLibrary(await brokenLibrary({ motions: { spin: { parts: ['wheel'] } } })), /o movimento "spin" usa a parte "wheel", que o desenho não tem/);
  await assert.rejects(readLibrary(await brokenLibrary({ anchors: { grip: { x: 500, y: 5 } } })), /"grip" fica fora do viewBox/);
  await assert.rejects(readLibrary(await brokenLibrary({ id: 'other' })), /sample\.json/);
});
// propLibrary.test.ts
test('the generated module is up to date with core/library (run npm run library)', async () => {
  const expected = libraryModule(await readLibrary(fileURLToPath(new URL('../../../library/props', import.meta.url))));
  assert.equal(await readFile(GENERATED, 'utf8'), expected);
});
test('every library item is complete and drawable', () => {
  const ids = PROP_ASSETS.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  for (const asset of PROP_ASSETS) {
    assert.ok(asset.names['pt-BR'] && asset.names.en, asset.id);
    assert.ok(asset.tags['pt-BR'].length > 0 && asset.tags.en.length > 0, asset.id);
    assert.ok(asset.size > 0 && asset.size <= 3, asset.id);
    assert.ok(PROP_GROUPS.includes(asset.group), asset.id);
    allShapes(asset.art).forEach(({ d }) => assert.doesNotThrow(() => Silhouette.parse(d), asset.id));
  }
});
// PropFrame.test.ts
test('a prop stands on its ground point, scaled to its height', () => {
  const frame = PropFrame.of(FACTS); // viewBox 0 0 100 100, ground (50, 100), anchors.grip (50, 50)
  assert.deepEqual(frame.rectangleFor({ x: 500, y: 800 }, 200), { x: 400, y: 600, width: 200, height: 200 });
  assert.deepEqual(frame.pointFor({ x: 500, y: 800 }, 200, { x: 50, y: 50 }), { x: 500, y: 700 });
  assert.deepEqual(frame.groundFor('grip', { x: 300, y: 300 }, 200), { x: 300, y: 400 });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/presentation/props/ test/domain/stage/PropFrame.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement the facts, `PropFrame`, the SVG subset parser, the sidecar schema, `readLibrary`/`libraryModule` (sorted by id, deterministic `JSON.stringify(…, null, 2)` inside a fixed header comment that says "generated by npm run library: do not edit"), `propLibrary.ts` and `PropView`**

The parser works on the constrained subset only: an attribute regex per tag, and a small tag tokenizer for `<g>…</g>` nesting. It needs no XML dependency.

- [ ] **Step 4: Draw the reference item `ball` and generate the library**

`ball.svg` has a 100×100 view box, with the ground at the bottom center (50, 100). It contains one part `ball`, with its pivot at the center (50, 50). The disc uses `var(--c-main)`, and two curved panels use `var(--c-accent)`.

Run: `npm run library`
Expected: `src/presentation/props/library/propLibrary.generated.ts` lists `ball`.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `node --test test/presentation/props/ test/domain/stage/ && npm run verify`
Expected: PASS.

- [ ] **Step 6: `LibrarySheet` and a visual check**

Each card of the `LibrarySheet` shows:
- the item at its default colours;
- the item recoloured, with every slot through `shade(hex, -0.35)` from `rigs/svg.ts`;
- a Gizzy at the shared rig height beside it for scale (`rigModels.get('gizzy')`, `stillState({})`), with the prop's height = `size × ElementPlacement.characterHeight` of a 16:9 frame scaled into the card;
- the id, the pt-BR and en names, and the motions.

The cards sit on a `GalleryGrid`, in 1920×1080, with the title in the header.

Run: `npx remotion still src/presentation/remotion/index.ts LibrarySheet output/library-ball.png --props='{"title":"teste","kind":"props","ids":["ball"]}'`
Then open `output/library-ball.png` with the Read tool.
Expected: the ball has a hand-drawn chalk outline, is about a shin's height next to Gizzy, and its recoloured version is darker.

- [ ] **Step 7: Commit**

```bash
git add core/src/domain/stage core/src/presentation/props core/src/presentation/cli/library core/library core/src/presentation/remotion/LibrarySheet.tsx core/src/presentation/remotion/Root.tsx core/package.json core/eslint.config.js core/README.md core/test/presentation/props core/test/domain/stage core/test/fixtures/library
git commit -m "props: SVG + sidecar asset format, the generated library, PropView and the library sheet (ball)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <the same paths>
```

---

### Task 7: Prop motion presets

**Files:**
- Create: `core/src/domain/stage/PropMotions.ts`, `core/src/domain/stage/propMotionPresets.ts` (a `Record<PropMotion, Preset>`)
- Test: `core/test/domain/stage/PropMotions.test.ts`

**Interfaces:**
- Consumes: `PropFacts`, `MotionSpec`, `PartPoses` (Task 6), `WIND_LIMITS` (Task 2), `MotionMode`.
- Produces:
  ```ts
  export type MotionMoment = Readonly<{ seconds: number; phase: number; windAngle: number; open: number /* 0..1 */; lit: boolean; moving: boolean; mode: MotionMode }>;
  export const PROP_MOTION_PRESETS: Readonly<Record<PropMotion, Readonly<{ hertz: number; amplitude: number }>>>;
  export class PropMotions { static posesOf(facts: PropFacts, own: PropMotion | undefined, moment: MotionMoment): PartPoses; }
  ```

The preset values. `t` is seconds, `φ` is the phase, and `parts` come from the item's `MotionSpec`.

| Motion | Pose | Hertz | Amplitude |
|---|---|---|---|
| `sway` | `rotate = 4·sin(2π·0.4·t + φ)` on the parts, or on `''` | 0.4 | 4 |
| `flutter` | `rotate = 10·sin(2π·0.8·t + φ)` on the parts | 0.8 | 10 |
| `spin` | `rotate = 90·t` (degrees) on the parts | 0.25 rev/s | n/a |
| `bob` | `dy = −0.03·viewBox.height·sin(2π·0.3·t + φ)` on `''` | 0.3 | n/a |
| `open` | `rotate = (angle ?? −100)·open`, and when `squeeze` is set, `scaleX = 1 − (1 − squeeze)·open` | n/a | n/a |
| `light` | `opacity = lit ? 1 : 0.25` | n/a | n/a |

Which motions run:
- the item's own `motion`;
- `facts.wind` while `windAngle ≠ 0`. The wind adds `windAngle` to a `sway` and `0.5·windAngle` to a `flutter`. A `spin` turns only while windy, at a speed × |windAngle| / 12;
- `facts.travel` while `moving`;
- `open` and `light` whenever the item has them.

Gentle mode halves the amplitudes of sway, flutter and bob, and the spin speed.

- [ ] **Step 1: Write the failing tests**

```ts
const KITE: PropFacts = { ...FACTS, motions: { flutter: { parts: ['tail'] }, sway: {} }, wind: 'flutter' };
const moment = (extra: Partial<MotionMoment> = {}): MotionMoment => ({ seconds: 0, phase: 0, windAngle: 0, open: 0, lit: true, moving: false, mode: 'standard', ...extra });
const over = (pick: (seconds: number) => number) => Array.from({ length: 301 }, (_v, i) => pick(i / 30));
test('every repeating preset stays at or under the 1 Hz wind cap', () => {
  for (const [motion, preset] of Object.entries(PROP_MOTION_PRESETS)) assert.ok(preset.hertz <= WIND_LIMITS.hertz, motion);
});
test('a flutter waves its parts at most 10° plus half the wind', () => {
  const angles = over((seconds) => PropMotions.posesOf(KITE, 'flutter', moment({ seconds, windAngle: 12 }))['tail']?.rotate ?? 0);
  assert.ok(Math.max(...angles.map(Math.abs)) <= 16 + 1e-9);
});
test('a sway repeats every 2.5 s and gentle motion halves it', () => {
  const sway = (seconds: number, mode: MotionMode = 'standard') => PropMotions.posesOf(KITE, 'sway', moment({ seconds, mode }))['']?.rotate ?? 0;
  assert.ok(Math.abs(sway(0.4) - sway(2.9)) < 1e-9);
  assert.ok(Math.max(...over((seconds) => Math.abs(sway(seconds, 'gentle')))) <= 2 + 1e-9);
});
test('a spin turns 90° a second (45° in gentle motion); an item that spins when it travels spins only while moving', () => {
  const BALL: PropFacts = { ...FACTS, motions: { spin: { parts: ['ball'] } }, travel: 'spin' };
  assert.equal(PropMotions.posesOf(BALL, undefined, moment({ seconds: 1, moving: true }))['ball']?.rotate, 90);
  assert.equal(PropMotions.posesOf(BALL, undefined, moment({ seconds: 1, moving: true, mode: 'gentle' }))['ball']?.rotate, 45);
  assert.equal(PropMotions.posesOf(BALL, undefined, moment({ seconds: 1 }))['ball'], undefined);
});
test('open turns or squeezes its part by how open it is; light dims an unlit part', () => {
  const DOOR: PropFacts = { ...FACTS, motions: { open: { parts: ['leaf'], squeeze: 0.15 } } };
  assert.equal(PropMotions.posesOf(DOOR, undefined, moment({ open: 0 }))['leaf']?.scaleX, 1);
  assert.equal(PropMotions.posesOf(DOOR, undefined, moment({ open: 1 }))['leaf']?.scaleX, 0.15);
  const LAMP: PropFacts = { ...FACTS, motions: { light: { parts: ['glow'] } } };
  assert.equal(PropMotions.posesOf(LAMP, undefined, moment({ lit: false }))['glow']?.opacity, 0.25);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/domain/stage/PropMotions.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the presets registry and `PropMotions.posesOf`, combining poses on the same part by adding rotations and multiplying `scaleX`/`opacity`**

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test test/domain/stage/ && npm run verify`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add core/src/domain/stage/PropMotions.ts core/src/domain/stage/propMotionPresets.ts core/test/domain/stage/PropMotions.test.ts
git commit -m "props: motion presets (sway, flutter, spin, bob, open, light) under the wind cap" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- core/src/domain/stage/PropMotions.ts core/src/domain/stage/propMotionPresets.ts core/test/domain/stage/PropMotions.test.ts
```

---

### Task 8: The scene library port and hands on the rigs

**Files:**
- Create: `core/src/application/ports/SceneLibrary.ts`, `core/src/domain/character/HandReach.ts`, `core/src/domain/stage/closeMatches.ts`
- Modify: `core/src/application/ports/RigCatalog.ts` (`hand`), `core/src/presentation/rigs/RigModel.ts` (`RigDefinition.hand?`), `core/src/presentation/rigs/RigCatalogFromRegistry.ts`, `core/src/presentation/rigs/gizzy/parameters.ts`, `core/src/presentation/rigs/lia-style/parameters.ts`, `core/src/domain/scenario/Stance.ts` (`pointFor`)
- Create: `core/src/presentation/rigs/animals/animalLibrary.ts` (`ANIMAL_LIBRARY: readonly AnimalFacts[] = []` for now), `core/src/presentation/props/SceneLibraryFromCatalog.ts`
- Create: `core/test/doubles/FakeSceneLibrary.ts`. Modify: `core/test/doubles/FakeRigCatalog.ts` (`hand`, plus a second rig `test-animal` without hands).
- Test: `core/test/domain/character/HandReach.test.ts`, `core/test/domain/scenario/Stance.test.ts` (add), `core/test/domain/stage/closeMatches.test.ts`, `core/test/presentation/rigs/RigCatalogFromRegistry.test.ts` (add), `core/test/presentation/props/SceneLibraryFromCatalog.test.ts`

**Interfaces:**
- Consumes: `ElementLookup`, `PropFacts`, `AnimalFacts` (Task 6), `PROP_ASSETS`, `ArmGeometry.for`, gizzy `SHOULDERS`/`ARM` (`rigs/gizzy/measures.ts`), `LiaStyleGeometry` with lia `SHOULDERS`/`ARM`, and `similarity` (`domain/speech/Similarity.ts`).
- Produces:
  ```ts
  export interface SceneLibrary extends ElementLookup { props(): readonly PropFacts[]; animals(): readonly AnimalFacts[]; }
  RigCatalog.hand(rigId: string, pose: Pose): Point | undefined;   // the hand on the side the character faces, in rig units; undefined: no hands
  RigDefinition.hand?: (pose: Pose) => Point;
  export type JointAngles = Readonly<{ shoulder: number; elbow: number; foreshortening?: number }>;
  export type ArmChain = Readonly<{ shoulder: Point; upper: number; fore: number; turn: -1 | 1 }>;
  export class HandReach { static of(angles: JointAngles, chain: ArmChain): Point; }
  Stance.pointFor(spot: Spot, point: Point): Point;                 // rig units → video px, mirrored when spot.side is -1
  export function closeMatches(id: string, known: readonly string[]): string[]; // up to 3, similarity ≥ 0.5, best first
  export class SceneLibraryFromCatalog implements SceneLibrary { constructor(props?: readonly PropFacts[], animals?: readonly AnimalFacts[]); } // defaults: PROP_ASSETS, ANIMAL_LIBRARY
  export const SCENE_LIBRARY: SceneLibrary; // new SceneLibraryFromCatalog(), for the Remotion bundle and the composition
  ```

`HandReach.of` composes two rotations, with R(θ)(x, y) = (x cos θ − y sin θ, x sin θ + y cos θ) and θ in degrees:
- `elbow = shoulder + R(−turn·shoulder°)(0, upper·(foreshortening ?? 1))`
- `hand = elbow + R(−turn·(shoulder° + elbow°))(0, fore)`

Gizzy passes `ArmGeometry.for(pose).right` with `{ shoulder: SHOULDERS.right, upper: ARM.upper, fore: ARM.fore + 10, turn: 1 }`; the `+ 10` is the palm centre. Lia passes `{ shoulder: SHOULDERS.right.rest + arm.shoulder, elbow: arm.elbow }` with `{ shoulder: SHOULDERS.right, upper: ARM.upper, fore: ARM.hand, turn: -1 }`, which matches its `rotate(+…)` drawing.

`FakeSceneLibrary` holds three props and one animal:

| Id | Grip | Size | Colours | Motions | Other |
|---|---|---|---|---|---|
| `ball` | yes | 0.2 | `{ main }` | none | |
| `door` | no | 1 | | `{ open: { parts: ['leaf'], squeeze: 0.15 } }` | layer `behind` |
| `kite` | yes | 0.45 | | `{ flutter: { parts: ['tail'] } }` | wind `flutter` |
| animal `cat` | | | `['coat']` | `['idle', 'walk']` | rig `test-animal`, travel `walk` |

All three props use the view box 0 0 100 100 with the ground at (50, 100). The names (pt-BR / en) are `bola`/`ball`, `porta`/`door`, `pipa`/`kite` and `gato`/`cat`, and the groups are `toys`, `home`, `toys` and `quadruped`.

- [ ] **Step 1: Write the failing tests**

```ts
// HandReach.test.ts (values from the gizzy measures: right shoulder (260, 318), upper 88, fore 84 + 10)
const GIZZY = { shoulder: { x: 260, y: 318 }, upper: 88, fore: 94, turn: 1 } as const;
test('the hanging hand is below the shoulder, a little outward', () => {
  const hand = HandReach.of(ArmGeometry.for('neutral').right, GIZZY);
  assert.ok(Math.abs(hand.x - 272.25) < 0.5 && Math.abs(hand.y - 499.14) < 0.5, JSON.stringify(hand));
});
test('a pointing hand reaches out sideways at shoulder height', () => {
  const hand = HandReach.of(ArmGeometry.for('point').right, GIZZY);
  assert.ok(hand.x > 430 && Math.abs(hand.y - 318) < 25, JSON.stringify(hand));
});
// Stance.test.ts (add)
test('a rig point lands in video px, mirrored for a character facing left', () => {
  const stance = Stance.of({ viewBox: { x: 0, y: 0, width: 100, height: 100 }, feet: { x: 50, y: 100 } });
  assert.deepEqual(stance.pointFor({ character: 'a', x: 500, y: 800, height: 200, side: 1 }, { x: 80, y: 50 }), { x: 560, y: 700 });
  assert.deepEqual(stance.pointFor({ character: 'a', x: 500, y: 800, height: 200, side: -1 }, { x: 80, y: 50 }), { x: 440, y: 700 });
});
// RigCatalogFromRegistry.test.ts (add)
test('gizzy and lia-style have hands; an unknown rig has none', () => {
  const rigs = new RigCatalogFromRegistry(rigRegistry);
  assert.ok(rigs.hand('gizzy', 'neutral')); assert.ok(rigs.hand('lia-style', 'neutral'));
  assert.equal(rigs.hand('nope', 'neutral'), undefined);
});
// closeMatches.test.ts
test('close ids come best first, at most three', () => {
  assert.deepEqual(closeMatches('bal', ['ball', 'balloon', 'book', 'lamp']), ['ball', 'balloon']);
  assert.deepEqual(closeMatches('zzz', ['ball']), []);
});
// SceneLibraryFromCatalog.test.ts
test('the library serves the generated props and the animals by id', () => {
  const library = new SceneLibraryFromCatalog();
  assert.equal(library.prop('ball')?.group, 'toys'); assert.equal(library.prop('nope'), undefined);
  assert.deepEqual(library.props().map(({ id }) => id), PROP_ASSETS.map(({ id }) => id));
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/domain/character/HandReach.test.ts test/domain/scenario/Stance.test.ts test/domain/stage/closeMatches.test.ts test/presentation/rigs/ test/presentation/props/SceneLibraryFromCatalog.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the port, `HandReach`, `Stance.pointFor`, the rigs' `hand`, `RigCatalogFromRegistry.hand`, `closeMatches`, `SceneLibraryFromCatalog`, `ANIMAL_LIBRARY`, and the doubles**

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm run verify`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add core/src/application/ports core/src/domain/character/HandReach.ts core/src/domain/stage/closeMatches.ts core/src/domain/scenario/Stance.ts core/src/presentation/rigs core/src/presentation/props/SceneLibraryFromCatalog.ts core/test/doubles core/test/domain core/test/presentation
git commit -m "stage: the scene library port, close-match ids and where each rig's hand is" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <the same paths>
```

---

### Task 9: Stage frames (where everything is in each frame)

**Files:**
- Create: `core/src/domain/stage/StageView.ts` (types), `core/src/domain/stage/StageFrames.ts`, `core/src/domain/stage/stageMoves.ts` (planned moves of one event), `core/src/domain/stage/stagePlaces.ts` (targets and attachments → px)
- Test: `core/test/domain/stage/StageFrames.test.ts`

**Interfaces:**
- Consumes: `StageTrack` (Task 5), `StageState` (Task 4), `MovePath`, `ElementPlacement` (Task 3), `MoveTiming`, `WindSway`, `LightLevel` (Task 2), `PropFrame`, `ElementLookup` (Task 6), `Placement.for`, `Spot`.
- Produces:
  ```ts
  export type AnchorResolver = (character: string, anchor: CharacterAnchor) => Point | undefined; // video px, at the current frame
  export type StageContext = Readonly<{ aspect: AspectRatio; motion: MotionMode; facts: ElementLookup; anchorOf: AnchorResolver }>;
  export type PlacedProp = Readonly<{ id: string; prop: string; ground: Point; height: number; layer: PropLayer; heldBy?: string; colors: Readonly<Record<string, string>>; motion?: PropMotion; open: number; lit: boolean; moving: boolean }>;
  export type PlacedExtra = Readonly<{ id: string; animal: string; spot: Spot; motion?: AnimalMotion; colors: Readonly<Record<string, string>>; moving: boolean }>;
  export type CharacterShift = Readonly<{ character: string; feet: Point; moving: boolean }>;
  export type Pointing = Readonly<{ character: string; side: -1 | 1 }>;
  export type StageView = Readonly<{ props: readonly PlacedProp[]; extras: readonly PlacedExtra[]; shifts: readonly CharacterShift[]; pointing: readonly Pointing[]; wind: WindNow; darkness: number }>;
  export type PlannedMove = Readonly<{ who: string; start: number; frames: number; asked?: number; minimum: number; kind: MoveKind; path: MovePath }>;
  export const POINT_SECONDS = 2;
  export class StageFrames {
    static of(track: Omit<StageTrack, 'frame'>, context: StageContext): StageFrames;
    at(frame: number): StageView;
    moves(): readonly PlannedMove[];
  }
  ```

The algorithm, which the signatures do not determine:
1. Replay the events in frame order. Before each event, keep the `StageState` folded from the earlier ones. For each event, apply its element changes first (Task 4 order). Then plan its moves from the positions in that state.
2. A planned move has a start, its end from `MovePath`, `kind: 'throw'` for a throw (`travel` otherwise) and `minimum = MoveTiming.minimumSeconds(...)`. Its duration is `MoveTiming.secondsFor(travel, asked)`, in frames.
3. A `give` plans a travel `arc` from the giver's hand to the receiver's hand. A `throw` plans a throw `arc` from the thrower's hand to its target.
4. `at(frame)` places each element. During a move, that is `path.pointAt(MoveTiming.progressAt(easing, elapsed/duration))` with `moving: true`. Otherwise it is the state's place. A held prop is placed by `PropFrame.groundFor('grip', anchorOf(character, 'hand'))` with `heldBy`.
5. An event that `StageState` rejects plans nothing, and the frames never throw.
6. A move keeps running across later events until it ends. Only a new track (a new scene run) ends it.
7. Pointing lasts `POINT_SECONDS` from its event. Its side is toward the target's x relative to the character's feet.
8. Wind strength is `WindSway.rampedStrength(previous, current, since)`. Darkness is `LightLevel.darknessAt` since the last `lights` change. A lamp is `lit` unless the lights are `off`.
9. An element's height is `facts.size × ElementPlacement.characterHeight(aspect) × (scale ?? 1)`. Extras use `ElementPlacement.extraSpot`.

- [ ] **Step 1: Write the failing tests**

```ts
const WIDE = AspectRatio.of('16:9');
const HANDS: AnchorResolver = (character) => (character === 'nina' ? { x: 600, y: 600 } : character === 'pino' ? { x: 1300, y: 600 } : undefined);
const context = (extra: Partial<StageContext> = {}): StageContext => ({ aspect: WIDE, motion: 'standard', facts: new FakeSceneLibrary(), anchorOf: HANDS, ...extra });
const BASE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }], props: [{ prop: 'ball', position: 'center' }] };
const frames = (events: StageEventJson[], extra?: Partial<StageContext>) => StageFrames.of({ base: BASE, events }, context(extra));
const ball = (view: StageView) => view.props.find(({ id }) => id === 'ball')!;

test('an entrance starts off screen and ends on the prop\'s place, at a safe speed', () => {
  const entering = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'enter-left' }] } }]);
  const [move] = entering.moves();
  assert.ok(ball(entering.at(0)).ground.x < 0);
  assert.deepEqual(ball(entering.at(move!.frames)).ground, ElementPlacement.pointOf('center', WIDE));
  assert.equal(ball(entering.at(move!.frames + 1)).moving, false);
});
test('a duration asked too short is stretched to the safe minimum, and gentle motion takes twice as long', () => {
  const asked = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right', duration: 0.2 }] } }]);
  assert.ok(asked.moves()[0]!.frames >= Math.round(asked.moves()[0]!.minimum * 30));
  const gentle = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right' }] } }], { motion: 'gentle' });
  const standard = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right' }] } }]);
  assert.ok(Math.abs(gentle.moves()[0]!.frames - 2 * standard.moves()[0]!.frames) <= 1);
});
test('a held prop hangs from the holder\'s hand by its grip; a throw flies above both hands and lands in the other', () => {
  const held = frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'ball' } } }, { frame: 30, changes: { throw: { character: 'nina', prop: 'ball', to: 'pino' } } }]);
  assert.equal(ball(held.at(10)).heldBy, 'nina');
  const flight = held.moves().find(({ kind }) => kind === 'throw')!;
  assert.ok(ball(held.at(30 + Math.round(flight.frames / 2))).ground.y < 600);
  assert.equal(ball(held.at(30 + flight.frames + 1)).heldBy, 'pino');
});
test('a move keeps going over later events, and an event for a missing id is skipped without throwing', () => {
  const crossing = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right' }] } }, { frame: 5, changes: { moves: [{ who: 'ghost', path: 'fall' }], lights: 'dim' } }]);
  assert.equal(ball(crossing.at(10)).moving, true);
  assert.doesNotThrow(() => crossing.at(20));
});
test('lights darken over 0.8 s; wind ramps in over 1.5 s and gentle motion halves it', () => {
  const night = frames([{ frame: 0, changes: { lights: 'off', wind: { strength: 1, from: 'right' } } }]);
  assert.equal(night.at(0).darkness, 0); assert.equal(night.at(24).darkness, 0.55);
  assert.deepEqual(night.at(45).wind, { strength: 1, side: -1 });
  assert.deepEqual(frames([{ frame: 0, changes: { wind: { strength: 1 } } }], { motion: 'gentle' }).at(45).wind, { strength: 0.5, side: 1 });
});
test('a track with no events shows the base scene as it is (old props, previews)', () => {
  const still = frames([]);
  assert.deepEqual(ball(still.at(0)).ground, ElementPlacement.pointOf('center', WIDE));
  assert.deepEqual(still.at(0).shifts, []); assert.equal(still.at(0).darkness, 0);
});
test('pointing faces the target for 2 s', () => {
  const pointing = frames([{ frame: 0, changes: { point: { character: 'pino', at: 'ball' } } }]);
  assert.deepEqual(pointing.at(10).pointing, [{ character: 'pino', side: -1 }]);
  assert.deepEqual(pointing.at(61).pointing, []);
});
```

Decide gentle wind here: `StageView.wind.strength` already carries the gentle share, and `WindSway.of(…, mode)` is then called with `'standard'` by the drawing. Keep that rule in one place: StageFrames applies it, and Task 10 passes `'standard'` to `WindSway.of`.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/domain/stage/StageFrames.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `StageView` types, `stagePlaces` (a place, an attachment or an id → px through `ElementPlacement`, `Placement.for` and `anchorOf`), `stageMoves` and `StageFrames`**

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test test/domain/stage/ && npm run verify`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add core/src/domain/stage core/test/domain/stage
git commit -m "stage: per-frame geometry of props, extras, hand-offs, throws, wind and lights" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- core/src/domain/stage core/test/domain/stage
```

---

### Task 10: Drawing the stage in the scenario

**Files:**
- Create: `core/src/presentation/scenes/scenario/stage/useStage.ts`, `stageAnchors.ts`, `PropsLayer.tsx`, `ExtrasInScene.tsx`, `LightsView.tsx`
- Modify: `core/src/presentation/scenes/scenario/ScenarioView.tsx`, `CharactersInScene.tsx`, `BackgroundView.tsx` (a `sway` prop into `LayerProps`), `backgrounds/VectorBackgroundModel.ts` (`LayerProps.sway: number`), `backgrounds/parts.tsx` (`Tree` leans its crown by `sway`, and its trunk by `sway × 0.3`), `backgrounds/field.tsx` and `backgrounds/village.tsx` (pass `sway` to their `Tree`), `core/src/presentation/rigs/RigModel.ts` (`RigProps.moving?: boolean; gait?: AnimalMotion`), `core/src/domain/character/CharacterState.ts` (`withPose`)
- Create: `core/test/fixtures/stage/preview-field.json` (a `ScenePreview` props file)
- Test: `core/test/domain/character/CharacterState.test.ts` (add). The `.tsx` files are checked by stills.

**Interfaces:**
- Consumes: `StageFrames`, `StageView`, `AnchorResolver` (Task 9); `PropMotions` (Task 7); `PropView`, `propAsset`, `PropFrame` (Task 6); `SCENE_LIBRARY`, `RigDefinition.hand`, `Stance.pointFor` (Task 8); `WindSway` (Task 2); `SceneProps.stage`, `stillTrack` (Task 5); `previewState` (`presentation/remotion/previewState.ts`); `rigModels`.
- Produces:
  ```ts
  CharacterState.withPose(pose: Pose): CharacterState;                 // same state, another pose (pointing)
  export function anchorsFor(spots: readonly Spot[], cast: readonly CastMember[], stateOf: (id: string) => CharacterState): AnchorResolver;
  export function useStage(props: SceneProps<ScenarioScene>, spots: readonly Spot[]): StageView; // memoised StageFrames per track
  LayerProps.sway: number;  // degrees the wind leans the scenery now; 0 when calm
  RigProps.moving?: boolean; RigProps.gait?: AnimalMotion; // read by the animal rigs (Task 18 on); the human rigs ignore them
  ```

The world, back to front:
1. `EffectsView behindCharacters`
2. `PropsLayer` with `layer="behind"`
3. the characters and the extras together, sorted by feet y. `CharactersInScene` takes `extras` and applies `shifts` (feet), `pointing` (`withPose('point')` and side) and `moving`.
4. `PropsLayer` front and held props
5. `EffectsView world`

`LightsView` draws `#000814` at `darkness` opacity over the world and the background front layer, under the screen effects, the HUD and the big text.

A prop's chalk width in px is `CHALK_WIDTH (6) × spotHeight / 630`. `seconds` is the run frame / 30, and the phase per prop comes from its id (`SeededNoise.for(id).fraction(0) × 2π`). An extra draws `rigModels.get(facts.rig)` with `previewState(id, {}, frame)`, `moving` and `gait: motion`. An animal unknown to `SCENE_LIBRARY`, or a rig not registered, draws nothing (the check reports it).

- [ ] **Step 1: Write the failing test**

```ts
test('withPose keeps everything but the pose', () => {
  const state = CharacterState.of({ pose: 'neutral', expression: 'happy', look: 'camera', speaking: true, viseme: 'A', opening: 0.5, blink: 0, body: { y: 1, rotation: 0, scale: 1 }, seconds: 3 });
  const pointing = state.withPose('point');
  assert.equal(pointing.pose(), 'point'); assert.equal(pointing.expression(), 'happy'); assert.equal(pointing.viseme(), 'A'); assert.equal(pointing.videoSeconds(), 3);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test test/domain/character/CharacterState.test.ts`
Expected: FAIL (`withPose` is not a function).

- [ ] **Step 3: Implement `withPose`, the stage hooks and layers, and the wind in the background layers**

`preview-field.json` uses 16:9, the `field` background, and `nina` + `fofo` (gizzy rig, parameters copied from `examples/sneeze-kite/pt-BR/cast/`). It has:
- props: `ball` at `center` front, and `ball` id `held` at `{ of: 'nina' }`;
- `lights: 'dim'` and `wind: { strength: 1, from: 'right' }`;
- `events: [{ frame: 0, changes: { moves: [{ who: 'ball', path: 'arc', to: 'far-right' }] } }]` and `frames: 90`.

- [ ] **Step 4: Verify by eye**

Run:
```bash
for frame in 0 30 60; do npx remotion still src/presentation/remotion/index.ts ScenePreview output/stage-$frame.png --frame=$frame --props=test/fixtures/stage/preview-field.json; done
```
Open the three PNGs with the Read tool. Expected:
- the field tree leans left and its crown sways between the frames;
- the ball follows an arc toward the right and lands at frame 60;
- the second ball hangs from Nina's facing hand;
- the whole set is a little darker while the caption area and HUD are untouched;
- no chalk line jitters between frames for a still prop.

Run: `npm run verify`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add core/src/presentation/scenes/scenario core/src/presentation/rigs/RigModel.ts core/src/domain/character/CharacterState.ts core/test/fixtures/stage core/test/domain/character/CharacterState.test.ts
git commit -m "stage: draw props, held props, extras, pointing, lights and wind in the scenario" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <the same paths>
```

---

### Task 11: Element check: ids, colours, motions, references and hands

**Files:**
- Create: `core/src/application/use-cases/check/stageWalk.ts`, `core/src/application/use-cases/check/elementRules.ts`, `core/src/application/use-cases/check/handRules.ts`
- Modify: `core/src/application/use-cases/CheckProject.ts` (the `library: SceneLibrary` dependency and the new rules), `core/src/presentation/cli/composition.ts` (pass `SCENE_LIBRARY`)
- Modify every other `new CheckProject(...)`: `core/test/examples.test.ts` (3×), `core/test/application/StartScript.test.ts`, `core/test/application/check/motionRules.test.ts`, `core/test/application/CheckProject.test.ts`, `core/test/application/ReviseScript.test.ts`, `core/test/application/GenerateScript.test.ts`. The examples test uses `new SceneLibraryFromCatalog()`, and the others use `new FakeSceneLibrary()`.
- Create: `core/test/doubles/stageProject.ts` (a project builder for stage tests)
- Test: `core/test/application/check/elementRules.test.ts`, `core/test/application/check/handRules.test.ts`

**Interfaces:**
- Consumes: `StageState` (Task 4), `SceneLibrary`, `closeMatches`, `RigCatalog.hand` (Task 8), `LineRule`, `ProjectRule`, `PlacedLine`.
- Produces:
  ```ts
  export type StagedLine = Readonly<{ line: Line; index: number; before: StageState; changes: readonly StageChanges[]; after: StageState }>;
  export function stageWalk(project: Project): StagedLine[]; // scenario lines only; a line opening a scenario starts from its scene, a lesson scene clears the stage
  export function elementIdRule(library: SceneLibrary): LineRule;  // errors
  export const stageReferenceRule: ProjectRule;                    // errors: the StageState problems each line adds
  export function handRule(library: SceneLibrary, rigs: RigCatalog): ProjectRule; // errors
  // CheckProject: type Dependencies = LayoutDependencies & Readonly<{ rigs: RigCatalog; library: SceneLibrary }>
  // test/doubles/stageProject.ts
  export type StageTestLine = Readonly<{ speaker?: string; text?: string; scene?: Scene; beats?: Beat[] } & StageChanges>;
  export function stageProject(lines: readonly StageTestLine[], options?: Readonly<{ aspect?: string; motion?: MotionMode }>): Project;
  // cast: 'nina' and 'pino' on rig 'test' (FakeRigCatalog, with hands), 'miau' on rig 'test-animal' (no hands), 'narrator' without a rig
  ```

The rules:
- `elementIdRule` checks every prop and extra a line places or changes: in its scene, its own changes and its beats.
  - An unknown prop: `objeto "<id>" não existe na biblioteca (parecidos: <a>, <b>)`, or `(veja a lista em core/library/props)` when nothing is close.
  - An unknown animal: `animal "<id>" não existe na biblioteca (parecidos: …)`, or `(animais: <all ids>)`.
  - An unknown colour key: `cor "<key>" desconhecida no objeto "<prop>" (use <slots, comma separated>)`. For animals: `cor "<key>" desconhecida no animal "<animal>" (use …)`.
  - A motion the item lacks: `o objeto "<prop>" não tem o movimento "<motion>" (tem: <list or "nenhum">)`, and the same for animals.
- `stageReferenceRule` walks the stage, and each problem a line adds becomes `{ line: id, message }`.
- `handRule` covers `hold`, `give` (both people) and a `throw` to a character.
  - Someone whose rig has no hand, or who has no rig: `<character> não tem mãos para segurar "<prop>"`.
  - A prop without the `grip` anchor: `o objeto "<prop>" não pode ser segurado (não tem ponto de pegar)`.
  - An `at: { of: character }` in a scene is checked the same way.
- Registration: `lineErrors += elementIdRule(library)` and `projectErrors += stageReferenceRule, handRule(library, rigs)`.

- [ ] **Step 1: Write the failing tests**

```ts
const library = new FakeSceneLibrary(); const rigs = new FakeRigCatalog();
const FIELD = (extra: Partial<ScenarioScene> = {}): ScenarioScene => ({ type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'miau', position: 'right' }], ...extra });
const errorsOf = (project: Project) => new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library }).run(project).errors.map(({ line, message }) => `${line}: ${message}`);

test('an unknown prop or animal names the close ids of the library', () => {
  const errors = errorsOf(stageProject([{ scene: FIELD({ props: [{ prop: 'bal', position: 'center' }], extras: [{ animal: 'kat', position: 'far-left' }] }) }]));
  assert.ok(errors.includes('1: objeto "bal" não existe na biblioteca (parecidos: ball)'), errors.join('\n'));
  assert.ok(errors.some((error) => /^1: animal "kat" não existe na biblioteca/.test(error)), errors.join('\n'));
});
test('a colour key or a motion the item does not have is an error listing what it has', () => {
  const errors = errorsOf(stageProject([{ scene: FIELD({ props: [{ prop: 'ball', position: 'center', colors: { body: '#ffffff' }, motion: 'spin' }] }) }]));
  assert.ok(errors.includes('1: cor "body" desconhecida no objeto "ball" (use main)'), errors.join('\n'));
  assert.ok(errors.includes('1: o objeto "ball" não tem o movimento "spin" (tem: nenhum)'), errors.join('\n'));
});
test('ids not on stage, duplicates and position names are errors on the line that uses them', () => {
  const errors = errorsOf(stageProject([
    { scene: FIELD({ props: [{ prop: 'ball', position: 'center' }] }), moves: [{ who: 'ball', path: 'exit-right' }] },
    { hold: { character: 'nina', prop: 'ball' } },
    { scene: FIELD({ props: [{ prop: 'kite', position: 'left' }, { prop: 'kite', position: 'right' }, { prop: 'ball', id: 'center', position: 'center' }] }) },
  ]));
  assert.ok(errors.includes('2: "ball" não está em cena nesta fala'), errors.join('\n'));
  assert.ok(errors.includes('3: id "kite" repetido em cena: dê um "id" diferente a cada um'), errors.join('\n'));
  assert.ok(errors.includes('3: "center" é nome de posição: use outro id'), errors.join('\n'));
});
test('a lesson scene clears the stage: a line after it cannot move what was there', () => {
  const errors = errorsOf(stageProject([{ scene: FIELD({ props: [{ prop: 'ball', position: 'center' }] }) }, { scene: { type: 'talk' } }, { scene: FIELD(), moves: [{ who: 'ball', path: 'fall' }] }]));
  assert.ok(errors.includes('3: "ball" não está em cena nesta fala'), errors.join('\n'));
});
// handRules.test.ts
test('holding needs hands and a prop with a grip', () => {
  const errors = errorsOf(stageProject([{ scene: FIELD({ props: [{ prop: 'ball', position: 'center' }, { prop: 'door', position: 'far-left' }] }), beats: [], hold: { character: 'miau', prop: 'ball' } }, { hold: { character: 'nina', prop: 'door' } }]));
  assert.ok(errors.includes('1: miau não tem mãos para segurar "ball"'), errors.join('\n'));
  assert.ok(errors.includes('2: o objeto "door" não pode ser segurado (não tem ponto de pegar)'), errors.join('\n'));
});
test('a valid stage has no element errors', () => {
  const scene: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }], props: [{ prop: 'kite', at: { of: 'nina' }, motion: 'flutter' }] };
  assert.deepEqual(errorsOf(stageProject([{ scene }, { give: { from: 'nina', to: 'pino', prop: 'kite' } }])), []);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/application/check/elementRules.test.ts test/application/check/handRules.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `stageWalk`, the rules and the builder, register the rules, and update every `CheckProject` construction**

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm run verify`
Expected: PASS, and `examples.test.ts` still reports zero errors and zero warnings.

- [ ] **Step 5: Commit**

```bash
git add core/src/application/use-cases core/src/presentation/cli/composition.ts core/test
git commit -m "check: unknown library ids with close matches, colours, motions, stage references and hands" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- core/src/application/use-cases core/src/presentation/cli/composition.ts core/test
```

---

### Task 12: Element check: motion safety and the frame

**Files:**
- Create: `core/src/application/use-cases/check/stageTracks.ts` (estimated runs), `core/src/application/use-cases/check/checkAnchors.ts`, `core/src/application/use-cases/check/elementMotionRules.ts`
- Modify: `core/src/application/use-cases/check/motionRules.ts` (export `HARM`), `CheckProject.ts` (register the rules)
- Test: `core/test/application/check/elementMotionRules.test.ts`

**Interfaces:**
- Consumes: `StageFrames.moves()`, `PlannedMove` (Task 9), `StageEventJson`, `stageEventsOf` (Task 5), `lineSeconds` (`domain/script/CameraCues.ts`), `BeatText.of(...).fractions()`, `RigCatalog.hand`/`stance`, `Placement.for`, `Stance.pointFor`, `ELEMENT_MOTION_LIMITS`, `LIGHT_LIMITS`.
- Produces:
  ```ts
  export type EstimatedRun = Readonly<{ lines: readonly Line[]; base: ScenarioScene; events: readonly StageEventJson[]; ends: readonly number[] }>; // frames at 30 fps from the run start; ends[i]: where line i ends
  export function estimatedRuns(project: Project): EstimatedRun[]; // a line's length is lineSeconds(line, language); its beats at their [span] fractions
  export function checkAnchors(project: Project, scene: ScenarioScene, rigs: RigCatalog): AnchorResolver; // hands at the 'neutral' pose
  export function moveSpeedRule(dependencies: Readonly<{ library: SceneLibrary; rigs: RigCatalog }>): ProjectRule;   // errors
  export function moveComfortRule(dependencies: Readonly<{ library: SceneLibrary; rigs: RigCatalog }>): ProjectRule; // warnings
  export const pathFrameRule: LineRule;    // errors
  export const lightsBlinkRule: ProjectRule; // errors
  ```

The rules and their messages (pt-BR). Seconds are written with one decimal and a dot. `<HARM>` is the existing `HARM` text, and `<min>` is the move's safe minimum for the **standard** mode.
- `moveSpeedRule` errors when an asked `duration` is below the standard minimum (the engine would stretch it): `o movimento de "<who>" pede <asked> s, mas o mais rápido seguro é <min> s (até 0.6 da largura do quadro por segundo; arremessos até 1.0 por 0.4 s): mais rápido pode causar <HARM>; tire "duration" ou use <min> ou mais`.
- `moveComfortRule` gives three warnings:
  - near the limit (asked < min / 0.9): `o movimento de "<who>" está perto do limite de velocidade: prefira <ceil(min/0.9, 1 decimal)> s ou mais`;
  - in gentle mode, an asked duration below the gentle minimum: `o projeto usa movimento suave (motion: gentle): o movimento de "<who>" fica mais lento (<gentle> s) do que o pedido`;
  - a move whose end comes after the end of its scene run: `o movimento de "<who>" leva <seconds> s e a cena muda antes de ele terminar`.
- `pathFrameRule` errors on a `Point` in `points` or `to`, or a prop or extra `position`, outside 0..1: `o ponto (<x>, <y>) de "<who>" sai do quadro (x e y vão de 0 a 1)`.
- `lightsBlinkRule` errors on two `lights` changes closer than `LIGHT_LIMITS.minimumGapSeconds` in a run: `as luzes mudam de novo <gap> s depois (fala <first id>): luz piscando pode causar <HARM>; deixe ao menos 1 s entre mudanças`.
- Registration: `projectErrors += moveSpeedRule, lightsBlinkRule`, `lineErrors += pathFrameRule`, `projectWarnings += moveComfortRule`.

- [ ] **Step 1: Write the failing tests**

```ts
const check = (project: Project) => new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() }).run(project);
const BALL_FIELD: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }], props: [{ prop: 'ball', position: 'center' }] };
// exit-right from center in 16:9 travels 0.65 frame widths: the safe minimum (smooth) is 1.5 × 0.65 / 0.6 = 1.625 s
test('a move asked faster than 0.6 frame widths per second is an error with the safe duration', () => {
  const { errors } = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 0.5 }] }]));
  assert.match(errors.map(({ message }) => message).join('\n'), /o movimento de "ball" pede 0\.5 s, mas o mais rápido seguro é 1\.6 s/);
});
test('near the limit is a warning; at a comfortable duration there is nothing', () => {
  const near = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 1.7 }] }]));
  assert.deepEqual(near.errors, []); assert.match(near.warnings.map(({ message }) => message).join('\n'), /perto do limite de velocidade/);
  const calm = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 3 }] }]));
  assert.deepEqual([...calm.errors, ...calm.warnings].filter(({ message }) => /movimento de "ball"/.test(message)), []);
});
test('gentle motion warns that an asked move goes slower', () => {
  const { warnings } = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 2 }] }], { motion: 'gentle' }));
  assert.match(warnings.map(({ message }) => message).join('\n'), /movimento suave \(motion: gentle\): o movimento de "ball" fica mais lento \(3\.3 s\)/);
});
test('a move cut by the next scene is a warning (Review Focus 3)', () => {
  const { warnings } = check(stageProject([{ text: 'Vai.', scene: BALL_FIELD, moves: [{ who: 'ball', path: 'exit-right', duration: 6 }] }, { scene: { ...BALL_FIELD, props: [] } }]));
  assert.match(warnings.map(({ message }) => message).join('\n'), /o movimento de "ball" leva 6\.0 s e a cena muda antes de ele terminar/);
});
test('a point outside the frame is an error', () => {
  const { errors } = check(stageProject([{ scene: BALL_FIELD, moves: [{ who: 'ball', path: 'points', points: [{ x: 0.5, y: 0.5 }, { x: 1.2, y: 0.5 }] }] }]));
  assert.match(errors.map(({ message }) => message).join('\n'), /o ponto \(1\.2, 0\.5\) de "ball" sai do quadro/);
});
test('lights switched twice within a second are an error', () => {
  const { errors } = check(stageProject([{ text: 'Apaga [e] [acende].', scene: BALL_FIELD, beats: [{ lights: 'off' }, { lights: 'on' }] }]));
  assert.match(errors.map(({ message }) => message).join('\n'), /as luzes mudam de novo .* s depois \(fala 1\): luz piscando pode causar/);
});
```

Seconds in messages go through one helper, `Math.round(seconds * 10) / 10` then `.toFixed(1)`, which rounds half up: 1.625 → `1.6` and the gentle 3.25 → `3.3`. "Prefira" uses `Math.ceil(min / 0.9 * 10) / 10`.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/application/check/elementMotionRules.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `estimatedRuns`, `checkAnchors` and the four rules (they read `StageFrames.of(run, context).moves()` with the `FakeSceneLibrary`/real library facts), then register them**

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm run verify`
Expected: PASS, and the examples still have no warnings.

- [ ] **Step 5: Commit**

```bash
git add core/src/application/use-cases core/test/application/check/elementMotionRules.test.ts
git commit -m "check: safe speeds for props and animals, paths inside the frame, no blinking lights" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- core/src/application/use-cases core/test/application/check/elementMotionRules.test.ts
```

---

### Task 13: Element check: clearance (W2) for props and animals

**Files:**
- Create: `core/src/domain/stage/ElementBoxes.ts`, `core/src/application/use-cases/check/elementCoverRules.ts`
- Modify: `core/src/application/use-cases/check/coverRules.ts` (export `figuresOf`), `CheckProject.ts` (register)
- Test: `core/test/domain/stage/ElementBoxes.test.ts`, `core/test/application/check/elementCoverRules.test.ts`

**Interfaces:**
- Consumes: `StageView`, `StageFrames` (Task 9); `PropFrame` (Task 6); `estimatedRuns`, `checkAnchors` (Task 12); `textBoxesOf` (`check/layoutRule.ts`); `figuresOf` (`check/coverRules.ts`); `Boxes.overlapping`; `RigCatalog.stance`; `Stance.boxFor`.
- Produces:
  ```ts
  export type ElementBox = Readonly<{ id: string; box: Box; front: boolean; held: boolean }>;
  export class ElementBoxes { static of(view: StageView, facts: ElementLookup): ElementBox[]; } // props: label `objeto <id>`, PropFrame.rectangleFor(ground, height)
  export function elementCoverRule(dependencies: LayoutDependencies & Readonly<{ rigs: RigCatalog; library: SceneLibrary }>): LineRule; // warnings
  export function elementFrameRule(dependencies: Readonly<{ rigs: RigCatalog; library: SceneLibrary }>): LineRule;                     // warnings
  ```

The check looks at each scenario line that opens a scene or has stage changes, measured at the line's estimated end frame, after its moves. Extras' boxes come from `Stance.of(rigs.stance(facts.rig, facts.parameters)).boxFor(extraSpot)`, with the label `animal <id>`.
- A text box (caption, HUD, big text) overlapping any element: `<text label> cobre o objeto <id>`, or `<text label> cobre o animal <id>`.
- A **front** prop that is not held, or any extra, over a character's head: `objeto <id> cobre a cabeça de <character>`, or `animal <id> cobre a cabeça de <character>`. Behind props never cover faces.
- An element leaving the frame at the top or bottom: `objeto <id> sai do quadro`. The sides are not judged, since enter and exit paths live there.
- Registration: `lineWarnings += elementCoverRule(...), elementFrameRule(...)`.

- [ ] **Step 1: Write the failing tests**

```ts
// ElementBoxes.test.ts
test('a prop box is its frame rectangle on its ground point; a held prop says so', () => {
  const placed = (id: string, extra: Partial<PlacedProp> = {}): PlacedProp => ({ id, prop: id, ground: { x: 500, y: 800 }, height: 200, layer: 'front', colors: {}, open: 0, lit: true, moving: false, ...extra });
  const view: StageView = { props: [placed('ball'), placed('kite', { heldBy: 'nina' })], extras: [], shifts: [], pointing: [], wind: { strength: 0, side: 1 }, darkness: 0 };
  const boxes = ElementBoxes.of(view, new FakeSceneLibrary());
  assert.deepEqual(boxes[0], { id: 'ball', box: Box.of('objeto ball', { x: 400, y: 600, width: 200, height: 200 }), front: true, held: false });
  assert.equal(boxes[1]!.held, true);
});
// elementCoverRules.test.ts
const check = (project: Project) => new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() }).run(project);
const warnings = (project: Project) => check(project).warnings.map(({ line, message }) => `${line}: ${message}`);
test('9:16: a kite in the sky under the big text and a ball by the caption are warnings, never errors (Review Focus 5)', () => {
  const scene: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'center' }],
    highlight: { text: 'PIPAS NO CÉU' }, props: [{ prop: 'kite', id: 'k', position: 'sky-center' }, { prop: 'ball', position: { x: 0.5, y: 0.8 } }] };
  const project = stageProject([{ text: 'Olha as pipas subindo.', scene }], { aspect: '9:16' });
  const found = warnings(project);
  assert.ok(found.some((warning) => /^1: .* cobre o objeto k$/.test(warning)), found.join('\n'));
  assert.ok(found.some((warning) => /^1: legenda cobre o objeto ball$/.test(warning)), found.join('\n'));
  assert.deepEqual(check(project).errors, []);
});
test('a big front prop over a head warns; the same prop behind the characters does not', () => {
  const big = (layer: 'front' | 'behind'): ScenarioScene => ({ type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'center' }], props: [{ prop: 'door', position: 'center', scale: 3, layer }] });
  assert.ok(warnings(stageProject([{ scene: big('front') }])).some((warning) => /objeto door cobre a cabeça de nina/.test(warning)));
  assert.ok(!warnings(stageProject([{ scene: big('behind') }])).some((warning) => /cobre a cabeça/.test(warning)));
});
test('a prop that leaves the frame at the top is a warning', () => {
  const scene: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [], props: [{ prop: 'door', position: { x: 0.5, y: 0.1 } }] };
  assert.ok(warnings(stageProject([{ scene }])).includes('1: objeto door sai do quadro'));
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/domain/stage/ElementBoxes.test.ts test/application/check/elementCoverRules.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `ElementBoxes`, export `figuresOf`, implement the two rules and register them**

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm run verify`
Expected: PASS, and the examples still have no warnings.

- [ ] **Step 5: Commit**

```bash
git add core/src/domain/stage/ElementBoxes.ts core/src/application/use-cases/check core/src/application/use-cases/CheckProject.ts core/test/domain/stage/ElementBoxes.test.ts core/test/application/check/elementCoverRules.test.ts
git commit -m "check: props and animals keep clear of faces, captions, HUD and big text" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <the same paths>
```

---

## Art: objects

Every art task follows the Task 6 format and these drawing rules:
- **Chalk style.** Flat fills from colour slots, a few large shapes, and rounded silhouettes that read at small sizes. Small shade shapes use the `shade` slot or a darker hex. No hard black lines: the chalk outline is added at render time.
- **Palette.** Warm and muted, like the vector backgrounds (`domain/scenario/palettes/`). Each item has a `main` slot that recolours it as a whole.
- **Geometry.** Viewboxes are about 100–400 units on the long side. `ground` sits where the item stands (bottom centre) or where it hangs (a balloon's string end). `grip` is where a hand holds it. Parts that move have a `data-pivot`.
- **Originality.** No text, letters, numbers, logos, mascots or a recognisable product design (no specific phone, laptop or TV brand shapes, no known kite or toy designs). The reviewer of each art task compares the sheet against that rule and names anything that resembles an existing design.
- **Every task ends** with `npm run library`, the library tests, a sheet in `~/giz/galeria/biblioteca/` and a new or updated section in `~/giz/galeria/LEIA-ME.md` ("## biblioteca/"), listing each sheet and what it shows. That folder is outside the repository and is not committed.

### Task 14: Objects batch A (12 items: toys, food, school/office, home)

**Files:**
- Create: `core/library/props/<group>/<id>.svg` and `<id>.json` for the 12 ids below
- Create: `core/library/sheets/objects-a.json` (`{ "title": "objetos · lote A", "kind": "props", "ids": [ "ball", …the 12… ] }`)
- Regenerate: `core/src/presentation/props/library/propLibrary.generated.ts`
- Test: the existing `core/test/presentation/props/propLibrary.test.ts` covers them. Add one assertion that every id of `objects-a.json` is in `PROP_ASSETS`.

**Interfaces:**
- Consumes: the asset format and `LibrarySheet` (Task 6), and the motion presets (Task 7).
- Produces: these ids, which the guides (Task 27), the gallery (Task 28) and the Fofo remake (Task 31) use.

| id | group | size | slots (defaults the artist picks) | motions (sidecar) | wind / travel | anchors | layer |
|---|---|---|---|---|---|---|---|
| `kite` | toys | 0.45 | main, accent, tail | `flutter` parts `tail`; `sway` | wind `flutter` | `grip` (bridle), `top` | front |
| `balloon` | toys | 0.5 | main, string | `bob`; `sway` | wind `sway` | `grip` (string end) | front |
| `pinwheel` | toys | 0.4 | main, accent, stick | `spin` parts `wheel` | wind `spin` | `grip` | front |
| `gift-box` | toys | 0.25 | main, ribbon | `open` parts `lid`, angle −110 | — | `grip` | front |
| `book` | school-office | 0.15 | cover, pages | `open` parts `cover`, squeeze 0.1 | — | `grip` | front |
| `flower` | nature | 0.2 | petals, center, stem | `sway` | wind `sway` | `grip` (stem foot) | front |
| `umbrella` | home | 0.6 | canopy, handle | `sway` | wind `sway` | `grip` (handle) | front |
| `cake` | food | 0.2 | main, frosting, candle | — | — | `grip` | front |
| `apple` | food | 0.08 | main, leaf | — | — | `grip` | front |
| `cup` | home | 0.1 | main, accent | — | — | `grip` | front |
| `phone` | school-office | 0.1 | body, screen | `light` parts `screen` | — | `grip` | front |
| `letter` | school-office | 0.1 | paper, seal | `open` parts `flap`, angle −160 | — | `grip` | front |

- [ ] **Step 1: Draw the 12 items and their sidecars**
- [ ] **Step 2: Generate and test**

Run: `npm run library && node --test test/presentation/props/ && npm run verify`
Expected: PASS.

- [ ] **Step 3: Render the contact sheet**

Run:
```bash
mkdir -p ~/giz/galeria/biblioteca
npx remotion still src/presentation/remotion/index.ts LibrarySheet ~/giz/galeria/biblioteca/objetos-lote-a.png --props=library/sheets/objects-a.json
npx remotion still src/presentation/remotion/index.ts ScenePreview ~/giz/galeria/biblioteca/objetos-lote-a-cena.png --props=test/fixtures/stage/batch-a-scene.json
```
`batch-a-scene.json` is a 16:9 field with Nina, Pino and Fofo. Nina holds the kite, Pino the umbrella, and the ball, gift box and flower stand on the ground at `far-left`/`far-right`. Open both PNGs with the Read tool. Expected: every item reads at a glance, is on-style next to the characters, and has no text or brand-like shapes.

- [ ] **Step 4: Update `~/giz/galeria/LEIA-ME.md` (section "## biblioteca/") and commit**

```bash
git add core/library core/src/presentation/props/library/propLibrary.generated.ts core/test/presentation/props core/test/fixtures/stage/batch-a-scene.json
git commit -m "library: objects batch A (kite, balloon, pinwheel, gift box, book, flower, umbrella, cake, apple, cup, phone, letter)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <the same paths>
```

### Task 15: CHECKPOINT: the user approves objects batch A

There is no implementer here. The controller does this:
1. Open `~/giz/galeria/biblioteca/objetos-lote-a.png` and `objetos-lote-a-cena.png` and run the originality pass: does anything resemble a known character, brand or product?
2. Send the user the sheet paths with a short pt-BR note, then **stop and wait** for an approval or a list of changes per item.
3. For changes, run a fix round on Task 14's files: redraw, run `npm run library`, re-render, and commit `library: batch A, changes from the art review`. Ask again.
4. Record the approval in the SDD progress notes.

Tasks 16–19 may run while waiting. Task 31 (the Fofo remake) needs this approval.

### Task 16: Objects batch B (13 items: home, nature, transport, eras, school/office)

**Files:** as in Task 14, with `core/library/sheets/objects-b.json` (`"title": "objetos · lote B"`) and `core/test/fixtures/stage/batch-b-scene.json`. That scene is a 16:9 `room` with the door half open, the lamp lit, the TV, the chair and the table, plus a 16:9 `village` frame with the tree, the bench, the sign and the bicycle.

**Interfaces:** Produces these ids.

| id | group | size | slots | motions | wind / travel | anchors | layer |
|---|---|---|---|---|---|---|---|
| `door` | home | 1.15 | frame, leaf, knob | `open` parts `leaf`, squeeze 0.15 (pivot at the hinge) | — | — | behind |
| `lamp` | home | 0.7 | shade, base, glow | `light` parts `glow` | — | — | behind |
| `chair` | home | 0.55 | main, accent | — | — | — | behind |
| `table` | home | 0.5 | top, legs | — | — | — | behind |
| `tv` | home | 0.45 | body, screen | `light` parts `screen` | — | — | behind |
| `bench` | toys | 0.5 | wood, iron | — | — | — | behind |
| `tree` | nature | 1.8 | trunk, leaves, shade | `sway` parts `crown` | wind `sway` | — | behind |
| `bush` | nature | 0.45 | leaves, berries | `sway` | wind `sway` | — | front |
| `rock` | nature | 0.3 | main, shade | — | — | — | front |
| `sign` | transport | 0.9 | board, post | `sway` parts `board` | wind `sway` | — | behind (blank board, no text) |
| `bicycle` | transport | 0.7 | frame, wheels, seat | `spin` parts `front-wheel`, `back-wheel` | travel `spin` | — | front |
| `laptop` | school-office | 0.2 | body, screen | `open` parts `lid`, squeeze 0.2; `light` parts `screen` | — | `grip` | front |
| `treasure-chest` | eras | 0.4 | wood, metal, gold | `open` parts `lid`, angle −100 | — | — | front |

Steps 1–4 are as in Task 14, with the sheets `~/giz/galeria/biblioteca/objetos-lote-b.png` and `objetos-lote-b-cena.png`. The lamp scene must also be rendered with `"lights": "off"`, to check that the lamp's unlit glow reads. The commit subject is `library: objects batch B (door, lamp, chair, table, tv, bench, tree, bush, rock, sign, bicycle, laptop, treasure chest)`.

### Task 17: CHECKPOINT: the user approves objects batch B

This is the same procedure as Task 15, for Task 16's sheets. Animal tasks may run while waiting.

---

## Art: animals (four body plans)

Animals are rigs, as `gizzy` is. Each body plan is one rig whose `animal` option picks the design.
- **Shared frame.** The rig uses the shared frame (view box x −60, y −30, w 520, h 630; soles at (200, 590)), so an animal stands at its real size next to a person. Approximate share of a person's height: cat 0.32, dog 0.45, bunny 0.28, bird 0.18, fish 0.15, butterfly 0.1.
- **Talking.** Each design has a head with `AnimalFace` (eyes, brows and the viseme mouth from `FaceGeometry`/`MouthLayout`), so a cast animal lip-syncs and changes expression like the people. The `pose` list is human: a body plan maps every `Pose` to a small body gesture of its own, such as a head tilt, an ear flick or a tail lift, or to none. That map is a `Record<Pose, …>`.
- **Gaits.** Gait cycles are pure domain functions of time in `core/src/domain/character/gait/`, all at or under `GAIT_LIMITS.hertz = 2`. The rig picks its travel gait while `moving`, and `gait ?? 'idle'` otherwise.
- **No hands.** No animal rig defines `hand`, so the check refuses `hold` for them (Task 11).
- **Originality and checkpoints.** The originality rule and the checkpoint flow are the same as for objects. Sheets: `LibrarySheet` with `kind: 'animals'` (motion frames + recolour + scale next to Gizzy), and `CharacterSheet` (expressions, poses and visemes) through `npx gizzy sheet <rig>`.

### Task 18: The four-legged body plan, with the cat

**Files:**
- Create: `core/src/domain/character/gait/Gait.ts` (`GAIT_LIMITS`, `cyclePhase(seconds, hertz)`), `core/src/domain/character/gait/QuadrupedGait.ts`
- Create: `core/src/presentation/rigs/mouthPaths.ts` (the outline → path data of `gizzy/Mouth.tsx`'s `PATHS`, moved here). Modify: `core/src/presentation/rigs/gizzy/Mouth.tsx` to use it, with no visual change.
- Create: `core/src/presentation/rigs/animal/AnimalFace.tsx`, `core/src/presentation/rigs/animal/animalLook.ts` (the colour parameters `coat`, `accent`, `eyeColor` resolved against the design's `auto` colours)
- Create: `core/src/presentation/rigs/quadruped/parameters.ts` (`quadrupedDefinition`), `Quadruped.tsx`, `QuadrupedBody.tsx`, `quadrupedPoses.ts`, `designs/QuadrupedDesign.ts`, `designs/cat.ts`, `designs/quadrupedDesigns.ts`
- Modify: `core/src/presentation/rigs/rigRegistry.ts` and `rigModels.ts` (register `quadruped`), `core/src/presentation/rigs/animals/animalLibrary.ts` (the `cat` entry), `core/src/presentation/remotion/LibrarySheet.tsx` (`kind: 'animals'`)
- Create: `core/library/sheets/animals-quadruped.json`
- Test: `core/test/domain/character/gait/QuadrupedGait.test.ts`, `core/test/presentation/rigs/animalLibrary.test.ts`, `core/test/presentation/rigs/rigRegistry.test.ts` (add)

**Interfaces:**
- Consumes: `RigProps` (`moving`, `gait`, from Task 10), `RigDefinition`, `FaceGeometry.for`/`eyes`, `MouthLayout.for`, `ChalkLine`, `AnimalFacts` (Task 6), `ANIMAL_LIBRARY` (Task 8).
- Produces:
  ```ts
  export const GAIT_LIMITS = { hertz: 2 } as const;
  export function cyclePhase(seconds: number, hertz: number): number; // 0..1
  export type QuadrupedPose = Readonly<{ legs: readonly [number, number, number, number] /* front-near, front-far, back-near, back-far, degrees */; bodyY: number; tail: number; headTilt: number }>;
  export const QUADRUPED_GAITS: Readonly<Record<'idle' | 'walk' | 'hop', Readonly<{ hertz: number }>>>; // idle 0.5, walk 1.6, hop 1.2
  export class QuadrupedGait { static at(gait: 'idle' | 'walk' | 'hop', seconds: number): QuadrupedPose; }
  export function mouthPath(outline: MouthOutline, at: (x: number, y: number) => string, px: (units: number) => number): string;
  export type FaceSpot = Readonly<{ x: number; y: number; scale: number; eyeSpacing: number; side: -1 | 1 }>;
  export const AnimalFace: FC<Readonly<{ state: CharacterState; spot: FaceSpot; colors: Readonly<{ eye: string; line: string; inside: string }> }>>;
  export const quadrupedDefinition: RigDefinition; // id 'quadruped', name { 'pt-BR': 'Quatro patas', en: 'Four-legged' }
  // parameters: animal (option, ['cat'] here; Task 19 adds dog, bunny), coat / accent / eyeColor (color, default 'auto'), chalk (boolean, true)
  export type QuadrupedDesign = Readonly<{ body: string; head: string; ears: readonly string[]; tail: string; legs: Readonly<{ front: string; back: string }>; marks: readonly string[]; colors: Readonly<{ coat: string; accent: string; eyeColor: string; nose: string }>; face: FaceSpot; joints: Readonly<{ shoulder: Point; hip: Point; tailBase: Point; neck: Point }>; head: Rectangle; travel: 'walk' | 'hop' }>;
  ```

The cat's `ANIMAL_LIBRARY` entry: `{ id: 'cat', names: { 'pt-BR': 'gato', en: 'cat' }, group: 'quadruped', tags: { 'pt-BR': ['gato', 'bicho', 'casa'], en: ['cat', 'pet', 'home'] }, rig: 'quadruped', parameters: { animal: 'cat' }, motions: ['idle', 'walk'], travel: 'walk', colors: ['coat', 'accent', 'eyeColor'] }`.

The stance uses the shared view box and feet, with `head` taken from the design (the cover rules use it) and no `hand`. The walk swings the near and far legs in opposite phases at ±18°, with a body bob of 3 units. The idle is still legs, a tail sway of ±8° at 0.5 Hz and breathing. The hop raises `bodyY` by up to 18 units, with the legs tucked.

- [ ] **Step 1: Write the failing tests**

```ts
test('every gait cycles at 2 Hz or less', () => { for (const [gait, { hertz }] of Object.entries(QUADRUPED_GAITS)) assert.ok(hertz <= GAIT_LIMITS.hertz, gait); });
test('standing still keeps the legs still; walking swings near and far legs against each other', () => {
  const idle = [0, 0.3, 0.7].map((seconds) => QuadrupedGait.at('idle', seconds).legs);
  assert.ok(idle.every((legs) => legs.every((angle) => angle === 0)));
  const walk = QuadrupedGait.at('walk', 0.15);
  assert.ok(Math.sign(walk.legs[0]) === -Math.sign(walk.legs[1]) && Math.abs(walk.legs[0]) <= 18);
});
test('a hop lifts the body off the ground', () => assert.ok(Math.min(...[0.1, 0.2, 0.3, 0.4].map((seconds) => QuadrupedGait.at('hop', seconds).bodyY)) < -10));
// animalLibrary.test.ts
test('every library animal points at a registered rig, a real option, and motions the rig knows', () => {
  for (const animal of ANIMAL_LIBRARY) {
    const rig = rigRegistry.get(animal.rig);
    assert.ok(rig.parameters.animal?.options?.includes(String(animal.parameters.animal)), animal.id);
    assert.ok(animal.motions.includes(animal.travel), animal.id);
    animal.colors.forEach((name) => assert.equal(rig.parameters[name]?.type, 'color', `${animal.id}.${name}`));
    assert.equal(rig.hand, undefined, `${animal.id} has no hands`);
  }
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/domain/character/gait/ test/presentation/rigs/`
Expected: FAIL.

- [ ] **Step 3: Implement the gait, move the mouth paths, build `AnimalFace`, and draw the quadruped rig with the cat design, then register it**

- [ ] **Step 4: Check that Gizzy did not change, and look at the cat**

Before Step 3, run `npx gizzy sheet gizzy` and copy `output/sheet-gizzy.png` to `output/sheet-gizzy-before.png`. After Step 3, run it again, open both images and confirm they are the same drawing (the mouth move changed nothing).

Run:
```bash
npx gizzy sheet quadruped
npx remotion still src/presentation/remotion/index.ts LibrarySheet output/animals-cat.png --props='{"title":"teste","kind":"animals","ids":["cat"]}'
```
Open the PNGs. Expected: the cat talks (visemes read on its small mouth), shows the ten expressions, walks in the frames, and recolours. Then render `test/fixtures/stage/preview-field.json` with an extra `{ "animal": "cat", "position": "far-left" }` added, and confirm the cat stands on the ground at the right scale.

Run: `npm run verify`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add core/src/domain/character/gait core/src/presentation/rigs core/src/presentation/remotion/LibrarySheet.tsx core/library/sheets/animals-quadruped.json core/test/domain/character/gait core/test/presentation/rigs
git commit -m "animals: the four-legged body plan with a talking cat; animal faces share the viseme mouth" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <the same paths>
```

### Task 19: Dog and bunny (four-legged batch complete)

**Files:**
- Create: `core/src/presentation/rigs/quadruped/designs/dog.ts`, `bunny.ts`
- Modify: `quadrupedDesigns.ts`, `quadruped/parameters.ts` (`animal` options `['cat', 'dog', 'bunny']`), `animals/animalLibrary.ts`, `core/library/sheets/animals-quadruped.json`

**Interfaces:**
- Produces two library entries:
  - `dog`: names `cão`/`dog`, motions `['idle', 'walk']`, travel `walk`.
  - `bunny`: names `coelho`/`bunny`, motions `['idle', 'hop']`, travel `hop`; the bunny's design has `travel: 'hop'`.

- [ ] **Step 1: Draw both designs and register them**
- [ ] **Step 2: Run the tests**

Run: `node --test test/presentation/rigs/ test/domain/character/gait/ && npm run verify`
Expected: PASS (the library test covers the new entries).

- [ ] **Step 3: Render the batch sheets**

Run:
```bash
npx remotion still src/presentation/remotion/index.ts LibrarySheet ~/giz/galeria/biblioteca/animais-quatro-patas.png --props=library/sheets/animals-quadruped.json
for animal in cat dog bunny; do npx remotion still src/presentation/remotion/index.ts CharacterSheet ~/giz/galeria/biblioteca/animais-$animal-ficha.png --props="{\"rig\":\"quadruped\",\"parameters\":{\"animal\":\"$animal\"}}"; done
```
Update `~/giz/galeria/LEIA-ME.md`. Expected: three distinct, original animals that talk, emote and move.

- [ ] **Step 4: Commit**

```bash
git add core/src/presentation/rigs/quadruped core/src/presentation/rigs/animals/animalLibrary.ts core/library/sheets/animals-quadruped.json
git commit -m "animals: dog and bunny (the bunny hops)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <the same paths>
```

### Task 20: CHECKPOINT: the user approves the four-legged animals

This is the same procedure as Task 15, for `animais-quatro-patas.png` and the three `animais-<animal>-ficha.png`.

### Task 21: The bird body plan, with the bird

**Files:**
- Create: `core/src/domain/character/gait/BirdGait.ts`, `core/src/presentation/rigs/bird/parameters.ts` (`birdDefinition`, id `bird`, name `Ave`/`Bird`, `animal: ['bird']`, the same colour parameters), `Bird.tsx`, `birdPoses.ts`, `designs/BirdDesign.ts`, `designs/bird.ts`
- Modify: `rigRegistry.ts`, `rigModels.ts`, `animals/animalLibrary.ts`. Create: `core/library/sheets/animals-bird.json`.
- Test: `core/test/domain/character/gait/BirdGait.test.ts`

**Interfaces:**
- Produces:
  - `BirdGait.at(gait: 'idle' | 'hop' | 'fly', seconds): BirdPose` with `BirdPose = { wing: number /* degrees */; bodyY: number; headTilt: number; tail: number }`.
  - `BIRD_GAITS` with idle 0.4 Hz (a peck tilt), hop 1.5 Hz and fly 1.8 Hz (wings ±40°, body bob ±6).
  - The library entry `bird`: names `passarinho`/`bird`, group `bird`, motions `['idle', 'hop', 'fly']`, travel `fly`.
- When flying, the rig draws no ground shadow and lifts nothing: a flying extra is placed in the sky by its `position`.

- [ ] **Step 1: Write the failing tests**

```ts
test('bird gaits stay at or under 2 Hz; flying flaps the wings, perching does not', () => {
  for (const [gait, { hertz }] of Object.entries(BIRD_GAITS)) assert.ok(hertz <= GAIT_LIMITS.hertz, gait);
  assert.ok(Math.max(...[0, 0.1, 0.2, 0.3].map((seconds) => Math.abs(BirdGait.at('fly', seconds).wing))) > 20);
  assert.ok([0, 0.3, 0.6].every((seconds) => Math.abs(BirdGait.at('idle', seconds).wing) < 2));
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test test/domain/character/gait/BirdGait.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the gait and draw the rig and design**

- [ ] **Step 4: Run the tests**

Run: `node --test test/domain/character/gait/ test/presentation/rigs/ && npm run verify`
Expected: PASS.

- [ ] **Step 5: Render the sheets**

Run: `LibrarySheet` → `~/giz/galeria/biblioteca/animais-passaro.png`, and `CharacterSheet` with `{"rig":"bird"}` → `animais-passaro-ficha.png`. Update `LEIA-ME.md`.

- [ ] **Step 6: Commit**

Subject: `animals: the bird body plan with a talking bird that hops and flies`. Paths: the files above.

### Task 22: CHECKPOINT: the user approves the bird

This is the same procedure as Task 15.

### Task 23: The swimmer body plan, with the fish

This task has the same structure as Task 21:
- `core/src/domain/character/gait/SwimGait.ts`: `SwimGait.at('swim', seconds)` returns `{ tail: degrees; bodyY; fin }`, with `SWIM_GAITS` swim at 0.9 Hz, tail ±15° and a body undulation of ±4.
- `core/src/presentation/rigs/swimmer/…`: `swimmerDefinition`, id `swimmer`, name `Nadador`/`Swimmer`, `animal: ['fish']`.
- The library entry `fish`: names `peixe`/`fish`, group `swimmer`, motions `['swim']`, travel `swim`. It always swims, and idle swims in place.
- `core/library/sheets/animals-swimmer.json`, and the sheets `animais-peixe.png` and `animais-peixe-ficha.png`.

The test asserts the swim gait is ≤ 2 Hz and that the tail moves. Commit subject: `animals: the swimmer body plan with a talking fish`.

### Task 24: CHECKPOINT: the user approves the fish

This is the same procedure as Task 15.

### Task 25: The flying-insect body plan, with the butterfly

This task has the same structure as Task 21:
- `core/src/domain/character/gait/FlutterGait.ts`: `FlutterGait.at('flutter' | 'idle', seconds)` returns `{ wingOpen: 0..1; bodyY }`, with `FLUTTER_GAITS` flutter at 2 Hz (the cap) and idle at 0.3 Hz (wings slowly open and close). The wings use `scaleX = wingOpen` around the body.
- `core/src/presentation/rigs/insect/…`: `insectDefinition`, id `insect`, name `Inseto`/`Insect`, `animal: ['butterfly']`.
- The library entry `butterfly`: names `borboleta`/`butterfly`, group `insect`, motions `['flutter', 'idle']`, travel `flutter`.
- `core/library/sheets/animals-insect.json`, and the sheets `animais-borboleta.png` and `animais-borboleta-ficha.png`. Its face is tiny but present.

The test asserts both gaits are ≤ 2 Hz and that `wingOpen` stays within [0, 1]. Commit subject: `animals: the flying-insect body plan with a talking butterfly`.

### Task 26: CHECKPOINT: the user approves the butterfly

This is the same procedure as Task 15. Task 31 needs Tasks 15, 17, 20 and 22 approved, since the remake uses objects from both batches, the cat and the bird.

---

## AI, Studio and the remake

### Task 27: AI awareness: guides, the library in the prompts, staging adds elements

**Files:**
- Create: `core/src/application/use-cases/script/libraryReference.ts`
- Modify: `core/src/application/use-cases/script/scriptPrompt.ts` (`PromptMaterials.library`, in `librarySection`), `GenerateScript.ts` (the `library: SceneLibrary` dependency), `revisionPrompt.ts` (`RevisionSources.library`, in `referenceSection`; the `stage` task text), `ReviseScript.ts` (the `library` dependency), `revisionMerge.ts` (`STAGE_FIELDS` += `STAGE_CHANGE_FIELDS`)
- Modify: `core/src/presentation/cli/composition/script.ts` (pass `SCENE_LIBRARY`), `core/test/application/GenerateScript.test.ts`, `core/test/application/ReviseScript.test.ts` (pass `new FakeSceneLibrary()`)
- Modify: `core/formats/story/guide.pt-BR.md`, `guide.en.md`, `core/formats/lesson/guide.pt-BR.md`, `guide.en.md` (a "Scene elements" / "Elementos da cena" section)
- Modify: `studio/src/main/adapters/rehearsal/rehearsalRevision.ts` (the rehearsal `stage` adds a ball), `studio/smoke/w3Steps.ts` (asserts it)
- Modify: `core/README.md`: §7 "Campos de uma fala" gets the stage fields; a new §8.8 "Elementos da cena" (props, extras, positions, paths, interactions, reactions, the state rules, the safety limits and the check messages); §6 lists the animal rigs.
- Test: `core/test/application/libraryReference.test.ts`, `core/test/application/GenerateScript.test.ts` (add), `core/test/application/ReviseScript.test.ts` (add), `core/test/application/revisionMerge.test.ts` (add)

**Interfaces:**
- Consumes: `SceneLibrary` (Task 8), `STAGE_CHANGE_FIELDS`, `ELEMENT_POSITIONS`, `PATH_KINDS` (Task 1).
- Produces:
  ```ts
  export function libraryReference(library: SceneLibrary, language: Language): string;
  PromptMaterials.library: string; RevisionSources.library: string;
  // GenerateScript Dependencies += Readonly<{ library: SceneLibrary }>; ReviseScript Dependencies += Readonly<{ library: SceneLibrary }>
  ```

`libraryReference` writes this text (names in the project language):
```
# Scene elements library (use only these ids)
## Props: id (name; group; motions: …; can be held | cannot be held)
- kite (pipa; toys; motions: flutter, sway; can be held)
…
## Animals (scene "extras"; an animal that talks must already be in the cast)
- cat (gato; quadruped; motions: idle, walk)
…
## Positions: far-left, left, center, right, far-right, sky-left, sky-center, sky-right, or {"x","y"} fractions
## Paths: enter-left, enter-right, exit-left, exit-right, arc, fly-across, fall, bounce, points
```

The guide section is the same in substance in all four files, with pt-BR wording in the pt-BR guides:
- Use `props` and `extras` to show what the story talks about: the kite of a kite festival, the cat of a cat story. Use 1–3 elements per scene, and only ids from the library list.
- A line or a beat changes elements by `id`, and the state stays until changed. A new scene starts from its own list.
- `moves` are gentle. Leave `duration` out unless the moment needs more time. Characters and animals may move too.
- Interactions: `hold`, `give`, `throw`, `point`. Only characters with hands hold, and an animal never holds.
- Reactions: `wind` (leaves, kites and trees sway), `lights` (`on`, `dim`, `off`, at most one change a second) and `open` (doors, boxes, books).
- Keep elements away from faces, the caption, the HUD and the big text. In 9:16, use the sky positions only without a big text there.
- An animal that only appears is an `extra`. An animal that talks needs a cast member with an animal rig. When revising a script, never add cast members.
- In gentle motion, everything moves slower on its own: do not try to compensate.

The rehearsal `stage` answer: for each staged line that opens a `scenario`, add `props: [{ "prop": "ball", "id": "rehearsal-ball", "position": "far-right" }]` to its scene.

- [ ] **Step 1: Write the failing tests**

```ts
test('the library reference lists every prop and animal with its motions and the positions and paths', () => {
  const text = libraryReference(new FakeSceneLibrary(), Language.PORTUGUESE);
  assert.match(text, /- ball \(bola; toys; motions: none; can be held\)/);
  assert.match(text, /- door \(.*; cannot be held\)/);
  assert.match(text, /- cat \(gato; quadruped; motions: idle, walk\)/);
  assert.match(text, /## Positions: far-left, left, center, right, far-right, sky-left, sky-center, sky-right/);
});
test('the script prompt and the revision prompt carry the library', async () => {
  assert.match(firstPromptOf(await generateWithFakeAnswer()), /# Scene elements library \(use only these ids\)/);
  assert.match(firstPromptOf(await reviseWithFakeAnswer('stage')), /# Scene elements library/);
});
test('staging keeps the moves and stage changes the answer brings and drops the old ones', () => {
  const merged = mergeRevision(STAGE_REVISION, CURRENT_WITH_LIGHTS_OFF, '{"lines":[{"id":"01","text":"Oi.","moves":[{"who":"ball","path":"fall"}]}]}');
  assert.deepEqual(merged.script?.lines[0]?.moves, [{ who: 'ball', path: 'fall' }]);
  assert.equal(merged.script?.lines[0]?.lights, undefined);
});
```

An item without motions reads `motions: none` (the reference is English). Reuse the fixtures and helpers already in `GenerateScript.test.ts`, `ReviseScript.test.ts` and `revisionMerge.test.ts` for `generateWithFakeAnswer`, `reviseWithFakeAnswer`, `mergeRevision` and `STAGE_REVISION`. A test that checks an unknown prop in an AI answer is sent back for repair is added to `GenerateScript.test.ts`: a first answer with `"prop": "kiet"`, then a valid one. Assert that the repair prompt contains `objeto "kiet" não existe na biblioteca`.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/application/`
Expected: FAIL.

- [ ] **Step 3: Implement the reference, thread `library` through both use cases and the composition, extend `STAGE_FIELDS`, write the guide sections and the README sections, and make the rehearsal stage add a ball (with the smoke assertion in `w3Steps.ts`)**

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm run verify` (in `core/`), then `npm run verify` in `studio/`
Expected: PASS. Run `npm run smoke` in `studio/` with `SMOKE_HEADLESS=1` if there is no display. Expected: the W3 stage step shows the rehearsal ball in the saved `script.json`.

- [ ] **Step 5: Commit**

```bash
git add core/src/application/use-cases/script core/src/presentation/cli/composition/script.ts core/formats core/README.md core/test/application studio/src/main/adapters/rehearsal/rehearsalRevision.ts studio/smoke/w3Steps.ts
git commit -m "ai: the format guides and prompts list the scene library; staging may add elements" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <the same paths>
```

---

### Task 28: Studio: "Elementos da cena" gallery and placement

**Files:**
- Create (core): `core/src/presentation/studio/PropStill.tsx`, `core/src/presentation/studio/libraryEntries.ts`
- Modify (core): `core/src/presentation/studio/index.ts` (export `PropStill`, `LIBRARY_ENTRIES`, `ScenePreview`, `type LibraryEntry`), `core/src/presentation/cli/composition/editing.ts` (vocabulary += `elementPositions`, `paths`, `lights`, `propLayers`)
- Modify (studio): `studio/src/shared/script.ts` (`Vocabulary` += the same four lists)
- Create (studio): `studio/src/renderer/editor/sceneElements.ts`, `studio/src/renderer/components/editor/elements/ElementsSection.tsx`, `ElementGallery.tsx`, `ElementRow.tsx`, `ScenePlacer.tsx`
- Modify (studio): `studio/src/renderer/components/editor/LineCard.tsx` (the section after `SceneEditor`), `LineRow.tsx` (element chips in `Facts`), `studio/src/renderer/editor/lineSummary.ts` (`elementChipsOf`), `studio/src/shared/i18n/script.pt-BR.json` and `script.en.json`, the editor styles in `studio/src/renderer/styles.css`
- Test: `studio/test/renderer/sceneElements.test.ts`, `studio/test/renderer/lineSummary.test.ts` (add), `core/test/presentation/studio/libraryEntries.test.ts`

**Interfaces:**
- Consumes: `PROP_ASSETS`, `PropView`, `PropFrame` (Task 6); `ANIMAL_LIBRARY` (Tasks 18–25); `RigStill` (existing); `ScenePreview` and `previewMetadata` (existing, with `events` from Task 5); `useLine`/`set` (`lineAccess.ts`); `Picker`, `Modal`, `TextField`; `labelOf`.
- Produces:
  ```ts
  // core presentation/studio/libraryEntries.ts
  export type LibraryEntry = Readonly<{ kind: 'prop' | 'animal'; id: string; names: Names; group: string; tags: Tags; motions: readonly string[]; colors: readonly string[]; holdable: boolean; rig?: string; parameters?: Readonly<Record<string, string | number | boolean>> }>;
  export const LIBRARY_ENTRIES: readonly LibraryEntry[];
  export const PropStill: FC<Readonly<{ id: string; height: number; colors?: Readonly<Record<string, string>> }>>;
  // studio renderer/editor/sceneElements.ts (pure)
  export type ElementRow = Readonly<{ kind: 'prop' | 'animal'; id: string; libraryId: string; place?: unknown; motion?: string; colors?: Readonly<Record<string, string>>; layer?: string }>;
  export function elementsOf(line: LineJson): readonly ElementRow[];     // the line's opening scenario lists, or else the line's own `props`/`extras` changes
  export function withElement(line: LineJson, entry: LibraryEntry, place: unknown): LineJson; // adds with a fresh id; on a line that opens a scenario: into its scene; otherwise as a line change
  export function withoutElement(line: LineJson, id: string): LineJson;  // in the scene it is dropped; as a line change it becomes { id, remove: true }
  export function withElementPatch(line: LineJson, id: string, patch: Readonly<Record<string, unknown>>): LineJson;
  export function freshElementId(line: LineJson, base: string): string;  // "kite", then "kite-2", "kite-3"… (never a position name)
  export function positionFromPointer(box: Readonly<{ left: number; top: number; width: number; height: number }>, pointer: Readonly<{ x: number; y: number }>): Readonly<{ x: number; y: number }>; // fractions, 2 decimals, clamped 0..1
  export function matchesSearch(entry: LibraryEntry, query: string, language: 'pt-BR' | 'en'): boolean; // name or tag, accent-insensitive
  // lineSummary.ts
  export function elementChipsOf(line: LineJson, entries: readonly LibraryEntry[], language: 'pt-BR' | 'en'): readonly string[]; // up to 3 names, then "+n"
  ```

The UI, inside the existing editor style:
- The open line card gets a `<details className="fold elements">` with the summary "Elementos da cena (n)".
  - Each row has a still preview (`PropStill` or `RigStill` with the animal's rig and parameters) and the name.
  - The position `Picker` uses `vocabulary.elementPositions`, plus "ponto" for a dragged point.
  - The motion `Picker` lists the entry's motions, and the layer `Picker` covers props only.
  - There is one colour input per slot, and a remove button.
- "+ Adicionar" opens `ElementGallery`, a `Modal` with a search box, group tabs (all, then the prop groups, then "animais") and a grid of previews. Clicking an entry adds it at `center` (props) or `far-left` (animals).
- `ScenePlacer` is a small `@remotion/player` `<Thumbnail>` of `ScenePreview`, showing the line's scene (opened or the last one above it) with its elements at frame 0. Dragging on it sets the selected element's `position` from `positionFromPointer`.
- Collapsed rows show the element chips next to the scene chip.
- The new i18n keys include `editor.elements`, `editor.elementsCount`, `editor.addElement`, `editor.gallerySearch`, `editor.galleryAll`, `editor.galleryAnimals`, `editor.elementPosition`, `editor.elementPoint`, `editor.elementMotion`, `editor.elementLayer`, `editor.elementColor`, `editor.removeElement`, `editor.dragToPlace`, plus `group.<group>`, `position.<position>`, `motion.<motion>` and `layer.<layer>` labels. They are added in both languages, and the existing i18n key-parity test covers them.

- [ ] **Step 1: Write the failing tests**

```ts
// studio/test/renderer/sceneElements.test.ts
const KITE: LibraryEntry = { kind: 'prop', id: 'kite', names: { 'pt-BR': 'pipa', en: 'kite' }, group: 'toys', tags: { 'pt-BR': ['vento'], en: ['wind'] }, motions: ['flutter'], colors: ['main'], holdable: true };
const CAT: LibraryEntry = { kind: 'animal', id: 'cat', names: { 'pt-BR': 'gato', en: 'cat' }, group: 'quadruped', tags: { 'pt-BR': ['bicho'], en: ['pet'] }, motions: ['idle', 'walk'], colors: ['coat'], holdable: false, rig: 'quadruped', parameters: { animal: 'cat' } };
const OPENING: LineJson = { id: '01', chapter: 1, speaker: 'nina', text: 'Oi.', scene: { type: 'scenario', background: { vector: 'field' }, characters: [] } };
const INHERITING: LineJson = { id: '02', chapter: 1, speaker: 'nina', text: 'Olha.' };
test('an element added to a line that opens a scenario goes into its scene, with a fresh id', () => {
  const once = withElement(OPENING, KITE, 'center'); const twice = withElement(once, KITE, 'left');
  assert.deepEqual((twice.scene as { props: unknown[] }).props, [{ prop: 'kite', id: 'kite', position: 'center' }, { prop: 'kite', id: 'kite-2', position: 'left' }]);
  assert.deepEqual((withElement(OPENING, CAT, 'far-left').scene as { extras: unknown[] }).extras, [{ animal: 'cat', id: 'cat', position: 'far-left' }]);
});
test('on a line that inherits the scene, adding and removing are line changes', () => {
  const added = withElement(INHERITING, KITE, 'sky-left');
  assert.deepEqual(added.props, [{ id: 'kite', prop: 'kite', position: 'sky-left' }]);
  assert.deepEqual(withoutElement({ ...INHERITING, props: [] }, 'ball').props, [{ id: 'ball', remove: true }]);
});
test('a dragged point is a frame fraction with two decimals, kept inside the frame', () => {
  assert.deepEqual(positionFromPointer({ left: 10, top: 20, width: 200, height: 100 }, { x: 110, y: 45 }), { x: 0.5, y: 0.25 });
  assert.deepEqual(positionFromPointer({ left: 0, top: 0, width: 100, height: 100 }, { x: 150, y: -5 }), { x: 1, y: 0 });
});
test('search matches names and tags in the chosen language, without accents', () => {
  assert.equal(matchesSearch(KITE, 'VENTO', 'pt-BR'), true); assert.equal(matchesSearch(KITE, 'pipa', 'en'), false); assert.equal(matchesSearch(CAT, 'gato', 'pt-BR'), true);
});
// lineSummary.test.ts (add)
test('a folded row shows up to three element names', () => {
  const line = { ...OPENING, scene: { ...(OPENING.scene as object), props: ['a', 'b', 'c', 'd'].map((id) => ({ prop: 'kite', id, position: 'left' })) } };
  assert.deepEqual(elementChipsOf(line, [KITE], 'pt-BR'), ['pipa', 'pipa', 'pipa', '+1']);
});
// core/test/presentation/studio/libraryEntries.test.ts
test('the Studio sees every prop and animal of the library', () => {
  assert.equal(LIBRARY_ENTRIES.filter(({ kind }) => kind === 'prop').length, PROP_ASSETS.length);
  assert.equal(LIBRARY_ENTRIES.filter(({ kind }) => kind === 'animal').length, ANIMAL_LIBRARY.length);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/renderer/sceneElements.test.ts test/renderer/lineSummary.test.ts` in `studio/`, and `node --test test/presentation/studio/libraryEntries.test.ts` in `core/`
Expected: FAIL.

- [ ] **Step 3: Implement the core exports, the vocabulary, the pure editor functions and the components, and add the i18n keys**

- [ ] **Step 4: Run the tests and look at it in the app**

Run: `npm run verify` in `core/` and in `studio/`
Expected: PASS.

Then, with the `run` skill or `npm start` in `studio/` (rehearsal mode `GIZZY_STUDIO_REHEARSAL=1`), open a story project:
- open line 1, add "pipa" from the gallery;
- drag it on the small preview;
- pick `flutter`;
- fold the line.

Take a screenshot. Expected: the kite preview, its row, the chip "pipa" on the folded row, and `script.json` saved with the prop.

- [ ] **Step 5: Commit**

```bash
git add core/src/presentation/studio core/src/presentation/cli/composition/editing.ts core/test/presentation/studio studio/src/shared/script.ts studio/src/renderer studio/src/shared/i18n studio/test/renderer
git commit -m "studio: \"Elementos da cena\" in the Script editor (gallery with previews, placing by position or drag, chips)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <the same paths>
```

---

### Task 29: Studio: moves, interactions and reactions on a line

**Files:**
- Create: `studio/src/renderer/editor/stageChanges.ts` (pure), `studio/src/renderer/components/editor/elements/MoveFields.tsx`, `InteractionFields.tsx`, `ReactionFields.tsx`
- Modify: `ElementsSection.tsx` (a "Neste momento" sub-fold with the three groups), the i18n files
- Test: `studio/test/renderer/stageChanges.test.ts`

**Interfaces:**
- Consumes: `elementsOf` (Task 28), `vocabulary.paths`, `vocabulary.lights`, `vocabulary.elementPositions`, the cast with bodies (`document.cast`).
- Produces:
  ```ts
  export type StageField = 'moves' | 'hold' | 'give' | 'throw' | 'point' | 'wind' | 'lights' | 'open';
  export function withMove(line: LineJson, move: Readonly<{ who: string; path: string; to?: unknown }>): LineJson; // replaces the move of the same `who`
  export function withoutMove(line: LineJson, who: string): LineJson;
  export function withStageField(line: LineJson, field: Exclude<StageField, 'moves'>, value: unknown): LineJson; // undefined removes the field
  export function movableIds(line: LineJson, scene: unknown, cast: readonly EditorCastMember[]): readonly string[]; // elements on stage for this line + characters on stage
  export function holdableIds(line: LineJson, entries: readonly LibraryEntry[]): readonly string[]; // props whose entry is holdable
  ```

The line's own changes fire at the line start. Beats keep their JSON box (`BeatScene.tsx`), which already accepts the same fields. The three groups:
- **Moves:** a row per move, with who (`movableIds`), path (`vocabulary.paths`), target (`Picker` of positions and ids, shown for `arc`, `bounce`, `enter-*`) and a "duração (s)" number, empty for automatic.
- **Interactions:** "segura" (character + holdable prop), "entrega" (from, to, prop), "joga" (character, prop, target) and "aponta" (character, target).
- **Reactions:** "vento" (strength slider 0–1 in steps of 0.1, side `Segmented`), "luzes" (`Segmented` with on/dim/off/unset) and "abre/fecha" (prop + closed checkbox).

The check (Tasks 11–13) shows any problem in the existing `LineProblems`.

- [ ] **Step 1: Write the failing tests**

```ts
test('a move per element: setting it again replaces it, removing it leaves the others', () => {
  const line = withMove(withMove(INHERITING, { who: 'kite', path: 'arc', to: 'sky-left' }), { who: 'ball', path: 'fall' });
  assert.deepEqual(withMove(line, { who: 'kite', path: 'exit-right' }).moves, [{ who: 'kite', path: 'exit-right' }, { who: 'ball', path: 'fall' }]);
  assert.deepEqual(withoutMove(line, 'kite').moves, [{ who: 'ball', path: 'fall' }]);
  assert.equal(withoutMove(withoutMove(line, 'kite'), 'ball').moves, undefined);
});
test('an interaction or a reaction is one field of the line; unset removes it', () => {
  const windy = withStageField(INHERITING, 'wind', { strength: 0.6, from: 'right' });
  assert.deepEqual(windy.wind, { strength: 0.6, from: 'right' });
  assert.equal('wind' in withStageField(windy, 'wind', undefined), false);
});
test('only holdable props are offered to hold; movable ids include the characters on stage', () => {
  const scene = { type: 'scenario', characters: [{ character: 'nina', position: 'left' }], props: [{ prop: 'kite', position: 'left' }, { prop: 'door', position: 'right' }] };
  assert.deepEqual(holdableIds({ ...OPENING, scene }, [KITE, DOOR]), ['kite']);
  assert.deepEqual(movableIds({ ...OPENING, scene }, scene, [{ id: 'nina', name: 'Nina', body: true }]), ['kite', 'door', 'nina']);
});
```

Here `DOOR` is a `LibraryEntry` with `holdable: false`.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/renderer/stageChanges.test.ts` in `studio/`
Expected: FAIL.

- [ ] **Step 3: Implement the pure functions and the three field groups, and add the i18n keys**

- [ ] **Step 4: Run the tests and look at it**

Run: `npm run verify` in `studio/`
Expected: PASS.

In the app:
- on a line after the kite line, set "vento" 0.8 from the right;
- make the kite do `arc` to `sky-center`;
- open the Video stage preview.

Expected: the tree sways and the kite flies along an arc. Then set a move duration of 0.2 s. Expected: a check error with the safe duration appears on the line.

- [ ] **Step 5: Commit**

```bash
git add studio/src/renderer studio/src/shared/i18n studio/test/renderer/stageChanges.test.ts
git commit -m "studio: moves, hold/give/throw/point and wind/lights/open on a line" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- studio/src/renderer studio/src/shared/i18n studio/test/renderer/stageChanges.test.ts
```

---

### Task 30: Studio: promote an extra to a talking cast member; animals in the Cast editor; smoke

**Files:**
- Modify: `studio/src/shared/mediaApi.ts` (`cast.add` choice += `rig?`, `parameters?`), `studio/src/main/ipc/mediaSchemas.ts` (`'cast.add'` += `rig: plainId.optional()`, `parameters: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional()`), `studio/src/main/services/media/CastService.ts` (`#newFile`: a choice with `rig` makes a blank character on that rig and parameters, with the first local voice and the language's style, `defaultExpression: 'neutral'`; core checks it as today)
- Modify: `studio/src/renderer/state/useEditor.ts` (`castChanged(): Promise<void>` re-reads `api.script.read(folder)` and replaces only `loaded.document.cast`, keeping the history)
- Create: `studio/src/renderer/editor/promotion.ts` (pure). Create: `studio/src/renderer/components/editor/elements/PromoteDialog.tsx` (asks the name and the id, default the animal's name in the project language). Modify: `ElementRow.tsx` (a "Fazer falar" button on an extra row).
- Modify: `studio/src/renderer/cast/characterDraft.ts` (`PREVIEWED` gets `animal` first, so the animal option grid shows drawn previews)
- Create: `studio/smoke/elementsSteps.ts`. Modify: `studio/smoke/run.ts` (run it after the script steps).
- Test: `studio/test/renderer/promotion.test.ts`, `studio/test/main/…/CastService` (extend the existing cast service test, if one exists, or add `studio/test/main/castAnimal.test.ts` with the fakes in `test/doubles/mediaFakes.ts`)

**Interfaces:**
- Consumes: `LibraryEntry` (Task 28), `CastService.add`, and the editor's `edit`.
- Produces:
  ```ts
  export function promotedExtra(line: LineJson, extraId: string, characterId: string): LineJson; // the extra leaves the scene's `extras` and enters `characters` at the same position (a named element position maps to the nearest of left|center|right, a point stays a point)
  export function castFileChoice(entry: LibraryEntry, id: string, name: string): Readonly<{ id: string; name: string; rig: string; parameters: Readonly<Record<string, string | number | boolean>> }>;
  Editor.castChanged(): Promise<void>;
  ```

The flow is one undo step for the script, while the cast file is a separate save:
1. The person clicks "Fazer falar" on the extra `cat` and confirms the dialog ("Mia", `mia`).
2. The renderer calls `api.cast.add(folder, castFileChoice(...))`.
3. On success, it calls `edit((script) => withField(script, { index, field: 'scene', value: promotedExtra(line, 'cat', 'mia').scene }))` (`renderer/editor/scriptEdits.ts`) and then `castChanged()`.
4. A failure (an id in use, a core problem) shows the existing failure text and changes nothing.

The AI never calls this.

- [ ] **Step 1: Write the failing tests**

```ts
test('promoting an extra moves it from extras to characters, keeping where it stands', () => {
  const line = { ...OPENING, scene: { ...(OPENING.scene as object), extras: [{ animal: 'cat', id: 'cat', position: 'far-left' }, { animal: 'bird', id: 'bird', position: 'sky-left' }] } };
  const promoted = promotedExtra(line, 'cat', 'mia').scene as { extras: unknown[]; characters: unknown[] };
  assert.deepEqual(promoted.extras, [{ animal: 'bird', id: 'bird', position: 'sky-left' }]);
  assert.deepEqual(promoted.characters, [{ character: 'mia', position: 'left' }]);
});
test('the cast file choice carries the animal\'s rig and parameters', () => {
  assert.deepEqual(castFileChoice(CAT, 'mia', 'Mia'), { id: 'mia', name: 'Mia', rig: 'quadruped', parameters: { animal: 'cat' } });
});
test('the cast service adds a blank character on the rig asked for', async () => {
  // with the media fakes: add(folder, { id: 'mia', name: 'Mia', rig: 'quadruped', parameters: { animal: 'cat' } })
  // → cast/mia.json { id: 'mia', name: 'Mia', rig: 'quadruped', parameters: { animal: 'cat' }, voice: { id: <first qwen voice>, style: <pt-BR style> }, defaultExpression: 'neutral' } and project.json cast += 'mia'
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/renderer/promotion.test.ts test/main/` in `studio/`
Expected: FAIL.

- [ ] **Step 3: Implement the promotion, the service choice, `castChanged`, the dialog, the `PREVIEWED` change and the smoke steps**

`elementsSteps.ts` (rehearsal mode, on a copy of a story project) does this:
1. Open the Script tab and line 1.
2. Add `pipa` from the gallery and set it to `sky-left`.
3. Add `gato` and promote it to "Mia".
4. Open the Cast tab, see "Mia" with the four-legged rig and the animal option grid, and come back.
5. Assert that `script.json` has the kite and `characters` has `mia`, that `cast/mia.json` exists, and take the screenshots `w4-elements-gallery.png`, `w4-elements-row.png` and `w4-cast-animal.png`.

- [ ] **Step 4: Run the tests and the smoke**

Run: `npm run verify && SMOKE_HEADLESS=1 npm run smoke` in `studio/`
Expected: PASS. Open the three screenshots with the Read tool and check that they look right in the Studio style.

- [ ] **Step 5: Commit**

```bash
git add studio/src studio/smoke studio/test
git commit -m "studio: make an extra talk (a cast member on its animal rig); animal previews in the Cast editor; smoke" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- studio/src studio/smoke studio/test
```

---

### Task 31: "O Atchim do Fofo" remade with living scenes (pt-BR and en)

**Files:**
- Modify: `core/examples/sneeze-kite/pt-BR/script.json`, `core/examples/sneeze-kite/en/script.json`. Only scene and stage fields change. **`text` never changes**, so the shipped voices (`voice/*.json`, whose hash covers `text`) stay valid. If a beat needs `[spans]`, put them in `pronunciation` as a copy of `text` with brackets (`pronunciation()` strips them, so the hash is unchanged).
- Test: `core/test/examples.test.ts` (add one assertion)

**Interfaces:**
- Consumes: the library ids (Tasks 14 and 16), `cat` and `bird` (Tasks 18 and 21), and every stage field.

The staging, by line id, is the same in both languages:

| Line | Stage |
|---|---|
| 05–07 (field, the festival, no wind) | props: `kite` `nina-kite` at `{ of: 'nina' }` (`colors.main` warm orange), `kite` `pino-kite` at `far-left`, `flower` at `far-right` behind; extras: `cat` at `{ x: 0.9, y: 0.76 }` facing left, motion `idle` |
| 10 (the flower tickle) | `hold: { character: 'nina', prop: 'flower' }` (Nina gives her kite to Pino first: `give: { from: 'nina', to: 'pino', prop: 'nina-kite' }`). If 10 opens a new scene, place the same elements there with Nina holding the flower and Pino holding `nina-kite`. |
| 12 (ATCHIIIM) | `wind: { strength: 1, from: 'right' }` at the line start: the field tree and the flower lean |
| 13 (the wind, the kites go up) | the scene's props are both kites, ready on the ground, plus two more `kite` (`kite-3`, `kite-4`, other colours) at `far-left`/`far-right`, and `wind: { strength: 1, from: 'right' }`; `moves`: each kite `arc` to `sky-left`/`sky-center`/`sky-right`/`{ x: 0.62, y: 0.18 }`; extras: `bird` at `{ x: 0.15, y: 0.3 }` with `moves: [{ who: 'bird', path: 'fly-across' }]`. Move the HUD-crossing kite targets until `check` has no warnings. |
| 14–15 | inherit: the kites stay in the sky and flutter in the wind |
| 16–18 (night) | props: three kites at sky positions, motion `flutter`; `wind: { strength: 0.4, from: 'left' }`; no extras |

- [ ] **Step 1: Write the failing test**

```ts
test('the Fofo story shows its kites, its wind and an animal', async () => {
  for (const language of ['pt-BR', 'en']) {
    const script = await readJson(`sneeze-kite/${language}`, 'script.json');
    const scenes = script.lines.flatMap((line: { scene?: { props?: { prop: string }[]; extras?: { animal: string }[]; wind?: unknown } }) => (line.scene ? [line.scene] : []));
    assert.ok(scenes.some((scene) => scene.props?.some(({ prop }) => prop === 'kite')), language);
    assert.ok(scenes.some((scene) => scene.wind), language);
    assert.ok(scenes.some((scene) => scene.extras?.length), language);
  }
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test test/examples.test.ts`
Expected: FAIL (no kite yet).

- [ ] **Step 3: Stage both scripts, then iterate until both of these are clean (zero errors, zero warnings)**

Run: `npx gizzy check examples/sneeze-kite/pt-BR && npx gizzy check examples/sneeze-kite/en`
Run: `npx gizzy status examples/sneeze-kite/pt-BR`
Expected: no voice marked stale.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm run verify`
Expected: PASS, with the examples at zero errors and zero warnings.

- [ ] **Step 5: Render the review stills and the video**

Run:
```bash
npx gizzy build examples/sneeze-kite/pt-BR
# frames: the middle of lines 06, 12, 13 (twice: start and end of the kites' flight) and 16, read from output/props.json (segment start + lineDuration/2)
npx remotion still src/presentation/remotion/index.ts Video ~/giz/galeria/biblioteca/fofo-<line>.png --frame=<frame> --props=examples/sneeze-kite/pt-BR/output/props.json --public-dir=examples/sneeze-kite/pt-BR
npx gizzy render examples/sneeze-kite/pt-BR
npx gizzy qa flashes examples/sneeze-kite/pt-BR
```
Expected:
- the stills show the kites in hand, then rising on arcs after the sneeze, the tree leaning, the cat on the field and the bird crossing;
- `qa flashes` reports no second over the limits;
- `output/video.mp4` plays the whole story.

If `voice/*.wav` are missing in this worktree, copy them from the main checkout's `core/examples/sneeze-kite/<language>/voice/`. Never regenerate them.

- [ ] **Step 6: Commit**

```bash
git add core/examples/sneeze-kite/pt-BR/script.json core/examples/sneeze-kite/en/script.json core/test/examples.test.ts
git commit -m "examples: O Atchim do Fofo with kites that fly after the sneeze, wind in the tree, a cat and a bird" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- core/examples/sneeze-kite/pt-BR/script.json core/examples/sneeze-kite/en/script.json core/test/examples.test.ts
```

### Task 32: CHECKPOINT: the user approves the remake

This is the same procedure as Task 15, with `~/giz/galeria/biblioteca/fofo-*.png` and `core/examples/sneeze-kite/pt-BR/output/video.mp4`. Changes go back to Task 31's scripts. The phase is done after this approval and a final whole-branch review. Do not push without the user's authorization.

---

## Out of scope for phase 1 (from the spec, for later plans)

- Ambient life per background (phase 2).
- The `shake` reaction for props and animals, and `pickUp`/`drop`/`lookAt`: the §7 shake limits arrive with them.
- The ~80 objects, ~20 animals and the eight new creatures (phase 2).
- `gizzy catalog`, the site catalog and "Gerar objeto com IA" (phase 3).
