# Living scenes — design

Status: design, approved approach (user, 2026-11-28). Supersedes the backlog note `2026-11-28-living-scenes-backlog.md` (kept for history).

## Intent and why
Gizzycera videos are static today: a background, characters, captions and a few effects. What the story talks about never appears — "O Atchim do Fofo" is about kites and no kite is ever drawn. The user wants scenes that feel alive: the objects, animals and creatures of the story on screen, characters interacting with them, things moving through the scene, and places that react (wind, lights). The library must be **large and good** ("quero uma boa biblioteca de escolhas"), and visitors of gizzycera.com must be able to browse all of it in a public catalog.

Who it serves: people making Instagram/YouTube stories, kids' cartoons and lessons in the Studio app (pt-BR and en), and CLI users.

## Decisions taken with the user
- **Who decides what appears (option c):** the AI suggests elements when it writes or revises a script (wizard + "Gerar com IA" in the Script tab), and the person adjusts them in the Script editor, per line, from a gallery with previews. Both paths edit the same script data.
- **How items are made (option c):** a large in-house **vector library** is the base (consistent chalk style, free, offline, articulated, colour parameters). When something is missing, the person can **generate an item with their AI image key**; it becomes a static object (moves along paths, can be held, but has no articulated parts), always with the cost shown and a confirmation first.
- **Animals can talk:** an animal can be a full cast member (voice, mouth shapes/visemes, poses, expressions) or a silent extra.
- **Build approach (B):** objects are **SVG asset files with named parts and anchors**, animated by one generic engine; **animals and new creatures reuse the character rig architecture** with new body plans. Rejected: (A) every item as a hand-written React component (does not scale to 100+ items; catalog needs bespoke code); (C) AI-generated then vectorised library (inconsistent style, no articulation, IP risk).
- **Phased delivery**, each phase shipped working (see Phases).

## Goals
1. A props/objects layer in scenario scenes: place, enter/exit, follow a path, be held/given/thrown/pointed at, react.
2. Animals and new creatures as rigs: talking cast members or extras, with idle/walk/fly/react motions.
3. Scene reactions and ambient life: wind (trees, kites, leaves, hair/clothes where cheap), lights on/off, doors open, objects shake on a sneeze/impact — all inside the motion/flash safety rules (W5).
4. Script editor: a gallery picker with live previews per line; AI suggestions via the existing GenerateScript/ReviseScript (the format guides and schema list the library so the AI only uses real ids).
5. A big library: phase 2 targets ~80 objects, ~20 animals, ~8 new creatures, ambient life for all 20 backgrounds.
6. Public catalog on the site, generated from the library (never maintained by hand).
7. "Gerar objeto com IA" for anything the library lacks.

## Non-goals
- Physics simulation (collisions, rigid bodies). Motion is authored paths + easing + simple wind response.
- 3D, photographic or AI-styled art in the core library.
- Character-to-character physical interaction beyond hand-offs (no hugging/fighting choreography in this project).
- Editing the drawings inside the Studio (no vector editor); people pick, colour and place.

## Anti-goals (would be failure even if it works)
- Items that look off-style next to the characters, or that copy recognisable characters/brands/designs (user is IP-sensitive; everything original).
- Motion that breaks the W5 safety limits (shakes, speed, flashes), or clutter that covers faces/captions (W2 clearance rules apply to props too).
- An AI that invents ids not in the library, or scripts that silently drop elements.
- A catalog that drifts from what the engine can actually draw.

## Constraints
- Existing architecture rules (constraints.md): English code, layered (domain → application → infrastructure/presentation, depcruise), domain rules with tests, registries not switches, ≤150-line files / ≤20-line functions, i18n pt-BR/en, no hard-coded UI text.
- Remotion 4.0.545 rendering; the Studio's live `<Player>` previews must draw the same components.
- Offline after setup; no runtime downloads for the vector library (it ships in core).
- Safety: W5 limits (speed caps, flash guard, `motion: gentle`) and W2 clearance (heads, captions, HUD, big text) extend to props/animals; `check` warns/errors like today.
- Originality: all art drawn in-house in the existing chalk/giz style.
- Backward compatible project files: every new field optional.

