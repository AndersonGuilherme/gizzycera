# Character interactions Implementation Plan (direction-and-pace, plan 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Characters touch each other: a hand, empty or holding a prop, reaches a body anchor of another character or an animal to tickle, poke, touch or pat it, and the target reacts. Two armed characters can also high-five, hold hands (and walk that way) or hug. All of it is declared on a line or beat like `hold`/`give`/`throw`/`point`, checked, known to the AI and editable in the Studio.

**Architecture:** Each rig gets a `RigBody` (named anchors and arm chains, in rig units). A pure two-link `ReachSolver` aims an arm. A per-arm `ArmOverride` travels from the stage to the rig through `Posture` (for held props) and `CharacterState` (for drawing). `StageState` validates the new fields and keeps hand-holds as state. `StageFrames` turns each accepted interaction into a `ContactWindow`. That covers the approach walk (a normal move, so W5 applies), the arrival, the 0.4 s eases and the end at the line's end. From the windows it computes, per frame, the reaching arms, the overlays and the target's response. The hug is the one authored paired pose (`HugPoses`). For 9:16, the scene's line declares the interacting pair, and `Placement` puts that pair side by side on one row.

**Tech Stack:** TypeScript (Node 22 type stripping), node:test, zod 4, Remotion 4.0.545 (`npx remotion still` / `render` for visual checks; `.tsx` is never loaded by `node --test`), Electron + React (Studio).

**Spec:** `docs/superpowers/specs/2026-11-29-character-interactions-design.md` (all sections, including "Settled after the builder check"; this plan follows those calls).

## Global Constraints
- Work directly on `main` in `the repository root` (no worktree). Commit with `git add <new files>` + `git commit -m … -- <paths>`. Never a bare `git commit`, never `git add -A`. Do not push: the controller pushes after the user's OK.
- English code. Files ≤150 lines, functions ≤20 lines, max-depth 1, no `else`, at most 3 parameters (ESLint calisthenics). Layered (domain → application → infrastructure/presentation). Registries, not switches. `cd core && npm test && npm run lint` (eslint + depcruise) clean. Studio: `cd studio && npm run verify` and `npm run smoke`.
- Files already near the limit must be split, not stretched: `stageLayout.ts` (146 lines), `StageState.ts` (140), `stageMoves.ts` (140), `elementCoverRules.ts` (142), `ElementsSection.tsx` (141). New logic goes in new files, and the old file gets at most a one-line call.
- **W5 motion limits:** every wiggle on a body is ≤ **2 Hz**. Travel is ≤ **0.6 frame-widths/s**, eased. No whole-frame or whole-character shake. Nothing jumps when a reach, a response or a pose starts or ends: every change eases in over **0.4 s** (reach), or is built continuous at its ends.
- **W2 clearance:** a hug or touch never covers a face, the caption or the HUD.
- **Values the spec pins:**
  - Reach distance: the target inside **85 %** of the arm length.
  - Reach eases in and out over **0.4 s**.
  - Overlays: tickle **±4°** wrist at **2 Hz**; poke **6 %** arm extension over **0.25 s**, once; pat **2–3** taps of **4 %** of the head size at **1.5 Hz**.
  - Giggle bob ≤ **2 Hz** and ≤ **2 %** of body height.
  - Hug: bodies overlap by **15 %** of width, and they ease apart in **0.4 s**.
  - High-five: one shot, about **0.8 s**.
  - `check` warns when less than **0.8 s** of touch is left.
- Hand shapes: `index` for poke; `open` for pat, touch and high-five; `fist` (grip) for holding hands or holding a prop.
- Every new script field is optional. A project without them builds byte-identical `VideoProps` and renders identically (every new `StageView` list is empty, and the rigs draw `ArmGeometry`/`LiaStyleGeometry` poses untouched).
- Actors: the Gizzy rig (armed characters and creatures) and the lia-style rig. Targets: those plus the animal rigs (quadruped, bird, swimmer, insect), as cast members or as `extras`. Animals react with the body only. Two-character interactions need arms on both sides (Gizzy–Gizzy, Gizzy–lia, lia–lia).
- Out of scope: fighting, pushing, lifting, carrying, kisses; physics; armless actors; drawing new poses in the Studio.
- Check messages are in pt-BR, like the existing rules. UI text goes through i18n (pt-BR and en), never hard-coded.

## Review Focus
1. **The target's own body motion** (breathing, speech pull, a pose gesture, its own giggle bob). The hand must stay on a moving nose, not float 5–18 px off it. Expected: the reaching hand follows the target's body offset, and the actor's own offset is subtracted (`ArmOverride.follow`, Task 5).
2. **An anchor out of reach whatever the distance.** For same-size characters, the head-top sits 281 Gizzy units above the shoulder against a 182-unit arm, and 242 against 114 for lia-style. Expected: a `pat` falls back to the near shoulder, and an explicit `at: "head-top"` the actor cannot reach is a readable `check` error. Never a stretched arm, never a NaN (Tasks 2, 5, 12).
3. **The actor faces away from the target, or the target stands behind the actor.** Expected: the actor turns toward the target for the window, like pointing (`Posture.side`). The reaching arm is always the one on the target's side (Task 5).
4. **An interaction on the last line of a scene run, or one whose approach walk eats the whole line.** Expected: the window clamps to the run end, the ease-out still fits (no snap), and `check` warns at < 0.8 s (Tasks 5, 12).
5. **A held-hands pair, then a `moves` on one of them whose path would take the partner off screen or through the other.** Expected: the partner keeps its offset, the speed check sees both moves, and an exit takes both off together (Task 9).

---

### Task 1: Body anchors and arm chains per rig

**Files:**
- Create: `core/src/domain/character/BodyAnchors.ts`
- Create: `core/src/presentation/rigs/gizzy/body.ts`, `core/src/presentation/rigs/lia-style/body.ts`, `core/src/presentation/rigs/animals/animalBodies.ts`
- Modify: `core/src/presentation/rigs/RigModel.ts:40` (add `bodyFor`), the six `parameters.ts` definitions (wire `bodyFor`), `core/src/application/ports/RigCatalog.ts:25`, `core/src/presentation/rigs/RigCatalogFromRegistry.ts`, `core/test/doubles/FakeRigCatalog.ts`
- Test: `core/test/presentation/rigs/rigBodies.test.ts`, `core/test/presentation/rigs/RigCatalogFromRegistry.test.ts` (add cases)

**Interfaces:**
- Produces:
  - `BODY_ANCHORS = ['nose','head-top','cheek-left','cheek-right','shoulder-left','shoulder-right','hand-left','hand-right','belly','back'] as const`, with `type BodyAnchor`.
  - `ANIMAL_ANCHORS = ['nose','head-top','back'] as const`.
  - `type ArmSide = 'left' | 'right'` (`right` = the side the character faces, as in `ArmGeometry`).
  - `type RigBody = Readonly<{ anchors: (pose: Pose) => Partial<Record<BodyAnchor, Point>>; arms?: Readonly<Record<ArmSide, ArmChain>>; armAngles?: (pose: Pose, arm: ArmSide) => JointAngles; width: number }>`. All values are in rig units, facing right. `armAngles` gives the pose's angles in the chain's own convention, so that `HandReach.of(armAngles(p, s), arms[s])` lands on `anchors(p)['hand-' + s]`.
  - `sided(base: 'cheek' | 'shoulder' | 'hand', side: ArmSide): BodyAnchor`.
  - `RigDefinition.bodyFor?: (parameters: ValidatedParameters) => RigBody`.
  - `RigCatalog.body(rigId: string, parameters: Readonly<Record<string, ParameterValue>>): RigBody | undefined`.

