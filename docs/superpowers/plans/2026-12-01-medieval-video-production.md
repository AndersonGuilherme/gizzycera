# "A cópia de 1250" Production Plan (long Gizzycera episode, Bologna 1250)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Tasks owned by **Codex** are run with `codex exec` (workspace-write) from a brief, and a Claude agent reviews and commits them.

**Goal:** The literary script `roteiro-v2-pt-BR.md` (v2.1 when it lands) becomes a rendered episode of about 30–36 min for a general audience, in pt-BR:
- a full 16:9 video (hook, title card, 24 parts, closing);
- 24 vertical cuts in 9:16, one per part;
- all of it voiced locally with Qwen.

The plan covers the cast across ages, the new settings, props, inserts and cards, our own sounds, and a few small engine additions. It also covers the generated `script.json`/`episode.json`/series file, a pt-BR animatic for review, and the final local render. Gemini voices are prepared but generated only after the user approves.

**Architecture:**
- **One project:** `core/examples/copy-1250/pt-BR/` with `series.pt-BR.json` one level up, like `core/examples/sneeze-kite`. Everything in the project folder is **generated** by a Python generator in `.superpowers/copy-1250-generator/`, the same approach as `.superpowers/fofo-generator/` (`v32.py` data + `gen4.py` staging + `check2.ts`/`measure.py`/`stills.py`).
  - The generator **parses the markdown script**: lines, directions, `[pron.: …]`, `[silêncio N s]`, `[efeito: …]`, `[cartão: …]`, scene notes and inserts. It does not retype it, so v2.1 and later edits regenerate.
  - Staging lives in one module per chapter, so three Claude agents can stage in parallel without sharing a file.
- **Ages are separate cast files**, not an engine feature: `helena-1250`, `helena`, `helena-62`, `colino-11`, `colino-17`, `colino-21`, `colino-41`, `perina`, `perina-75`, `ivo`, `ivo-68`. Each has the same `name`, the same base voice and its own look, pitch and scene scale. The generator picks the cast id from the speaker and the part (an age table), so no line ever names an age.
- **Inserts:** today a close-up is either `shot: insert` on a prop already on stage (zoom ≤ 4×), or a new scene. A new scene breaks the scene run: the stage state has to be declared again and the shot planner starts over. The script has more than 60 inserts, and many need readable text. So the engine gains one **full-frame insert overlay** (`insert` on a line or beat) that keeps the scene run. It draws library drawings (Task 6) and documents with real text in our font (Task 7). Art never carries readable text.
- **Fallbacks keep the animatic unblocked:** the generator holds a table `FALLBACKS` (missing prop → stand-in, missing background → existing one, missing outfit → existing one, insert → `highlight` card). The animatic renders with whatever has landed. The final render (Task 29) asserts the table is empty.
- **Two teams, no shared files:** Codex draws self-contained art (backgrounds, props, insert drawings) into **new files only**. The Claude reviewer adds the one-line registrations, regenerates the generated files and commits. Claude agents own the engine, rigs and outfits, sounds, generator/JSON, voices, renders and reviews. See "Shared and generated files".

**Tech Stack:** TypeScript (Node 22 type stripping), node:test, zod 4, Remotion 4.0.545, React 18, ESLint calisthenics, dependency-cruiser; Python 3 for the generator; Qwen3-TTS 1.7B local (`voice.provider: qwen`, `model: 1.7b`).