## The design

### 1. Asset format for objects (`core/library/props/<group>/<id>.svg` + `<id>.json`)
- The SVG is drawn in the chalk style (same stroke widths/filters as the rig, seeded wobble), on a declared viewBox with the item's ground/pivot.
- **Named parts** via `id`/`data-part` groups (e.g. kite: `body`, `tail`, `string`; door: `leaf` with a hinge pivot; TV: `screen`). Parts carry **pivots** for rotation.
- **Colour slots**: fills/strokes reference named slots (`--c-main`, `--c-accent`…) with defaults; a script can override them (validated like background palette keys).
- **Anchors**: named points (`grip` where a hand holds it, `string-end`, `top`) used by interactions and paths.
- The JSON sidecar: id, names pt-BR/en, group, tags (for search and AI), default size relative to a character's height, which **motions** the item supports (e.g. `sway`, `spin`, `flutter`, `open`, `blink-screen`), anchors, colour slots, and an optional `ambient` motion.
- One generic renderer (`PropView`) inlines the SVG, applies colours and animates parts by motion presets; a registry builds the catalog from these files at build time (typed, validated by a test that loads every item).

### 2. Animals and creatures (rigs)
- New **body plans** in the rig system: `quadruped` (cat, dog, cow, horse, lion, elephant, pig…), `bird` (bird, owl, chicken, duck), `small` (bunny, frog, turtle), `swimmer` (fish), `flyer-insect` (butterfly, bee, firefly), `biped-creature` (dragon whelp, yeti, gnome, fairy, mermaid, unicorn, talking mushroom, living cloud) — exact grouping is the builder's call.
- Each plan reuses the character pipeline: head with eyes/brows/mouth visemes (so animals talk with lip-sync), expressions, a few poses, and motion cycles (idle, walk/hop, fly/flutter, swim) driven by time like the existing blink/bob.
- Animals are cast members (`cast/<id>.json` with `rig`, parameters, optional voice) — the Cast editor already handles rigs generically; new rigs appear there with their option grids.

### 3. Script data (all optional, validated, domain-tested)
On a scenario scene and on beats:
- `props: [{ prop, id?, position | at (anchor of a character/prop), scale?, colors?, motion? , layer? (behind|front of characters) }]`
- `moves` (on a line or beat): `{ who: propId|characterId|animalId, path: enter-left|exit-right|arc|fly-across|fall|bounce|custom points, duration?, easing? }` — speeds capped by W5.
- Interactions (beat-level): `hold { character, prop }`, `give { from, to, prop }`, `throw { character, prop, to? }`, `point { character, at }`, `pickUp`, `drop`, `lookAt`.
- Reactions: `wind { strength, from }`, `lights { on|off|dim }`, `open { prop }`, `shake { strength ≤ W5 cap }`.
- Ambient life per background: on by default (subtle), `ambient: false` to turn off.
- `check` rules: unknown ids (readable message listing close matches), a held prop needs a character with hands, a path inside the frame, props not covering faces/captions/HUD/big text (warnings), W5 limits (errors as today).

### 4. Studio
- Script editor: per line (in the expanded card) an **"Elementos da cena"** section: add from a gallery (search, groups, previews from the same components), place by named position or drag on a small scene preview, choose motion/path/interaction from presets, colours. Collapsed rows show element chips.
- AI: the format guides and the JSON schema handed to GenerateScript/ReviseScript list the library (ids, tags, supported motions/interactions) so suggestions are valid; "Cenas e gestos" (stage) can now add elements too; the merge rules from W3 keep the person's fields.
- "Gerar com IA" for a missing item: prompt → image provider (existing P3 path, cost + confirmation, cancel aborts) → background removal if the provider supports transparency, else a clean cut-out prompt → stored as `props/<id>.png` in the project with a sidecar; usable like a static prop (position, path, hold via a default grip).