Anchor positions are the builder's call (spec "Left to the builder"):
- Gizzy: the face anchors come from `HEAD`, `NOSE`, `CHEEKS` in `gizzy/measures.ts`; the shoulders from `SHOULDERS`; the belly at the torso centre; the hands are the palm centres, from `HandReach` over both chains. The left chain is `turn: -1` at `SHOULDERS.left`; the right chain is `RIGHT_ARM` from `gizzy/parameters.ts:19`.
- Lia-style: the same, from `lia-style/measures.ts`. Both chains are `turn: -1`, and `armAngles` adds the shoulder's `rest`.
- Animals: `nose`, `head-top` and `back` come from each design's `headBox` and body path, with no `arms`.

- [ ] **Step 1: Write the failing tests**
  - For `gizzy` and `lia-style`, for every pose in `POSES`:
    - `bodyFor({}).anchors(pose)['hand-right']` equals `definition.hand(pose)` within 0.01;
    - `HandReach.of(armAngles(pose, side), arms[side])` equals `anchors(pose)['hand-' + side]` within 0.01 for both sides.
  - `nose` and both cheeks lie inside the stance `head` box; `head-top.y` is within 2 units of `head.y`; `shoulder-left.x < shoulder-right.x`.
  - For each animal rig and each design:
    - the anchor keys are exactly `ANIMAL_ANCHORS`, and `arms` is undefined;
    - `nose` and `head-top` lie inside the design's stance head box.
  - `RigCatalogFromRegistry.body('giz', {})` (a former id) gives the Gizzy body, and `body('nope', {})` is `undefined`.
- [ ] **Step 2: Run** `cd core && node --test test/presentation/rigs/rigBodies.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the types, the three body modules, the definitions' `bodyFor`, the catalog method and the fake. The fake `test` rig gets one arm per side of 30 units at (40,40)/(60,40), with a nose at (50,15) and a head-top at (50,5); `test-animal` gets a nose, a head-top and a back.
- [ ] **Step 4: Run** the file, then `npm test && npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(core): body anchors and arm chains for every rig`.

### Task 2: Two-link reach solver

**Files:**
- Create: `core/src/domain/character/ReachSolver.ts`
- Test: `core/test/domain/character/ReachSolver.test.ts`

**Interfaces:**
- Consumes: `ArmChain`, `JointAngles`, `HandReach` (`domain/character/HandReach.ts`).
- Produces:
  - `type ReachSolution = Readonly<{ angles: JointAngles; hand: Point; reached: boolean }>`;
  - `ReachSolver.solve(chain: ArmChain, target: Point): ReachSolution`;
  - `REACH_SHARE = 0.85`;
  - `armLength(chain: ArmChain): number`.

Use the law of cosines for the elbow. Of the two solutions, keep the one whose elbow point is lower (larger y): the spec's "down and outward". If they tie, keep the one farther from the shoulder's body side. A target farther than `upper + fore` is clamped onto the shoulder→target line at full length. A target closer than `|upper − fore|`, or exactly on the shoulder, is pushed out to that minimum along the shoulder→target direction (straight down when they coincide). The relative elbow bend is limited to ≤ 150°. Angles come out in the chain's convention, so the `turn` sign is handled by mirroring.

- [ ] **Step 1: Write the failing tests**

```ts
const GIZZY = { shoulder: { x: 260, y: 318 }, upper: 88, fore: 94, turn: 1 } as const;
const LIA = { shoulder: { x: 266, y: 306 }, upper: 52, fore: 62, turn: -1 } as const;
const close = (a: Point, b: Point, within = 0.5) => Math.hypot(a.x - b.x, a.y - b.y) < within;

