# Living Scenes, Phase 2 (the full library) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The library grows from 26 objects, 6 animals and 20 backgrounds to 85 objects, 20 animals, 8 new creatures and 29 backgrounds. The 9 new backgrounds are Brazilian everyday places for the long episodes. Every background gets subtle ambient life, and scenes can have a simple crowd of extras. The six touch props all have a `tip`.

**Architecture:**
- **Objects** are more SVG + sidecar files in `core/library/props/<group>/`, in the phase 1 format (`npm run library` regenerates `propLibrary.generated.ts`).
- **Animals** are new designs on the four existing body-plan rigs. Optional design fields are added where an animal needs them (a mane, horns, a duck's bill, a firefly's glow).
- **Creatures** are a fifth body plan: the rig `creature`. It is upright and has arms and hands on one shared skeleton, so a fairy can hold a wand. Each design is scaled to its share of a person's height through `stanceFor`. The unicorn is a four-legged design.
- **Ambient life** and **crowds** are pure domain planners, presentation layers and review sheets, all built first in new files and **not mounted**. The last task wires them into the scenario, the AI guides and the Studio, after the TV cuts plan is finished.
- **New backgrounds** follow the existing vector background pattern: a palette, a three-layer drawing, a registry entry, names and scene presets.

**Tech Stack:** TypeScript run by Node ≥ 22.18 with type stripping, React 18, Remotion 4.0.545, zod 4.6.7, `node:test`, ESLint with the calisthenics rules, dependency-cruiser, and Electron + Vite + `@remotion/player` in `studio/` (last task only).

**Spec:** `docs/superpowers/specs/2026-11-28-living-scenes-design.md`. This plan covers the "Phases" item 2 and §7 ("Settled after the builder check": who draws, motion limits, gentle mode, animal extras, body plans and creatures). It also covers `docs/research/2026-11-29-referencia-canal-youtube.md` §5: idea #10 (everyday Brazilian backgrounds) and idea #4 (extras and crowds in a simple style). The "Existing projects don't change silently" rule comes from `docs/superpowers/specs/2026-11-29-direction-and-pace-design.md:105`. The phase 1 plan, `docs/superpowers/plans/2026-11-28-living-scenes-phase-1.md`, defines the asset format (Task 6), the drawing rules ("Art: objects") and the animal rules ("Art: animals"). Those still apply and are not repeated here.

## Global Constraints

- Work directly on `main` in `~/dev/tchr/aulas`, with no worktree. Run from the repository root: `git add <paths> && git commit -m "<subject>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <paths>`.
  - Never run a bare `git commit` or `git add -A`. Another plan commits in the same tree.
  - Do not push. The controller pushes after the user's OK.
- **Parallel plan: TV cuts (`docs/superpowers/plans/2026-11-30-tv-cuts.md`) is running on `main`.** Tasks 1–20 must not edit any of the following:
  - `core/src/domain/shot/**`, `core/src/domain/camera/**`, `core/src/domain/timeline/**` (`VideoProps.ts`, `Beats.ts`), `core/src/application/use-cases/BuildTimeline.ts`, `core/src/application/use-cases/shots/**`;
  - `core/src/presentation/remotion/Video.tsx`, `videoPlan.ts`, `core/src/presentation/scenes/SceneRegistry.ts`, `core/src/presentation/scenes/scenario/ScenarioView.tsx`;
  - `core/src/application/use-cases/check/**`, `CheckProject.ts`;
  - `core/src/application/use-cases/script/**`, `core/formats/**`, `core/src/infrastructure/ai/**`;
  - `core/src/domain/script/Line.ts`, `core/src/infrastructure/schema/scriptSchema.ts`, `sceneSchema.ts`, `stageSchemas.ts`, `core/src/domain/script/Scene.ts`, `StageElements.ts`;
  - anything under `studio/`.

  Only **Task 21** touches these, and only once the TV cuts plan has all its tasks committed (check `git log --oneline -- core/src/application/use-cases/check/shotRules.ts studio/src/renderer/components/editor/elements/ShotFields.tsx` shows both).
- Tasks 1–20 do change some prompt text without editing those files. `scriptPrompt.ts:82` and `revisionPrompt.ts:62` list `VECTOR_BACKGROUNDS`, and `libraryReference.ts` lists every prop and animal of `SceneLibrary`. So new ids reach the AI as soon as they land. This is intended, because they are real ids. A cuts-plan test that pins the full prompt text would need a rerun, not an edit here.
- English code, identifiers, file names, JSON keys and commit messages. Text people see in core stays pt-BR: check messages, CLI output and sheet labels.
- Calisthenics: files ≤ 150 lines, functions ≤ 20 lines, ≤ 3 parameters, `max-depth` 1, no `else`, complexity ≤ 6. Erasable TypeScript only, with `.ts`/`.tsx` import extensions. Registries, not switches. Layers checked by depcruise.
  - These files are near the cap and get new logic in new files: `Root.tsx` (136 lines), `LibrarySheet.tsx` (139), `AnimalFace.tsx` (130), `catalogNames.ts` (114, so add a sibling file if it would pass 150).
- **Gate per task:** `cd core && npm run verify`, all green. Every example passes `check` with zero errors and zero warnings (`test/examples.test.ts`).
- **Site catalog stays in sync:** `core/test/presentation/cli/catalog.test.ts:62-66` fails when an item is added without regenerating the site catalog.
  - Every task that adds a prop, an animal, a background or a scene preset ends with `cd core && npm run catalog -- ../site/catalog` and commits `site/catalog/catalog.json` plus the new `site/catalog/thumbs/*`.
  - Existing thumbnails must come out byte-identical (`git status` shows only new files and `catalog.json`).
- **Art (spec §7):** implementer agents draw every item in-house, as clean SVG path data or design outlines, with part, anchor and colour-slot ids. The chalk wobble is applied at render time and never baked in. The phase 1 drawing rules apply: chalk style, warm muted palette, `main` recolours the whole item, no text, letters, numbers, logos or brand-like shapes.
- **Originality review per batch:** the reviewer of each art task opens the sheets and names anything that resembles a known character, brand, product or design. Each table row gives a "not like" hint for the risky items. A resemblance is a fix round inside the same task.
- **User approval does not block.** The user approved all batches up front. Each art task renders its contact sheets to `~/giz/galeria/biblioteca/`, adds them to `~/giz/galeria/LEIA-ME.md` under "## biblioteca/", reports the paths to the controller and **continues**. Changes the user asks for later become fix rounds on that task's files. `~/giz/galeria/` is outside the repository and is never committed.
- **Motion limits:** §7 and `core/src/domain/safety/ElementMotion.ts` apply. Gaits and cycles stay ≤ `GAIT_LIMITS.hertz` (2 Hz). The ambient limits are in Task 4.
- **Backward compatible:** every new field is optional. A project without `audience`, `ambient` and `crowd` renders byte-identical: the TV cuts markup baseline `core/test/fixtures/render/calm-scenario.html` does not change.
- Aspects `9:16` and `16:9`, 30 fps. Do not touch `motor/` or `courses/`. No personal data and no "tchr" brand in anything committed.

## Review Focus

1. **Gentle motion with ambient life on.** No bird or bat flaps, nothing twinkles, and confetti and drips are gone. Clouds, leaves, fog, smoke, steam, dust and bubbles drift at half speed. (Test in Task 4.)
2. **A touch made with each touch prop** (feather, stick, brush, wand, spoon, flower). The touching end is the drawn `tip`, inside the drawing and distinct from the `grip`, and a tickle with the feather lands its tip, not the hand, on the target. (`core/test/library/propAnchors.test.ts` gains "all six drawn" in Task 13. Task 12 renders a feather tickle still.)
3. **An old project, with no `audience`, no `ambient` and no `crowd`.** It renders byte-identical, so the cuts baseline `calm-scenario.html` is unchanged. Ambient life is on by default only for projects with an `audience` (direction-and-pace spec line 105). (Test in Task 21.)
4. **A crowd in a narrow 9:16 frame with three characters, at density 1.** The crowd never draws in front of a character and never under the HUD or big text band. It has at most `CROWD_LIMITS.figures` figures, and density 0 draws none. (Tests in Task 6.)
5. **A small creature cast member holding a prop.** For a fairy at 0.45 of a person, the prop's grip lands on its drawn hand in every pose, for every creature design, and the hold check accepts it because the rig has hands. Creature extras still cannot hold, because only cast members hold. (Tests in Task 18.)

---

## Shared names (each task's Interfaces block is authoritative)

| Name | Where | Task |
|---|---|---|
| `ROUTINE_PALETTES` | `core/src/domain/scenario/palettes/routinePalettes.ts` | 1 |
| `AMBIENT_KINDS`, `AmbientKind`, `AMBIENT_KIND_FACTS`, `AMBIENT_REGIONS`, `AmbientRegion`, `AmbientSpec`, `Mote`, `motesAt`, `regionRectangle` | `core/src/domain/ambient/` | 4 |
| `AMBIENT_LIMITS` | `core/src/domain/safety/AmbientMotion.ts` | 4 |
| `BACKGROUND_AMBIENT`, `AmbientLayer`, `MOTE_DRAWINGS`, `AmbientSheet` | domain / `core/src/presentation/scenes/scenario/ambient/` / `remotion` | 5 |
| `CROWD_PRESETS`, `CrowdPreset`, `CrowdJson`, `CrowdFigure`, `crowdLayout`, `CROWD_LIMITS` | `core/src/domain/crowd/` | 6 |
| `CrowdLayer`, `CrowdPerson`, `CrowdSheet` | `core/src/presentation/scenes/scenario/crowd/`, `remotion` | 7 |
| `ANIMAL_BODY_PLANS`, `BODY_PLANS` (+ `'creature'`) | `core/src/domain/stage/ElementFacts.ts` | 18 |
| `CreatureGait`, `CREATURE_GAITS`, `creatureDefinition`, `CreatureDesign`, `CREATURE_SKELETON` | `core/src/domain/character/gait/`, `core/src/presentation/rigs/creature/` | 18 |