### 5. Catalog
- A `gizzy catalog <out>` build step renders thumbnails (and short animated loops where it helps) of every prop, animal, creature, character preset, background (with palettes), scene preset and effect from the registries, plus a JSON index (id, names, group, tags).
- The site gets `catalog/` (static, generated in CI or locally, committed or built in the site Docker image — builder's call), with search and filters by type/group/era, lazy webp thumbnails, ids to copy.

### 6. Examples and quality
- Phase 1 remakes "O Atchim do Fofo" with kites flying after the sneeze, wind in the trees, and a cat/bird extra.
- Every item gets a sheet (like CharacterSheet) for visual review; stills review per phase; IP/originality review of the art.

### 7. Settled after the builder check (controller's calls, user may override)
- **Who draws:** the implementer agents draw every item in-house, as clean SVG path data with part/anchor/colour-slot ids. The chalk wobble is NOT baked in: like today's `ChalkLine`, it is applied at render time from the path data with a per-instance seed, so items recolour and vary. The **user approves the art** at the end of each batch from contact sheets in `~/giz/galeria/biblioteca/` (same flow as the logo); an originality review (no resemblance to known characters/brands) is part of each batch's review.
- **Motion limits for things inside the frame** (domain constants next to W5's, tested; `check` errors above, warnings near):
  - travel speed of a prop/animal ≤ 0.6 frame-widths per second at the fastest point (throws may peak at 1.0 for at most 0.4 s, eased), always eased in/out;
  - prop/animal shake: same frequency (≤ 2 Hz) and duration (≤ 0.5 s) as the camera's safe shake, amplitude ≤ 4% of the item's own size, never more than one per line;
  - wind sway ≤ 1 Hz, gentle angle (≤ 12°), ramping in/out; lights on/off change luminance within the W5 flash guard (one change, no blinking above 3/s);
  - `motion: "gentle"`: no prop/animal shakes, speeds halved, wind sway halved, ambient life reduced to slow drift (clouds, leaves) — no flapping crowds.
- **Animal extras:** a scene can place a library animal directly as an **extra** (`extras: [{ animal, position, motion?, colors? }]`, no cast file, no voice, no lip-sync), the way it places a prop; an animal that speaks is a **cast member** (`cast/<id>.json` with its rig), placed through `scene.characters`. The Script gallery adds props and extras; promoting an extra to a talking cast member is a one-click action that creates the cast file. The AI writes props and extras in the script; it never creates cast files on its own (cast changes stay in the Cast stage / wizard).
- **State over time:** elements and interactions are **state that persists** across inherited lines until changed: a held prop stays held, an exited prop is gone, lights stay off, a door stays open — until another beat/line changes it or a line **opens a new scene**, which resets to that scene's own state. Beats add/remove/change individual elements by id (not whole-list replacement); `moves` are one-shot events whose end position becomes the new state.
- **Body plans and creatures:** phase 1 delivers the 6 named animals, so it builds 4 body plans (four-legged, bird, swimmer, flying insect). New creatures are distinct from the existing `gizzy` species (alien, robot, slime monster, etc. stay as they are): **dragon whelp, fairy, yeti, mermaid, gnome, unicorn, talking mushroom, living cloud** (original designs).

## Phases
1. **Engine + first set:** asset format and PropView, props layer, paths/moves, interactions (hold/give/throw/point), wind/lights/open reactions, safety + clearance checks, Script editor gallery + AI awareness, 4 body plans with 6 animals (cat, dog, bird, fish, bunny, butterfly), ~25 objects, the Fofo remake.
2. **Full library:** ~80 objects across the groups agreed (home, school/office, toys/leisure incl. kite/ball/balloon, food, nature, transport, eras), ~20 animals, ~8 new creatures (dragon whelp, fairy, yeti, mermaid, gnome, unicorn, talking mushroom, living cloud), ambient life for the 20 backgrounds.
3. **Catalog + AI items:** `gizzy catalog`, the site catalog, "Gerar com IA" for missing items.

## Left to the builder
Exact body-plan grouping and rig internals; part/anchor naming conventions; motion preset list and easing curves (within W5 caps); file layout inside `core/library`; how the catalog is built and deployed; the precise item lists within each group (keeping the counts and variety); UI layout details of the gallery within the existing Studio style.