test('a reachable target is met by the hand, for both turn conventions', () => {
  for (const [chain, target] of [[GIZZY, { x: 380, y: 250 }], [LIA, { x: 320, y: 260 }]] as const) {
    const solution = ReachSolver.solve(chain, target);
    assert.equal(solution.reached, true);
    assert.ok(close(HandReach.of(solution.angles, chain), target));
  }
});
test('the elbow bends down: it sits below the shoulder–target line', () => { /* elbow y > line y at the elbow x */ });
test('beyond reach: the hand stops at full length on the line to the target', () => {
  const solution = ReachSolver.solve(GIZZY, { x: 700, y: 318 });
  assert.equal(solution.reached, false);
  assert.ok(close(solution.hand, { x: 260 + 182, y: 318 }));
});
test('a target on the shoulder gives finite angles, never NaN', () => { /* Number.isFinite on both angles */ });
test('the elbow never bends past 150°', () => { /* sweep 72 targets on a circle of radius 40: |elbow| ≤ 150 */ });
test('85% of the arm is the reach share', () => assert.equal(armLength(GIZZY) * REACH_SHARE, 182 * 0.85));
```
- [ ] **Step 2: Run** `node --test test/domain/character/ReachSolver.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(core): two-link reach solver`.

### Task 3: Per-arm override from the stage to the rigs

**Files:**
- Create: `core/src/domain/character/ArmOverride.ts`, `core/src/domain/character/ReachedHand.ts`
- Modify:
  - `core/src/domain/character/CharacterState.ts` (`StateData.overlay?`; new accessors);
  - `core/src/domain/stage/Postures.ts:9` (`Posture.arms?`);
  - `core/src/presentation/rigs/gizzy/Gizzy.tsx:37-56` and `core/src/presentation/rigs/lia-style/LiaStyle.tsx:15-33` (draw the overridden pose, add the head tilt);
  - `core/src/presentation/scenes/scenario/stage/stageAnchors.ts` (the `hand` anchor honours `posture.arms`, and the body anchors resolve through `RigBody`);
  - `core/src/application/use-cases/check/checkAnchors.ts` (same, through `RigCatalog.body`).
- Test: `core/test/domain/character/ArmOverride.test.ts`, `core/test/domain/character/CharacterState.test.ts` (add cases), `core/test/presentation/scenes/stage.test.ts` (add the anchor cases)

**Interfaces:**
- Consumes:
  - Task 1: `RigBody`, `ArmSide`, `BodyAnchor`.
  - Task 2: `ReachSolver.solve`.
- Produces:
  - `type ArmOverride = Readonly<{ arm: ArmSide; blend: number; hand: Hand; wrist?: number; inFront?: boolean; follow?: string } & ({ toward: Point; extend?: number } | { angles: JointAngles })>`. Here `toward` is the target as a px offset from the character's feet, in screen axes. `follow` is the id whose body offset the target moves with (Task 5).
  - `type RigFrame = Readonly<{ feet: Point; unit: number; side: -1 | 1 }>`, where `unit` is px per rig unit.
  - `rigTarget(toward: Point, frame: RigFrame): Point`.
  - `overriddenAngles(base: JointAngles, override: ArmOverride, rig: Readonly<{ chain: ArmChain; frame: RigFrame }>): JointAngles`.
  - `overriddenArmPose(base: ArmPose, overrides: readonly ArmOverride[], rig: Readonly<{ chains: Readonly<Record<ArmSide, ArmChain>>; frame: RigFrame }>): ArmPose`. This is the Gizzy convention, and with no overrides it returns `base` itself.
  - `overriddenLiaPose(base: LiaPose, overrides: readonly ArmOverride[], rig: Readonly<{ chains: …; rest: Readonly<Record<ArmSide, number>>; frame: RigFrame }>): LiaPose`.
  - `reachedHand(body: RigBody, posture: Posture, rig: Readonly<{ arm: ArmSide; frame: RigFrame }>): Point | undefined`, in rig units.
  - `type StageOverlay = Readonly<{ arms?: readonly ArmOverride[]; expression?: Expression; body?: BodyOffset; headTilt?: number }>`.
  - `CharacterState.withOverlay(overlay: StageOverlay): CharacterState`. With an overlay, `expression()` returns the overlay's expression when it has one, `bodyOffset()` adds the overlay's `y`/`rotation` (scale multiplies), and the new accessors are `armOverrides(): readonly ArmOverride[]` and `headTiltOffset(): number`.
  - `Posture.arms?: readonly ArmOverride[]`.

`blend` already carries the easing. `extend` scales the shoulder→target distance by `1 + extend`, so a poke reaches past the target and back.

- [ ] **Step 1: Write the failing tests**
  - `overriddenArmPose(base, [], rig) === base` (the same object).
  - A `toward` override at `blend: 0` gives exactly the base angles. At `blend: 1` with a reachable `toward`, `HandReach.of(result.right, chain)` lands at `rigTarget(toward, frame)` within 0.5.
  - With `side: -1`, the same screen offset mirrors in rig x.
  - An `angles` override at `blend: 1` returns those angles. Its `hand`, `wrist` and `inFront` are carried into the `Arm`.
  - The lia pose subtracts `rest`. A round trip through `HandReach` with `rest` added lands on the target.
  - `CharacterState`: an overlay expression wins over the state's own; overlay body offsets add; with no overlay every accessor returns what it does today.
  - Anchors (`stage.test.ts`, a real Gizzy cast member): with `posture.arms = [{ arm: 'right', blend: 1, hand: 'open', toward }]`, `anchorsFor(...)('nina', 'hand', posture)` is `feet + toward` within 1 px; `'nose'` is inside the stance head box in px.
- [ ] **Step 2: Run** the three test files. Expected: FAIL.
- [ ] **Step 3: Implement.** In the rigs, `Body` and `LiaStyle` compute `RigFrame` from `height`, `side` and their measures; `Tilted` gets `headTilt + state.headTiltOffset()`.
- [ ] **Step 4: Run** the tests, then `npm test && npm run lint`. Expected: PASS. Then run `npx remotion still src/presentation/remotion/index.ts CharacterSheet output/sheet-gizzy-after.png --props='{"rig":"gizzy"}'` and `cmp` it with `output/sheet-gizzy-before.png`, the same command run before Step 3 (never `git stash`: the tree may hold the user's work). Do the same for `lia-style`. Expected: identical files.
- [ ] **Step 5: Commit** `feat(core): per-arm overrides reach the rigs and the hand anchors`.

### Task 4: Touch in the script and the stage state

**Files:**
- Modify:
  - `core/src/domain/script/StageElements.ts:67-80` (types and `STAGE_CHANGE_FIELDS` += `touch`, `highFive`, `holdHands`, `release`, `hug`);
  - `core/src/infrastructure/schema/stageSchemas.ts:92` (`stageChangeShape`);
  - `core/src/domain/stage/elementList.ts:7` (`StageScene.bonds?`);
  - `core/src/domain/stage/StageState.ts:105` (contact steps run after the hand-offs and before the moves; add a `bonds()` accessor);
  - `core/src/domain/stage/StageTrack.ts:9` (`ends?`);
  - `core/src/domain/video/SceneRuns.ts:60-64` (fill `ends`);
  - `core/src/application/use-cases/check/checkAnchors.ts` (`plannedRun` passes `run.ends`).
- Create: `core/src/domain/stage/contactInteractions.ts` (the `StageState` steps of all five fields; Tasks 8–10 fill in their handlers)
- Test: `core/test/domain/stage/StageStateContacts.test.ts`, `core/test/infrastructure/schema/stageSchemas.test.ts` (add cases), `core/test/domain/video/SceneRuns.test.ts` (add the `ends` case)

**Interfaces:**
- Consumes: Task 1 `BODY_ANCHORS`.
- Produces:
  - `TOUCH_KINDS = ['tickle','poke','touch','pat'] as const`, with `type TouchKind`.
  - `CONTACT_RESPONSES = ['giggle','flinch','bob','lean-away','none'] as const`, with `type ContactResponse`.
  - `type ContactReaction = Readonly<{ expression?: Expression; body?: ContactResponse }>`.
  - `type TouchJson = Readonly<{ by: string; target: string; kind: TouchKind; at?: BodyAnchor; with?: string; reaction?: ContactReaction }>`.
  - `type PairJson = Readonly<{ between: readonly [string, string] }>`.
  - `StageChanges` += `touch?: TouchJson; highFive?: PairJson; holdHands?: PairJson; release?: readonly [string, string]; hug?: PairJson`.
  - `type HandHold = readonly [string, string]`, with `StageState.bonds(): readonly HandHold[]`.
  - `StageTrack.ends?: readonly number[]`, holding each line's end in run frames (a segment's `start + totalDuration`, through the clock).

Rules in `contactInteractions.ts`: a missing id gives `notOnStage`. A touch's target may be a character or an extra. A `with` prop must be `at` the `by` character's hand. Otherwise the problem reads `"<prop>" não está na mão de <by>`.

- [ ] **Step 1: Write the failing tests**
  - Schema:
    - `touch: { by: 'nina', target: 'fofo', kind: 'tickle', at: 'nose', with: 'flower' }` loads;
    - `kind: 'punch'` gives a readable enum error listing the four kinds;
    - `at: 'elbow'` gives an enum error listing the anchors;
    - `highFive.between` with one id is refused;
    - a script with none of the fields loads exactly as before (deep-equal).
  - `StageState`:
    - a touch on an extra is accepted;
    - a touch with `with` naming a prop on the floor gives a problem;
    - an unknown target gives `"x" não está em cena nesta fala`;
    - a touch changes no scene field (`toScene()` deep-equal).
  - `SceneRuns`: a two-segment run has `track.ends` equal to `[end of segment 1, end of segment 2]` in run frames. A run with no contacts still has the same `base`, `events` and `poses`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** Register the five handlers in a `HANDLERS` record in `contactInteractions.ts`, exported as `contactSteps(changes): StageStep[]`, and call it from `StageState.apply`. If that would push `StageState.ts` over 150 lines, move `ElementList`/`PROPS`/`EXTRAS` into `elementLists.ts`. In this task `highFive`, `holdHands`, `release` and `hug` only check that both ids are on stage; Tasks 8–10 complete them.
- [ ] **Step 4: Run** the tests, then `npm test && npm run lint`. Expected: PASS. The fixture `expected-segments.json` is unchanged.
- [ ] **Step 5: Commit** `feat(core): touch and pair interactions in the script and the stage state`.

### Task 5: Touch on stage: approach walk, reach window, overlays

**Files:**
- Create:
  - `core/src/domain/stage/contactReach.ts` (reach distance, approach move);
  - `core/src/domain/stage/contactWindows.ts` (windows from the replay);
  - `core/src/domain/stage/contactMotion.ts` (eases and overlays);
  - `core/src/domain/stage/contactFrames.ts` (per-frame `ArmOverride`s and `Posture.arms`);
  - `core/src/domain/stage/contactPlans.ts` (the `eventPlan` part for contacts; keeps `stageMoves.ts` under 150 lines);
  - `core/src/presentation/scenes/scenario/stage/stageBodies.ts`.
- Modify:
  - `core/src/domain/stage/StageView.ts:19,48` (`StageContext.bodyOf?`/`animalBodyOf?`; `StageView.reaches`);
  - `core/src/domain/stage/Postures.ts` (`withContacts`, `turns()` includes the window edges);
  - `core/src/domain/stage/StageFrames.ts` (a second replay pass with the found contacts, like pointing; `contacts()`);
  - `core/src/domain/stage/stageLayout.ts:68` (`postureOf` through `contactFrames`, a one-line change);
  - `core/src/domain/stage/stageMoves.ts` (`eventPlan` calls `contactPlans`);
  - `core/src/presentation/scenes/scenario/stage/useStage.ts`, `stageFigures.ts`, `checkAnchors.ts` (pass the resolvers);
  - `core/src/presentation/scenes/scenario/stage/stageFigures.ts:22-31` (apply `reaches`: overlay arms and side).
- Test: `core/test/domain/stage/contactMotion.test.ts`, `core/test/domain/stage/StageFramesContacts.test.ts`, `core/test/domain/stage/StageFrames.property.test.ts` (add: no contact = same views)

**Interfaces:**
- Consumes:
  - Task 3: `ArmOverride`, `Posture.arms`.
  - Task 4: `TouchJson`, `StageTrack.ends`.
  - Task 2: `REACH_SHARE`.
- Produces:
  - `type ArmSpan = Readonly<{ shoulder: Point; length: number }>`.
  - `type FigureBody = Readonly<{ rig: string; anchor: (name: BodyAnchor) => Point | undefined; arms?: Readonly<Record<ArmSide, ArmSpan>>; width: number; height: number }>`. Values are px at the base spot, in the posture's side.
  - `StageContext.bodyOf?: (character: string, posture: Posture) => FigureBody | undefined`.
  - `StageContext.animalBodyOf?: (animal: AnimalFacts, spot: Spot) => FigureBody | undefined`.
  - `type ContactKind = TouchKind | 'high-five' | 'hold-hands' | 'hug'`.
  - `type ContactWindow = Readonly<{ kind: ContactKind; actor: string; target: string; anchor: BodyAnchor; arm: ArmSide; start: number; reached: number; end: number; with?: string; reaction?: ContactReaction }>`. Frames are run frames: `start` is the event, `reached` is arrival + 0.4 s, `end` is the line's end (or the run's last end).
  - `REACH_SECONDS = 0.4`.
  - `reachBlend(window: ContactWindow, frame: number): number`, eased in 0…1, falling over `end … end + 0.4 s`.
  - `overlayAt(kind: ContactKind, seconds: number): Readonly<{ wrist: number; extend: number; lift: number }>`.
  - `approachMove(touch: Readonly<{ by: string; target: Point; arm: ArmSide }>, moment: Moment): MoveJson | undefined`. It returns a `points` walk, with no `duration`, so the engine's safe pace applies; `undefined` when already in reach.
  - `defaultAnchor(kind: TouchKind, reachable: (anchor: BodyAnchor) => boolean): BodyAnchor`: tickle `nose`; poke `belly`; touch the near `shoulder`; pat `head-top` when it is reachable, else the near `shoulder`.
  - `StageFrames.contacts(): readonly ContactWindow[]`.
  - `type CharacterReach = Readonly<{ character: string; arms: readonly ArmOverride[]; side?: -1 | 1; headTilt?: number }>`.
  - `StageView.reaches: readonly CharacterReach[]`.

Approach: the actor's feet go along x, at its own ground y, to where the target point sits at `REACH_SHARE × length` from its shoulder. It never walks past the target's x. A target y out of reach vertically means no walk, and the window still opens (the arm clamps), but Task 12 reports it. The actor faces the target for the window (`side`). The reaching arm is `right` (the facing arm). The window starts after the approach flight lands. `contactFrames` builds each frame's `toward` from the target anchor in px (base anchor + target shift + the target's response offset from Task 6) minus the actor's feet. It sets `follow: target`, and `stageFigures` adds the target's body offset and subtracts the actor's own (`followedToward(toward, own: BodyOffset, target: BodyOffset)` in `stageFigures.ts`). Overlays: tickle uses `wrist`, poke uses `extend`, pat uses `lift` (shifted `toward.y`).

- [ ] **Step 1: Write the failing tests**
  - `contactMotion.test.ts`:
    - `reachBlend` is 0 at `start`, 1 from `reached` to `end`, and 0 at `end + 12` frames, with no step between consecutive frames > 0.1;
    - tickle `wrist` peaks at ±4 (±0.01) and has period 15 frames (2 Hz at 30 fps);
    - poke `extend` is 0 at 0 s, peaks at 0.06 inside 0.25 s, and is 0 after 0.25 s;
    - pat `lift` gives exactly 3 maxima over 2 s at 1.5 Hz with amplitude 0.04 × head size.
  - `StageFramesContacts.test.ts` (a fake `bodyOf` like `StageFramesPostures.test.ts`, with Nina at 0.28 and Fofo at 0.72):
    - a `tickle` at frame 0 plans one move for `nina` (`moves()[0].who === 'nina'`), and `fastSteps` over the run is empty;
    - at the window's `reached` frame, `reaches` holds a `nina` right-arm override with `blend` 1, `hand: 'open'` and `toward` pointing at Fofo's nose within 1 px;
    - after the line's end + 0.4 s, `reaches` is empty and Nina's feet stay where she arrived;
    - an actor already in reach plans no move;
    - a `pat` on a same-size character resolves to `shoulder-left` or `shoulder-right` (the one nearer Nina);
    - a held prop on Nina's facing hand follows the reaching hand (prop grip within 1 px of the hand anchor at `reached`).
  - Property test: random runs without contact fields give `StageView`s deep-equal to today's, plus `reaches: []`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** `plannedRun` gains a third pass only when the first found a contact. `stageBodies.ts` builds `FigureBody` from `RigDefinition.bodyFor` and `Stance.pointFor`; `checkAnchors.ts` builds it from `RigCatalog.body`.
- [ ] **Step 4: Run** the tests and `npm test && npm run lint`. Expected: PASS. Visual check: add `core/test/fixtures/stage/touch-tickle.json` (a `ScenePreview` with Nina and Fofo and the touch event at frame 0). Run `for f in 0 20 40 60; do npx remotion still src/presentation/remotion/index.ts ScenePreview output/touch-$f.png --frame=$f --props=test/fixtures/stage/touch-tickle.json; done`. Look at the four PNGs: the arm bends naturally, the hand is on the nose, nothing jumps.
- [ ] **Step 5: Commit** `feat: touch interactions reach their target (approach walk, eased reach, overlays)`.

### Task 6: Target reactions: new expressions and body responses

**Files:**
- Modify:
  - `core/src/domain/cast/PoseAndExpression.ts:6-8` (`EXPRESSIONS` += `scrunch`, `squint-happy`);
  - `core/src/domain/character/FaceGeometry.ts:29` (two faces; `Face` gains optional `squeeze?: number` and `noseLift?: number`);
  - `core/src/domain/character/LiaStyleGeometry.ts:59` (two raw faces);
  - `core/src/presentation/rigs/gizzy/Eyes.tsx` and `Face.tsx` (squeezed eyes as arcs at `squeeze ≥ 0.8`; nose raised by `noseLift`);
  - `core/src/domain/stage/StageView.ts` (`responses`);
  - `stageFigures.ts` and `ExtrasInScene.tsx` (apply the responses through `withOverlay`);
  - `core/src/domain/speech/LineDelivery.ts` (pt-BR/en words for the two expressions).
- Create: `core/src/domain/stage/contactResponses.ts`
- Test: `core/test/domain/stage/contactResponses.test.ts`, `core/test/domain/character/FaceGeometry.test.ts` (add cases)

**Interfaces:**
- Consumes: Task 5 `ContactWindow`, `StageFrames.contacts()`.
- Produces:
  - `type BodyResponse = Readonly<{ id: string; expression?: Expression; offset: BodyOffset }>`.
  - `StageView.responses: readonly BodyResponse[]`.
  - `DEFAULT_REACTIONS: Readonly<Record<TouchKind, Required<ContactReaction>>>`: tickle `{ scrunch, giggle }`, poke `{ surprised, flinch }`, pat `{ squint-happy, none }`, touch `{ happy, none }`.
  - `ANIMAL_RESPONSES: Readonly<Record<TouchKind, ContactResponse>>`: tickle and pat `bob`, poke `lean-away`, touch `none`.
  - `responseAt(window: ContactWindow, seconds: number, height: number): BodyOffset`.

The response runs from `reached` to `end` and eases in and out over 0.4 s. It belongs to the target only. A line's `reaction` never overrides it, and it does not spill into the next line.
- `giggle`: `y` at 2 Hz, amplitude ≤ 0.02 × body height.
- `flinch` and `lean-away`: rotation away from the actor ≤ 4°, rising in 0.25 s, then held.
- `bob`: 1.5 Hz, ≤ 0.02 × height.

An animal target (an extra, or a cast member with an animal rig) gets `ANIMAL_RESPONSES` and no `expression`.

- [ ] **Step 1: Write the failing tests**
  - giggle: maximum |y| ≤ 0.02 × height, period 15 frames, `rotation` 0, and 0 at `reached` and at `end + 0.4 s`;
  - flinch: the rotation sign turns away from the actor (an actor on the left gives a positive lean to the right) and |rotation| ≤ 4;
  - a tickle with `reaction: { expression: 'happy' }` gives `happy` plus giggle;
  - a cat extra tickled gets `bob` and `expression` undefined;
  - `FaceGeometry.for('scrunch').squeeze ≥ 0.8` and `noseLift < 0`; `squint-happy` has lids ≥ 0.5 and a smiling mouth (`curve > 0`);
  - every expression has a lia face (`LiaStyleGeometry`'s face accessor, defined for all of `EXPRESSIONS`).
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests and `npm test && npm run lint`. Expected: PASS. Run `npx remotion still … CharacterSheet output/sheet-gizzy.png --props='{"rig":"gizzy"}'` and `--props='{"rig":"lia-style"}'`: the sheets show the two new expressions, readable (eyes squeezed, nose up; happy squint). Then stills of `touch-tickle.json` at frames 40 and 47 show Fofo scrunched and bobbing.
- [ ] **Step 5: Commit** `feat: targets react to touches (scrunch, squint-happy, giggle, flinch, animal bob)`.

### Task 7: Prop `tip` anchors and touching with a prop

**Files:**
- Modify:
  - `core/library/props/nature/flower.json` (`anchors.tip` at the flower head centre, about `{ "x": 32, "y": 22 }`);
  - `core/src/domain/stage/contactReach.ts` and `contactFrames.ts` (the end effector is the held prop's `tip`);
  - `core/src/infrastructure/schema/` (the prop sidecar schema documents `tip`).
- Test: `core/test/domain/stage/StageFramesContacts.test.ts` (add cases), `core/test/library/propAnchors.test.ts` (new: the props in `TOUCH_PROPS` that exist have a `tip`)

**Interfaces:**
- Consumes: Task 5 `approachMove`, `contactFrames`; `PropFrame.pointFor` and `propHeight` (`stagePixels.ts`).
- Produces:
  - `TIP = 'tip'` (next to `GRIP` in `ElementFacts.ts`).
  - `TOUCH_PROPS = ['flower','feather','stick','brush','wand','spoon'] as const`.
  - `tipOffset(where: Where, prop: PropInScene): Point | undefined`: the px vector from the grip to the tip, with the prop's lean.

With `with`, the hand aims at `target − tipOffset`, and the approach distance includes the offset. A prop without `tip` falls back to the hand. Only `flower` exists in the library today. The other five TOUCH_PROPS get their `tip` when the library plan draws them; the test skips the ids that are missing.

- [ ] **Step 1: Write the failing tests**
  - With `with: 'flower'` held, at `reached` the flower's tip point (from `PlacedProp.ground` and height through `PropFrame`) is within 2 px of Fofo's nose, and the hand is lower than the nose by about the tip offset.
  - Nina stops farther from Fofo than with an empty hand (her end feet x is smaller).
  - A `with` prop without `tip` (`ball`) puts the hand itself on the anchor.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests and `npm test && npm run lint`. Expected: PASS. Update `touch-tickle.json` with the flower held, and still frame 40: the petals touch the nose.
- [ ] **Step 5: Commit** `feat: touching with a held prop by its tip (flower)`.

### Task 8: High-five

**Files:**
- Modify: `core/src/domain/stage/contactInteractions.ts` (`highFive` handler), `contactPlans.ts`, `contactWindows.ts`, `contactFrames.ts`
- Create: `core/src/presentation/scenes/scenario/stage/ContactSounds.tsx` (a `pop` at each high-five peak when `pop` is set)
- Modify: `core/src/domain/script/StageElements.ts` (`PairJson` gains `pop?: boolean`, meaningful only for `highFive`), `stageSchemas.ts`
- Test: `core/test/domain/stage/StageFramesPairs.test.ts`

**Interfaces:**
- Consumes: Tasks 2–5.
- Produces:
  - Windows of `kind: 'high-five'`: one per partner, `between[0]` is the one who walks, `end = reached + 0.8 s − 0.4 s`.
  - `meetingPoint(first: FigureBody, second: FigureBody): Point`: x midway between the facing shoulders; y up `0.6 × min(arm length)` from the higher shoulder, clamped so both reach it.
  - `StageFrames.contacts()` windows carry `peak?: number` (the frame both hands meet).

Both arms use the `open` hand, both characters face each other, and there is no target response.

- [ ] **Step 1: Write the failing tests**
  - Both characters have a right-arm override, and both hands are within 2 px of `meetingPoint` at `peak`.
  - The whole window lasts 0.8 s ± 2 frames after arrival.
  - Two characters 0.6 frame-widths apart plan one move for `between[0]`, and the speed check is empty.
  - `pop: true` gives `peak` (the sound plays there); without it, no sound.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** `ContactSounds` renders `<Sequence from={peak}><Audio src={staticFile('sounds/pop.wav')} /></Sequence>` per window with `pop`. It is mounted next to the stage figures in the scenario scene.
- [ ] **Step 4: Run** the tests and `npm test && npm run lint`. Expected: PASS. Visual: `test/fixtures/stage/high-five.json`, stills at arrival, peak and peak + 12.
- [ ] **Step 5: Commit** `feat: high-five between two armed characters`.

### Task 9: Holding hands (persisting state, coupled moves, release)

**Files:**
- Create: `core/src/domain/stage/handHolds.ts`
- Modify: `contactInteractions.ts` (`holdHands`, `release`; a hug with someone else auto-releases), `StageState.ts` (expands partner moves), `contactPlans.ts`, `contactWindows.ts`, `contactFrames.ts`
- Test: `core/test/domain/stage/handHolds.test.ts`, `core/test/domain/stage/StageFramesPairs.test.ts` (add cases)

**Interfaces:**
- Consumes: Task 4 `StageScene.bonds`, `HandHold`.
- Produces:
  - `withPartnerMoves(moves: readonly MoveJson[], bonds: readonly HandHold[], stage: StageScene): MoveJson[]`. It is idempotent: a partner that already has a move in the list gets none added.
  - `nearArm(own: Point, partner: Point, side: -1 | 1): ArmSide`.
  - `holdPoint(first: FigureBody, second: FigureBody): Point`: midway between the near hands' natural positions, at the lower shoulder minus 0.75 × arm length.
  - Windows of `kind: 'hold-hands'` with `end` = the `release` event frame, or the run's last end.

Partner moves:
- A `points` walk is copied with each point shifted by the partner's current x offset.
- `enter-*` and `exit-*` are copied as they are, with the same path.
- `arc`, `fall`, `bounce` and `fly-across` on a partner are not copied: that move is a `check` error (Task 12).

The hand shape is `fist`. Both partners face the walk while it moves, and each other when still.

- [ ] **Step 1: Write the failing tests**
  - `withPartnerMoves`:
    - a walk on Nina, holding Fofo 0.2 frame-widths to her right, adds a Fofo walk ending 0.2 to the right of Nina's end;
    - calling it twice adds nothing more;
    - an `exit-right` on Nina adds `exit-right` for Fofo.
  - A `release` drops the bond; a new `StageState.of` has no bonds; a hug with Pino removes the Nina–Fofo bond.
  - `StageFrames`:
    - after `holdHands`, both near hands are within 2 px of each other at every frame from `reached` until `release`, including while Nina walks;
    - `fastSteps` is empty;
    - after `release` + 0.4 s, no overrides remain.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests and `npm test && npm run lint`. Expected: PASS. Visual: `test/fixtures/stage/hold-hands-walk.json`, stills at 4 frames of the walk.
- [ ] **Step 5: Commit** `feat: holding hands persists and walks both side by side`.

### Task 10: Hug (paired authored pose with layering)

**Files:**
- Create: `core/src/domain/character/HugPoses.ts`
- Modify: `contactInteractions.ts` (`hug`), `contactPlans.ts` (close to hug distance; step back after), `contactFrames.ts`, `StageView.ts` (`front`), `stageFigures.ts` (draw order)
- Test: `core/test/domain/character/HugPoses.test.ts`, `core/test/domain/stage/StageFramesPairs.test.ts` (add cases)

**Interfaces:**
- Consumes: Task 3 `ArmOverride` (the `angles` variant), Task 5 windows.
- Produces:
  - `type HugArms = Readonly<{ left: JointAngles; right: JointAngles; inFront: boolean; headTilt: number }>`.
  - `HUG_POSES: Readonly<Record<string, Readonly<{ front: HugArms; back: HugArms }>>>`, keyed `'<front rig>+<back rig>'` for `gizzy+gizzy`, `gizzy+lia-style`, `lia-style+gizzy` and `lia-style+lia-style`.
  - `hugPoseOf(front: string, back: string): …` returns `undefined` for other pairs.
  - `hugDistance(front: FigureBody, back: FigureBody): number`: centres `(1 − 0.15) × mean(width)` apart, in px.
  - `StageView.front: readonly Readonly<{ front: string; back: string }>[]`.

`between[0]` is the front character and walks in. The front one's arms go over the back one's back (`inFront: true`, drawn after it). The back one's arms are drawn in its own layer, behind the front body, so only the hands come around. The heads tilt toward each other (`headTilt`). The pose lasts to the line's end. Then the arms and tilt ease back over 0.4 s, and the front one steps back to the distance where the heads just touch, as a generated `points` move (≈ 0.03 frame-widths in 0.4 s, inside W5).

- [ ] **Step 1: Write the failing tests**
  - Every registered pair has `front` and `back` angles with |elbow| ≤ 150.
  - `hugDistance` of two Gizzy bodies of width 256 units at scale 1 gives 217.6 units in px.
  - In `StageFrames`, at `reached`:
    - both have two `angles` overrides with `blend` 1;
    - `front` lists `{ front: 'nina', back: 'fofo' }`;
    - the centres are `hugDistance` apart ± 2 px.
  - After `end + 0.4 s`: no overrides remain, and the front one's feet are at heads-touching distance.
  - A hug between a Gizzy and a quadruped plans nothing and leaves a problem (armless).
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** Write the angles by eye against stills, in the next step.
- [ ] **Step 4: Run** the tests and `npm test && npm run lint`. Expected: PASS. Visual: `test/fixtures/stage/hug-{gizzy-gizzy,gizzy-lia,lia-lia}.json`, stills at `reached`. Both faces must be fully visible and the arms must read as around the other. Iterate the angles until they do.
- [ ] **Step 5: Commit** `feat: hug as a paired pose for every armed rig pairing`.

### Task 11: 9:16 same-row placement for interacting pairs

**Files:**
- Create: `core/src/domain/script/scenePairs.ts`
- Modify:
  - `core/src/domain/script/Scene.ts:31-43` (`ScenarioScene.together?`, documented "set from the scene's line; never written by hand": the strict schema rejects it);
  - `core/src/domain/script/Line.ts:102` (`scene()` stamps `together`);
  - `core/src/domain/scenario/Placement.ts:16-24,60` (third parameter);
  - the scene call sites of `Placement.for`: `stagePlaces.ts:27`, `scenarioLayout.ts:16`, `BigTextLayout.ts:66`, `useStageWorld.ts:18`, `coverRules.ts:66`, `checkAnchors.ts:47`, `cameraPace.ts:31`, `characterRules.ts:62`, `elementCoverRules.ts:52`.
- Test: `core/test/domain/scenario/Placement.test.ts` (add cases), `core/test/domain/script/scenePairs.test.ts`

**Interfaces:**
- Produces:
  - `type Pair = readonly [string, string]`.
  - `scenePairs(line: Line): readonly Pair[]`: the touch (character targets only), `highFive`, `holdHands` and `hug` pairs of the line and its beats.
  - `Placement.for(characters: readonly CharacterInScene[], aspect: AspectRatio, together: readonly Pair[] = []): Spot[]`.

In 9:16, when the two characters on stage form a pair, both go on the ground row, with no "behind" scale or lift. They stand at x **0.3 / 0.7** of the width, with height **0.3** of the frame height, so both heads clear each other and the big text. Each keeps its `scale`. 16:9 ignores `together`.

- [ ] **Step 1: Write the failing tests**
  - In 9:16 with `together: [['nina','fofo']]`, both spots have the same `y` and the same `height` (0.3 × 1920 × scale), at x 324 and 756. The two head boxes (`Stance.standard()`) do not overlap and stay under `BigTextLayout`'s band.
  - Without `together`, the spots deep-equal today's.
  - In 16:9 with `together`, the spots deep-equal the spots without it.
  - `scenePairs` of a line with a beat `hug` gives that pair; a touch on an extra gives none.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test && npm run lint`. Expected: PASS; the examples' 9:16 test stays green. Visual: `hug-gizzy-gizzy.json` with `"aspect": "9:16"`, still at `reached`.