---

## Backgrounds: everyday Brazilian places (research #10)

All new backgrounds follow the existing pattern. Use `classroom.tsx` as the model: `parts.tsx` (`ChalkBox`, `ChalkDisc`, `ChalkShape`, `Fill`, `Glow`, `Placed`), `sceneryParts.tsx`, and `BackdropLayout` (`ground`, `horizon`, `focus`, `focusWidth`, `corners`, `unit`).
- **Layers.** Each background has three layers: back and middle behind the characters, and the front layer over them. The front layer keeps `backdrop.stage` clear.
- **Palettes.** Every palette has ≥ 10 keys (`test/presets/scenes.test.ts:95`), and all keys are read by the drawing (`backgroundPalettes.test.ts`).
- **Originality.** No text, numbers, route numbers, logos, team colours or show branding: screens, boards and signs are blank or carry abstract shapes. A TV studio is generic, with no recognisable show set.
- **Wind.** Outdoor backgrounds with trees or awnings lean them with `sway`, as `field.tsx` does.

### Task 1: Kitchen and bathroom (and the "cotidiano" background family)

**Files:**
- Create: `core/src/domain/scenario/palettes/routinePalettes.ts` (`ROUTINE_PALETTES` with `kitchen`, `bathroom`; Tasks 2–3 add theirs)
- Modify: `core/src/domain/scenario/BackgroundSource.ts` (append `'kitchen', 'bathroom'` to `VECTOR_BACKGROUNDS`, after `'haunted-house'`), `core/src/domain/scenario/BackgroundPalette.ts` (spread `ROUTINE_PALETTES` into `PALETTES`)
- Create: `core/src/presentation/scenes/scenario/backgrounds/kitchen.tsx`, `bathroom.tsx` (shared bits for the three tasks go in `routineParts.tsx`). Modify: `backgroundRegistry.ts`.
- Modify: `core/src/presentation/catalog/catalogNames.ts` (`BACKGROUND_NAMES`: `kitchen` "cozinha"/"kitchen", `bathroom` "banheiro"/"bathroom"; `BACKGROUND_GROUP_NAMES.routine` "cotidiano"/"daily life"), `core/src/presentation/catalog/registryItems.ts:28-30` (`FAMILIES` += `['routine', ROUTINE_PALETTES]`)
- Create: `core/presets/scenes/kitchen-morning.json` ("cozinha de manhã"), `kitchen-night.json` ("lanche da noite", warm lamp light, `tint`), `bathroom-morning.json` ("banheiro de manhã")
- Modify: `core/test/domain/scenario/BackgroundSource.test.ts:6-10` (the exact list), `core/test/presets/scenes.test.ts:18-21` (add a `ROUTINE_BACKGROUNDS` list next to `ERA_BACKGROUNDS`, each with at least one preset; Tasks 2–3 extend it)

**Interfaces:**
- Produces: the background names `kitchen` and `bathroom`. `ROUTINE_PALETTES` is `as const`, with literal keys. The catalog group is `routine`.

What each one shows:
- **`kitchen`:** a tiled back wall, a window over the sink (`focus`), upper cabinets, a stove and fridge silhouette on one side, a small table corner in the front layer, and a coffee pot (no brand).
- **`bathroom`:** tiles, a mirror over the sink (`focus`), a shower curtain on one side, a towel bar, and a bath mat and plant in the front corner.

- [ ] **Step 1: Write the failing tests.** Update the exact `VECTOR_BACKGROUNDS` list, add `ROUTINE_BACKGROUNDS = ['kitchen', 'bathroom']` with the preset rule, and `assert.equal(backgroundItem('kitchen').group, 'routine')` in the catalog test.
- [ ] **Step 2: Run** `node --test test/domain/scenario test/presets test/presentation/scenes test/presentation/cli/catalog.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement the palettes, the two drawings, the registry entries, the names and the three presets.**
- [ ] **Step 4: Look at both backgrounds in both aspects.**

```bash
for bg in kitchen bathroom; do for aspect in 16:9 9:16; do
  npx remotion still src/presentation/remotion/index.ts ScenePreview ~/giz/galeria/cenarios/fase2-$bg-${aspect/:/x}.png \
    --props="{\"aspect\":\"$aspect\",\"frames\":1,\"scene\":{\"type\":\"scenario\",\"background\":{\"vector\":\"$bg\"},\"characters\":[{\"character\":\"nina\",\"position\":\"left\"},{\"character\":\"pino\",\"position\":\"right\"}]},\"cast\":[{\"id\":\"nina\",\"rig\":\"gizzy\",\"parameters\":{}},{\"id\":\"pino\",\"rig\":\"lia-style\",\"parameters\":{}}]}"