**Inputs:**
- `.superpowers/idade-media/roteiro-v2-pt-BR.md` (476 voiced lines, 64 silences, ~30:12 at 2.2 words/s, ~35:58 at 1.8);
- `.superpowers/idade-media/bible-notes.md` (cast, ages, places, objects that return, fact map);
- `.superpowers/idade-media/codex-revisao-roteiro-v2.md` §3–4 (production list, P18 length risk, P24 coded flask, Colino's teen voice);
- `.superpowers/idade-media/codex-proposta.md` §2 (inventory and music picks).

The house rules come from `docs/superpowers/plans/2026-11-30-series-kit.md` (episode, cuts, gauges, screens) and `2026-11-30-library-phase-2.md` (asset format, art and originality, catalog sync).

## Global Constraints

- Work directly on `main` in `the repository root` (no worktree). Commit with `git add <paths> && git commit -m "<subject>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <paths>`. Never a bare `git commit` or `git add -A`. Do not push: the controller pushes after the user's OK.
- **Codex never commits.** Each Codex task:
  1. starts from a brief in pt-BR, `.superpowers/idade-media/codex-tarefa-<batch>.md`, written by the Claude controller in the style of `codex-tarefa-cenarios.md`;
  2. ends with a report, `.superpowers/idade-media/codex-relatorio-<batch>.md`;
  3. is then reviewed, finished and committed by a Claude agent (the "review" steps below).

  Codex's sandbox cannot run Chromium (`SIGTRAP`, see `codex-relatorio-cenarios.md`). Codex previews with librsvg; the reviewer renders the Remotion stills, the contact sheets and the site catalog.
- **One Codex batch at a time** (the Codex lane is sequential). Claude tasks run in parallel with it and with each other only where the file table below allows.
- Engine code follows the core rules:
  - English identifiers;
  - files ≤150 lines, functions ≤20 lines, max-depth 1, no `else`, ≤3 parameters, complexity ≤6;
  - layered and checked by depcruise; registries, not switches;
  - `cd core && npm run verify` clean.

  Files near the cap get a sibling file: `catalogNames.ts` (143 lines), `Line.ts` (132), `scriptSchema.ts` (91 lines, but every new shape goes to its own schema file).
- **Every new field is optional and byte-identical when absent:** line/beat `insert`, the `tag` gauge, the phone `status`/`photo`/`sheet`, crowd `look`, rig `elder`, and the new hair, headwear and outfits.
  - Existing projects build deep-equal `VideoProps`.
  - The `ScenarioView` markup baseline (`core/test/fixtures/render/calm-scenario.html`) stays green.
  - The six examples in `core/test/examples.test.ts` keep 0 errors and 0 warnings.
- **Episode rules (series kit):**
  - 24 parts, each 60–90 s; `check` warns above 90 s;
  - every part starts on a scene-opening line;
  - blocks `hook`, `title` and `closing`.

  Check both aspects, as the Fofo did with `check2.ts`, because the 9:16 cuts stage pairs side by side.
- **Staging limits (engine today):**
  - at most **2 bodies per scene**; a third character is always a cut to a new pair (the script already writes it that way);
  - no `zoom`, `pan` or `follow` under automatic cuts;
  - moves ≤0.6 frame width/s, no flashes (`gizzy qa flashes`);
  - crowds are background extras and do not count as bodies.
- **Voices:** local Qwen only, in every task but Task 30. **No Gemini generation anywhere in this plan**, not even a test line, until the user approves the animatic and the Gemini cost. Then Task 30 runs once.
- **Sounds:** our own synthesis only (manifest `"licence": "own"`). No third-party audio. Music only from the CC0 pack in `core/library/music/manifest.json`.
- **Art rules** (every Codex brief and every review quotes these):
  - **Our own chalk style.** Clean SVG paths or design outlines, the warm muted palette, colour slots and part/anchor ids. The chalk wobble is applied at render time and never baked in.
  - **No copied imagery.** Nothing traced from photos, paintings, films, games, maps or historic plates. Bologna is evoked, not reproduced: invented towers with one clearly the tallest, an invented brick palace, invented porticoes. "Not like" hints are listed per item below.
  - **No readable text in art.** No letters, numbers, logos, brands or flags with national patterns. All readable words come from the engine: cards (`highlight`), screens, gauges and the document inserts of Task 7. Signs, labels, pages and screens in drawings are blank or carry abstract strokes.
  - **Names in pt-BR and en.** Ids in English (`balance-scale`); every library item has `names` and `tags` in pt-BR and en.
  - **Respectful religious places and people.** The convent hall and the votive candle are plain and sober. Frei Tebaldo is serene, never a caricature. No gore: the P5 wound is a bandaged shin with a thin line.
  - **W2:**
    - no drawing, prop, screen, gauge, card or insert label covers a face, the caption band or the HUD, or leaves the safe area, in either aspect;
    - stage centres stay clear for two standing characters;
    - a full-frame insert hides the stage on purpose and is exempt from the face rule only (Task 6).
  - **W5:**
    - entrances are cut, scale or slide only; no flash, no brightness jump;
    - no flicker on the flame, the phone screen or the sun window;
    - motion limits from `core/src/domain/safety/ElementMotion.ts`, cycles ≤1 Hz for crowds and ≤2 Hz for anything else;
    - every final video passes `gizzy qa flashes`.
- **Gallery:** contact sheets and stills go to `~/giz/galeria/copia-1250/` (outside the repository, never committed). Each review adds its paths under "## copia-1250/" in `~/giz/galeria/LEIA-ME.md`.
- No personal data and no outside brand in anything committed. Text people see in core stays pt-BR (check messages, CLI).

### Shared and generated files (who may touch them)

| File(s) | Only touched by |
|---|---|
| `core/src/domain/scenario/BackgroundSource.ts`, `.../backgrounds/backgroundRegistry.ts`, `.../palettes/pastPalettes.ts` and `presentPalettes.ts`, catalog background names (sibling of `catalogNames.ts`), `BackgroundSource.test.ts`, `presets/scenes.test.ts` | the Claude review step of a background batch (Tasks 12, 21, 22) |
| `core/src/presentation/props/library/propLibrary.generated.ts`, `core/test/presentation/props/propLibrary.test.ts` (sheet counts, light-prop list) | the open prop/insert batch (Tasks 13, 14, 23–27). Codex may run `npm run library` to validate; the reviewer re-runs it before committing |
| `site/catalog/**` (generated) | the review step of each Codex batch, and Task 11. Task 11 regenerates only while no Codex batch is open, or in a throwaway checkout of `HEAD` plus its own diff. |
| `core/src/domain/stage/ElementFacts.ts` (`PROP_GROUPS`), the catalog group names | Task 6 |
| `core/src/infrastructure/schema/scriptSchema.ts`, `core/src/domain/script/Line.ts`, `core/src/domain/timeline/VideoProps.ts`, `core/src/presentation/remotion/Video.tsx` / `Overlay.tsx` | Task 6, then Task 7 (in that order) |
| `core/src/domain/series/Series.ts`, `seriesSchema.ts`, `GaugesView.tsx`, `core/src/domain/series/gauge*.ts` | Task 8 |
| `core/src/domain/script/StoryScreens.ts`, `screenSchema.ts`, `core/src/presentation/scenes/scenario/screens/**`, `core/src/domain/scenario/phoneItems.ts` | Task 9 |
| `core/src/domain/crowd/**`, `core/src/presentation/scenes/scenario/crowd/**`, `crowdSchema.ts` | Task 10 |
| `core/src/domain/character/**` (hair, headwear, wardrobe), `core/src/presentation/rigs/gizzy/**` | Task 3, then Task 4, then Task 5 |
| `core/src/domain/sound/SoundEffectIds.ts`, `SynthesizedSounds.ts`, `core/library/sounds/manifest.json`, `core/public/sounds/*.wav` | Task 11 |
| `.superpowers/copy-1250-generator/{roteiro,gen,fallbacks}.py` | Task 1, then Tasks 20, 28 |
| `.superpowers/copy-1250-generator/cast.py` | Task 1 creates it, Task 2 sets the voices, Task 5 sets the final looks |
| `.superpowers/copy-1250-generator/staging_ch{1..7}.py` | Task 15 (ch1–3 + hook/title), Task 16 (ch4–5), Task 17 (ch6–7 + closing), then Task 28 |
| `core/examples/copy-1250/**` | written only by running the generator (one run at a time); voices by Tasks 18, 20, 29 |
| `core/test/examples.test.ts` | Task 29 |

`.superpowers/` is git-ignored: the generator is not committed, as with the Fofo. Its outputs in `core/examples/copy-1250/` are committed.

## Review Focus

1. **Continuity across ages.** Colino at 11, 17, 21 and 41, and Helena at 32, 33–44 and 62, must read as one person each: same face shape, eye and skin colour, same voice base. The pitch steps down with age, and the scene scale too (0.75 → 0.95 → 1).
   - Helena's hoodie stays visible under the tunic from P2 to the end, because the closing puts the parchment in its pocket.
   - Expected: one contact sheet per character with all ages side by side (Task 5) and an audition per age (Task 2).
2. **An insert in the middle of a scene run.** A line with `insert` keeps the stage state: held props, moved props, gauges. The next line resumes the planned shot without a new establishing wide. In 9:16 the insert fits the safe area above the caption band. Expected: Task 6 tests and a P9 still pair (before/after the crack).
3. **Readable text only from the engine.** The originality review of every art batch opens the SVGs, searches for `<text>` and looks at the sheets for letters and numbers. Every document insert (Task 7) fits both aspects with no overflow warning.
4. **Part length.** At the slow end of Qwen, 11 parts pass 90 s (Codex v2 review). Expected:
   - the animatic report lists real seconds per part;
   - Task 20 trims the script until every part is ≤90 s, cards included;
   - the full video stays ≥30 min.
5. **Shared-file discipline.** A Claude task and a Codex batch never edit the same file, and generated files are regenerated, never hand-merged. Expected: each review's `git status` shows only its batch's paths plus the registrations it owns.
6. **The hypothesis label.** "HIPÓTESE" stays on screen through all of chapter 7, in the full video and in the 9:16 cuts of parts 22–24, and never covers a face or the caption (Task 8).

---

## 1. Characters

All roles use the `gizzy` rig (`core/src/presentation/rigs/gizzy/parameters.ts`). Existing parameters cover:
- `skin`, `headShape`, `eyeColor`, `hair`/`hairColor`, `facialHair`, `headwear`/`headwearColor`, `outfit`/`outfitColor`/`accessoryColor`, `glasses`, `eyeScale`;
- outfits that already exist: `commoner`, `hoodie`, `lab-coat`, `knight`, `suit`;
- the headwear `scarf`, which is already a head-wrap tied at the side.

**New pieces** (Claude, Tasks 3–5):

| Piece | Kind | Who | Notes ("not like") |
|---|---|---|---|
| `tunic-over-hoodie` | outfit (past) | Helena 33–62 | A borrowed undyed tunic to mid-calf over the grey hoodie. The hood is folded behind the neck, the grey cuffs show (`secondary`), and the kangaroo pocket shows through a side slit. Jeans and sneakers (`legs`, `shoes`). |
| `mantle-dress` | outfit (past) | Perina | Ankle-length dress, linen apron (`accent`), dark mantle over the shoulders (`secondary`). |
| `leather-apron` | outfit (past) | Agnese | Work tunic with rolled sleeves (sleeve `short`), heavy leather bib apron with straps and a tool loop. Not a modern welder's apron. |
| `scholar-robe` | outfit (past) | Martino | Dark ankle-length robe, wide sleeves, hood lying on the shoulders. Not a modern graduation gown, no square cap. |
| `dominican-habit` | outfit (past) | Tebaldo | White tunic and scapular, black open cloak, leather belt. Plain, no insignia. |
| `short-tunic` | outfit (past) | Colino 11 and 17 | Knee tunic with a belt over hose. |
| `office-badge` | outfit (present) | Ottavio | Shirt with rolled sleeves and trousers. A lanyard holds a **blank** badge card: no text, no logo. |
| `veil` | headwear | Perina | White veil over the hair and the neck, falling behind the shoulders. |
| `tonsure` | hair | Tebaldo | A ring of hair around a bare crown. |
| `elder` | boolean parameter | Perina 75, Helena 62 | A slight forward lean and lower shoulders, plus two eye-corner lines. Default `false`, byte-identical. |

Helena 32 wears the existing `hoodie` (grey). Ivo wears `commoner` in a vivid colour, Colino 21/41 `commoner` in a workshop brown, and Raffaella `lab-coat`.

**Ageing**, shown on screen:
- **grey hair:** `hairColor` stepped toward grey;
- **beard:** `facialHair` `beard` (Ivo, Martino, Colino 41), whitening with `hairColor`;
- **posture:** `elder`;
- **a cane:** the library prop `cane`, held through the hold mechanism;
- **child scale:** the scene `scale` of each character (Colino 11 at 0.75, 13 at 0.85, 17 at 0.95).

Voices: local Qwen ids from `QWEN_VOICES`, restricted to the clearest pt-BR voices in `CLEAREST_QWEN` (`vivian`, `aiden`, `ono_anna`, `ryan`, `sohee`, `uncle_fu`). `pitch` (−6…6 semitones) is applied after synthesis for every provider (`GenerateVoices.ts:125`). The `style` strings come from `bible-notes.md` "Elenco", shortened where needed.

The **Gemini** column is a proposal for after approval, picked from the 30 prebuilt voices in `core/src/infrastructure/voice/external/geminiVoices.ts`. The character tags are from the Voice options of https://ai.google.dev/gemini-api/docs/speech-generation, as checked in that file on 2026-11-30. Nothing is generated with it here.

| Cast id | Role, age | Parts | Look (parameters) | Qwen voice | Gemini (proposal) |
|---|---|---|---|---|---|
| `narrator` | Narrador (voice only) | abertura, P2, P4, P8, P10, P11, P13, P15, P18, P19, P22 | — | `uncle_fu`, pitch +1, "calma, sem dramatizar" | Charon (informative) |
| `helena-1250` | Helena, 32 | hook (last line), P1, P2 to the card | `skin: deep`, `headShape: oval`, `hair: bun`, `hairColor: #1a120e`, `eyeColor: #5a3a22`, `outfit: hoodie`, `outfitColor: #8d9196`; prop `plastic-bottle`, optional `backpack` | `vivian`, pitch 0, bible style (direct, fast, dry humour) | Pulcherrima (forward) |
| `helena` | Helena, 33–44 | P2 after the card – P18 | as above, `outfit: tunic-over-hoodie`, `headwear: scarf`, `headwearColor: #5d7a8c` | `vivian`, pitch 0 | Pulcherrima |
| `helena-62` | Helena, 62 | hook, P19–P21, closing | as above, `hairColor: #c9c4bb`, no headwear, `elder: true` | `vivian`, pitch −1, "+ mais assentada" | Pulcherrima |
| `perina` | Perina, 45–56 | P1–P6, P18 | `skin: medium`, `headShape: soft-square`, `hair: bun` (under the veil), `outfit: mantle-dress`, `headwear: veil` | `sohee`, pitch 0, bible style (mature, dry, practical) | Gacrux (mature) |
| `perina-75` | Perina, 75 | P19 | as above, `elder: true`, darker muted mantle; holds `cane` | `sohee`, pitch −1, `paceScale` 0.9 | Gacrux |
| `ivo` | Ivo, 38–48 | P2, P4, P7–P9, P13–P16 | `skin: tan`, `headShape: round`, `hair: short`, `hairColor: #3a2418`, `facialHair: beard`, `outfit: commoner`, `outfitColor: #b5452f`, `accessoryColor: #d9b34a`; prop `coin-purse` | `ryan`, pitch 0, bible style (loud, fast, laughing merchant) | Sadachbia (lively) |
| `ivo-68` | Ivo, 68 | P20 | as above, `hairColor: #e8e4dc` (hair and beard white) | `ryan`, pitch −1 | Sadachbia |
| `martino` | Martino, 46–51 | P5, P7–P10, P12 | `skin: light`, `headShape: oval`, `hair: short`, `hairColor: #6a6460`, `facialHair: beard`, `outfit: scholar-robe`, `outfitColor: #2f3347`; prop `physician-satchel` | `uncle_fu`, pitch −1, bible style (grave, courteous, dry irony) | Sadaltager (knowledgeable) |
| `agnese` | Agnese, 34–39 | P11–P15 | `skin: fair`, `headShape: soft-square`, `hair: bun`, `outfit: leather-apron`, `headwear: scarf`, `headwearColor: #b08452` | `ono_anna`, pitch 0, bible style (short, dry, measures before speaking) | Kore (firm) |
| `colino-11` | Colino, 11 (13 in P10) | P3, P4, P10 | `skin: brown`, `headShape: round`, `hair: curly`, `hairColor: #3a2418`, `eyeScale: 1.15`, `outfit: short-tunic`, `outfitColor: #7a8a5a`; scale 0.75 (P10: 0.85); prop `travel-bundle` | `aiden`, pitch +4, "voz de menino esperto e rápido" | Puck (upbeat), pitch +3 |
| `colino-17` | Colino, 16–17 | P12 (no lines), P14 | as above, `eyeScale: 1.05`, `outfitColor: #8a6f4e`; scale 0.95 | `aiden`, pitch +2, "adolescente" (Codex v2 review §3) | Puck, pitch +1 |
| `colino-21` | Colino, 21–23 | P16–P18 | `outfit: commoner`, `outfitColor: #6b5a44`, `eyeScale: 1`; scale 1 | `aiden`, pitch 0, "homem jovem, decidido, um pouco teimoso" | Puck |
| `colino-41` | Colino, 41 | hook, P19–P21, closing | as `colino-21`, `facialHair: beard`, `hairColor: #4a3a2c` | `aiden`, pitch −1 | Puck, pitch −1 |
| `tebaldo` | Frei Tebaldo, ~50 | P9 | `skin: fair`, `headShape: oval`, `hair: tonsure`, `hairColor: #6a5a4a`, `outfit: dominican-habit` | `aiden`, pitch −3, `paceScale` 0.9, bible style (serene, polite, firm); Colino is not in P9 | Schedar (even) |
| `raffaella` | Raffaella, ~30 (other 2026) | P22–P24 | `skin: medium`, `headShape: bean`, `hair: short`, `hairColor: #2a1a12`, `outfit: lab-coat` | `ono_anna`, pitch −1, bible style (low, dry, sure) | Erinome (clear) |
| `ottavio` | Ottavio, ~50 (other 2026) | P22–P24 | `skin: light`, `headShape: soft-square`, `hair: short`, `hairColor: #8a8580`, `facialHair: stubble`, `outfit: office-badge`, `glasses: true`; prop `tablet` | `ryan`, pitch −2, bible style (hurried, conciliatory) | Achird (friendly) |

Voice reuse is deliberate: six clear Qwen voices serve ten roles.
- No two characters who share a base voice speak in the same scene, except that the narrator (`uncle_fu` +1) leads into Martino (`uncle_fu` −1) once, at the start of P8.
- The audition (Task 2) checks that boundary. If it is confusing, the narrator moves to pitch +2, or the P8 narration becomes a card.
- Every style string starts "Fale em português do Brasil, com sotaque brasileiro, …" as in the house cast files.

## 2. Scenes

"Fallback" is what the animatic uses until the background lands. Background ids are English, names pt-BR/en. Every new background has 3 layers (`classroom.tsx` pattern), a palette with ≥10 keys all read by the drawing, a clear stage centre, and works in 9:16.

| Place | Parts | Background | Owner · batch · wave | Fallback |
|---|---|---|---|---|
| Wooden portico in rain at dusk; the towers as a wide with no one | hook (end), P1 | `bologna-street` + new preset `bologna-portico-rain` (dusk colours, `rain` effect) | Codex · BG1 · 1 | `bologna-market-morning` + rain |
| Title card over the towers | abertura | `series-title` scene, `background: bologna-street` | Claude · Task 15 | — |
| Main square: Ivo's stall, the brick palace with guards at the door (always far, never a scene) | P2, P7 | **new `bologna-square`**, reusing `bolognaPortico`/`bolognaMarket`/`bolognaTowers` parts; presets `square-market-morning`, `square-after-market`. Not like the real Palazzo Re Enzo: invented crenellations and openings. | Codex · BG1 · 1 | `bologna-street` |
| Well courtyard with the tannery canal ten steps away | P3 | **new `well-courtyard`**: stone well off-centre, a narrow canal with dark outflow, back walls, a shovel leaning; preset `courtyard-dawn` | Codex · BG2 · 2 | `bologna-street` (it has a well) |
| Perina's kitchen | P4 | `medieval-house` + `house-evening` (exists) | — | — |
| Tanners' house | P5 | `medieval-house` + new preset `house-tanners-day` | Codex · BG1 · 1 | `house-evening` |
| Ditch street (mosquitoes, threshold, the wall that cracks) | P6, P9 | **new `ditch-lane`**: narrow street, open ditch along it, a doorway with a threshold, a plain house wall to the side; presets `ditch-lane-summer`, `ditch-lane-spring`. Not in the brief, but the script needs it (bible "Rua da vala"). | Codex · BG2 · 2 | `bologna-street` |
| Martino's study | P8, P10 | `medieval-study` + `study-day` (exists) | — | — |
| Street before San Domenico | P9 | `bologna-street` + `bologna-market-morning` | — | — |
| San Domenico interior (chapter room of the preachers) | P9 | **new `convent-hall`**: plain whitewashed vaults, a lectern, benches for a calm audience, no figures or images; preset `convent-hall-day`; crowd `audience` with `look: friars` (Task 10) | Codex · BG2 · 2 | `medieval-study` |
| Notary's table under a portico | P9, P16 | `bologna-street` + preset `bologna-notary-portico` with the prop `notary-desk` at a side | Codex · PB4 · 2 | `bologna-street` + `table` |
| Booksellers' street | P13 | `bologna-street` + preset `bologna-booksellers` with the prop `bookseller-stall`; crowd `street`, `look: medieval` | Codex · PB4 · 2 | `bologna-street` |
| Agnese's workshop | P11–P15 | `medieval-workshop` + `workshop-glow` (exists) and new presets `workshop-noon` (P12), `workshop-night` (P14); P15 adds crowd `classroom`, `look: medieval` (apprentices) | Codex · BG1 · 1 | `workshop-glow` |
| Workshop-school, 1260 (empty) and 1280 (full) | hook, P16, P17, P19–P21, closing | **new `workshop-school`**: bare plastered room, a board wall, shelves, a window onto the square's palace (P19 looks at it), no benches drawn (Colino carries in the first one). Presets `school-1260-evening`, `school-1260-night`, `school-1280-day`, `school-1280-night`. 1280 adds props: `bench`, `sheet-stack`, `treasure-chest` as the document chest, `book`. | Codex · BG1 · 1 | `medieval-study` |
| Field with 8 beds, then 2 beds | P18, closing | **new `field-plots`** (8 staked beds on heavy clay, far peasants as a crowd) and **`field-pair`** (2 beds), sharing one parts file; presets `field-march`, `field-1280-morning` | Codex · BG3 · 2 | `field` |
| Grain shed | P18 | **new `grain-shed`**: barn interior, beams, sacks, grain heaps; preset `grain-shed-summer` | Codex · BG3 · 2 | `medieval-house` |
| Archive and reading room, other 2026 | P22, P23 | **new `archive-room`**: shelves of boxes, a long table, a big window on the same square and palace, far brick chimneys (two smoking, slow); presets `archive-day`, `archive-reading` | Codex · BG3 · 2 | `office` |
| Commission lab, other 2026 | P24 | existing `lab` + new preset `lab-dawn` (muted colours) + props `analyzer`, `showcase`, `sample-flask`. Codex reports if `lab` reads wrong (its molecule poster, its glow); then a `water-lab` becomes a follow-up batch. | Codex · BG3 · 2 | `lab` |

## 3. Props, inserts and cards

**Kinds:**
- **P** — a library prop (JSON+SVG in `core/library/props/<group>/`, with `grip`/`tip` anchors when held).
- **I** — an insert drawing: JSON+SVG in the new group `inserts`, drawn for close-up only and shown full-frame through `insert.drawings` (Task 6). Any P can also be an insert drawing.
- **D** — a document insert: the text is drawn by the engine (Task 7) and lives in the generator, not in art.
- **S** — a story screen (phone; Task 9 adds what is missing).
- **C** — a card: `highlight` big text on a silence line, the series title card, the `tag` gauge, or an insert `label`.
- **R** — reuse of an existing library item (with `colors` where noted).

Groups: period props go to `eras`, 2026 props to `school-office` or `home`, inserts to `inserts`. Batches: PB1 and PB2 are wave 1; PB3, PB4 and IB1–IB3 are wave 2.

**Kit A · Phone and arrival** (hook, P1, P3, P14, closing)

| Id | Kind | Batch | Parts | Notes |
|---|---|---|---|---|
| `phone` | R | — | hook, P1, P3, P14 | `lit` on/off |
| phone `status` "Sem serviço · 7%", notification "Bateria fraca: 5%" | S | Task 9 | hook, P1 | |
| phone `photo` (mug, caption "Melhor tia do mundo") | S | Task 9 | P1 | photo drawing = `cup` (R) |
| phone `sheet` (Data · O que aconteceu · Quantos · Conferido por, last one highlighted), 4% | S | Task 9 | P3 | |
| `plastic-bottle` | P | PB1 | P1 | grip; crushed by Perina (the `plastic-crackle` sound) |
| `backpack` | P | PB4 | P1 | optional |

**Kit B · Market and money** (P2, P7, P14, P16)

| Id | Kind | Batch | Parts | Notes |
|---|---|---|---|---|
| `balance-scale` | P | PB2 | P2 | the beam tilts with the `open` motion (parts `[beam]`) |
| `apple-basket` | P | PB2 | P2 | grip |
| `straw-basket` | I | IB1 | P2 | apples lifted, packed straw below |
| `cheese-bread` | P | PB2 | P2 | grip, for the `give` |
| `coin-purse` | P | PB2 | P7, P14 | belt pouch, grip |
| `florin` | P | PB2 | P16 | small gold coin, insert drawing with motion `spin` (slow, W5). Not like any real coin: no lily, no lettering. |
| `pouch-folded-sheet` | I | IB1 | P7 | Ivo folds the sheet into his pouch |
| `counting-board` | P | PB2 | P8 | board with counters |

**Kit C · Water and household** (P2–P6)

| Id | Kind | Batch | Parts | Notes |
|---|---|---|---|---|
| `bucket` | P | PB1 | P2, P3 | grip, for the `give` |
| `jar-drink`, `jar-wash` | P | PB1 | P4, P5, P12 | lidded jars; a charcoal drop vs a hand mark (shapes, no letters) |
| `ladle` | P | PB1 | P4 | |
| `soap-bar` | P | PB1 | P4, P5 | |
| `greasy-rag` | P | PB1 | P4 | |
| `cooking-pot` | P | PB1 | P4, P5, P12 | big pot, grip |
| `firewood-bundle` | P | PB1 | P4 | carried by Ivo |
| `bowl-covered`, `bowl-empty` | P | PB1 | P6 | swapped by a beat (`remove` + add) |
| `stick` | P | PB1 | P3 | |
| `shovel` | P | PB1 | P3, P9 | leaning, ×3 in P9 |
| `mud-map` | I | IB1 | P3 | Colino's map in the mud: tannery, cesspit, ditch, well |
| `leg-bandaged`, `foot-on-floor` | I | IB1 | P5 | no gore |
| `pot-knife-needle` | I | IB1 | P5 | |
| `window-candle` | I | IB1 | P5 | a votive candle before a plain small framed image, sober |
| `ditch-new-course`, `wall-crack` | I | IB1 | P9 | before/after drawings |
| `mosquito` | P | PB4 | P6 | tiny, `flutter`; also an insert drawing landing on the parchment |

**Kit D · Records and writing** (every chapter)

| Id | Kind | Batch | Parts | Notes |
|---|---|---|---|---|
| `parchment` | P | PB1 | P3–P10, closing | rolled ↔ open (`open` motion), grip |
| `charcoal`, `quill-inkpot` | P | PB1 | P3, P8, P17 | |
| `book` | R | — | P17, P20, P21 | Helena's thick notebook and the register book, with `colors` |
| `letter` | R | — | P17, P24, closing | the sealed letter and the envelope |
| `demons-sketch` | I | IB1 | P8, P10 | Helena's dots and rods, in Martino's folder |
| documents | D | Task 7 (the text lives in staging) | see below | |

The documents, in order:
- hook: printed sheet, "aumento de rendimento" struck;
- P3: four columns, the last one blank;
- P6: three columns with marks, the mosquito drawn at the top;
- P7: "1347", then "navio com doente" struck with the new line under it;
- P8: two sums side by side, then the 0 that becomes 6 (a beat), then the total in words;
- P10: the count with the notary's sign, then Colino's copy missing a line;
- P16: the notary's line with "forensis";
- P17: the pile line corrected, "Conferido: Agnese";
- P18: "¼ a mais" struck, then "Um lote só, para os oito canteiros";
- P19: two sheets side by side;
- P20: margins with arrows and conditions, and the notary's register with a poem in the margin (wavy lines and a small heart, no verses);
- P22: the header that became a form;
- P24: the form with "Quem conferiu" blank;
- closing: the Day 1 parchment with three hands.

**Kit E · Lens** (P8–P12, P24)

| Id | Kind | Batch | Parts | Notes |
|---|---|---|---|---|
| `glass-disc` | P | PB2 | P11 | greenish |
| `glass-pile` | P | PB2 | P11 | |
| `lens-plate` | P | PB2 | P11, P12, P24 | brass plate, bead, focus screw, grip |
| `blowpipe-flame` | I | IB2 | P11 | thin blue flame, no flicker (W5) |
| `bead-on-rod` | I | IB2 | P11 | |
| `fiber-blur`, `fiber-focus` | I | IB2 | P11 | on paper `lens` |
| `microbe-round`, `microbe-long`, `microbe-spiral` | I | IB2 | P12 | on paper `lens`, motions `bob`/`spin` slow. Protozoa-like, not bacteria diagrams copied from textbooks. |
| `three-drawings` | I | IB2 | P12 | three similar hand sketches side by side |
| `pin` | P | PB4 | P12 | |

**Kit F · Press** (P13, P16)

| Id | Kind | Batch | Parts | Notes |
|---|---|---|---|---|
| `screw-press` | P | PB3 | P13 | a wine-press screw adapted; `open` lowers the platen; layer `behind` |
| `type-tray` | P | PB3 | P13 | faces as abstract reversed marks, no glyphs |
| `printed-sheet` | P | PB3 | P13, hook, P19 | blank print lines; the words are D |
| `pecia-quire` | I | IB2 | P13 | a hand hands over a numbered quire; numbers as abstract marks |
| `bookseller-stall` | P | PB4 | P13 | |
| Bi Sheng card | C | Task 15 | P13 | "Na China, tipos móveis de barro existiam desde c. 1040. Ninguém em Bolonha sabia." Task 15 checks the `highlight` fit in 9:16. If it overflows, split it into two silence lines. |

**Kit G · Pile** (P14)

| Id | Kind | Batch | Parts | Notes |
|---|---|---|---|---|
| `metal-pile` | P | PB3 | P14 | copper and iron discs with wet cloths and two wires; two placed |
| `cover-cloth` | P | PB3 | P14 | covers the piles; `remove` reveals them |
| `phone-beside-pile` | I | IB2 | P14 | the dark phone next to the pile |

**Kit H · Engine and measuring** (P15, P20)

| Id | Kind | Batch | Parts | Notes |
|---|---|---|---|---|
| `bronze-cylinder`, `wooden-piston` | P | PB3 | P15 | |
| `piston-gap` | I | IB2 | P15 | a strip of light through the gap |
| `engine-sketch` | I | IB2 | P15 | our own charcoal beam-pump sketch. Not a copy of any historic engine plate or patent drawing. |
| `brass-gauge`, `ruler` | P | PB3 | P15, P20 | |
| `crooked-gauges` | P | PB3 | P15 | on the wall |
| `three-pins` | I | IB2 | P15 | the gauge passing over three pins |

**Kit I · Field and grain** (P18, closing)

| Id | Kind | Batch | Parts | Notes |
|---|---|---|---|---|
| `dice` | P | PB4 | P18 | two dice, pips allowed (dots, not text) |
| `clay-clod` | P | PB4 | P18 | falls with the `fall` move |
| `seed-sack` | P | PB4 | P18, closing | two lots via `colors` |
| `grain-palm` | I | IB3 | P18 | grains of two lots side by side in a palm |
| `travel-bundle` | P | PB1 | P3, P18 | |
| seasons card | C | Task 17 | P18 | "Fava na primavera. Trigo no outono. Colheita no verão seguinte." |

**Kit J · School 1260/1280** (P16–P21)

| Id | Kind | Batch | Parts | Notes |
|---|---|---|---|---|
| `bench` | R | — | P16, 1280 | |
| `treasure-chest` | R | — | P21 | as the document chest, `colors` `{gold: '#5a6470'}`, `open` |
| `sheet-stack` | P | PB4 | P19–P21 | |
| `lidded-pot` | P | PB4 | P17 | the preserve pot on the shelf |
| `cane` | P | PB1 | P19 | grip at the hand, tip on the ground |
| `physician-satchel` | P | PB1 | P5 | |
| `page-heart-lungs`, `page-blood-drops`, `page-moldy-bread`, `page-apple`, `page-moon-flag`, `page-branching-tree`, `page-twisted-ladder`, `page-stretched-clock` | I | IB3 | P17, P21 | The silent notebook pages. Not like: the moon flag is a plain flag with no national pattern; the tree is our own branching, not Darwin's 1837 notebook sketch and no words; the clock is a pocket watch stretched along a ruler, not draped over a branch (no Dalí). |

**Kit K · Other 2026** (P22–P24)

| Id | Kind | Batch | Parts | Notes |
|---|---|---|---|---|
| `archive-box` | P | PB4 | P22 | |
| `tablet` | P | PB4 | P22 | blank screen |
| `foundry-facade-1370`, `foundry-facade-1480`, `foundry-facade-1600` | I | IB3 | P23 | the same brick facade in three eras with a **blank** sign; the name and the year come from the insert `label` (C): "FONDERIA AGNESE · 1370" … |
| `chimney-quarter` | I | IB3 | P22 | brick chimneys, two smoking slowly |
| `mortality-curve` | I | IB3 | P22 | axes and a falling curve, no numbers; the title comes from the D title ("Mortes antes dos 5 anos por 1.000 nascidos, por década · Bolonha hipotética, 1250–1500") |
| `canal-map` | I | IB3 | P23 | twelve dots along a canal, one ringed; "ponto sete" is in the dialogue |
| `sample-flask` | P | PB4 | P24 | sealed, with a **neutral code** as abstract marks (Codex v2 review: blind sample) |
| `analyzer` | P | PB4 | P24 | bench device, blank screen; the reading comes from the insert `label` "Chumbo: acima do limite" |
| `showcase` | P | PB4 | P24 | the vitrine with the `lens-plate` inside |
| `report-printout`, `pen` | P | PB4 | P24 | |
| `envelope-past-showcase` | I | IB3 | P24 | |

**Kit L · Cards** (C, staged in Tasks 15–17):
- the title card (`series-title`, question "Quanto do futuro cabe num bolso?", over `bologna-street`);
- "Dois meses depois";
- Bi Sheng;
- the seasons;
- **HIPÓTESE** (the `tag` gauge, Task 8), on through P22–P24;
- the years 1370/1480/1600 (insert `label`);
- the final card "E você, o que saberia provar?".

## 4. Sounds (Task 11)

All are synthesized in code (`core/src/domain/sound/`), written by `gizzy sounds` to `core/public/sounds/<id>.wav`, and listed in the manifest with `"licence": "own"` and a sha256. Reused: `notify` (hook, P1) and `coin` (P14).

| Id | Parts | Recipe |
|---|---|---|
| `bell-near` | P1, P19 | bronze strike: inharmonic partials (hum, prime, minor third, fifth, nominal), long exponential decay, ~3 s |
| `bell-far` | P1 | the same strike, low-passed, quieter, with a soft late echo |
| `bell-prime` | P3 | two slow strokes at mid distance (dawn) |
| `bell-sext` | P12 | three brighter strokes (noon) |
| `plastic-crackle` | P1 | random clicks band-passed at 2–5 kHz in two short bursts |
| `laughter-offscreen` | P2 | murmur plus "ha" pulses: formant-filtered noise bursts in 3–4 voices, low in the mix. If the review hears it as artificial, it becomes a `crowd-murmur` and the laugh is dropped. |
| `flame-blow` | P11 | breath noise swelling into a low-passed flame roar |
| `press-creak` | P13 | stick-slip creak: 80–200 Hz pulse trains through two wooden resonances |
| `air-whistle` | P15 | narrow band-pass noise near 1.8 kHz with a slight glide |
| `door-knock` | P17 | three knocks: a damped 120 Hz thump plus a short click |

## 5. Engine gaps (found in the code)

Checked against `core/src` on 2026-12-01.

**What exists and covers the need, so no new work:**
- age variants (one cast file per age);
- the `insert` shot (≤4× on a stage prop);
- `highlight` cards;
- phone, message and news screens;
- the series title card;
- `performedBy.silence` and `performedBy.sfx`;
- beats that change props, screens and gauges;
- `give`, `hold`, the free hand and `point`;
- `rain`, `vignette` and `glow` effects;
- crowds `street`, `audience` and `classroom`;
- the episode parts and cuts;
- presets by colour;
- `treasure-chest` recoloured as the chest.

| Gap | Why | Task |
|---|---|---|
| **E1a. Full-frame insert overlay** (`insert` on a line or beat) with library drawings on a paper, and the `inserts` prop group | Without it each of 60+ inserts is a scene change: the stage state is re-declared and the shot planner starts over, adding many extra wides. | 6 |
| **E1b. Document inserts** (columns, rows, struck and blank cells, up to 4 hands, margin notes and arrows, two pages side by side, a title) | No mechanism draws a parchment or form with real text. The lesson `table` scene is a lesson card, clears the stage and has no strikes or hands. The art cannot carry the text. | 7 |
| **E2. `tag` gauge** (a fixed label with no value) | The gauge kinds are `counter`, `meter` and `day`. "HIPÓTESE" must stay on through cuts without a number. | 8 |
| **E3. Phone screen `status`, `photo`, `sheet`, dark** | The phone has bubbles, a notification and a video tile, but no battery or signal state, no picture and no spreadsheet (P1, P3). | 9 |
| **E4. Crowd `look`** (`medieval`, `friars`) | Crowd extras are drawn in modern shirts and trousers (`crowdLook.ts`). | 10 |
| **E5. Rig `elder`, hair `tonsure`, headwear `veil`** | The rig has no posture or age detail, no tonsure and no veil. | 3 |
| New outfits (7) | The wardrobe has no habit, apron dress, leather apron, academic robe, tunic-over-hoodie, short tunic or badge shirt. | 4, 5 |
| New sound ids (10) | Not in `SOUND_EFFECTS`. | 11 |

---

## Tasks

The waves, in order:
- **Wave 1** (Tasks 1–17) unblocks the animatic: the generator, the cast, the voice audition, the engine gaps, the most used settings and props, and the staging.
- **Animatic** (Tasks 18–20).
- **Wave 2** (Tasks 21–27, the Codex lane) runs alongside the animatic.
- **Final** (Tasks 28–30).

Effort is a rough count of focused hours; machine time (voices, renders) is listed apart.

### Wave 1

### Task 1: Generator skeleton (script → project files)

**Owner:** Claude · **Effort:** 6 h · **Depends on:** the current script (v2, re-run on v2.1)

**Files:**
- Create in `.superpowers/copy-1250-generator/`:
  - `roteiro.py`: parses the markdown into entries: id, block or part, speaker, text, direction, pronunciation, silence, sfx, card, scene and insert notes;
  - `cast.py`: the age table and the cast looks/voices of §1, with provisional existing outfits;
  - `fallbacks.py`: the `FALLBACKS` table;
  - `gen.py`: writes the files below;
  - `staging_ch1.py` … `staging_ch7.py` as empty stubs;
  - `check2.ts`, `measure.py`, `stills.py`, adapted from the Fofo ones.
- Generated in `core/examples/copy-1250/`:
  - `series.pt-BR.json`;
  - `pt-BR/project.json`;
  - `pt-BR/script.json`;
  - `pt-BR/episode.json`;
  - `pt-BR/cast/*.json` (17 files).

**Ids and shapes:**
- Line ids: `h01…` (hook), `t01` (title), `p01-01…p24-NN`, `c01…` (closing). Silences, sfx lines and cards get their own ids in order.
- Once voices exist (Task 18), the id map is frozen in `ids.json`. Later edits add suffixed ids (`p05-07b`) so no voice is regenerated by a shift.
- `chapters`: the seven chapter titles of the script. The hook and title lines are chapter 1, the closing is chapter 7.
- `episode.json`: `mode: whole`, the blocks `hook`, `title` and `closing`, and 24 parts `parte-1`…`parte-24`, all `draft`.
- `project.json`:
  - `format: story`, `language: pt-BR`, `aspect: 16:9`, `captionStyle: words`;
  - `series: ../series.pt-BR.json`;
  - `audience: general`, `pacing: calm`;
  - `music.track: everyday-life`;
  - `voice: { provider: qwen, model: 1.7b }`.
- `series.pt-BR.json`:
  - the name (decision D1);
  - `look { background: #3b2f2a, accent: #e2b24a, text: #f6e7c8 }`, no emblem;
  - `audience: general`;
  - the `hipotese` tag gauge, added once Task 8 lands.

**Acceptance:**
- Every markdown line is accounted for: 476 voiced lines (or the v2.1 count), 64 silences, and every `[efeito]` and `[cartão]`. The generator prints the counts and fails on any unparsed line.
- Every `direction` is ≤120 characters. Every `[pron.: …]` becomes `pronunciation`. Italian text stays in `text`.
- `node check2.ts core/examples/copy-1250/pt-BR` loads, and the only problems listed are ones the fallback table explains.
- `gizzy episode status` lists 24 parts with estimated seconds.

- [ ] **Step 1:** Write the parser against the v2 file, with a count report.
- [ ] **Step 2:** Write `cast.py`, `fallbacks.py` and `gen.py`. Generate.
- [ ] **Step 3:** Run `check2.ts` and `gizzy episode status`.
- [ ] **Step 4: Commit** `feat(examples): A cópia de 1250 project skeleton (generated script, episode, series, cast)` with the paths under `core/examples/copy-1250/`.

### Task 2: Qwen voice audition (local)

**Owner:** Claude · **Effort:** 2 h + user gate · **Depends on:** nothing (the `cast.py` edit waits for Task 1)

**Files:**
- Create `~/giz/galeria/copia-1250/vozes/` (not committed): one WAV per cast id with three of its own lines, plus the test lines.
- Modify `.superpowers/copy-1250-generator/cast.py` (voice id, pitch, style, `paceScale`).

**Acceptance:**
- The test lines are included:
  - the Italian of P1–P2 ("Chi sei?", "Non capisco", "Che cos'è? Non è vetro", "Dorme da me");
  - "Pecia", "Sino de Prima", "Sexta. Sol a pino.", "1347", "mil duzentos e oitenta";
  - the P8 narrator → Martino boundary.
- Each of Colino's four ages reads as the same person getting older. Colino at 17 sounds adolescent, not like a child.
- `gizzy qa asr` on the audition folder: the words of every line are found.
- The user approves the voice table, or it is adjusted and re-run.

- [ ] **Step 1:** Render the audition with `gizzy qa voices` using each style as the instruction. Use `gizzy qa lexicon` for the Italian and the numbers.
- [ ] **Step 2:** Run the ASR check. Write a one-page report in pt-BR with the paths in the gallery.
- [ ] **Step 3:** After the user's OK, update `cast.py` and regenerate (no commit needed until Task 15's run).

