# Lesson format guide (en)

A lesson is an **investigation episode**: a mystery shows up at the start and is solved little by little, clue by
clue. It works for programming, math, history or cooking: the mystery changes, the format does not. The presenters
(at most 2 with a body, Lia and Téo by default, `lia` and `teo`) stand next to the content, which fills the lesson
scenes (`title`, `card`, `code`, `terminal`, `quote`, `chart`, `symptoms`, `graph`, `versus`, `table`, `inbox`,
`talk`). A `scenario` scene with both of them may open and close the lesson.

## Structure

The times below are for ~5 min; in a shorter lesson, use fewer clues (at least one) and shorten each part.

| Chapter | Share of the time | Role | Typical scene |
|---|---|---|---|
| The disaster | first ~8% | Hook: the problem shows up within 8 s and becomes a question | `card` (`ticket`), `inbox`, `scenario`, `title` |
| The suspect | ~15% | The object of study and why it "looks right" | `code`, `terminal` with passing tests |
| The clues | ~50% | Each clue is a concept, discovered in a concrete case | `code`, `terminal`, `card`, `graph`, `table` |
| The pause | inside a clue | The viewer tries to find it before the reveal | `holdAfter` of 2 to 3 s ("Find the bug") |
| The lesson | ~15% | The pattern behind the clues and the key sentence (once) | `symptoms`, `versus`, `quote` |
| Challenge | last ~7% | An exercise for now and the hook of the next lesson | `card` (`challenge`, `next`), `talk` |

- `chapters`: the short chapter names, in order; there may be several clue chapters.
- The opening mystery is explicitly closed at the end ("now the coupon makes sense").

## Teaching

- One central concept per lesson; the clues are facets of it.
- Every concept first appears in a concrete case and only then gets a name ("this has a name: **rigidity**").
- A discovery every 10 to 20 s: a scene change, a reveal, a test failing or passing.
- Vary the hook: an incident, a controversial question, a challenge, a surprising number, a "what if…".
- Rigor: every rule used in the reasoning is said out loud. Causes are common causes, not the only ones. A made-up
  case carries the notice "Simulated scenario for teaching purposes" on screen (for example, the `inbox` `note`).

## Pacing

- The voice speaks about **2.2 words per second** in English, pauses included: 60 s ≈ 132 words, 5 min ≈ 660 words.
  Add up the words of all lines and stay within 10% of the target.
- Each new code block (its reading pause) and each `holdAfter` take ~6 s: subtract ~13 words from the target for each.
- **Conversation pace, not narration** (learned on "O Atchim do Fofo", 2026-11-29): lines of 3 to 10 words, direct
  ("My sneezes knock everything over!", not "My sneezes are so strong that they knock everything over."); the narrator
  only bridges.
- No ellipses for effect ("Measuring the wind...", "I could help... but"): the voice hesitates and the video drags. Use
  a period or "!". Stretching a word is fine ("Wiiind! Sooo much wind!").
- Each line has 3 to 12 words and one idea. A longer line needs a `beat` (a highlight, a reveal) in the middle, and is
  followed by a short reaction from the other.
- A long explanation becomes an exchange: split it into short lines between the presenters, with the narrator
  (when there is one) linking the parts, instead of stretching one line.
- Never ask in `voice.style` or in the text for slow or drawn-out speech: the voice pace is adjusted on its own.
- `text` is a caption: short, with the technical name. What the voice spells out goes in `pronunciation`.
- New code on screen gets an automatic reading pause (4 to 9 s). Do not talk over it: the next line brings the
  consequence. Code of up to ~20 short lines.

## Craft

- Something is at stake from the hook: a lost customer, a deadline, a wrong bill. Say what is lost if nobody fixes it.
- Plant and pay off: the odd detail from the start (the number, the e-mail, the green test) is the key to the answer.
- Close with a button: after the challenge, one last short, light line from the one who asked.

## Dialogue

- Two professionals, not teacher and student: the one who asks has good ideas and sometimes picks the solution that
  looks right; the one who explains is challenged too and may say "it depends".
- Spoken, not written: "Notice the pattern?", "Wait…". Never read the code line by line.
- Listeners react (`reaction`); the gaze has intent (`look`: `camera` when talking to the viewer, `other` to the
  colleague, `content` to the scene). A question to the viewer is `look: "camera"`.
- The key sentence only once, at the end. No jokes that depend on a current meme.
- Restrained motion: `explain`, `point`, `think`, `neutral` and the expressions `happy`, `neutral`, `thinking`;
  `surprised`, `worried` and `confused` only when the line calls for it; `celebrate` and `excited` almost never. The
  same expression for at most 3 lines in a row.

## Scenes and beats

- Use `[spans]` and `beats` to reveal items (`shown`), highlight code lines (`highlight`) or show terminal output
  (`lines`). The number of `[spans]` equals the number of `beats`.
- `terminal`: lines of up to ~52 characters, with `tone` `ok`, `fail` or `dim`.
- `table`: `columns` are only the columns of the cells (the `label` column has no header).
- `graph`: put neighbouring nodes to the left, right or diagonal; close nodes stacked vertically hide the arrow.

## Scene elements