done; done
```
Open the PNGs. Expected: the place reads at a glance, the stage is clear, and the feet rest on the floor line in both aspects. There is no text or brand.
- [ ] **Step 5: Run** `npm run verify && npm run catalog -- ../site/catalog` → PASS. Add the four PNGs to `LEIA-ME.md` ("## cenarios/"), report them and continue.
- [ ] **Step 6: Commit** `backgrounds: kitchen and bathroom (the daily-life family) with ready scenes`. Commit `core/src/domain/scenario`, the background files, `core/src/presentation/catalog`, `core/presets/scenes/{kitchen-morning,kitchen-night,bathroom-morning}.json`, the two tests and `site/catalog`.

### Task 2: Bus interior, bus stop and town square

**Files:** as in Task 1, for `bus-interior`, `bus-stop`, `town-square` (palettes in `routinePalettes.ts`, drawings, registry, names, `ROUTINE_BACKGROUNDS` += the three).
- Presets: `bus-morning.json` ("ônibus de manhã"), `bus-stop-rain.json` ("ponto de ônibus na chuva", `rain` effect), `town-square-evening.json` ("praça ao entardecer"), `town-square-night.json` ("praça à noite", fountain lit, `tint`).

What each one shows:
- **`bus-interior`:** a side view inside a city bus, with a long window band (`focus`, `focusWidth`) showing a soft street silhouette and hand grips along a rail. Seats go in the back layer and a pole in the front corner. There is no route number.
- **`bus-stop`:** a shelter with a bench and a blank board, the curb, a street behind, a tree that sways, and a blank pole sign.
- **`town-square`** (calçadão): wavy black-and-white pavement, a round fountain (`focus`), benches, lampposts, trees that sway and low buildings behind.

Steps 1–6 are as in Task 1, with the sheets `~/giz/galeria/cenarios/fase2-<bg>-<aspect>.png`. Commit subject: `backgrounds: bus interior, bus stop and town square with ready scenes`.

### Task 3: Sports court, stadium stands, TV studio and arcade

**Files:** as in Task 1, for `sports-court`, `stadium-stands`, `tv-studio`, `arcade`.
- Presets: `court-afternoon.json` ("quadra à tarde"), `stands-game-day.json` ("arquibancada em dia de jogo"), `tv-studio-live.json` ("estúdio de TV ao vivo", `glow`), `arcade-night.json` ("fliperama à noite").

What each one shows:
- **`sports-court`:** an outdoor neighbourhood court with painted lines, a fence and goal posts at the sides (net in the front layer, stage clear), and trees behind.
- **`stadium-stands`:** tiers of empty seats in the back and middle layers, ready for a crowd (Task 6 `audience`), with railings in the front corners.
- **`tv-studio`:** a stage riser, an abstract backdrop of shapes, studio lights on a truss, and a camera silhouette in the front corner. There is no logo or text, and no known show set.
- **`arcade`:** rows of generic cabinets with abstract screens, a carpet pattern and neon strips. There are no game characters (no maze, no ghost shapes).

Steps 1–6 are as in Task 1. Commit subject: `backgrounds: sports court, stadium stands, TV studio and arcade with ready scenes`.

---

## Ambient life (spec Phases 2, §3 "Ambient life per background", §7 gentle rule)

### Task 4: Ambient life planner and limits (pure domain)

**Files:**
- Create: `core/src/domain/safety/AmbientMotion.ts`, `core/src/domain/ambient/AmbientKinds.ts`, `core/src/domain/ambient/AmbientRegions.ts`, `core/src/domain/ambient/AmbientLife.ts` (split if > 150 lines: `moteMotion.ts`)
- Test: `core/test/domain/ambient/AmbientLife.test.ts`, `core/test/domain/ambient/AmbientRegions.test.ts`

**Interfaces:**
- Consumes: `Backdrop` (`domain/scenario/BackdropLayout.ts`), `MotionMode` (`domain/camera/MotionMode.ts`), `SeededNoise` (`domain/values/SeededNoise.ts`), `cycleWave`/`cyclePhase` (`domain/character/gait/Gait.ts`), `Rectangle`.
- Produces:
  ```ts
  // safety/AmbientMotion.ts
  export const AMBIENT_LIMITS = { speed: 0.04 /* frame widths per second, the fastest mote */, flapHertz: 2, twinkleHertz: 0.5, twinkleDepth: 0.35 /* opacity swing */, motes: 24 /* per scene, all specs */, gentleShare: 0.5 } as const;
  // ambient/AmbientKinds.ts
  export const AMBIENT_KINDS = ['cloud', 'leaf', 'bird', 'bat', 'dust', 'star', 'firefly', 'bubble', 'steam', 'smoke', 'fog', 'drip', 'confetti', 'passing', 'twinkle'] as const;
  export type AmbientKind = (typeof AMBIENT_KINDS)[number];
  export type AmbientTravel = 'drift' | 'rise' | 'fall' | 'flap' | 'twinkle' | 'slide';
  export type AmbientKindFacts = Readonly<{ travel: AmbientTravel; gentle: 'slow' | 'still' | 'gone' }>;
  export const AMBIENT_KIND_FACTS: Readonly<Record<AmbientKind, AmbientKindFacts>>;
  // ambient/AmbientRegions.ts — where a kind lives, from the background's plan (both aspects)
  export const AMBIENT_REGIONS = ['sky', 'air', 'floor', 'focus', 'left-corner', 'right-corner'] as const;
  export type AmbientRegion = (typeof AMBIENT_REGIONS)[number];
  export function regionRectangle(region: AmbientRegion, backdrop: Backdrop, frame: Readonly<{ width: number; height: number }>): Rectangle;
  // ambient/AmbientLife.ts
  export type AmbientSpec = Readonly<{ kind: AmbientKind; region: AmbientRegion; count: number; speed: number /* frame widths/s */; size: number /* backdrop units */ }>;
  export type Mote = Readonly<{ kind: AmbientKind; x: number; y: number; size: number /* px */; rotate: number; opacity: number; phase: number /* 0..1: flap or twinkle */; clip: Rectangle }>;
  export type AmbientMoment = Readonly<{ seconds: number; mode: MotionMode; backdrop: Backdrop; frame: Readonly<{ width: number; height: number }>; seed: string }>;
  export function motesAt(specs: readonly AmbientSpec[], moment: AmbientMoment): readonly Mote[];
  ```

The facts table, verbatim:

| kind | travel | gentle |
|---|---|---|
| cloud, leaf, fog, smoke, dust | drift (cloud and fog sideways; leaf sideways and down with a sway; smoke and dust slowly up) | slow |
| steam, bubble | rise | slow |
| passing | slide (right to left, clipped to its region: the view through a bus window) | slow |
| bird, bat | flap (crossing the region, wings at ≤ 2 Hz) | gone |
| confetti, drip | fall | gone |
| star, firefly, twinkle | twinkle (opacity 1 − depth … 1 at ≤ 0.5 Hz, in place; a firefly also drifts) | still (full opacity, no drift) |

Regions:
- `sky`: from the top of the frame to `horizon`.
- `air`: from `horizon − 0.25·height` to `ground`.
- `floor`: from `ground` to the bottom of the frame.
- `focus`: `focus ± focusWidth/2` horizontally and `focus.y ± FOCUS_RADIUS·unit` vertically, clamped to the frame.
- The corners: the `corners.left/right` point with a `FRONT_PROP` box scaled by the corner's `scale`.

How motion works:
- **Wrapping.** Moving motes wrap around inside their region, deterministically from `(seed, spec index, mote index)` through `SeededNoise`, so the same frame always draws the same thing. A mote's position at `seconds` is `start + velocity·seconds`, wrapped modulo the region size plus a margin of its own size.
- **Speed.** Speeds are clamped to `AMBIENT_LIMITS.speed` and multiplied by `gentleShare` when gentle and `slow`.
- **Count.** The total count is clamped to `AMBIENT_LIMITS.motes`, dropping from the last spec.

- [ ] **Step 1: Write the failing tests**

```ts
const MOMENT = { seconds: 0, mode: 'standard', backdrop: BackdropLayout.for(AspectRatio.of('16:9')), frame: { width: 1920, height: 1080 }, seed: 'field' } as const;
const SPECS: AmbientSpec[] = [
  { kind: 'cloud', region: 'sky', count: 3, speed: 0.01, size: 120 }, { kind: 'bird', region: 'sky', count: 2, speed: 0.03, size: 30 },
  { kind: 'star', region: 'sky', count: 5, speed: 0, size: 8 }, { kind: 'confetti', region: 'air', count: 4, speed: 0.02, size: 10 },
];
test('the same moment always gives the same motes, each inside its region (with its own size of margin)', () => {
  assert.deepEqual(motesAt(SPECS, MOMENT), motesAt(SPECS, MOMENT));
  const sky = regionRectangle('sky', MOMENT.backdrop, MOMENT.frame);
  motesAt(SPECS, { ...MOMENT, seconds: 7.3 }).filter(({ kind }) => kind !== 'confetti').forEach((mote) => assert.ok(mote.x >= sky.x - mote.size && mote.x <= sky.x + sky.width + mote.size, mote.kind));
});
test('no mote moves faster than the ambient cap, frame to frame (a wrap jumps more than half the region)', () => {
  const sky = regionRectangle('sky', MOMENT.backdrop, MOMENT.frame);
  const at = (seconds: number) => motesAt([{ kind: 'cloud', region: 'sky', count: 3, speed: 5, size: 120 }], { ...MOMENT, seconds });
  for (const seconds of [0, 1, 2.5, 7]) {
    at(seconds).forEach((mote, index) => {
      const step = Math.abs(at(seconds + 1 / 30)[index]!.x - mote.x);
      assert.ok(step <= (AMBIENT_LIMITS.speed * 1920) / 30 + 1e-6 || step > sky.width / 2, `${seconds}: ${step}`);
    });
  }
});
test('a twinkle swings at most 0.35 opacity, no faster than 0.5 Hz; a flap stays at 2 Hz or less', () => {
  const stars = Array.from({ length: 60 }, (_e, frame) => motesAt(SPECS, { ...MOMENT, seconds: frame / 30 }).filter(({ kind }) => kind === 'star').map(({ opacity }) => opacity)).flat();
  assert.ok(Math.min(...stars) >= 1 - AMBIENT_LIMITS.twinkleDepth - 1e-9);
  assert.ok(Object.values(AMBIENT_KIND_FACTS).every(({ travel }) => ['drift', 'rise', 'fall', 'flap', 'twinkle', 'slide'].includes(travel)));
});
test('gentle motion: birds and confetti are gone, stars hold still at full opacity, clouds drift at half speed', () => {
  const gentle = (seconds: number) => motesAt(SPECS, { ...MOMENT, seconds, mode: 'gentle' });
  assert.deepEqual([...new Set(gentle(0).map(({ kind }) => kind))].sort(), ['cloud', 'star']);
  assert.ok(gentle(0).filter(({ kind }) => kind === 'star').every(({ opacity }) => opacity === 1));
  const cloudShift = (mode: MotionMode) => motesAt(SPECS, { ...MOMENT, mode, seconds: 1 })[0]!.x - motesAt(SPECS, { ...MOMENT, mode, seconds: 0 })[0]!.x;
  assert.ok(Math.abs(cloudShift('gentle') - cloudShift('standard') / 2) < 1e-6);
});
test('at most 24 motes in a scene, whatever the specs ask', () => assert.equal(motesAt([{ kind: 'dust', region: 'air', count: 100, speed: 0.005, size: 4 }], MOMENT).length, AMBIENT_LIMITS.motes));
test('every region is inside the frame in both aspects', () => { /* AMBIENT_REGIONS × ['16:9', '9:16']: width, height > 0, inside the frame */ });
```

- [ ] **Step 2: Run** `node --test test/domain/ambient`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `node --test test/domain/ambient && npm run verify`. Expected: PASS.
- [ ] **Step 5: Commit** `ambient: the ambient life planner and its motion limits (pure domain)`. Commit `core/src/domain/ambient`, `core/src/domain/safety/AmbientMotion.ts` and `core/test/domain/ambient`.

### Task 5: Ambient life for all 29 backgrounds: specs, drawings, layer and sheet (not mounted)

**Files:**
- Create: `core/src/domain/ambient/backgroundAmbient.ts` (`BACKGROUND_AMBIENT: Readonly<Record<VectorBackground, readonly AmbientSpec[]>>`, split into `everydayAmbient.ts`, `erasAmbient.ts`, `routineAmbient.ts` if it passes 150 lines)
- Create: `core/src/presentation/scenes/scenario/ambient/moteDrawings.tsx` (`MOTE_DRAWINGS: Readonly<Record<AmbientKind, FC<MoteProps>>>`; one small chalk drawing per kind, split into two files as needed), `AmbientLayer.tsx`
- Create: `core/src/presentation/remotion/AmbientSheet.tsx`, `core/src/presentation/remotion/libraryCompositions.tsx` (registers `AmbientSheet` now and `CrowdSheet` in Task 7). Modify: `core/src/presentation/remotion/Root.tsx` (one import and one `<LibraryCompositions />` line).
- Test: `core/test/domain/ambient/backgroundAmbient.test.ts`

**Interfaces:**
- Consumes: Task 4, `VECTOR_BACKGROUNDS`, `BackdropLayout.for`, `BackgroundView` (for the sheet), `ChalkLine`/`ChalkDisc` from `backgrounds/parts.tsx`.
- Produces:
  ```ts
  export type MoteProps = Readonly<{ mote: Mote; colors: Readonly<Record<string, string>> /* the background's palette */ }>;
  export type AmbientLayerProps = Readonly<{ background: VectorBackground; colors: Readonly<Record<string, string>>; aspect: AspectRatio; seconds: number; mode: MotionMode }>;
  export const AmbientLayer: FC<AmbientLayerProps>; // an absolutely-filled <svg> of the frame size; each mote clipped to its `clip`
  export type AmbientSheetProps = Readonly<{ aspect: AspectRatioText; mode?: MotionMode; backgrounds?: readonly VectorBackground[] /* all by default */ }>;
  export const AmbientSheet: FC<AmbientSheetProps>; // a GalleryGrid of BackgroundView(behind) + AmbientLayer + BackgroundView(front), 180 frames, labels with the kinds
  ```
- Motes take their colours from the background's palette when it has a fitting key (`cloud`, `leaves`, `smoke`…), and otherwise from `MoteProps` defaults in the drawing.

The specs per background (counts and speeds are the builder's within the caps; regions and kinds are fixed here):

| background | ambient |
|---|---|
| room | dust in `focus` (window light) |
| street | cloud `sky`, bird `sky`, leaf `air` |
| field | cloud `sky`, bird `sky`, leaf `air` |
| night-sky | star `sky`, firefly `air` |
| lab | bubble `left-corner` + `right-corner`, steam `focus` |
| village | cloud `sky`, smoke `sky` (chimney side), bird `sky` |
| cave | drip `air`, bat `sky`, dust `air` |
| ancient-egypt | dust `floor`, bird `sky` |
| ancient-rome | cloud `sky`, bird `sky` |
| medieval-castle | cloud `sky`, bird `sky` |
| pirate-ship | cloud `sky`, bird `sky` (gulls) |
| victorian-street | fog `floor`, smoke `sky` |
| fifties-diner | steam `focus` |
| classroom | dust `focus` |
| office | steam `right-corner`, dust `focus` |
| city-night | star `sky`, twinkle `focus` (windows) |
| space-station | star `focus` (slow drift past the port), twinkle `air` (panel lamps) |
| cyber-city | twinkle `sky`, fog `floor` |
| graveyard | fog `floor`, bat `sky`, firefly `air` |
| haunted-house | bat `sky`, fog `floor`, dust `air` |
| kitchen | steam `left-corner` (stove side) |
| bathroom | bubble `air`, steam `focus` |
| bus-interior | passing `focus` (the window band) |
| bus-stop | leaf `air`, cloud `sky` |
| town-square | bird `floor` (pigeons pecking: flap at rest), drip `focus` (fountain), leaf `air` |
| sports-court | cloud `sky`, leaf `air` |
| stadium-stands | confetti `air` |
| tv-studio | dust `focus` (light beams), twinkle `sky` (truss lamps) |
| arcade | twinkle `air` (cabinet lights) |

- [ ] **Step 1: Write the failing tests**

```ts
test('every background has ambient life, each spec inside the caps', () => {
  for (const background of VECTOR_BACKGROUNDS) {
    const specs = BACKGROUND_AMBIENT[background];
    assert.ok(specs.length > 0, background);
    assert.ok(specs.reduce((sum, { count }) => sum + count, 0) <= AMBIENT_LIMITS.motes, background);
    specs.forEach(({ speed }) => assert.ok(speed >= 0 && speed <= AMBIENT_LIMITS.speed, background));
  }
});
test('in gentle motion every background keeps some slow drift or a still glow, and nothing flaps', () => {
  for (const background of VECTOR_BACKGROUNDS) {
    // MOMENT: as in Task 4's AmbientLife.test.ts (16:9 backdrop, 1920 × 1080)
    const motes = motesAt(BACKGROUND_AMBIENT[background], { ...MOMENT, mode: 'gentle', seed: background });
    assert.ok(motes.every(({ kind }) => AMBIENT_KIND_FACTS[kind].gentle !== 'gone'), background);
  }
});
```

Also add a test in `core/test/presentation/scenes/` that `MOTE_DRAWINGS` has every `AMBIENT_KINDS` key (a plain `.ts` key list exported next to it, as `sheetVariations.ts` does), so Node needs no `.tsx`.

- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement the specs, the drawings, `AmbientLayer`, `AmbientSheet` and `LibraryCompositions`.**
- [ ] **Step 4: Run** `npm run verify`. Expected: PASS.
- [ ] **Step 5: Render the review sheets (stills and a 6 s loop) and continue.**

```bash
for aspect in 16:9 9:16; do
  npx remotion still src/presentation/remotion/index.ts AmbientSheet ~/giz/galeria/biblioteca/ambiente-${aspect/:/x}.png --frame=45 --props="{\"aspect\":\"$aspect\"}"