### Task 3: Rig additions: `elder`, hair `tonsure`, headwear `veil`

**Owner:** Claude · **Effort:** 4 h · **Depends on:** —

**Files:**
- Modify:
  - `core/src/presentation/rigs/gizzy/parameters.ts` (`elder: boolean`, default `false`);
  - `core/src/domain/character/hair/hairStyles.ts` (`tonsure`);
  - `core/src/domain/character/headwear/Headwear.ts`, plus a new `core/src/domain/character/headwear/veils.ts`;
  - the gizzy body motion (lean) and `Face.tsx`/`Eyes.tsx` (eye-corner lines), with any new logic in new files.
- Test: the rig parameter and head-reach tests for `veil` and `tonsure`; `elder: false` gives byte-identical markup.

**Acceptance:**
- The veil's extent is counted in the head box (W2 head clearance holds).
- `elder` lean ≤4°, with no change to hand anchors beyond the lean.
- `npm run verify` is clean and the markup baseline is unchanged.
- `gizzy sheet` renders a sheet with each new piece on all four head shapes.

- [ ] **Step 1:** Tests first: the parameter appears, its default is byte-identical, and head reach covers the veil.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Verify, then the sheet.
- [ ] **Step 4: Commit** `feat(rig): elder posture, tonsure and veil`.

