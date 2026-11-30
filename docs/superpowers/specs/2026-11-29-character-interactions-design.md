# Character interactions — design (direction-and-pace, plan 3)

Status: design, scope approved by the user (2026-11-29: "Todas"). Part of `2026-11-29-direction-and-pace-design.md`; it overrides the living-scenes non-goal "no hugging/fighting choreography" for the interactions listed here (fighting stays out).

## Intent and why
In "O Atchim do Fofo" the narrator says "A Nina fez cosquinha no nariz dele com uma flor", and nothing on screen shows it: Nina stands at the left, Fofo at the right. The user wants characters to **touch each other** so the picture tells what the words say, like the reference channel's characters do. The order puts this before the TV cuts so close-ups can frame these moments.

## Goals
1. **Touch interactions** — one character's hand, empty or holding a prop, reaches a point on another character or an animal (nose, head, cheek, shoulder, hand, belly) and does one of:
   - `tickle`: a small fast wiggle;
   - `poke`: a short jab and back;
   - `touch`: rests there;
   - `pat`: two or three gentle taps, on the head by default.
2. **The target reacts** with a body response chosen per interaction, overridable:
   - tickle: nose twitch, scrunched face, giggle shake within the W5 limits;
   - poke: a small flinch;
   - pat: happy squint.
   For Fofo it leads straight into "Ai, ai, ai!" and the sneeze.
3. **Two-character interactions** — `high-five`, `hug`, `hold-hands`:
   - both bodies coordinate;
   - holding hands persists as state while they walk;
   - a hug ends by itself, or at the next scene.
4. **Approach on its own**: if the two are too far apart, the actor walks to reach distance first, at stage walking speed and within W5. Holding hands makes them walk side by side.
5. **Script, AI and Studio** get them like the existing interactions (hold/give/throw/point): a beat or line field, `check` rules, the AI's interaction list, and the "Elementos da cena" / "Neste momento" editor.

## Non-goals
- Fighting, pushing or any violent contact; carrying or lifting another character; kisses.
- Physics or cloth simulation; hands of creatures without arms acting (animals and armless creatures can be **targets**, not actors).
- Freely drawn new body poses in the Studio.