done
npx remotion render src/presentation/remotion/index.ts AmbientSheet ~/giz/galeria/biblioteca/ambiente-16x9.mp4 --props='{"aspect":"16:9"}'
npx remotion render src/presentation/remotion/index.ts AmbientSheet ~/giz/galeria/biblioteca/ambiente-gentil-16x9.mp4 --props='{"aspect":"16:9","mode":"gentle"}'
```
Open the stills, and step through 4 frames of each MP4 with `ffmpeg -ss`. Expected: the life is subtle, never crowds the stage, matches the chalk style, and the gentle reel only drifts. Update `LEIA-ME.md`, report and continue.
- [ ] **Step 6: Commit** `ambient: life for all 29 backgrounds (drawings, layer and review sheet; not on stage yet)`.

---

## Crowds (research #4)

### Task 6: Crowd layout (pure domain)

**Files:**
- Create: `core/src/domain/crowd/CrowdPresets.ts`, `core/src/domain/crowd/CrowdLayout.ts`, `core/src/domain/crowd/CrowdCycle.ts`
- Test: `core/test/domain/crowd/CrowdLayout.test.ts`, `core/test/domain/crowd/CrowdCycle.test.ts`

**Interfaces:**
- Consumes: `Backdrop`, `AspectRatio`, `SeededNoise`, `cycleWave`, `GAIT_LIMITS`, `MotionMode`, `SafeArea`/`HudLayout`/`BigTextLayout` boxes only through a `keepClear: readonly Rectangle[]` argument (the caller passes them).
- Produces:
  ```ts
  export const CROWD_PRESETS = ['classroom', 'audience', 'bus', 'street'] as const;
  export type CrowdPreset = (typeof CROWD_PRESETS)[number];
  export type CrowdJson = Readonly<{ preset: CrowdPreset; density?: number /* 0..1, default 0.6 */; seed?: string }>;
  export const CROWD_LIMITS = { figures: 18, hertz: 1, rows: 3, minScale: 0.45, maxScale: 0.8 /* of a person */ } as const;
  export type CrowdFigure = Readonly<{ x: number; feet: number; height: number /* px */; seated: boolean; side: -1 | 1; variant: number /* 0..1, picks colours and hair */; phase: number; row: number }>;
  export function crowdLayout(crowd: CrowdJson, place: Readonly<{ backdrop: Backdrop; aspect: AspectRatio; keepClear: readonly Rectangle[] }>): readonly CrowdFigure[];
  export type CrowdMotion = 'clap' | 'cheer' | 'bob' | 'sway';
  export type CrowdPose = Readonly<{ headTilt: number; bodyY: number; arms: number /* 0 down … 1 up */; clap: number /* 0 apart … 1 together */ }>;
  export function crowdPoseAt(preset: CrowdPreset, figure: CrowdFigure, moment: Readonly<{ seconds: number; mode: MotionMode }>): CrowdPose;
  ```

Presets:
- **`classroom`:** seated, two rows of desks seen from the back of the class, `bob` (heads, now and then).
- **`audience`:** seated, three rows on tiers, `clap` and `cheer` in turns.
- **`bus`:** seated, one row along the window, `sway`, all together with a small lag (the bus moves).
- **`street`:** standing, two rows of passers-by at the horizon, `sway`.

Figures stand behind the characters' line: their feet are between `horizon` and `ground − 0.05·height`. Back rows are smaller (`minScale`) and front rows larger (`maxScale`). There are fewer per row in 9:16 (the stage is narrower). Density scales the count: `round(density · max per preset)`, so density 0 gives none. Figures whose head box would meet a `keepClear` rectangle (the HUD, the big text) are dropped. Cycles are at or under 1 Hz, and every figure is phase-shifted by its seed. In gentle motion the pose is still (`crowdPoseAt` returns the rest pose).

- [ ] **Step 1: Write the failing tests**
  - Density 0 gives `[]`.
  - Density 1 gives at most 18 figures in each preset and aspect.
  - In 9:16 at density 1, every preset gives fewer figures than in 16:9.
  - Every figure's feet are inside `[horizon, ground − 0.05·height]` and its height is within `[0.45, 0.8]` of a person's height (`ElementPlacement.characterHeight`).
  - A `keepClear` rectangle over the top third removes every figure whose head is in it.
  - The same input gives the same figures (deterministic).
  - Over 2 s every 1/30 s, `crowdPoseAt` changes at ≤ 1 Hz, measured by sign changes of `arms − mean`. In gentle motion every pose equals the rest pose.
- [ ] **Step 2: Run** `node --test test/domain/crowd`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `node --test test/domain/crowd && npm run verify`. Expected: PASS.
- [ ] **Step 5: Commit** `crowd: crowd presets, layout and cycles (pure domain)`.

### Task 7: Crowd drawing, layer and sheet (not mounted)

**Files:**
- Create: `core/src/presentation/scenes/scenario/crowd/CrowdPerson.tsx` (one simplified chalk figure: a round head with two dot eyes and a short mouth line, hair from 5 simple shapes, a rounded torso, and arm strokes that clap or rise; seated figures show the torso over a seat-back silhouette), `crowdLook.ts` (colours from `variant`: shirt from a muted 8-colour list, skin from `SkinTone.ALL`, hair from 4 colours), `CrowdLayer.tsx`
- Create: `core/src/presentation/remotion/CrowdSheet.tsx`. Modify: `libraryCompositions.tsx` (register it).
- Test: `core/test/presentation/scenes/crowdLook.test.ts`

**Interfaces:**
- Consumes: `crowdLayout`, `crowdPoseAt` (Task 6), `ChalkLine`, `SkinTone`, `BackgroundView`.
- Produces:
  ```ts
  export const CrowdPerson: FC<Readonly<{ figure: CrowdFigure; pose: CrowdPose; seed: string }>>;
  export type CrowdLayerProps = Readonly<{ crowd: CrowdJson; aspect: AspectRatio; seconds: number; mode: MotionMode; keepClear: readonly Rectangle[] }>;
  export const CrowdLayer: FC<CrowdLayerProps>; // back rows first
  export function crowdColors(variant: number): Readonly<{ shirt: string; skin: string; hair: string; hairShape: number }>;
  export type CrowdSheetProps = Readonly<{ aspect: AspectRatioText }>; // the 4 presets over classroom, stadium-stands, bus-interior, town-square; 120 frames
  ```
- Crowd people are deliberately simpler and smaller than cast members: no visemes, no expressions and no hands to hold.

- [ ] **Step 1: Write the failing test.** `crowdColors` is deterministic, and 50 variants spread over ≥ 6 shirts, ≥ 4 skin tones and all hair shapes.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run verify`. Expected: PASS.
- [ ] **Step 5: Render the sheets and continue.** Run `CrowdSheet` as a still (frame 40) for `16:9` and `9:16` → `~/giz/galeria/biblioteca/multidao-<aspect>.png`, and as a 16:9 MP4 → `multidao-16x9.mp4`. Open them. Expected: on-style, readable as "people in the back" and not as characters. The motion is calm, and there are no recognisable figures or uniforms. Update `LEIA-ME.md`, report and continue.
- [ ] **Step 6: Commit** `crowd: simple chalk extras, the crowd layer and its sheet (not on stage yet)`.