### Task 4: Period outfits A: `tunic-over-hoodie`, `mantle-dress`, `leather-apron`, `scholar-robe`

**Owner:** Claude · **Effort:** 6 h · **Depends on:** Task 3 (same rig files)

**Files:**
- Create `core/src/presentation/rigs/gizzy/outfits/past/{tunicOverHoodie,mantleDress,leatherApron,scholarRobe}.tsx`.
- Modify:
  - `core/src/domain/character/wardrobe/pastOutfits.ts` (designs, sleeves, palettes);
  - `outfits/outfitDrawings.ts` (registry);
  - the catalog names sibling file.

**Acceptance:**
- Each outfit works in every pose of `POSES`, with sleeves joining at the elbow (`Wardrobe.sleeveLength`).
- Hems clear the feet, and a held prop sits in the hand.
- `tunic-over-hoodie` shows the grey hood, cuffs and pocket.
- Contact sheet in 16:9 and 9:16 in the gallery. Verify clean.

- [ ] **Step 1:** Draw, register and test (outfit listed, palette keys read).
- [ ] **Step 2:** Sheets for the poses.
- [ ] **Step 3: Commit** `feat(rig): period outfits for Bologna 1250 (tunic over hoodie, mantle dress, leather apron, scholar robe)`.

### Task 5: Outfits B and the final cast looks