- [ ] **Step 5: Commit** `feat: interacting pairs stand side by side in 9:16`.

### Task 12: Check rules for interactions

**Files:**
- Create: `core/src/application/use-cases/check/contactRules.ts` (state and reference errors), `core/src/application/use-cases/check/contactTimingRules.ts` (timing, reach, W2, 9:16; planned through `plannedRun`)
- Modify: `core/src/application/use-cases/CheckProject.ts:54-63` (register the rules), `core/src/application/use-cases/check/handRules.ts` (a held hand cannot hold, give or throw)
- Test: `core/test/application/check/contactRules.test.ts`, `core/test/application/check/contactTimingRules.test.ts`

**Interfaces:**
- Consumes: `stageWalk`, `plannedRun`, `StageFrames.contacts()`, `RigCatalog.body`, `closeMatches`, `ElementBoxes`/`Stance.headBoxFor`, and `HudLayout`/caption boxes as `elementCoverRules` uses them.
- Produces: `contactRule(rigs: RigCatalog): ProjectRule` (errors); `contactTimingRule(facts: StageFacts): ProjectRule` (errors and warnings, split as below; export `contactTimingErrors` and `contactTimingWarnings`).

Messages, pt-BR, one per problem:
- **Errors:**
  - An unknown character or anchor: `"<id>" não está em cena nesta fala (talvez: a, b)`. The close matches come from `closeMatches`, over the characters on stage and over `BODY_ANCHORS` for `at`.
  - `<by> não tem braços para tocar` (an animal or armless rig as actor).
  - `"<kind>" precisa de braços nos dois: <id> não tem` (high-five, hold-hands, hug).
  - `"<prop>" não está na mão de <by>`.
  - `<id> já está <segurando "<prop>" com essa mão | abraçando>`.
  - `<by> não alcança "<anchor>" de <target>: use "at": "<fallback>" ou um alvo menor`.
  - 9:16: `<a> e <b> não estão lado a lado em 9:16: declare a interação na fala que abre a cena`.
  - `hold`/`give`/`throw` with the held hand: `<id> está de mãos dadas com essa mão`.
  - A partner path that cannot be copied (Task 9).