---

## Art: objects (59 new, 85 in all)

Every object task follows the phase 1 asset format (Task 6) and drawing rules ("Art: objects"). Three more rules apply:
- **Touch props** (`TOUCH_PROPS` in `core/src/domain/stage/ElementFacts.ts:18`: flower, feather, stick, brush, wand, spoon) have `grip` (where the hand holds) and `tip` (the end that touches), both inside the view box and distinct. `core/test/library/propAnchors.test.ts` checks every one drawn.
- **Tall thin props** (a pole, a trunk, a stand) declare `cover`: the part that can hide a face, as the umbrella does.
- **Light props.** Props with a `light` motion put a soft halo (`data-glow`) inside their light parts. The halo whitelist in `core/test/presentation/props/propLibrary.test.ts:85` grows with them.

Each object task has the same steps:
1. Draw the items and their sidecars.
2. Run `npm run library && node --test test/presentation/props/ test/library/ && npm run verify`. Expected: PASS.
3. Render the sheet `npx remotion still src/presentation/remotion/index.ts LibrarySheet ~/giz/galeria/biblioteca/objetos-lote-<x>.png --props=library/sheets/objects-<x>.json`, and the scene `ScenePreview … ~/giz/galeria/biblioteca/objetos-lote-<x>-cena.png --props=test/fixtures/stage/batch-<x>-scene.json`. Open both. Expected: every item reads at a glance, is on-style next to the characters, its recolour works and it has no text or brand shapes.
4. Run `npm run catalog -- ../site/catalog`, update `LEIA-ME.md`, report the sheets and continue.
5. Commit with `git add core/library core/src/presentation/props/library/propLibrary.generated.ts core/test/presentation/props core/test/library core/test/fixtures/stage/batch-<x>-scene.json site/catalog` and the subject `library: objects batch <X> (<ids>)`.

The first object task (Task 8) changes `propLibrary.test.ts:38-43` from the `['a', 'b']` loop with a fixed 13 to a size map `{ a: 13, b: 13, c: 10, d: 10, e: 10, f: 9, g: 10, h: 10 }`. It asserts the length per sheet and that only the batches whose sheet file exists are checked (`readdir` on `core/library/sheets`), so later batches add themselves.