**Owner:** Claude · **Effort:** 5 h · **Depends on:** Task 4

**Files:**
- Create:
  - `outfits/past/{dominicanHabit,shortTunic}.tsx`;
  - `outfits/present/officeBadge.tsx`.
- Modify:
  - `pastOutfits.ts`, `presentOutfits.ts`, `outfitDrawings.ts`, the catalog names sibling;
  - `.superpowers/copy-1250-generator/cast.py`, with the final looks of §1.

**Acceptance:**
- The badge card is blank.
- One sheet per character with all its ages side by side: Helena ×3, Colino ×4, Perina ×2, Ivo ×2.
- One sheet of the whole cast in 16:9 and 9:16.
- The user sees the sheets. Changes they ask for later become fix rounds here.

- [ ] **Step 1:** Draw, register, test and verify.
- [ ] **Step 2:** Update `cast.py`, regenerate, and render the sheets with `gizzy sheet gizzy <cast.json>`.
- [ ] **Step 3: Commit** `feat(rig): Dominican habit, short tunic and badge shirt` (rig files), and the regenerated cast files of `core/examples/copy-1250/pt-BR/cast/` as `feat(examples): A cópia de 1250 cast across ages`.

### Task 6: Full-frame insert overlay (E1a)

**Owner:** Claude · **Effort:** 8 h · **Depends on:** —