## Anti-goals (failure even if it works)
- A hand that misses the target (floats next to the nose) or passes through a face, or arms that bend unnaturally (elbow backwards, stretched past the arm's length).
- Motion that breaks W5: wiggles faster than 2 Hz on the target body, shaking a whole character, sudden jumps when a pose starts or ends.
- A hug or touch that covers faces, captions or HUD (W2), or reads as unwanted contact (intent: friendly, kids-safe).

## Constraints
- Rigs that act: the Gizzy rig (characters and creatures with arms) and the lia-style rig. Targets: those plus the animal rigs (quadruped, bird, swimmer, insect) through their anchors.
- Existing architecture: StageState fold, StageFrames per-frame geometry, Postures, HandReach (forward kinematics), the per-frame speed check, W5/W2 rules, registries not switches, ≤150-line files / ≤20-line functions, i18n, all new fields optional.
- Both aspects (16:9 and 9:16), since characters may stand at different depths in 9:16.

## Approaches
- **A. Fixed new poses** (`tickle-pose`, `hug-pose`…) drawn for a set distance. Cheap, but it breaks as soon as the two characters differ in height or stand at another distance. Rejected.
- **B. Everything by inverse kinematics.** Every interaction is a computed arm aiming at a target point. This works for touches, high-five and holding hands. A hug needs arms passing behind the other body, which inverse kinematics alone cannot layer. Incomplete.
- **C. Inverse kinematics plus one paired pose for the hug (chosen).**
  - **Reach**: a two-link inverse-kinematics solver aims an arm at a target anchor on the other character, with the elbow on the natural side, clamped to the arm's length and joint limits.
  - Touches, high-five and holding hands are built on reach plus small motion overlays.
  - The hug is an authored paired pose: both close in, their arms are drawn with the right layering (one in front of the other's body, one behind), and it scales with the characters' sizes.
  - Controller's call, since the user handed over the "how".

## The design
### 1. Anchors
- Every rig exposes named body anchors per frame, in stage coordinates: `nose`, `head-top`, `cheek-left/right`, `shoulder-left/right`, `hand-left/right`, `belly`. They come from the geometry StageFrames already computes: head center and radius, face layout, arm chain.
- Animal rigs expose `nose`, `head-top` and `back` (for petting). Anchors follow the body as it moves (bob, walk), so a hand stays on a moving nose.

### 2. Reach (domain, pure, tested)
- `ReachSolver`: given an arm chain (shoulder, upper and fore lengths, turn) and a target point, it returns the shoulder and elbow angles. The elbow bends down and outward. A target beyond reach is clamped, and the approach step avoids that case.
- **Reach distance**: the distance between the two characters' bodies at which the target anchor is inside about 85% of the actor's arm length. The actor walks there first if needed: a move generated from the stage, ease in/out, W5 speed.
- **Timing**: the arm eases to the target in 0.4 s, holds while the interaction lasts, and eases back in 0.4 s. The hand shape is per interaction: index for poke, open for pat, touch and high-five, and a grip for holding hands or holding a prop.

### 3. Motions and reactions
- **Overlays on the reached pose**, all ≤ 2 Hz, with small amplitude:
  - tickle: ±4° wrist wiggle at 2 Hz for the line or beat;
  - poke: a 6% arm extension, 0.25 s, once;
  - pat: 2–3 vertical taps of 4% of head size, at 1.5 Hz.
- **Target reactions** extend expressions/poses with:
  - `scrunch` (eyes squeezed, nose up), which tickle uses;
  - a short `giggle` body bob, ≤ 2 Hz and ≤ 2% of body height, never a whole-frame shake;
  - a small lean-away `flinch` for poke;
  - `squint-happy` for pat.
  They map to the existing `reaction` mechanism (expression + pose), extended.

### 4. Two-character interactions
- **High-five**: both reach to a meeting point above and between them; contact at the peak with an optional `pop` sound; both return.
- **Hold-hands**: both reach their near hands to a point between them; the state persists (StageState) until `release` or a new scene. While it holds, a walking `moves` on one of them moves both side by side.
- **Hug**: an authored paired pose.
  - They close to hugging distance (bodies overlapping by about 15% of width).
  - The front character's arms are drawn over the other's back. The back character's arms are drawn behind and come around.
  - Heads tilt toward each other and both faces stay visible (W2). It lasts the line or beat, then they ease apart.

### 5. Script data (all optional)
On a line or beat, next to `hold`, `give`, `throw` and `point`:
- `touch: { by, target, at?: anchor, kind: 'tickle' | 'poke' | 'touch' | 'pat', with?: propId }`
- `highFive: { between: [a, b] }`
- `holdHands: { between: [a, b] }` and `release: [a, b]`
- `hug: { between: [a, b] }`
- Target reactions default per kind and can be overridden with the line's `reaction`.

### 6. Check rules
- Unknown characters or anchors, with close matches.
- An actor without arms.
- A target that is not on stage.
- Two-character interactions need both on stage and not already busy (holding a prop with that hand, or already hugging).
- The approach walk must stay within W5 speed.
- W2: the hug must not cover a face, caption or HUD.

### 7. AI and Studio
- The AI's interaction list adds these, with guidance: friendly, kids-safe, at most one per line, used when the narration describes contact.
- The Script editor's "Neste momento" gains them: pick the actor and the target, the kind, and see a preview.
- The catalog's interaction sheet shows each one.

### 8. Example
"O Atchim do Fofo", lines 10–12:
1. Nina walks to Fofo with the flower (the `with` prop) and tickles his nose.
2. He scrunches and wiggles: "Ai, ai, ai!"
3. ATCHIIIM.

At the end, Nina and Fofo hold hands in the night scene.

## Left to the builder
- The exact anchor positions per rig, the inverse-kinematics elbow preference and the joint limits.
- The hug pose angles per rig pairing (Gizzy with Gizzy, Gizzy with lia-style).
- The overlay curves, within the stated limits.
- The file layout.
- The UI layout inside the existing editor style.

## Settled after the builder check (controller's calls, user may override)
- **9:16 depth.** No depth animation. When a scene contains an interaction between two characters, the 9:16 placement puts that pair **side by side on the same row**, scaled to fit, from the scene start, so reach is measured on bodies of the same scale. A touch between characters that are not in that scene's interaction set (no such pair at layout time) is a `check` error in 9:16, with the hint "declare it in the scene's line". 16:9 is unchanged.
- **Timing.**
  - The approach walk starts at the start of the line or beat that sets the interaction; the reach begins on arrival, and the touch lasts to the line's end.
  - If less than **0.8 s** of touch is left, `check` warns and suggests starting it on an earlier line or beat.
  - The actor **stays** where it arrived (persisted like any move). Nothing walks back by itself.
  - A hug lasts to the end of its line, then the two ease apart in 0.4 s. A high-five is one-shot (about 0.8 s).
  - Holding hands persists until `release`, a new scene or a conflicting action (see Conflicts).
- **Reactions.**
  - The touched character's reaction is a property of the interaction (`touch.reaction`, defaulting per kind). It applies to that character only, while the touch lasts. The line-wide `reaction` keeps meaning "every listener" and does not override it.
  - The reaction does not spill into the next line. The example script authors line 11 itself ("Ai, ai, ai!" with `scrunch`).
  - For the actor, only the reaching arm (or both arms for a hug) overrides its pose. The rest of the pose stays.
- **Touching with a prop.**
  - `with` requires the prop to be already held in the actor's reaching hand (`check` error otherwise). In the example, the flower is picked up on an earlier beat.
  - The end effector is the prop's new `tip` anchor when it has one. It is added to the flower and to the touch-friendly props (feather, stick, brush, wand, spoon). Otherwise the hand is the end effector.
- **Holding-hands conflicts.**
  - A pose that uses the held arm keeps the holding arm (arm override), with a `check` warning.
  - A `hold`, `give` or `throw` with the held hand is a `check` error.
  - A hug with someone else auto-releases the hold, with a `check` warning.
  - A `moves` on either partner moves both side by side.
- **Animals and armless creatures.**
  - Animals can be **targets** only: anchors `nose`, `head-top` and `back`.
  - Animals react with a body response only, not facial expressions: a small bob for tickle and pat, a lean away for poke.
  - Two-character interactions (high-five, hold-hands, hug) require arms on both sides, among the Gizzy (armed) and lia-style rigs in every pairing: Gizzy–Gizzy, Gizzy–lia, lia–lia. An armless character in one is a `check` error.
