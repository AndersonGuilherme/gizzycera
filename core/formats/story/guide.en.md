# Story format guide (en)

A short animated story: scenarios (`scenario`) with drawn characters, an optional narrator (voice only) and
word-by-word captions. It fits "What if…?" ideas, curiosities, small comedies and made-up legends.

## Structure

Split the target duration into these parts (the times are proportional):

| Part | Share of the time | What happens |
|---|---|---|
| Hook | first 3 s | A question, an absurd situation or a surprising number that already shows the problem. |
| Setup | up to ~20% | Who the characters are and what the rule of this world is. |
| Escalation | ~50% | 2 to 4 turns, each with a bigger consequence than the last, each in a new scene. |
| Climax | ~15% | The worst moment or the big surprise. |
| Ending | last ~15% | A short resolution and a closing line that sticks (or a question for the viewer). |

- `chapters`: 3 to 6 short names that mark progress ("Hour 0", "Hour 3", "The plan", "The end").
- The ending answers the question opened by the hook.

## A good hook

- Concrete and visual within 3 s: "Imagine: the whole world's internet shuts down for a day."
- It opens a question only the ending answers. Never start with "Hi, today we're going to talk about…".
- The first line, 6 words at most, lands the hook; its `scene`'s `highlight` (up to 4 words, in CAPITALS) and `zoom-in`
  camera make it visual at once.

## Pacing

- The voice speaks about **2.2 words per second** in English, pauses included: 30 s ≈ 66 words, 60 s ≈ 132 words.
  Add up the words of all lines and stay within 10% of the target.
- **Conversation pace, not narration** (learned on "O Atchim do Fofo", 2026-11-29): lines of 3 to 10 words, direct
  ("My sneezes knock everything over!", not "My sneezes are so strong that they knock everything over."); the narrator
  only bridges.
- No ellipses for effect ("Measuring the wind...", "I could help... but"): the voice hesitates and the video drags. Use
  a period or "!". Stretching a word is fine ("Wiiind! Sooo much wind!").
- Each line has 3 to 12 words and one idea. A longer line needs a `beat` or a camera change in the middle.
- A long explanation becomes an exchange: split it into short lines between the characters, with the narrator linking
  the parts, instead of stretching one line.
- `text` is a caption: keep it short. What the voice spells out (numbers, acronyms, names) goes in `pronunciation`.
- A new scene every 5 to 10 s (every 1 to 3 lines). The screen never stays still for more than ~6 s without a
  change (scene, camera, reaction, HUD, big text).

## Craft

- Every character wants something, and something is at stake: say it early ("if the cat skips dinner, it sues us").
- Plant and pay off: a detail from the start comes back at the end (a callback) and rewards the wait.
- Close with a twist or a button: one last short, unexpected line after the resolution.

## Tone and dialogue

- Spoken, not written: "Wait…", "Look at this mess", never "In this video we will see…".
- The humor comes from the situation and from each character's personality (use the presets' `personality`).
- Do not describe what the screen already shows: point at the consequence.
- A long line is followed by a short reaction from another character.

## Characters

- At most 2 characters with a body in the same scene in 9:16, and 3 in 16:9. Whoever speaks (except the narrator)
  is on stage.
- The narrator is a character without a `rig` (id `narrator`), with a voice and `defaultExpression: "neutral"`.
- A new character uses a rig and only the listed parameters. Its English `voice.style` starts with
  "Speak in natural American English, …". Never ask in `voice.style` or in the text for slow or drawn-out speech: the
  voice pace is adjusted on its own.
- Restrained motion: a strong gesture (`celebrate`, `hand-on-head`, `hands-on-mouth`) only at an emotional peak.
  Otherwise `explain`, `point`, `think` or `neutral`, with `happy`, `neutral` or `thinking`. The same expression for
  at most 3 lines in a row.