**Files:**
- Create:
  - `core/src/domain/script/Insert.ts` (`INSERT_PAPERS = ['board','table','parchment','paper','form','lens']`, `InsertJson`);
  - `core/src/infrastructure/schema/insertSchema.ts`;
  - `core/src/domain/insert/insertLayout.ts`: places ≤4 drawings inside the safe area above the caption band, in each aspect;
  - `core/src/presentation/scenes/insert/{InsertView,InsertPaper,InsertDrawings}.tsx`;
  - `core/src/application/use-cases/check/insertRules.ts`.
- Modify (one line or field each):
  - `scriptSchema.ts`: line and beat `insert`; a beat may clear it with `null`;
  - `Line.ts`: a getter;
  - `VideoProps.ts`: segment `insert?`;
  - the timeline mapping, in a new file `core/src/application/use-cases/insertOfLine.ts`;
  - `Video.tsx`/`Overlay.tsx`: mount it above the stage and below the captions;
  - the face-cover rules: skip faces hidden under a full-frame insert;
  - `ElementFacts.ts`: `PROP_GROUPS += 'inserts'`;
  - the catalog group name.

**Interfaces:**
- `insert: { paper: InsertPaper; drawings?: [{ id: libraryId; x?: number; y?: number; scale?: number; motion?: 'sway'|'bob'|'spin'|'flutter' }] (≤4); label?: { text: ≤40; corner?: 'top-left'|'top-right'|'bottom-left'|'bottom-right' }; document?: (Task 7) }`.
- Drawings render through the prop pipeline, so the chalk is applied at render time.
- It enters as a cut. There is no fade and no brightness jump: the papers are mid-tone.

**Acceptance (tests):**
- A scene run with an insert line keeps its stage state: a held prop and a moved prop are still there on the next line.
- The shot sequence after the insert continues as planned, with no new wide.
- An unknown drawing id errors with the valid `inserts` ids. More than 4 drawings fails the schema.
- The label stays clear of the caption and the gauges in both aspects.
- Without `insert`, the props deep-equal today's and the markup baseline is unchanged.
- A still of P9's crack insert in 16:9 and 9:16.

- [ ] **Step 1:** Write the failing tests (domain layout, schema, stage continuity, cover exemption, byte-identical baseline).
- [ ] **Step 2:** Implement in the files above.
- [ ] **Step 3:** Run `npm run verify` and render the stills.
- [ ] **Step 4: Commit** `feat: full-frame insert overlay that keeps the scene run`.

### Task 7: Document inserts (E1b)

**Owner:** Claude · **Effort:** 8 h · **Depends on:** Task 6

**Files:**
- Create:
  - `core/src/domain/insert/Document.ts`;
  - `core/src/domain/insert/documentLayout.ts`: measures the text like `screenFit.ts`; a page fits 16:9 side by side, and in 9:16 the pages stack;
  - `core/src/infrastructure/schema/documentSchema.ts`;
  - `core/src/presentation/scenes/insert/{DocumentView,DocumentCells,DocumentHands}.tsx`;
  - a check rule for overflow.
- Modify: `insertSchema.ts` (`document`).

**Interfaces:**
- `document: { title?: ≤60; columns?: string[] (≤4, ≤24 each); rows?: [{ cells: [{ text?: ≤40; struck?: true; blank?: true; hand?: 1|2|3|4 }] }] (≤6); lines?: [{ text: ≤60; struck?: true; hand?; added?: true }] (≤6); notes?: [{ text: ≤40; side: 'left'|'right'; arrow?: true; hand? }] (≤4); pages?: [Document, Document] }`.
- Hands are the bundled Nunito with a per-hand slant, weight and ink colour (no new font; decision D3).
- A beat that changes a document writes the new text on in ≤12 frames, with no flash.

**Acceptance (tests):**
- Strike and blank cells render.
- Two pages sit side by side in 16:9 and stack in 9:16.
- Text too long for its cell warns in pt-BR (`o texto "…" não cabe na coluna 2 em 9:16`).
- The closing parchment with three hands, and P8's 0→6 beat, as stills in both aspects.

- [ ] **Step 1:** Tests.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Verify and render the stills.
- [ ] **Step 4: Commit** `feat: document inserts with columns, struck cells, hands and notes`.

### Task 8: `tag` gauge (E2)

**Owner:** Claude · **Effort:** 2 h · **Depends on:** —

**Files:**
- Modify:
  - `core/src/domain/series/Series.ts` (`GAUGE_KINDS += 'tag'`);
  - `seriesSchema.ts`: a tag takes no `max`;
  - `gaugeValuesSchema.ts`: `true` shows, `null` hides;
  - the gauge layout and card files;
  - `GaugesView.tsx`.
- Test: the gauge tests, plus the cut slicing of a tag set in an earlier part.

**Acceptance:**
- The tag is drawn static in a top corner in both aspects.
- The part-22 cut shows it from its first frame.
- W2 keep-out holds through `gaugeBoxes`.
- Verify clean.

- [ ] **Step 1:** Tests.
- [ ] **Step 2:** Implement.
- [ ] **Step 3: Commit** `feat: a tag gauge (a fixed label, no value)`.

### Task 9: Phone screen status, photo and sheet (E3)

**Owner:** Claude · **Effort:** 4 h · **Depends on:** —

**Files:**
- Modify:
  - `core/src/domain/script/StoryScreens.ts`;
  - `screenSchema.ts`;
  - `core/src/domain/scenario/phoneItems.ts`;
  - `core/src/presentation/scenes/scenario/screens/PhoneScreen.tsx`, plus a new `PhoneStatus.tsx`, `PhonePhoto.tsx` and `PhoneSheet.tsx`.

**Interfaces:**
- `status?: { battery?: 0–100; signal?: false; dark?: true }`;
- `photo?: { drawing: libraryId; caption?: ≤30 }`;
- `sheet?: { columns: string[] (≤4); highlight?: index }`;
- only one of `bubbles`, `video`, `photo` and `sheet` at a time (schema refinement).

**Acceptance:**
- 7%, 5% and 4% read in both aspects.
- `dark` draws the black glass with no brightness jump.
- A screen without the new fields renders unchanged.
- Verify clean.

- [ ] **Step 1:** Tests.
- [ ] **Step 2:** Implement.
- [ ] **Step 3: Commit** `feat: phone screen battery, photo and sheet`.

### Task 10: Crowd looks `medieval` and `friars` (E4)

**Owner:** Claude · **Effort:** 4 h · **Depends on:** —

**Files:**
- Modify:
  - `core/src/domain/crowd/CrowdPresets.ts` (`CROWD_LOOKS = ['modern','medieval','friars']`, `CrowdJson.look?`);
  - `crowdSchema.ts`;
  - `core/src/presentation/scenes/scenario/crowd/{crowdLook.ts,CrowdPerson.tsx}`, plus a new `crowdPeriodLook.ts`.

**Acceptance:**
- `medieval`: knee tunics over hose, hoods and veils among the hair shapes, an earth palette.
- `friars`: white tunic, black cape, tonsure.
- No crowd without `look` changes.
- `CrowdSheet` stills for `street`, `audience` and `classroom` in each look.

- [ ] **Step 1:** Tests.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Render the sheets.
- [ ] **Step 4: Commit** `feat: period crowd looks (medieval, friars)`.

### Task 11: Sounds

**Owner:** Claude · **Effort:** 5 h · **Depends on:** —

**Files:**
- Create:
  - `core/src/domain/sound/bellSounds.ts` (`bell-near`, `bell-far`, `bell-prime`, `bell-sext`);
  - `core/src/domain/sound/foleySounds.ts` (`plastic-crackle`, `laughter-offscreen`, `flame-blow`, `press-creak`, `air-whistle`, `door-knock`);
  - `core/public/sounds/<id>.wav` ×10 (written by `gizzy sounds`).