- **Warnings:**
  - `sobra menos de 0.8 s de toque nesta fala: comece numa fala ou batida anterior`.
  - A pose using the held arm: `a pose "<pose>" usa a mão dada: o braço continua segurando`.
  - A hug with someone else releases the hand-hold: `o abraço solta as mãos de <a> e <b>`.
  - W2: the actor's head box or a hug overlaps the target's face box, the caption box or the HUD: `o toque/abraço cobre o rosto de <id>: use "with" (uma flor) ou afaste`.
- The approach walk's speed needs no new rule: test that `stageSpeedRule` sees it.

- [ ] **Step 1: Write the failing tests.** One test per message above, each with a minimal `stageProject` double (`core/test/doubles/stageProject.ts`) and `FakeRigCatalog`, asserting the exact message. Plus:
  - a clean tickle-with-flower project (16:9) has no contact errors or warnings;
  - the same project in 9:16 with the touch on a later line (not the scene's line) gives the 9:16 error;
  - an empty-hand nose tickle between two same-size Gizzy characters gives the W2 warning (Review Focus 2).
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test && npm run lint`. Expected: PASS; `examples.test.ts` stays green.
- [ ] **Step 5: Commit** `feat(core): check rules for touches, high-fives, held hands and hugs`.

### Task 13: AI awareness

**Files:**
- Modify:
  - `core/formats/story/guide.{pt-BR,en}.md:89` and `core/formats/lesson/guide.{pt-BR,en}.md:89-91` (the "Interactions" bullet);
  - `core/src/application/use-cases/script/revisionPrompt.ts:78`;
  - `core/src/application/use-cases/script/scriptPrompt.ts` (wherever the interaction list is named; `grep -n "hold" scriptPrompt.ts`);
  - `core/src/infrastructure/ai/script/answerSchema.ts:35-38` (share the `touch` and pair schemas under `$defs`).
- Test: `core/test/application/script/revisionPrompt.test.ts` and `scriptPrompt.test.ts` (add cases), `core/test/infrastructure/ai/answerSchema.test.ts` (add the case)

Guide text (en; pt-BR the same in Portuguese). Exact copy:

> `touch` (`{ "by", "target", "kind": "tickle" | "poke" | "touch" | "pat", "at"?, "with"? }`), `highFive`, `holdHands` / `release` and `hug` (`{ "between": [a, b] }`) show contact the narration describes. Keep them friendly and kids-safe, at most one per line, and only between characters on stage. Animals can be touched, never touch. To touch with a prop (a flower), hold it on an earlier line or beat. In 9:16, put the interaction on the line that opens the scene, so the pair stands side by side.

- [ ] **Step 1: Write the failing tests.**
  - The revision and generation prompts name `touch`, `highFive`, `holdHands`, `release` and `hug`.
  - `answerReference()` contains `"tickle"` and `"between"`.
  - The guides contain "kids-safe" (en) / "segur" (pt-BR, from "seguras para crianças").
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test && npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(ai): the script AI knows touches, high-fives, held hands and hugs`.

### Task 14: Studio editor ("Neste momento")

**Files:**
- Create:
  - `studio/src/renderer/editor/contactChanges.ts` (slots, defaults, filling, like `INTERACTIONS`);
  - `studio/src/renderer/components/editor/elements/ContactFields.tsx`;
  - `studio/src/renderer/components/editor/elements/ContactPreview.tsx`.
- Modify:
  - `studio/src/renderer/editor/stageChanges.ts:8` (`StageField` += the five fields);
  - `studio/src/renderer/editor/stageCast.ts` (`armedOn`: characters with arms; `touchableOn`: characters and extras);
  - `studio/src/renderer/components/editor/elements/useStageMoment.ts` (the lists);
  - the parent that renders `InteractionFields` (`ElementsSection.tsx`, one line; it is at 141 lines);
  - `studio/src/shared/i18n/script.{pt-BR,en}.json`;
  - `core/src/presentation/cli/composition/editing.ts` (vocabulary += `touchKinds`, `bodyAnchors`).
  - smoke: `studio/smoke/momentSteps.ts` (add a step).
- Test: `studio/test/renderer/editor/contactChanges.test.ts` (or the folder the existing `stageChanges` tests use: `grep -rln "INTERACTIONS" studio/test`)

**Interfaces:**
- Consumes: the `vocabulary` (`touchKinds`, `bodyAnchors`) from `editing.ts`; `ScenePreview` via `gizzycera-core/src/presentation/studio/index.ts`.
- Produces:
  - `CONTACTS: Readonly<Record<'touch' | 'highFive' | 'holdHands' | 'release' | 'hug', readonly ContactSlot[]>>`.
  - `filledContact(kind, current: Json, lists: ContactLists): Json`.
  - `ContactLists = Readonly<Record<'armed' | 'touchable' | 'kinds' | 'anchors' | 'held', readonly string[]>>`.

Layout, inside the existing "Interações" fieldset style:
- `touch` row: who (armed), target (touchable), kind, optional anchor ("automático" when empty) and optional "com" (the props the actor holds).
- Pair rows: two pickers each.
- `ContactPreview`: a `<Thumbnail>` of `ScenePreview` with the line's scene, the contact as an event at frame 0, and `frameToDisplay` at about 1.2 s, so the reach shows. It sits beside the row.

i18n keys:
- `interaction.touch` "toca" / "touches"; `interaction.highFive` "toca aqui" / "high-five"; `interaction.holdHands` "dá a mão" / "holds hands"; `interaction.release` "solta a mão" / "lets go"; `interaction.hug` "abraça" / "hugs".
- `touchKind.tickle` "cosquinha" / "tickle", `touchKind.poke` "cutucada" / "poke", `touchKind.touch` "toque" / "touch", `touchKind.pat` "tapinha" / "pat".
- One `bodyAnchor.*` per anchor, e.g. `bodyAnchor.nose` "nariz" / "nose", `bodyAnchor.head-top` "topo da cabeça" / "top of the head".
- `editor.contactHint`: "Quem não alcança anda até o outro." / "Anyone out of reach walks over first."

- [ ] **Step 1: Write the failing tests.**
  - `filledContact('touch', {}, lists)` picks the first armed actor, the first other touchable and `tickle`.
  - An actor without arms never appears in `armed`.
  - Emptying "who" removes the field (`withStageField(…, undefined)`).
  - Every new i18n key exists in both files (the existing i18n parity test covers this; confirm it runs).
- [ ] **Step 2: Run** `cd studio && npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** The smoke step opens the Fofo copy, sets a tickle Nina→Fofo on a line, and sees `"touch"` in `script.json`.
- [ ] **Step 4: Run** `npm run verify && npm run smoke`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(studio): touches, high-fives, held hands and hugs in "Neste momento"`.

### Task 15: Interaction contact sheet and catalog entries — USER GATE

**Files:**
- Create: `core/test/fixtures/stage/interactions/*.json`, one `ScenePreview` props file per moment:
  - tickle, poke, touch and pat, by Gizzy on Gizzy and by lia on Gizzy;
  - tickle with the flower;
  - pat on a cat (extra);
  - high-five at its peak;
  - holding hands, still and walking;
  - hug, for gizzy+gizzy, gizzy+lia and lia+lia;
  - one 9:16 pair.
- Modify: `core/src/application/ports/Catalog.ts:2` (`CATALOG_KINDS` += `interaction`), the catalog source (`grep -rn "CatalogSource" core/src/infrastructure`; list one entry per interaction kind with names pt-BR/en and a `look` pointing at its fixture), `site/catalog.js` (an "Interações" / "Interactions" filter)
- Test: `core/test/application/BuildCatalog.test.ts` (add: interaction entries in order, with thumbs)

- [ ] **Step 1: Write the failing test** for the catalog entries. **Run** it. Expected: FAIL. **Implement.** **Run.** Expected: PASS.
- [ ] **Step 2: Render the sheet.** For each fixture, run `npx remotion still src/presentation/remotion/index.ts ScenePreview ~/giz/galeria/interacoes/<name>.png --frame=<reached> --props=test/fixtures/stage/interactions/<name>.json`. Add a `~/giz/galeria/interacoes/LEIA-ME.md` (pt-BR) listing each image and what to look for: hand on the target, natural elbows, faces visible, no covering of caption or HUD. Add the section to `~/giz/galeria/LEIA-ME.md`.
- [ ] **Step 3: Render 3 short motion clips** (`npx remotion render … ScenePreview ~/giz/galeria/interacoes/<name>.mp4 --props=…`), about 3 s each: tickle with the flower, holding hands while walking, a hug coming apart. They let the user judge the W5 motion.
- [ ] **Step 4: Run** `npm test && npm run lint`, then `gizzy catalog`. Expected: PASS, and the catalog has interaction thumbs.
- [ ] **Step 5: Commit** `feat: interaction contact sheet fixtures and catalog entries`.
- [ ] **Step 6: STOP — USER GATE.** Give the user `~/giz/galeria/interacoes/` and wait. Fold any angle, anchor or overlay notes into Tasks 5–10 code and re-render before Task 16.

### Task 16: The Fofo example — tickle on lines 10–12 and holding hands at night — USER GATE (10 s clip first)

**Files:**
- Modify: `core/examples/sneeze-kite/{pt-BR,en}/script.json`, `core/test/examples.test.ts` (pin the new fields)
- Later: `site/assets/video/sneeze-kite-<lang>-v7.{mp4,webm}`, `site/index.html`, `site/main.js`

- [ ] **Step 1: Edit both scripts.**
  - Line 10 (narrator): keep `hold: { character: 'nina', prop: 'flower' }` on the line itself, so the pick-up starts the line. Add a `[span]` in `pronunciation` around "fez cosquinha no nariz dele" with a beat carrying `touch: { by: 'nina', target: 'fofo', kind: 'tickle', at: 'nose', with: 'flower' }`. The approach starts at that beat.
  - Line 11 (Fofo, "Ai, ai, ai!"): `expression: "scrunch"`, plus the same `touch` again on the line itself (Nina is already there: no walk), so the tickle goes on while he speaks.
  - Line 12: unchanged (ATCHIIIM, new scene).
  - Line 16 (night scene): `holdHands: { between: ['nina', 'fofo'] }`. Nina is on the left facing right and Fofo on the right facing left, so both near hands are their facing hands, which are empty in that scene.
- [ ] **Step 2: Run** `cd core && node --test test/examples.test.ts` and `node src/presentation/cli/gizzy.ts check examples/sneeze-kite/pt-BR` (and `en`). Expected: no errors and no warnings. Fix the script, not the rules.
- [ ] **Step 3: Make a ~10 s clip of lines 09–12.** Copy the example to the scratchpad and keep lines 09–12, as in the voice plan. Build, then render to `~/giz/galeria/cartoon/sneeze-kite-pt-BR-v7-cosquinha-trecho.mp4`. **STOP — USER GATE**: wait for the user's look.
- [ ] **Step 4 (after the user's OK): full renders.**
  - pt-BR and en go to `~/giz/galeria/cartoon/sneeze-kite-<lang>-v7.mp4`.
  - Site files: `site/assets/video/sneeze-kite-<lang>-v7.{mp4,webm}` (720p; h264 CRF 26 + aac 80k; vp9 CRF 38 + opus 64k).
  - Update the names in `site/index.html` and `site/main.js`, run `sh site/stamp-versions.sh site`, and remove the v5 site files.
- [ ] **Step 5: Commit** `site + example: O Atchim do Fofo v7 — Nina tickles Fofo with the flower; hands held at night`. The controller pushes after the user's OK.