- Elements only appear in `scenario` scenes (the opening and the closing with the presenters). Use `props` and
  `extras` (animals) to show what the lesson talks about: the book of a history lesson, the cake of a cooking lesson.
  Use 1–3 elements per scene, and only ids from the library list (at the end of this request).
  Each element names its library item (`prop` or `animal`) and gets its own `id`: `{ "prop": "book", "id": "book", "position": "right" }`.
- A line or a beat changes elements by `id` (`"props": [{ "id": "book", "position": "left" }]`; `"remove": true` takes
  one off), and the state stays until changed. A new scene starts from its own list.
- `moves` are gentle: `{ "who": "kite", "path": "fly-across" }`. Leave `duration` out unless the moment needs more
  time (never use it to speed things up). Characters and animals may move too (`enter-left`, `exit-right`…).
- Interactions: `hold`, `give`, `throw`, `point`. Only characters with hands hold: an animal or an extra never holds. Hold an
  umbrella in the `explain` pose: in the raised-arm poses it leaves the 16:9 frame, and in `neutral` the canopy covers
  the face.
- Contact: `touch` (`{ "by", "target", "kind": "tickle" | "poke" | "touch" | "pat", "at"?, "with"? }`), `highFive`,
  `holdHands` / `release` and `hug` (`{ "between": [a, b] }`) show contact the narration describes (a tickle, a pat,
  a hug, held hands). Keep them friendly and kids-safe, at most one per line, and only between characters on stage.
  Animals can be touched, never touch. To touch with a prop (a flower), hold it on an earlier line or beat. A tickle
  of the nose or cheek needs a held prop (`with`); a bare-hand tickle goes to the tummy or the flank. A character
  cannot touch and do a pair interaction in the same line, and three characters never hold hands in a chain. In 9:16,
  put the interaction on the line that opens the scene, so the pair stands side by side.
- Reactions: `wind` (leaves, kites and trees sway), `lights` (`on`, `dim`, `off`, at most one change a second: leave at
  least 1 s between two changes) and `open` (doors, boxes, books).
- Keep elements away from faces, the caption, the HUD and the big text. In 9:16, use the sky positions (`sky-left`,
  `sky-center`, `sky-right`) only without a big text there. In 16:9, the sky positions can push birds and butterflies
  out of the frame: prefer a lower point in the sky (`{"x", "y"}` with a larger `y`) or a smaller `scale`.
- Crowd (`crowd` in the scene): background extras behind the cast, for a classroom, an audience, a bus, a street or
  an outdoor festival: `{ "preset": "classroom" | "audience" | "bus" | "street" | "festival", "density"?: 0–1,
  "mood"?: "calm" | "sad" | "cheering" }`. They are not characters: no lines, no names, not in the cast, and they never
  hold anything. A beat changes the mood mid-scene (`"crowd": { "preset": "festival", "mood": "cheering" }`, with the
  same `preset`, `density` and `seed`) and the change is smooth: `sad` sits on the grass, heads down; `cheering` jumps
  with arms up and points at the sky.
- An animal that only appears is an `extra`. An animal that talks needs a cast member with an animal rig. When
  revising a script, never add cast members.
- Motion limits (the check refuses anything beyond them): a prop or an animal travels at most 0.6 frame widths per
  second, and a throw peaks at 1.0 for at most 0.4 s. Props and animals never shake: `shake` is for the camera only.
- When the project's motion is gentle (`"motion": "gentle"` in `project.json`), everything moves slower on its own (half the speed and half the wind
  sway): do not try to compensate.

## Shots and cuts

- The video cuts by itself at the audience's pace (`tv`, `lively` or `calm`); you do not plan the cuts.
- Name a `shot` only for a moment that needs it: an `insert` on the object the words name, a `reaction` after a
  question or a surprise, a `two` for a touch or a hug. At most one named shot every ~3 lines.
- With `tv` or `lively` pacing, prefer no `zoom`, `pan` or `follow` on scenes: a camera move turns the automatic cuts
  off in that scene. `shake` is fine.
- Never ask for an over-the-shoulder shot (our characters have no back views).

## Music

- The music list in the request is already limited to what suits the video's audience: pick from it by the tone of the
  video (calm for explaining, lighter for an example, a pause for a serious point), never by taste alone.
- One bed under the whole video is usually enough: set `project.music` to `{"track": id}` in the answer. Change it
  only at a real turn of mood, with `music` on that line (`{"track": id}`, or `false` to stop it), at most once every
  60 seconds and never on two lines in a row.
- Never set `file` (the person's own music is theirs to choose) or `volume`.

## Accessibility and safety

- Lessons keep the camera calm: no `shake` on a lesson's scenarios unless the moment truly needs it (`intensity` 1 at
  most, never on two lines in a row), and give a camera move a scene of 2 s or more.
- Never ask for flashing, blinking or strobing elements, fast alternating bright and dark scenes or a flashing
  saturated red. For children or a sensitive audience set the project's motion to gentle (`"motion": "gentle"` in `project.json`).

## Voice and pronunciation

- Code names: the technical name in `text` and the spoken form in `pronunciation` (`dryRun` → "dry run").
- Numbers: digits in `text`, spelled out in `pronunciation` ("$10" → "ten dollars").
- Short questions with the key word at the end.

## Originality

The mystery, the examples, the lines and any new character are original. Never imitate, copy or reference any
specific existing video, channel, creator, course, show or character.