- Modify:
  - `SoundEffectIds.ts`;
  - `SynthesizedSounds.ts` (two spreads);
  - `core/library/sounds/manifest.json`;
  - `site/catalog` (see the file table).

**Acceptance:**
- Deterministic: `gizzy sounds` writes the same bytes twice.
- `audioLicences.test.ts` passes.
- Peaks ≤ −1 dBFS and no clicks at the start or end.
- A listening page in the gallery.
- The user hears `laughter-offscreen`; if they reject it, it becomes `crowd-murmur`.

- [ ] **Step 1:** Recipes and tests.
- [ ] **Step 2:** `gizzy sounds` and the manifest.
- [ ] **Step 3:** Catalog regeneration (no Codex batch open).
- [ ] **Step 4: Commit** `feat(sounds): bells, plastic, laughter, flame, press, air and knocks (own synthesis)`.

### Task 12: Codex BG1: `workshop-school`, `bologna-square` and presets

**Owner:** Codex (art), then Claude (review and commit) · **Effort:** Codex 5 h + review 2 h · **Depends on:** —

**Files (Codex, new only):**
- `core/src/presentation/scenes/scenario/backgrounds/{workshop-school,bologna-square}.tsx`, plus parts files;
- `core/src/domain/scenario/palettes/bolognaPalettes.ts`;
- `core/presets/scenes/{bologna-portico-rain,square-market-morning,square-after-market,house-tanners-day,workshop-noon,workshop-night,school-1260-evening,school-1260-night,school-1280-day,school-1280-night}.json`;
- the report.

**Files (review):**
- the registrations listed in the file table;
- the site catalog;
- Remotion stills of each background and preset in 16:9 and 9:16, to the gallery.

**Acceptance:**
- The art rules above, with the "not like" notes of §2.
- Stage centre clear. Palettes ≥10 keys, all read.
- The 1280 school with its props (`bench`, `sheet-stack` once landed, `treasure-chest`, `book`) still leaves the stage clear.
- `npm run verify` and the catalog test clean.

- [ ] **Step 1 (Claude):** Write `codex-tarefa-bg1.md` (pt-BR), quoting the art rules and this table. Run `codex exec`.
- [ ] **Step 2 (Codex):** Draw, preview with librsvg, report.
- [ ] **Step 3 (Claude review):**
  - look at every image and fix or send back;
  - run the originality check and confirm no `<text>`;
  - add the registrations, regenerate the catalog, verify.
- [ ] **Step 4: Commit** `feat(backgrounds): Bologna square and workshop-school, with presets for A cópia de 1250`.

### Task 13: Codex PB1: records and household props

**Owner:** Codex, then Claude review · **Effort:** Codex 5 h + review 1.5 h · **Depends on:** —

**Ids:** `plastic-bottle`, `bucket`, `jar-drink`, `jar-wash`, `ladle`, `soap-bar`, `greasy-rag`, `cooking-pot`, `firewood-bundle`, `bowl-covered`, `bowl-empty`, `stick`, `shovel`, `parchment`, `charcoal`, `quill-inkpot`, `travel-bundle`, `cane`, `physician-satchel`.

**Files:** `core/library/props/{eras,home}/<id>.{json,svg}` and `core/library/sheets/objects-bologna-1.json` (Codex). `propLibrary.generated.ts`, the sheet count in `propLibrary.test.ts` and the catalog are done by the review.

**Acceptance:**
- The library format of the phase-1 plan.
- A `grip` on everything held; `cane` and `stick` also have a `tip` inside the drawing.
- `open` on `parchment`.
- No text. The sheet in the gallery.
- `propAnchors.test.ts` and `propLibrary.test.ts` pass.

- [ ] **Step 1 (Claude):** Brief `codex-tarefa-pb1.md`. **Step 2 (Codex):** Draw and report. **Step 3 (review):** Generate, count, catalog, sheet, originality check.
- [ ] **Step 4: Commit** `feat(library): Bologna household and record props`.

### Task 14: Codex PB2: market and lens props

**Owner:** Codex, then Claude review · **Effort:** Codex 4 h + review 1.5 h · **Depends on:** Task 13 (the Codex lane)

**Ids:** `balance-scale` (`open` tilts `[beam]`), `apple-basket`, `cheese-bread`, `coin-purse`, `florin`, `counting-board`, `glass-disc`, `glass-pile`, `lens-plate`.

**Files:** as Task 13, with the sheet `objects-bologna-2.json`.

**Acceptance:** as Task 13. `florin` has no lily and no lettering. The beam tilt stays within the motion limits.

- [ ] **Steps:** as Task 13. **Commit** `feat(library): Bologna market and lens props`.

### Task 15: Staging, hook, title and chapters 1–3 (P1–P10)

**Owner:** Claude · **Effort:** 6 h · **Depends on:** Task 1 (it uses fallbacks for anything not landed)

**Files:** `.superpowers/copy-1250-generator/staging_ch1.py`, `staging_ch2.py` and `staging_ch3.py` (this task also stages the hook and title); the generated `core/examples/copy-1250/pt-BR/script.json`.

**Staging per line:**
- the scene (background or preset, the pair and their positions, `scale` for Colino 11, crowd and look);
- holds and gives;
- `insert` with drawings or document text;
- screens;
- cards;
- music cues:
  - `mystery-chest` for the hook;
  - `everyday-life` for P2 and P4;
  - `riverside` for P3;
  - `gentle-piano` for the end of P6;
  - `strange-lights` for the P9 rumour;
- `reading: false` where a cut must not hold.

**Acceptance:**
- `check2.ts` gives 0 errors in both aspects. The only warnings are fallbacks, and the generator lists them.
- Every "Corte:" in the markdown is a new pair scene with ≤2 bodies.
- Stills of 10 key moments in both aspects in the gallery (`stills.py`).

- [ ] **Step 1:** Stage. **Step 2:** Generate, run `check2`, render the stills.
- [ ] **Step 3: Commit** the generated `script.json` and `episode.json`: `feat(examples): A cópia de 1250 staging, chapters 1–3`.

### Task 16: Staging, chapters 4–5 (P11–P18)

**Owner:** Claude · **Effort:** 5 h · **Depends on:** Task 1

**Files:** `staging_ch4.py` and `staging_ch5.py`; the generated script.

**Music:** `mischief-afoot` (P11, P13), `magic-cauldron` (P12), `everyday-life` (P15–P17), `riverside` (P18 field).

**Acceptance:** as Task 15.
- The microbes in P12 move slowly, within W5.
- P14's blind test reads: cloth on, `remove`, the swap behind the cloth.
- P18's seasons card fits 9:16.

- [ ] **Steps:** as Task 15. **Commit** `feat(examples): A cópia de 1250 staging, chapters 4–5`.

Tasks 15–17 run in parallel on separate files. **One generator run and one commit at a time.**

### Task 17: Staging, chapters 6–7 and the closing (P19–P24)

**Owner:** Claude · **Effort:** 5 h · **Depends on:** Task 1 (and Task 8 for the tag; until then a `highlight` fallback)

**Files:** `staging_ch6.py` (this task also stages the closing) and `staging_ch7.py`; `series.pt-BR.json` (the `hipotese` gauge); the generated script.

**Music:** `gentle-piano` (P19, P21, closing), `after-the-rain` (ch7).

**Acceptance:** as Task 15.
- HIPÓTESE is on from the first line of P22 to the last of P24.
- P24's flask is coded (no "Ponto sete" on the label).
- The closing card is a silence line with `highlight`.

- [ ] **Steps:** as Task 15. **Commit** `feat(examples): A cópia de 1250 staging, chapters 6–7 and closing`.

### Animatic

### Task 18: Qwen voices for the whole episode

**Owner:** Claude · **Effort:** 2 h attended, plus machine time (about 550 voiced lines on Qwen 1.7B; measure the first 50 and extrapolate) · **Depends on:** the Task 2 approval, Tasks 15–17

**Files:** `core/examples/copy-1250/pt-BR/voice/*.wav` and their `.json` records; `ids.json` (frozen).

**Acceptance:**
- `gizzy voice` reports 0 failed lines and lists slow lines.
- `gizzy qa asr` finds the words of every line.
- `gizzy qa pitch` shows no age variant out of its range.

- [ ] **Step 1:** Freeze the ids. **Step 2:** Generate in chunks per chapter. **Step 3:** Run the QA. Re-voice the lines it flags.
- [ ] **Step 4:** Do not commit the WAVs yet (decision D2).

### Task 19: pt-BR animatic

**Owner:** Claude · **Effort:** 3 h, plus render time · **Depends on:** Task 18

**Files:**
- the outputs `output/props.json`, `output/video-episode.mp4` and `output/video-part-{3,12,19}.mp4`, which are not committed;
- a timing report `~/giz/galeria/copia-1250/animatic/LEIA-ME.md`.

**Acceptance:**
- `gizzy build`, and `measure.py` (words/s, gaps, total).
- `gizzy episode status`: real seconds per part, and every part over 90 s listed.
- The full 16:9 render.
- Parts 3, 12 and 19 in 9:16: the object swap, the machine states, and the callback, as Codex proposed.
- `gizzy qa flashes` on each video.
- Contact sheets per part.
- The report lists every fallback still in use.
- **User review gate:** the user watches and comments.

- [ ] **Step 1:** Build and measure. **Step 2:** Render. **Step 3:** QA and sheets. **Step 4:** Report to the controller.

### Task 20: Fit to time

**Owner:** Claude · **Effort:** 3 h, plus re-voice · **Depends on:** Task 19 and the user's notes

**Files:**
- `.superpowers/idade-media/roteiro-v2.2-pt-BR.md`, a trimmed copy; v2.1 is kept;
- `roteiro.py`, if the parser needs to follow;
- the regenerated script;
- re-voiced lines.