Each table below lists, per id: group, size (× a person), slots, sidecar motions, wind/travel, anchors, layer, and a "not like" hint (the originality reviewer's checklist).

### Task 8: Objects batch C — home (10)

Sheet `core/library/sheets/objects-c.json` (`"title": "objetos · lote C · casa"`). Scene `batch-c-scene.json`: 16:9 `kitchen` with the fridge open, the stove lit, the pan held by Nina, and the spoon held by Pino. Also render a 9:16 `bathroom` with the mirror, the towel and the toothbrush.

| id | group | size | slots | motions | wind / travel | anchors | layer | not like |
|---|---|---|---|---|---|---|---|---|
| `sofa` | home | 0.45 | main, cushion, legs | — | — | — | behind | a known furniture catalogue piece |
| `bed` | home | 0.5 | frame, sheet, pillow | — | — | — | behind | |
| `fridge` | home | 0.95 | body, door, handle | `open` parts `door`, squeeze 0.2 (hinge on the left) | — | — | behind | a retro brand fridge (no badge) |
| `stove` | home | 0.55 | body, top, flame | `light` parts `flame` (halo) | — | — | behind | |
| `pan` | home | 0.1 | main, handle | — | — | `grip` (handle end) | front | |
| `spoon` | home | 0.12 | main | — | — | `grip` (handle end), `tip` (bowl centre) | front | |
| `toothbrush` | home | 0.1 | handle, bristles | — | — | `grip` | front | |
| `towel` | home | 0.3 | main, stripe | `sway` | wind `sway` | `grip` (top corner) | front | |
| `mirror` | home | 0.5 | frame, glass | — | — | — | behind | |
| `wall-clock` | home | 0.2 | rim, face, hands | — | — | — | behind | no numerals: tick marks only |

Halo whitelist += `stove`.

### Task 9: Objects batch D — school, office and TV (10)

Sheet `objects-d.json` (`"objetos · lote D · escola, escritório e TV"`). Scene: 16:9 `tv-studio` with the camera and the trophy, Nina holding the microphone; plus a 9:16 `classroom` with the desk, globe and backpack, Pino holding the brush.

| id | group | size | slots | motions | wind / travel | anchors | layer | not like |
|---|---|---|---|---|---|---|---|---|
| `backpack` | school-office | 0.3 | main, pocket, straps | — | — | `grip` (top handle) | front | a sports brand bag |
| `pencil` | school-office | 0.12 | body, point, eraser | — | — | `grip` | front | |
| `notebook` | school-office | 0.12 | cover, pages | `open` parts `cover`, squeeze 0.1 | — | `grip` | front | no lines of text |
| `globe` | school-office | 0.3 | sea, land, stand | `spin` parts `sphere` | — | `grip` (stand foot) | front | continents as soft blobs, not a real map |
| `school-desk` | school-office | 0.45 | top, legs, seat | — | — | — | behind | |
| `brush` | school-office | 0.14 | handle, ferrule, paint | — | — | `grip` (handle end), `tip` (bristle end) | front | |
| `microphone` | school-office | 0.12 | head, body | — | — | `grip` | front | a branded studio mic |
| `video-camera` | school-office | 0.6 | body, lens, tripod | — | — | — | behind | a brand camera (no badge) |
| `trophy` | school-office | 0.18 | gold, base | — | — | `grip` | front | the football world cup trophy |
| `magnifier` | school-office | 0.12 | rim, glass, handle | — | — | `grip` | front | |

### Task 10: Objects batch E — toys, leisure and sports (10)

Sheet `objects-e.json` (`"objetos · lote E · brinquedos e esporte"`). Scene: 16:9 `sports-court` with the goal, the hoop and the skateboard; plus a 16:9 `arcade` with the cabinet lit and Nina holding the teddy bear.

| id | group | size | slots | motions | wind / travel | anchors | layer | not like |
|---|---|---|---|---|---|---|---|---|
| `teddy-bear` | toys | 0.22 | fur, muzzle, bow | — | — | `grip` | front | Paddington, Pooh (no red shirt, no hat) |
| `yo-yo` | toys | 0.12 | main, string | `bob` | — | `grip` (string loop) | front | |
| `jump-rope` | toys | 0.2 | rope, handles | `sway` | — | `grip` | front | |
| `skateboard` | toys | 0.08 | deck, wheels | `spin` parts `front-wheel`, `back-wheel` | travel `spin` | `grip` | front | a brand deck graphic |
| `toy-car` | toys | 0.08 | body, window, wheels | `spin` parts `front-wheel`, `back-wheel` | travel `spin` | `grip` | front | a known toy car line |
| `toy-blocks` | toys | 0.18 | block-a, block-b, block-c | — | — | — | front | stud bricks (no studs), no letters |
| `soccer-goal` | toys | 0.75 | posts, net | `sway` parts `net` | wind `sway` | — | behind | |
| `basketball-hoop` | toys | 1.6 | pole, board, rim, net | `sway` parts `net` | wind `sway` | — | behind (`cover`: board and rim) | a league logo |
| `arcade-cabinet` | toys | 0.95 | body, screen, buttons | `light` parts `screen` (halo) | — | — | behind | any game characters on the screen |
| `guitar` | toys | 0.4 | body, neck, strings | — | — | `grip` (neck) | front | a signature guitar shape |

Halo whitelist += `arcade-cabinet`.

### Task 11: Objects batch F — food (9)

Sheet `objects-f.json` (`"objetos · lote F · comida"`). Scene: 16:9 `kitchen` with the food on the table corner, Nina holding the ice cream and Pino holding the popcorn.

| id | group | size | slots | motions | anchors | layer | not like |
|---|---|---|---|---|---|---|---|
| `banana` | food | 0.08 | main, tip | — | `grip` | front | a sticker brand |
| `bread` | food | 0.1 | crust, crumb | — | `grip` | front | |
| `ice-cream` | food | 0.12 | cone, scoop, topping | — | `grip` (cone) | front | |
| `pizza` | food | 0.06 | crust, cheese, topping | — | `grip` | front | (a slice) |
| `sandwich` | food | 0.08 | bread, filling | — | `grip` | front | |
| `watermelon` | food | 0.08 | rind, flesh, seeds | — | `grip` | front | (a slice) |
| `popcorn` | food | 0.12 | bucket, stripe, corn | — | `grip` | front | a cinema chain bucket |
| `cheese-bread` | food | 0.05 | main, shade | — | `grip` | front | names "pão de queijo" / "cheese bread" |
| `carrot` | food | 0.1 | main, leaves | — | `grip` | front | |

### Task 12: Objects batch G — nature (10), with the feather and the stick

Sheet `objects-g.json` (`"objetos · lote G · natureza"`). Scene: 16:9 `field` with the palm and pine trees in wind 0.8, Nina holding the feather and Pino the stick.

| id | group | size | slots | motions | wind / travel | anchors | layer | not like |
|---|---|---|---|---|---|---|---|---|
| `feather` | nature | 0.14 | vane, quill | `sway` | wind `sway` | `grip` (quill end), `tip` (vane tip) | front | |
| `stick` | nature | 0.3 | wood, knot | — | — | `grip` (one end), `tip` (other end) | front | |
| `leaf` | nature | 0.06 | main, vein | `sway` | wind `sway` | `grip` (stem) | front | a maple-leaf flag shape |
| `cactus` | nature | 0.5 | main, spines, flower | — | — | — | front | |
| `palm-tree` | nature | 1.9 | trunk, fronds | `sway` parts `crown` | wind `sway` | — | behind (`cover`: crown) | |
| `pine-tree` | nature | 1.7 | trunk, needles | `sway` parts `crown` | wind `sway` | — | behind (`cover`: crown) | |
| `log` | nature | 0.2 | bark, rings | — | — | — | front | |
| `seashell` | nature | 0.05 | main, ridges | — | — | `grip` | front | a fuel brand shell |
| `sunflower` | nature | 0.8 | petals, center, stem | `sway` parts `head` | wind `sway` | — | front (`cover`: head) | |
| `cloud` | nature | 0.6 | main, shade | `bob` | — | — | behind | the living cloud creature (no face) |

Extra step, after step 3: copy `test/fixtures/stage/touch-tickle.json` to `test/fixtures/stage/touch-feather.json`, with `flower` → `feather`. Render it with `ScenePreview` at the frame where the tickle reaches its target, to `~/giz/galeria/biblioteca/toque-pena.png`. Expected: the feather's tip, not Nina's hand, is on Fofo's side. Commit the fixture with the batch.

### Task 13: Objects batch H — street, transport and eras (10); all touch props drawn

Sheet `objects-h.json` (`"objetos · lote H · rua, transporte e épocas"`). Scenes:
- 16:9 `town-square` at night (`"lights": "dim"`), with the fountain, the traffic light and the car;
- 9:16 `bus-stop` with the bus entering from the right;
- 16:9 `medieval-castle`, with Nina holding the wand and Pino the lantern and shield.

| id | group | size | slots | motions | wind / travel | anchors | layer | not like |
|---|---|---|---|---|---|---|---|---|
| `car` | transport | 0.55 | body, windows, wheels | `spin` parts `front-wheel`, `back-wheel` | travel `spin` | — | front | a VW Beetle or any badge |
| `bus` | transport | 1.2 | body, windows, wheels | `spin` parts `front-wheel`, `back-wheel` | travel `spin` | — | behind | a London double-decker, no route number |
| `traffic-light` | transport | 1.1 | pole, box, lamps | `light` parts `lamps` (halo) | — | — | behind (`cover`: box) | |
| `sailboat` | transport | 0.7 | hull, sail, mast | `sway` parts `sail` | wind `sway` | — | front | no sail numbers |
| `rocket` | transport | 0.9 | body, window, fins, flame | `flutter` parts `flame` | travel `flutter` | — | front | Tintin's checkered rocket |
| `fountain` | transport | 0.8 | stone, water | `bob` parts `water` | — | — | behind | |
| `wand` | eras | 0.14 | stick, star | — | — | `grip` (handle end), `tip` (star centre) | front | a film-franchise wand |
| `crown` | eras | 0.1 | gold, gems | — | — | `grip` | front | a royal crown of a real monarchy |
| `shield` | eras | 0.35 | main, rim, emblem | — | — | `grip` | front | real heraldry or a superhero shield |
| `lantern` | eras | 0.18 | frame, glass, flame | `light` parts `flame` (halo) | — | `grip` (top ring) | front | |

Halo whitelist += `traffic-light`, `lantern`.

Add to `core/test/library/propAnchors.test.ts`: `test('every touch prop is drawn', () => assert.deepEqual(drawn.map(({ id }) => id).sort(), [...TOUCH_PROPS].sort()))`. The test file now ends with all six checked.

---

## Art: animals (14 new, 20 in all)

The phase 1 animal rules apply ("Art: animals"):
- the shared rig frame, a face through `AnimalFace` (visemes and expressions);
- a `Record<Pose, …>` body gesture map, gaits ≤ 2 Hz and no hands;
- the sheets: `LibrarySheet` with `kind: 'animals'`, and `CharacterSheet` per design.

Each new design also needs:
- an entry in `HEADS` in `core/test/presentation/rigs/animalDesigns.test.ts:55` (the head box contains the head in every pose and motion), because the test at line 86 requires one per library id;
- an `ANIMAL_LIBRARY` entry: names, tags in both languages, motions with `travel` among them, and the colours `['coat', 'accent', 'eyeColor']`.

Each animal task has the same steps:
1. Write the failing test entries (the `HEADS` entries and the library or registry assertions named in the task).
2. Run `node --test test/presentation/rigs/ test/domain/character/gait/`. Expected: FAIL.
3. Draw the designs and register them.
4. Run `npm run verify`. Expected: PASS.
5. Render `LibrarySheet` with the task's sheet → `~/giz/galeria/biblioteca/animais-<sheet>.png`, and `CharacterSheet` per design → `animais-<id>-ficha.png`. Open them. Expected: distinct, original animals that talk, emote and move, at the right size next to Gizzy.
6. Run `npm run catalog -- ../site/catalog`, update `LEIA-ME.md`, report and continue.
7. Commit the rig folder, `core/src/presentation/rigs/animals`, `core/library/sheets/<sheet>.json`, `core/test/presentation/rigs` and `site/catalog`.

### Task 14: Farm animals: cow, horse, pig, sheep (and the library split)

**Files:**
- Create: `core/src/presentation/rigs/animals/library/quadrupeds.ts`, `birds.ts`, `waterAndInsects.ts` (the phase 1 entries moved there by plan). Modify: `animalLibrary.ts` (it becomes `[...QUADRUPEDS, ...BIRDS, ...WATER_AND_INSECTS]`, same order as today, so the catalog and the Studio lists keep their order).
- Modify: `core/src/presentation/rigs/quadruped/designs/QuadrupedDesign.ts`. Add the optional fields `mane?: readonly string[]` (drawn behind the head, turns with it), `crown?: readonly string[]` (horns or a horn, over the head, turns with it) and `tail?: string` (now optional, for the frog and the turtle). Modify `QuadrupedBody.tsx` / `Quadruped.tsx` to draw them, with no change for cat, dog and bunny. Check with `npx gizzy sheet quadruped` before and after: the same drawing.
- Create: `designs/cow.ts`, `horse.ts`, `pig.ts`, `sheep.ts`. Modify: `quadrupedDesigns.ts`, `core/library/sheets/animals-farm.json` (`"title": "animais · fazenda"`).

| id | names | share of a person | motions / travel | not like |
|---|---|---|---|---|
| `cow` | vaca / cow | 0.8 | idle, walk / walk | a dairy brand cow |
| `horse` | cavalo / horse | 0.95 | idle, walk / walk | Spirit, a toy-pony line |
| `pig` | porco / pig | 0.45 | idle, walk / walk | Peppa (no side-on hairdryer head) |
| `sheep` | ovelha / sheep | 0.5 | idle, walk / walk | Shaun the Sheep |

Commit subject: `animals: cow, horse, pig and sheep; four-legged designs may have a mane, horns and no tail`.

### Task 15: Wild and garden four-legged: lion, elephant, frog, turtle

**Files:**
- Create: `designs/lion.ts`, `elephant.ts`, `frog.ts`, `turtle.ts` (the frog's and turtle's bodies are their body and shell; the elephant's trunk is part of `headPath`).
- Modify: `quadrupedDesigns.ts`, `animals/library/quadrupeds.ts`. Create: `core/library/sheets/animals-wild.json` (`"animais · selvagens e jardim"`).

| id | names | share | motions / travel | not like |
|---|---|---|---|---|
| `lion` | leão / lion | 0.7 | idle, walk / walk | Simba, Alex (Madagascar) |
| `elephant` | elefante / elephant | 1.0 | idle, walk / walk | Dumbo (no giant ears, no hat) |
| `frog` | sapo / frog | 0.15 | idle, hop / hop | Kermit (no collar) |
| `turtle` | tartaruga / turtle | 0.18 | idle, walk / walk | Franklin, ninja turtles |

Commit subject: `animals: lion, elephant, frog (hops) and turtle`.

### Task 16: Birds: owl, chicken, duck

**Files:**
- Create: `core/src/presentation/rigs/bird/designs/owl.ts`, `chicken.ts`, `duck.ts`. Modify: the bird designs registry and `parameters.ts` (`animal` options), `animals/library/birds.ts`, `core/library/sheets/animals-bird.json` (add the three; title `"aves"`).
- Modify: `BirdDesign.ts` (optional `beak?: 'pointed' | 'flat'`, default `pointed`) and `Beak.tsx` (the flat bill for the duck). The viseme mouth shows on both.

| id | names | share | motions / travel | not like |
|---|---|---|---|---|
| `owl` | coruja / owl | 0.25 | idle, fly / fly | Hedwig (not all white), Duo (not green) |
| `chicken` | galinha / chicken | 0.3 | idle, hop / hop | Chicken Little, Ginger (Chicken Run) |
| `duck` | pato / duck | 0.28 | idle, hop, fly / fly | Donald, Daffy (no sailor suit) |

Commit subject: `animals: owl, chicken and duck (a flat bill for the duck)`.

### Task 17: Water and garden: dolphin, bee, firefly

**Files:**
- Create: `core/src/presentation/rigs/swimmer/designs/dolphin.ts`, `core/src/presentation/rigs/insect/designs/bee.ts`, `firefly.ts`. Modify: their design registries and `parameters.ts`, `animals/library/waterAndInsects.ts`, `animals-swimmer.json`, `animals-insect.json`.
- Modify: `InsectDesign.ts` (optional `glow?: string`: a patch on the body drawn with the props' soft halo look, steady and never blinking) and `InsectBody.tsx`.

| id | names | share | motions / travel | not like |
|---|---|---|---|---|
| `dolphin` | golfinho / dolphin | 0.5 | swim / swim | Flipper |
| `bee` | abelha / bee | 0.08 | flutter, idle / flutter | Maya, Barry B. Benson |
| `firefly` | vaga-lume / firefly | 0.06 | flutter, idle / flutter | Ray (The Princess and the Frog) |

Commit subject: `animals: dolphin, bee and a softly glowing firefly`.

---

## Art: creatures (8 new; spec §7 "Body plans and creatures")

These are new, original designs, distinct from the Gizzy species (alien, robot, slime monster and the rest stay as they are). Grouping (the builder's call, spec "Left to the builder"):
- the **unicorn** is a four-legged design;
- the other seven share a new upright body plan, the rig **`creature`**: a head with `AnimalFace`, a torso, two arms with mitten hands, and a lower body of legs, a fish tail or nothing (it floats), plus optional wings.

### Task 18: The creature body plan, with the gnome

**Files:**
- Modify: `core/src/domain/stage/ElementFacts.ts` (`BODY_PLANS` += `'creature'`; new `ANIMAL_BODY_PLANS = ['quadruped', 'bird', 'swimmer', 'insect'] as const`), `core/src/domain/stage/contactResponses.ts:110` (`ANIMAL_RIGS = new Set(ANIMAL_BODY_PLANS)`, so a creature cast member reacts to a touch with expressions, like people; an extra still reacts as an animal), `core/src/presentation/catalog/catalogNames.ts` (`BODY_PLAN_NAMES.creature` "criaturas mágicas"/"magical creatures")
- Create: `core/src/domain/character/gait/CreatureGait.ts`
- Create: `core/src/presentation/rigs/creature/parameters.ts` (`creatureDefinition`), `skeleton.ts` (`CREATURE_SKELETON`, `creatureHand`, `creatureBody`), `Creature.tsx`, `CreatureBody.tsx`, `CreatureArms.tsx`, `creaturePoses.ts`, `designs/CreatureDesign.ts`, `designs/gnome.ts`, `designs/creatureDesigns.ts`
- Modify: `rigRegistry.ts`, `rigModels.ts`. Create: `core/src/presentation/rigs/animals/library/creatures.ts`. Modify: `animalLibrary.ts` (`...CREATURES` last). Create: `core/library/sheets/creatures.json` (`"title": "criaturas"`).
- Modify: `core/test/presentation/rigs/animalLibrary.test.ts:20`. "No hands" becomes "no hands unless the body plan is `creature`, whose rig has a hand". Line 57 is unchanged.
- Test: `core/test/domain/character/gait/CreatureGait.test.ts`, `core/test/presentation/rigs/creatureRig.test.ts`, `rigRegistry.test.ts` (add), `animalDesigns.test.ts` (`HEADS.gnome`)

**Interfaces:**
- Consumes: `ArmGeometry.for(pose)`, `HandReach.of`, `ArmChain`, `RigBody`, `AnimalFace`, `FaceSpot`, `animalColorsOf`, `VIEW_BOX`/`FEET`/`CHALK_WIDTH` (`animals/animalLook.ts`), `GAIT_LIMITS`, `GaitStyle`.
- Produces:
  ```ts
  export type CreatureGaitName = 'idle' | 'walk' | 'hop' | 'fly' | 'swim';
  export const CREATURE_GAITS: Readonly<Record<CreatureGaitName, Readonly<{ hertz: number }>>>; // idle 0.5, walk 1.6, hop 1.2, fly 1.5, swim 0.9
  export type CreaturePose = Readonly<{ legs: readonly [number, number]; bodyY: number; wing: number /* degrees */; tail: number; sway: number }>;
  export class CreatureGait { static at(gait: CreatureGaitName, seconds: number): CreaturePose; }
  // skeleton.ts: one skeleton for every design, in the standard frame at a person's full size
  export const CREATURE_SKELETON: Readonly<{ shoulders: Readonly<Record<ArmSide, Point>>; upper: number; fore: number; neck: Point; hips: Point }>;
  export const CREATURE_ARMS: Readonly<Record<ArmSide, ArmChain>>;
  export function creatureHand(pose: Pose, side: ArmSide): Point;
  export type CreatureDesign = Readonly<{
    scale: number;            // share of a person's height (≤ 1): the stance's view box grows by 1/scale around the feet
    headPath: string; headBox: Rectangle; face: FaceSpot; crown?: readonly string[] /* hat, horns, cap */; back?: readonly string[] /* hair, a tail behind */;
    torso: string; marks: readonly string[];
    arm: Readonly<{ width: number; mitten: string /* drawn at the hand, in hand units */ }>;
    lower: Readonly<{ kind: 'legs'; leg: string }> | Readonly<{ kind: 'tail'; tail: string }> | Readonly<{ kind: 'none' }>;
    wings?: Readonly<{ wing: string; root: Point }>;
    float: number;            // rig units above the feet at rest (0: it stands)
    colors: Readonly<{ coat: string; accent: string; eyeColor: string; skin?: string }>;
    motions: readonly CreatureGaitName[]; travel: CreatureGaitName;
  }>;
  export const creatureDefinition: RigDefinition; // id 'creature', name { 'pt-BR': 'Criatura', en: 'Creature' }; parameters: animal (option), coat / accent / eyeColor (color, 'auto'), chalk (boolean)
  ```
- `hand: (pose) => creatureHand(pose, 'right')` is the same for every design, because `RigDefinition.hand(pose)` takes no parameters (`core/src/presentation/rigs/RigModel.ts:61`). Each design draws its body around the shared skeleton, at a person's full size.
  - `stanceFor(parameters)` returns the design's view box scaled by `1 / design.scale` around `FEET`. The figure stands at its share of a person, and `Stance.pointFor` keeps the hand where the drawing puts it.
  - `floatFor` returns `-design.float`. `bottom` is set for `lower.kind !== 'legs'`.
- `bodyFor` gives `nose`, `head-top`, `cheek-*`, `shoulder-*`, `hand-*`, `belly` and `back`, with `arms: CREATURE_ARMS` and `armAngles` from `ArmGeometry`, so touches and holds work as for people.

The gnome: `scale` 0.55, legs, a tall soft cap (`crown`), a round nose, a beard patch (`marks`), earthy colours, motions `idle`, `walk`, travel `walk`. Library entry: `gnome`, "gnomo"/"gnome", group `creature`, tags `gnomo, jardim, magia` / `gnome, garden, magic`. **Not like:** a Smurf (no blue skin, no white Phrygian cap), or a garden-centre brand gnome.

- [ ] **Step 1: Write the failing tests**

```ts
test('creature gaits stay at or under 2 Hz; walking swings the legs against each other; flying beats the wings', () => {
  for (const [gait, { hertz }] of Object.entries(CREATURE_GAITS)) assert.ok(hertz <= GAIT_LIMITS.hertz, gait);
  const walk = CreatureGait.at('walk', 0.15); assert.ok(Math.sign(walk.legs[0]) === -Math.sign(walk.legs[1]));
  assert.ok(Math.max(...[0, 0.1, 0.2, 0.3].map((seconds) => Math.abs(CreatureGait.at('fly', seconds).wing))) > 15);
});
test('the creature rig has hands: in every pose the right hand is the end of its right arm chain', () => {
  const body = creatureDefinition.bodyFor!({ animal: 'gnome' });
  for (const pose of POSES) assert.deepEqual(body.anchors(pose)['hand-right'], creatureDefinition.hand!(pose));
});
test('every design stands at its share of a person, and its hand lands on its drawn mitten', () => {
  for (const animal of CREATURE_ANIMALS) {
    const design = creatureDesign(animal); const stance = creatureDefinition.stanceFor!({ animal });
    assert.ok(Math.abs(VIEW_BOX.height / stance.viewBox.height - design.scale) < 1e-9, animal);
    assert.deepEqual(stance.feet, FEET, animal);
  }
});
test('a creature cast member can hold (its rig has a hand); a quadruped still cannot', () => {
  const catalog = new RigCatalogFromRegistry(rigRegistry);
  assert.notEqual(catalog.hand('creature', 'neutral'), undefined); assert.equal(catalog.hand('quadruped', 'neutral'), undefined);
});
test('a creature reacts to a touch like a person (expressions); an animal does not', () => { /* contactResponses: target on rig 'creature' → expression set; on 'quadruped' → none */ });
```

- [ ] **Step 2: Run** `node --test test/domain/character/gait/ test/presentation/rigs/ test/domain/stage/`. Expected: FAIL.
- [ ] **Step 3: Implement the gait, the skeleton, the rig and the gnome, and register them**
- [ ] **Step 4: Run** `npm run verify`. Expected: PASS.
- [ ] **Step 5: Look at it.**
  - Run `npx gizzy sheet creature` and `LibrarySheet` with `creatures.json` → `~/giz/galeria/biblioteca/criaturas.png` and `criaturas-gnome-ficha.png`.
  - Render a `ScenePreview` with a cast member `{ "id": "gnomo", "rig": "creature", "parameters": { "animal": "gnome" } }` holding `lantern` → `criaturas-gnomo-segura.png`.
  - Expected: the lantern's grip is in the gnome's mitten, and the gnome is about half Nina's height.
- [ ] **Step 6: Run** `npm run catalog -- ../site/catalog`, update `LEIA-ME.md`, report and continue.
- [ ] **Step 7: Commit** `creatures: an upright body plan with hands (one skeleton, scaled designs), with the gnome`.

### Task 19: Creatures on legs: yeti, dragon whelp, talking mushroom

**Files:** `core/src/presentation/rigs/creature/designs/yeti.ts`, `dragonWhelp.ts`, `talkingMushroom.ts`. Modify: `creatureDesigns.ts`, `parameters.ts` options, `animals/library/creatures.ts`, `creatures.json`, `HEADS`.

| id | names | scale | lower / extras | motions / travel | not like |
|---|---|---|---|---|---|
| `yeti` | iéti / yeti | 1.0 | legs; shaggy `back` fur | idle, walk / walk | the Monsters, Inc. yeti, Everest (Abominable): use a warm lilac-grey coat, not white-and-blue |
| `dragon-whelp` | filhote de dragão / dragon whelp | 0.65 | legs; `wings`; tail in `back` | idle, walk, fly / walk | Toothless (not black, no big green eyes), Spyro (not purple) |
| `talking-mushroom` | cogumelo falante / talking mushroom | 0.5 | legs (stubby); the cap is `crown` | idle, hop / hop | Toad (not red with white spots), any game mushroom |

Steps are as in Task 18's steps 1–7, with these tests: `HEADS` entries, an assertion that `dragon-whelp` has `wings` and lists `fly`, and an assertion that `talking-mushroom` travels by `hop`. The sheets are `criaturas.png` and the three `criaturas-<id>-ficha.png`. Commit subject: `creatures: yeti, dragon whelp and talking mushroom`.

### Task 20: Floating and swimming creatures: fairy, mermaid, living cloud; and the unicorn

**Files:**
- `core/src/presentation/rigs/creature/designs/fairy.ts`, `mermaid.ts`, `livingCloud.ts`; the registries, library, sheet and `HEADS` as in Task 19.
- The unicorn: `core/src/presentation/rigs/quadruped/designs/unicorn.ts` (a `crown` horn and a `mane`, from Task 14). Modify `quadrupedDesigns.ts` and add the unicorn's entry to `animals/library/creatures.ts`, with `group: 'quadruped'` (the body plan), tags including `criatura`/`creature`, and `rig: 'quadruped'`.

| id | names | scale | lower / extras | float | motions / travel | not like |
|---|---|---|---|---|---|---|
| `fairy` | fada / fairy | 0.45 | legs (short dress); `wings` | 60 | idle, fly / fly | Tinker Bell (no green leaf dress and blonde bun) |
| `mermaid` | sereia / mermaid | 0.8 | `tail` | 40 | idle, swim / swim | Ariel (no red hair with a green tail and purple shells) |
| `living-cloud` | nuvem viva / living cloud | 0.6 | none; small arms | 80 | idle, fly / fly | the Care Bears cloud, Nimbus |
| `unicorn` | unicórnio / unicorn | 0.9 | (four-legged) horn, mane | — | idle, walk, hop / walk | My Little Pony (no oversized eyes, no flank marks), rainbow-brand unicorns |

Extra tests:
- A floating creature's lowest drawn point stays above its ground point in every gait, so `bottom` is respected.
- The fairy holding a `wand` at 9:16 `center` passes the check's hold rule. Add a project fixture `core/test/fixtures/projects/creature-holds/` (a fairy cast member on the real `creature` rig, one line with `hold: { character: 'fada', prop: 'wand' }`). In `core/test/presentation/rigs/creatureHolds.test.ts`, run the composed `checkProject` from `core/src/presentation/cli/composition.ts` on it and assert zero errors. **Do not edit the check rules.**

Sheets: `criaturas.png` (all 8 now) and four fichas, plus `criaturas-fada-varinha.png` (a ScenePreview of the fairy holding the wand with its tip up). Commit subject: `creatures: fairy, mermaid, living cloud and the unicorn (eight in all)`.

---

## Gated tail (needs the TV cuts plan finished)

### Task 21: Ambient life and crowds on stage; the AI guides and the Studio know the new library

**Precondition:** every TV cuts task is committed. Check `git log --oneline -- core/src/application/use-cases/check/shotRules.ts studio/src/renderer/components/editor/elements/ShotFields.tsx`: both must appear. Then run `git status` and confirm that none of the files listed below has uncommitted changes from the other plan. Until then this task waits; Tasks 1–20 do not depend on it.

**Files (core wiring, commit 1):**
- Modify:
  - `core/src/domain/script/Scene.ts`: `ScenarioScene` += `ambient?: boolean` and `crowd?: CrowdJson`.
  - `core/src/infrastructure/schema/sceneSchema.ts`: `ambient: z.boolean().optional()`, and `crowd: z.object({ preset: z.enum(CROWD_PRESETS), density: z.number().min(0).max(1).optional(), seed: nonEmptyText.optional() }).strict().optional()`.
  - `core/src/domain/timeline/VideoProps.ts`: `ambient?: boolean`, the project default. It is absent for old projects.
  - `core/src/application/use-cases/BuildTimeline.ts:41`: one spread, `...(project.audience() !== undefined && { ambient: true })`.
  - `core/src/presentation/scenes/SceneRegistry.ts`: `ambient?: boolean`.
  - `core/src/presentation/remotion/Video.tsx:32`: pass `ambient={plan.props.ambient}`.
  - `core/src/presentation/scenes/scenario/ScenarioView.tsx`:
    - draw `<AmbientLayer>` inside a `CameraPlane` with `Parallax.offset(1, camera)` right after `<BackgroundView part="behind">`, when `scene.ambient ?? props.ambient ?? false` and the background is a vector one;
    - draw `<CrowdLayer>` in `World`, after `EffectsView behindCharacters` and before `PropsLayer behind`, with `keepClear` = the HUD and big-text boxes the scene already measures;
    - keep `ScenarioView.tsx` ≤ 150 lines by putting both in `stage/LivingLayers.tsx`.
  - Beats: `ambient` and `crowd` are scene fields, so a beat may change them. They are not added to `NOT_SCENE_FIELDS`.
- Test:
  - `core/test/infrastructure/schema/sceneSchema.test.ts`: accepts `crowd: { preset: 'audience', density: 0.8 }` and `ambient: false`; rejects `crowd: { preset: 'stadium' }` and `density: 2`.
  - `core/test/application/BuildTimelineAmbient.test.ts`: no audience → no `ambient` key, and `VideoProps` deep-equal to before; `audience: 'kids'` → `ambient: true`.
  - `core/test/presentation/scenes/scenarioRenderBaseline.test.ts`: unchanged and still passing (`calm-scenario.html` byte-identical).
  - A new markup case: `ambient: true` on a `field` scene contains the ambient `<svg>`, and a `crowd` scene contains N crowd figures.

**Files (AI and Studio, commit 2):**
- Modify: `core/formats/{story,lesson}/guide.{pt-BR,en}.md`:
  - line 89 (`Only characters with hands hold, and an animal never holds`) becomes: "only characters with hands hold: people and creatures (gnome, fairy, yeti, dragon whelp, mermaid, talking mushroom, living cloud) cast members; an animal or any extra never holds";
  - a short section on `ambient` (on by itself in new projects, `false` for a still, serious scene) and on `crowd` (classroom, audience, bus, street; for school, bus, stands and TV scenes; it does not count as cast);
  - a line naming the daily-life backgrounds and the six touch props ("a tickle with the feather touches with its tip").
- Modify: `core/src/application/use-cases/script/libraryReference.ts`: one line `## Crowds: classroom, audience, bus, street (scene "crowd": { "preset", "density" 0–1 })`. Test: `core/test/application/libraryReference.test.ts` (add).
- Modify: `studio/src/shared/i18n/script.{pt-BR,en}.json`:
  - `background.<id>` for the 9 new backgrounds, with the same names as `BACKGROUND_NAMES`;
  - `group.creature`;
  - `editor.ambient` ("Vida no cenário" / "Scene life");
  - `editor.crowd`, `crowd.<preset>` (pt-BR: "sala de aula", "plateia", "ônibus", "rua");
  - `editor.crowdDensity`.
- Modify: `core/src/presentation/cli/composition/editing.ts` (vocabulary `crowdPresets: CROWD_PRESETS`), `studio/src/shared/script.ts` (the type), `studio/test/doubles/scriptFakes.ts:166` (`crowdPresets: []`), and the Studio scene editor (find it with `grep -rn "background\." studio/src/renderer/components/editor`): an "ambient" checkbox (unset/on/off) and a crowd picker plus a density slider on a scenario scene. i18n key parity covers them. Test: a renderer test for the scene patch (`ambient: false` written; crowd removed when "nenhuma").

- [ ] **Step 1: Write the failing tests** (both lists above).
- [ ] **Step 2: Run** `node --test test/infrastructure/schema test/application test/presentation/scenes` in `core/`, and the new renderer test in `studio/`. Expected: FAIL.
- [ ] **Step 3: Implement the core wiring.** Run `npm run verify` in `core/` → PASS, and confirm `calm-scenario.html` is unchanged (`git status`). Commit 1: `stage: ambient life and crowds in the scenario (on by default in projects with an audience)`.
- [ ] **Step 4: Implement the guides, the reference line, the vocabulary and the Studio controls.** Run `npm run verify` in `core/` and `studio/`, and `SMOKE_HEADLESS=1 npm run smoke` in `studio/` → PASS. Commit 2: `ai, studio: the guides and the Studio know the daily-life backgrounds, creatures, scene life and crowds`.
- [ ] **Step 5: Acceptance (a scratch long-episode sample).**
  - Copy `core/examples/sneeze-kite/pt-BR` to `/tmp/claude-1000/-home-kraoolyh-dev-tchr/70b3beae-f592-4e9a-8ef4-f62b29e415e3/scratchpad/fase2/`.
  - Keep lines 01–04, and stage them across `bus-interior` (crowd `bus`), `classroom` (crowd `classroom`), `stadium-stands` (crowd `audience`, `confetti` ambient) and `town-square` at night with the fairy holding the wand.
  - Run `gizzy check` (zero errors and warnings), `gizzy build`, a 16:9 render, then `gizzy qa flashes`. Expected: no second over the limits.
  - Repeat with `motion: "gentle"`. Expected: no flapping and no twinkling.
  - Save stills of the middle of each line to `~/giz/galeria/biblioteca/fase2-<line>.png` and the clip to `fase2-amostra.mp4`.
  - Update `LEIA-ME.md` and report. Nothing from the scratch folder is committed.
