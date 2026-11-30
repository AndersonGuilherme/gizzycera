# Direction and pace — design (phase 2, extended)

Status: design, approach approved by the user (2026-11-29). Extends phase 2 of `2026-11-28-living-scenes-design.md` (the library work stays as designed there). Research behind it: `docs/research/2026-11-29-referencia-canal-youtube.md` (§3.1 has the measured numbers).

## Intent and why
The user studied a successful pt-BR animated channel and found what makes it watchable, next to which our videos feel slow and static:
- its voices speak ~2.2–2.4 words per spoken second in short lines; our Qwen v2 pt-BR measured **1.2** ("arrastado", the user's complaint since the voice work);
- it cuts to a new shot every ~2.5 s (wide, close-up, insert of an object, reactions); ours holds one framing for ~19 s;
- a continuous music bed sits under the voices; ours has silence between lines;
- long episodes follow a series structure (cold open, title card, chapters, closing recap and a question to the audience) with in-story screens (phone, messages) and a few fixed on-screen gauges.

**The user's rule:** we borrow *technique* only — speech speed and style, cut rhythm, camera grammar, episode structure. **Our art, library, characters and look stay ours**; nothing of their drawing style, characters, titles, brand or scripts is copied. **Every video is a long episode** (user, 2026-11-29): kids' cartoons too — the short ones so far were tests. The audiences differ (kids vs. general), not the length. **Workflow the user described:** an episode is published on Instagram **in parts** (9:16 cuts), each one asking the audience for suggestions; at the end the parts are **joined into one complete video for YouTube** (16:9).

## Decisions taken with the user
- **Order:** voice → music → cuts → series kit → library (phase 2 library as already designed).
- **Cuts (option C):** automatic shot planning by default, from the script; a named shot on a line or beat overrides it. Pacing preset per format.
- **Voice (option B):** shorter lines and leaner delivery (text/prompt side) **plus** a measured correction: after generation, Whisper measures words per second; a line below target is sped up without changing pitch, capped at 1.25×; `check` warns about slow lines.
- **Music:** only sources whose licence allows redistribution in an open-source repo. A bundled pack of **CC0 only** tracks (FreePD for music; Kenney / OpenGameArt CC0 items for effects), each with a manifest entry (source URL, author, licence, sha256) and a test that fails on any non-CC0 entry. Plus **"use my own music"**: a file the person provides and is responsible for (the app says so). Rejected: Pixabay (licence forbids distributing the files as-is), Incompetech/Kevin MacLeod (CC-BY in every video, frequent Content ID claims), YouTube Audio Library (YouTube-only). Procedural music by code: later, not now.
- **Ducking:** the music lowers automatically while someone speaks.
- **Pacing by audience** (all episodes long):

| | General audience | Kids |
|---|---|---|
| Cuts | `tv`: a shot every ~2.5 s | `lively`: ~4 s; in `motion: gentle` ~6 s |
| Voice | ~2.2 words/s spoken, short lines | ~2.0 words/s |
| Music | continuous bed, ducked | same, lighter level |

- **Episode in parts (user, 2026-11-29):** each episode is **one project** in the system; the person can stop and continue creating it where they left off. **The creator chooses** how it is made:
  - **whole script first** — the full episode is written and rendered at once (it can still be cut into parts for Instagram);
  - **part by part, following the audience** — the person publishes a part, pastes the audience's suggestions, and the AI writes the next part from the earlier parts plus those suggestions.
  
  Each part can be exported as an Instagram cut (9:16) with a "Parte N" card and a closing call for suggestions ("o que acontece agora? comenta!").
- **Full YouTube render (user: "exata, com possibilidade de recriar partes"):** the full 16:9 video is the **exact join** of the parts as published (same voice takes, same shots, same timing), minus the per-part cards and calls, plus one hook, one title card and one closing. A part may still be **re-made** (edit lines, re-voice, re-cut) when the person wants; the app marks a published part that changed since publishing.
- **Series kit:** episode in blocks — cold open (20–30 s) → series title card (name + the episode's question, identity defined by the person) → chapters → closing (recap + question to the audience). In-story screens (phone, message, news) and optional fixed gauges (counter, meter, "DAY N") drawn in our style. An AI guide for writing long episodes in this rhythm (short lines, several characters plus a narrator).

## Goals
1. pt-BR speech that sounds natural in pace: median ≥ 2.0 words per spoken second on the Fofo remake and a new long sample, without pitch change or clipped words (Whisper word check passes as today).
2. A music bed under every video unless turned off, from the audited CC0 pack or the person's file, ducked under speech.
3. Shot changes at the format's pace, chosen automatically and sensibly (who speaks, what object matters), overridable per line/beat.
4. A long-episode template the AI and the Studio can fill end to end.
5. Then the phase-2 library (~80 objects, ~20 animals, 8 creatures, ambient life) — unchanged scope; inserts make objects matter on screen.

## Non-goals
- Copying the reference channel's look, 3D style, characters, title formulas verbatim, vignette or merchandise ideas.
- New TTS providers (Gemini TTS is not added in this work).
- A music editor, beat-sync, or AI-generated music.
- Over-the-shoulder shots that need back views of characters (our rigs are front/three-quarter): replaced by a **two-shot** and **reaction** shot (controller's call).

## Anti-goals (failure even if it works)
- Any bundled audio without a verifiable redistributable licence.
- Cuts that land mid-word, cut to an empty or meaningless framing, or flash (cut frequency stays far under W5's 3/s flash guard; brightness jumps between shots follow the existing flash guard).
- Speech that gets faster but robotic, pitch-shifted, or loses words.
- Music louder than the voice, or a person's own music silently bundled or uploaded anywhere.
- Long episodes that are just long: no hook, no structure.

## Constraints
- Architecture rules unchanged (English code, layered + depcruise, ≤150-line files / ≤20-line functions, registries not switches, i18n pt-BR/en, every new project field optional, domain tests).
- Remotion 4.0.545; the Studio `<Player>` preview shows the same shots and music.
- Offline after setup; the CC0 pack ships in core (size budget: builder's call, keep the installer reasonable — a few dozen tracks, compressed).
- W5 motion/flash rules and W2 clearance apply to shots: a close-up must keep captions/HUD clear and not push a face under them.
- Voice cache keys must include the speed correction so changing it regenerates only what changed.

## The design

### 1. Voice pace
- **Target per audience and language** in the domain (`speechPaceOf` today is a planning estimate of 1.8 pt-BR / 2.2 en; it becomes the target per format and language, with a measured-rate concept separate from the planning one).
- **Text side:** the AI format guides ask for short lines (≈3–12 words, one idea each) and dialogue split across characters; LineDelivery keeps emotion instructions but drops ones that slow speech ("devagar", long pauses) unless the line asks for it; default `linePause` per audience (shorter inside a dialogue exchange, longer at a scene change, as today's rules).
- **Measured correction:** after a line's voice is generated, words-per-spoken-second is measured (Whisper timings, already used for retakes). Below target, a pitch-preserving time-stretch (WSOLA or equivalent, in-process, no new runtime download) speeds it up to the target, capped at 1.25×. Stored in the voice record; the cache key includes the factor.
- **`check`:** warns on a line whose measured pace is below 85% of target after correction (cap hit) and suggests splitting/shortening.
- A per-project / per-character override (`voice.pace`) for characters meant to be slow (an old turtle).

### 2. Music
- `core/library/music/<id>.ogg` (or opus) + `manifest.json` entries `{ id, names pt-BR/en, mood tags, bpm?, loopable, source, author, licence: "CC0-1.0", url, sha256 }`; a test rejects any licence other than CC0-1.0 and any file missing from the manifest. Effects added the same way (existing `public/sounds` get their provenance recorded too; anything unprovable is replaced).
- Script/project data: `music: { track | file, volume?, from?(line id) }` at project level and optionally per scene/chapter; `music: false` turns it off. Default: a mood-matched track picked by the AI (it sees the manifest tags) or the person.
- Mixing: loop or trim to the video, fade in/out, **ducking** from the line segments (speech intervals known from the timeline): bed at a base level, lowered by a fixed amount during speech with short ramps. Done as a volume curve in the Remotion audio layer (preview and render alike).
- Studio: a music picker with preview, "use my own file" with the responsibility notice; the catalog lists the tracks with their licence.

### 3. Shots and cuts
- **Shot types:** `wide` (the scene), `close` (a character's head and shoulders), `medium` (a character waist-up), `two` (two characters), `insert` (a prop or animal), `reaction` (close on the listener). A shot is a framing computed from the stage geometry the engine already has (StageFrames: character and prop boxes per frame) — no new art.
- **Automatic planner** (domain, pure, tested): from the timeline segments, the stage state and the pacing preset, it places cuts on safe points (between words / at line starts, never mid-word, from Whisper or alignment timings) choosing: scene opening → wide; speaker → close/medium; a prop entering, moving or held → insert; a question → reaction on the listener; alternation rules so the same shot does not repeat back to back; fewer cuts in `gentle`.
- **Overrides:** `shot` on a line or beat (`{ type, who? }`), `pacing: "calm" | "lively" | "tv"` on the project; existing camera moves still work (a move runs inside its shot; a scene with an explicit camera move keeps it unless the person adds shots).
- Safety: cuts are hard cuts (no motion); W2 clearance validated per shot; in `gentle` minimum shot length is longer.
- **Visible cut (added 2026-11-30, final review C1):** two shots in a row must differ visibly. A non-wide shot zoomed under 1.3, or within 1.3× the zoom of the shot before in its run with its centre within 10 % of the frame of it, does not ship as a near copy: a close-up opens to a medium, anything else turns wide (and merges away when the shot before is wide). W2 in a shot means: the subject's boxes (heads, or an insert's element) stay wholly inside the frame and off the text; every other face on screen stays off the text and may be cropped by any frame edge or pushed off it.

### 4. Series kit (long format)
- An **episode template**: blocks `hook`, `title`, `chapter`×n, `closing`; the script editor and AI fill it; the title card is a component in our style using the series name/question the person sets (no imitation of any channel's vignette).
- **In-story screens:** phone (chat bubbles, notification, a video tile), message card, newspaper/news card — components in our style, data-driven text.
- **Gauges (optional, per series):** counter, meter, "DAY N" card, fixed position, W2-aware.
- **AI guide** for long episodes: hook first, short lines, characters plus narrator, chapter beats, closing question; uses the library ids, shots and music tags.
- Format: a new project format for the long episode (or a flag on `story`) — builder's call, keeping existing projects valid.

### 5. Library (phase 2 as designed)
Unchanged from the living-scenes design, now benefiting from inserts.

## Examples and quality
- Re-voice and re-cut "O Atchim do Fofo" (pt-BR and en) with the new pace, music and shots; measure words/s and cuts/min with the `assistir-video` skill as an acceptance check.
- A new **original** long sample episode (~8 min) made with the series kit, our characters, our story.
- User approves voice pace and the music pack by ear (contact sheets/listening galleries in `~/giz/galeria/`, like previous batches).

## Settled after the builder check (controller's calls, user may override)
- **Data:** an episode project holds an ordered list of parts (each part = a range of lines with its own id, status draft/published and a published fingerprint of its lines, voices and shots). No project per part.
- **Two aspects:** the 9:16 part is staged with the existing per-aspect layout (`Project.inAspect`, scenario layout per aspect); the shot planner and W2 clearance take the aspect as input, so shots are computed per aspect. "Exact join" means same lines, voices and timing; framing in 16:9 is the 16:9 plan.
- **Part length:** target 60–90 s (Reels); `check` warns above 90 s. Suggestions are pasted by hand (no Instagram API). The AI sees the earlier parts' scripts in full while they fit the token budget, otherwise a running summary kept in the project.
- **Hook, title, closing of the full render:** new, short blocks the AI writes when the episode is complete (the person can edit); part 1 opening may be reused as the hook.
- **Audience:** new optional project field `audience: "general" | "kids"` (wizard asks for new projects) that picks the default pacing, voice target and music level. `motion: gentle` stays independent (kids default to it, can be changed).
- **Existing projects don't change silently:** without `audience`/`pacing`/`music`, a project keeps today's behaviour (`pacing: "calm"` = no automatic cuts, no music bed). New projects get the audience defaults. `lesson` keeps its lesson frame; it may opt in.
- **Speech measure:** words per spoken second = words ÷ time from the first word's start to the last word's end, minus internal silences longer than 0.25 s. Correction order: (1) shorten internal silences over 0.4 s down to 0.4 s, (2) pitch-preserving stretch capped at 1.25× (cap firm; goal 1 relies mainly on the text side — shorter lines and leaner delivery instructions).
- **Which voices:** the correction applies to every generated voice (Qwen, Kokoro, cloud providers); **never** to the person's own recordings. It sits after generation and the Whisper retake, before the voice store; its factor is part of the cache fingerprint.
- **Series:** a `series.json` shared by the episodes of a series (name, title card identity, gauges, default cast, music, audience); an episode refers to it and may override. Studio: a simple series picker/editor in the project wizard.
- **Music across parts:** each Instagram part fades the same episode track in and out; the full render plays one continuous bed across part boundaries.

## Left to the builder
Time-stretch algorithm and where it runs; exact ducking levels and ramps; shot framing math and the planner's scoring; manifest schema details and audio codec; the exact track list (CC0 only, variety of moods: happy, curious, tense, sad, adventure, calm); naming of the long format; component layout of screens and gauges within the existing style.

## Added 2026-11-29: character-to-character interactions (user)
The user saw that "A Nina fez cosquinha no nariz dele" shows nothing on screen and asked for interactions between characters. They chose **all** of them, which overrides the living-scenes non-goal "no hugging choreography":
- **Touch interactions:** reach (an arm, with or without a held prop, goes to another character's nose, head, shoulder or hand), with tickle, poke, touch and pat-on-the-head motions, and the **target's reaction** (nose twitch, scrunched face, giggle, flinch).
- **Two-character interactions:** high-five, hug and holding hands, with both bodies coordinated.
- The W5 motion limits and W2 clearance apply.

Its own plan comes right after the music plan and before the TV cuts, so the close-ups can show these moments. It needs its own short design pass when that plan is written.

## Added 2026-11-29: Gemini voice provider (user)
After hearing a Gemini 3.8 Flash TTS test, the user asked for: **people with a Gemini key can choose Gemini as their voice; people without one keep the local voices we already have** (Qwen/Kokoro). This overrides the non-goal "New TTS providers (Gemini TTS is not added in this work)".
- A new voice provider `gemini` (model `gemini-3.8-flash-tts`) with the same treatment as ElevenLabs and Fish:
  - the key comes from the existing key store, which already holds the Gemini key used for text and images;
  - the cost is shown and confirmed before generating, and cancelling stops the run;
  - the key is never logged or shown.
- Each character picks one of Gemini's prebuilt voices. Each line's delivery (emotion, pose, punctuation, the paced conversational style) goes as the style instruction. The speed correction and the audience pauses apply as for every generated voice.
- Without a Gemini key, the option is visible but disabled, with a hint to add a key. Nothing changes for local voices.

Its own small plan comes right after the music plan.

## Order update (user, 2026-11-29)
Order: music (closing) → character interactions → TV cuts → series kit → library → **Gemini voice provider last**. When everything else is done, the final "O Atchim do Fofo" is voiced with Gemini **once**: it is a paid voice, so it is not used for intermediate versions. Until then the local Qwen voice is used.

## Run to the end (user, 2026-11-30)
After the interactions plan, the remaining plans run back to back without stopping for approval: TV cuts → series kit → library → Gemini voice. The Fofo story is then **rewritten as a full episode of at least 5 minutes**. It uses the series kit (hook, title card, chapters, closing), the new interactions, the cuts and the music, and stays in the same original world (Fofo, Nina, Pino, the kite festival). It is voiced with Gemini **once, at the very end**. The user still gets shown the interaction sheet and short clips along the way, without the run stopping for them.

## Next, after the Fofo episode is published (user, 2026-11-30)
Two requests, to be brainstormed and planned after the Fofo episode ships:
1. **Write the script by chatting inside the app.** A conversation in the Studio, like the user's chat with the coding assistant: the person describes the idea, the AI asks and proposes, and the script or the next part comes out of the conversation. It uses the person's own AI key.
2. **Key setup that explains itself.** Each AI key field links straight to that provider's page for creating a key. A short explainer says how to create it and what the app uses it for (script writing, Gemini voice, images…).