**Acceptance:**
- Every part is 60–90 s with its cards in the 9:16 cut.
- The full video is ≥30:00.
- Changed lines get new suffixed ids. Untouched voices are not regenerated (`gizzy voice` reports them as up to date).

- [ ] **Step 1:** Trim. **Step 2:** Regenerate and re-voice. **Step 3:** `episode status`.
- [ ] **Step 4: Commit** the regenerated project files: `fix(examples): A cópia de 1250 parts within 90 s`.

### Wave 2 (the Codex lane, alongside the animatic)

Each batch follows Task 12's steps: a brief, Codex work, a Claude review with registrations, generation, the catalog, stills or sheets, and the originality check, then a commit. Inserts need Task 6 landed (the `inserts` group).

### Task 21: Codex BG2: `well-courtyard`, `ditch-lane`, `convent-hall`

**Owner:** Codex, then Claude review · **Effort:** 5 h + 2 h · **Depends on:** Task 14

**Files:** the three backgrounds and their parts; palettes added to `bolognaPalettes.ts` (or a sibling if over 150 lines); presets `courtyard-dawn`, `ditch-lane-summer`, `ditch-lane-spring`, `convent-hall-day`.

**Acceptance:** Task 12's. The well is off-centre, ten steps from the canal. The convent hall is sober, with no figures. The threshold sits at a side so the bowl reads.

**Commit** `feat(backgrounds): well courtyard, ditch lane and convent hall`.

### Task 22: Codex BG3: `field-plots`, `field-pair`, `grain-shed`, `archive-room`, and the `lab-dawn` preset

**Owner:** Codex, then Claude review · **Effort:** 5 h + 2 h · **Depends on:** Task 21

**Files:** the backgrounds; palettes (`archiveRoom` goes with the present palettes); presets `field-march`, `field-1280-morning`, `grain-shed-summer`, `archive-day`, `archive-reading`, `lab-dawn`.

**Acceptance:** Task 12's. The archive window shows the same palace as `bologna-square`, from the same invented design. The chimneys move slowly. The report says whether `lab` reads right with `lab-dawn`.

**Commit** `feat(backgrounds): field plots, grain shed and the 2026 archive`.

### Task 23: Codex PB3: press, pile and engine props

**Owner:** Codex, then Claude review · **Effort:** 4 h + 1.5 h · **Depends on:** Task 22

**Ids:** `screw-press`, `type-tray`, `printed-sheet`, `metal-pile`, `cover-cloth`, `bronze-cylinder`, `wooden-piston`, `brass-gauge`, `crooked-gauges`, `ruler`.

**Files:** sheet `objects-bologna-3.json`.

**Commit** `feat(library): press, pile and measuring props`.

### Task 24: Codex PB4: field, school, 2026 and small props, plus the notary and booksellers presets

**Owner:** Codex, then Claude review · **Effort:** 6 h + 2 h · **Depends on:** Task 23

**Ids:**
- `mosquito`, `pin`, `notary-desk`, `bookseller-stall`, `dice`, `clay-clod`, `seed-sack`, `sheet-stack`, `lidded-pot`, `backpack`;
- `archive-box`, `tablet`, `sample-flask`, `analyzer`, `showcase`, `report-printout`, `pen`;
- presets `bologna-notary-portico` and `bologna-booksellers`.

**Files:** sheet `objects-bologna-4.json`.

**Acceptance:** as Task 13. The flask code and the analyzer screen are abstract. The tablet screen is blank.

**Commit** `feat(library): field, school and 2026 props for A cópia de 1250`.

### Task 25: Codex IB1: inserts, chapters 1–3

**Owner:** Codex, then Claude review · **Effort:** 4 h + 1.5 h · **Depends on:** Task 24 and Task 6

**Ids:** `straw-basket`, `pouch-folded-sheet`, `mud-map`, `leg-bandaged`, `foot-on-floor`, `pot-knife-needle`, `window-candle`, `ditch-new-course`, `wall-crack`, `demons-sketch`.

**Files:** `core/library/props/inserts/<id>.{json,svg}` and the sheet `inserts-bologna-1.json`.

**Acceptance:** drawn to be read full-frame on each insert paper in both aspects. No text, no gore. Stills through `insert` in the gallery.

**Commit** `feat(library): inserts for chapters 1–3`.

### Task 26: Codex IB2: inserts, chapters 4–5

**Owner:** Codex, then Claude review · **Effort:** 5 h + 1.5 h · **Depends on:** Task 25

**Ids:** `blowpipe-flame`, `bead-on-rod`, `fiber-blur`, `fiber-focus`, `microbe-round`, `microbe-long`, `microbe-spiral`, `three-drawings`, `pecia-quire`, `phone-beside-pile`, `piston-gap`, `engine-sketch`, `three-pins`.

**Acceptance:** as Task 25, plus the "not like" notes for `engine-sketch` and the microbes.

**Commit** `feat(library): inserts for chapters 4–5`.

### Task 27: Codex IB3: inserts, chapters 6–7

**Owner:** Codex, then Claude review · **Effort:** 5 h + 1.5 h · **Depends on:** Task 26

**Ids:** `grain-palm`, `page-heart-lungs`, `page-blood-drops`, `page-moldy-bread`, `page-apple`, `page-moon-flag`, `page-branching-tree`, `page-twisted-ladder`, `page-stretched-clock`, `foundry-facade-1370`, `foundry-facade-1480`, `foundry-facade-1600`, `chimney-quarter`, `mortality-curve`, `canal-map`, `envelope-past-showcase`.

**Acceptance:** as Task 25. The originality review names the flag, tree and clock risks explicitly. The facade signs are blank.

**Commit** `feat(library): inserts for chapters 6–7`.

### Final

### Task 28: Final staging, with no fallbacks

**Owner:** Claude · **Effort:** 6 h · **Depends on:** Tasks 20–27 and the user's animatic notes

**Files:** `fallbacks.py` (emptied; `gen.py` now fails if any fallback is used); all `staging_ch*.py`; the regenerated project.

**Acceptance:**
- `check2.ts`: 0 errors and 0 warnings in both aspects.
- Every fallback is replaced by its real asset.
- Stills of every part in both aspects in the gallery, looked at.
- Re-voice only the lines whose text changed.

- [ ] **Steps:** stage, generate, check, stills.
- [ ] **Commit** `feat(examples): A cópia de 1250 final staging`.

### Task 29: Final local render

**Owner:** Claude · **Effort:** 3 h, plus render time · **Depends on:** Task 28

**Files:**
- `core/examples/copy-1250/pt-BR/voice/*.wav` and their records, committed now (decision D2);
- `core/test/examples.test.ts`: add `copy-1250/pt-BR` to `EXAMPLES` and to the profile test (`pt-BR`, `16:9`, `story`, `words`).

**Acceptance:**
- `gizzy episode full` and `gizzy episode part 1…24`.
- `gizzy qa flashes` passes on all 25 videos.
- Contact sheets per part.
- The full video is ≥30 min and every part ≤90 s.
- `npm run verify` is clean with the new example.
- The user watches the final local version.

- [ ] **Steps:** render, QA, sheets, test, verify.
- [ ] **Commit** `feat(examples): A cópia de 1250 rendered locally (Qwen voices)`. The MP4s stay out of git (`*.mp4` is ignored).

### Task 30: Gemini voices (blocked: run only after the user approves)

**Owner:** Claude · **Effort:** 2 h, plus paid generation · **Depends on:** the user's explicit approval of the local video and of the Gemini cost

**Files:** `cast.py` (the Gemini column of §1 replaces the Qwen ids) and the generated `project.json` (`voice.provider: gemini`).

**Acceptance:**
- The cost estimate is shown and confirmed before anything runs.
- A 2-line audition per voice first, then the whole episode, once.
- A re-render of the full video and the parts.
- Until approval, **nothing in this task runs**.

---

## Order, owners and critical path

**Split:** 30 tasks.
- **Codex: 10** (Tasks 12–14, 21–27). Each ends with a Claude review and commit.
- **Claude: 20** (Tasks 1–11, 15–20, 28–30).

**Lanes:**
- **Codex** (sequential): 12 → 13 → 14 → 21 → 22 → 23 → 24 → 25 → 26 → 27.
- **Claude, engine:** 6 → 7, with 8, 9, 10 and 11 in parallel (no shared files).
- **Claude, cast:** 2 (audition) and 3 → 4 → 5.
- **Claude, JSON:** 1 → 15 ∥ 16 ∥ 17 → 18 → 19 → 20 → 28 → 29 → (30).

**Critical path to the first animatic:**
script v2.1 → Task 1 (6 h) → Tasks 15–17 in parallel (~6 h) → Task 18 (voices, after the Task 2 approval) → Task 19.
- That is about 2 working days of attended work, plus voice and render machine time.
- Task 2 runs on day 1, so the user's voice approval never waits on the generator.
- Wave-1 art and engine (Tasks 3–14) run alongside and should land before Task 19 renders. Anything that has not landed renders with its fallback and is listed in the animatic report, so it never blocks.
- The longest side chains are the engine (Task 6 → 7, ~16 h) and the Codex lane to PB2 (~13 h with reviews).

**Rough totals:** Claude ~95 h attended; Codex ~48 h, plus ~17 h of Claude review.

## Decisions for the user

- **D1. Series name** on the title card and in `series.pt-BR.json`. Proposal: none (the card shows the episode title "A cópia de 1250"). Otherwise a name the user gives.
- **D2. Voice WAVs in git:** commit them only with the final local render (Task 29), not the animatic's. The Fofo committed its voices; this episode is about 3× the lines.
- **D3. Handwriting:** the hands of the document inserts use the bundled Nunito with slant, weight and ink colour. Adding a handwriting font (OFL) would be a separate decision.
- **D4. English version:** out of scope. The generator keeps the text per language so an `en/` project can follow later, as with the Fofo.