- Sneeze: the `sneeze-elbow` pose (into the elbow, the eyes stay in sight), never `hands-on-mouth`. On the `gizzy`
  rig the arm covers the nose and the mouth; on `lia-style`, with its short arms, only the mouth and the chin.
- Listeners react: fill `reaction` on the important lines. Use `look` on purpose (`camera` when talking to the
  viewer, `other` when talking to the other character).

## Scenes

- Every scene is a `scenario`. Use a vector background (`background.vector`) or copy a scene preset and fill
  `characters`.
- Vary the camera: `zoom-in` on the hook, `follow` the speaker, `pan` for time passing, a gentle `shake` only for tension.
- Effects sparingly (`rain`, `snow`, `fire`, `vignette`, `tint`), always serving the moment.
- `hud` for counters that change (hour, day, panic level); declare the scene again to change the value.
- `highlight`: up to 4 words. No text may leave the safe area: short texts fit.

## Scene elements

- Use `props` and `extras` (animals) in the `scene` to show what the story talks about: the kite of a kite festival,
  the cat of a cat story. Use 1–3 elements per scene, and only ids from the library list (at the end of this request).
  Each element names its library item (`prop` or `animal`) and gets its own `id`: `{ "prop": "kite", "id": "kite", "position": "right" }`.
- A line or a beat changes elements by `id` (`"props": [{ "id": "kite", "position": "left" }]`; `"remove": true` takes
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
  hold anything. A beat changes the mood mid-scene with only what changes (`"crowd": { "mood": "cheering" }`: the crowd
  stays where it is) and the change is smooth: `sad` sits on the grass, heads down; `cheering` jumps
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
  video (a calm lesson, a funny story, a tense turn), never by taste alone.
- One bed under the whole video is usually enough: set `project.music` to `{"track": id}` in the answer. Change it
  only at a real turn of mood, with `music` on that line (`{"track": id}`, or `false` to stop it), at most once every
  60 seconds and never on two lines in a row.
- Never set `file` (the person's own music is theirs to choose) or `volume`.

## Accessibility and safety

Viewers with photosensitive epilepsy, vestibular disorders or motion sickness watch these videos too.

- `shake` at most once per tense moment, never on two lines in a row (leave a line between shakes), with
  `intensity` 1 at most (0.5 to 0.8 is usually enough). Never a shake and a `zoom`, `pan` or `follow` in the same second.
- Camera moves are slow and eased: give a `zoom-in`, `zoom-out`, `pan` or `follow` a scene of 2 s or more, and leave
  `easing` as `smooth`. Never ask for spinning, strobing, flashing or blinking lights, lightning flashes or fast
  alternating bright and dark scenes, and never a flashing saturated red.
- When the idea mentions children or a sensitive audience, set the project's motion to gentle (`"motion": "gentle"` in `project.json`) and use no `shake`.

## Voice and pronunciation

- Give a short intention-based `direction` (up to 120 characters) where the delivery matters: "deflated, avoiding Nina's eyes; a small pause first", never a generic label.
- A sneeze is a line with no voice: `"performedBy": { "sfx": "sneeze-big" }` (`sneeze-tiny`, `sneeze-small`, `sneeze-big`); the caption shows its `text` ("ACHOO!").
- A silent line (`"performedBy": { "silence": 3 }`, 0.5 to 6 s) gives an action or an end card time on screen, with no speech: no voice, no sound, no caption; its `text` may be empty or carry the `[spans]` of its beats (never shown).
- Write acronyms normally in `text` and, when the voice would misread them, the spoken form in `pronunciation`.
- Numbers: digits in `text`, spelled out in `pronunciation` when the reading is ambiguous.
- Short questions with the key word at the end ("All of that in one day?").
- The number of `[spans]` in the text equals the number of `beats`. Use beats only when something changes mid-line.

## Originality

The story, characters, lines and jokes are original. Never imitate, copy or reference any specific existing video,
channel, creator, show, film, game or character.
