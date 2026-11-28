# Living scenes — backlog (user request, 2026-11-28)

Status: noted, to be designed (brainstorming → spec) after the voice and layout work.

User (pt-BR): "hoje os vídeos são muito estáticos, exemplo do vídeo do cartoon: o assunto é pipa, mas nem aparece pipa no desenho. Precisamos criar formas de interação com o cenário também. Bem como animais, objetos. Podemos criar uma gama de artifícios para serem usados nos vídeos."

## What is missing today
- Scenes are a background + characters + text/effects. The story's objects never appear (Fofo's Big Sneeze talks about kites; no kite is drawn).
- Characters cannot hold, throw, point at or touch things; nothing in the scene reacts (wind, a door, a ball).
- No animals or props library; no movement paths across the scene (walk in/out, fly, fall, bounce).

## Ideas to design
1. **Props library** (chalk/giz style, original, typed domain data like backgrounds): everyday objects (kite, ball, book, phone, umbrella, balloon, gift, food, tools…), nature (flowers, trees in the foreground, clouds that move), vehicles, school/office items. Colour parameters like characters.
2. **Animals** (original designs, same rig ideas: idle, walk, react): cat, dog, bird, fish, bunny, cow, firefly…; usable as cast members (with or without a voice) or as scene extras.
3. **Interaction beats** on lines: `hold`, `give`, `throw`, `point-at`, `pick-up`, `drop`, `look-at`; attach a prop to a character's hand anchor; react poses.
4. **Motion paths**: enter/exit, walk to a mark, fly along a curve (kites in the wind, birds), fall with bounce, float; easing presets; physics-lite (wind strength drives kites/leaves/hair).
5. **Scene reactions**: wind gusts move trees/kites/leaves, rain puddles, lights on/off, doors open, objects shake on a sneeze/explosion; ambient life (birds crossing, clouds drifting) per background.
6. **Crowds/extras**: simple background people/animals to make places feel alive.
7. **Script and Studio**: beats chosen in the Script editor per line (picker with previews), AI script generation (P2) aware of props/animals/interactions so stories naturally use them; `check` rules (prop on screen, path inside the frame, overlaps).
8. **Quality gates**: per-prop/animal sheets (like CharacterSheet), stills review, and updated examples (the sneeze-kite cartoon showing actual kites flying after the sneeze).

Originality: everything drawn in-house; no copies of existing shows' characters, props or scenes.

## Public catalog on the site (user request, 2026-11-28)
"No site, mostre o catálogo de criaturas, cenários, objetos, animais quando tudo tiver pronto. Quero que o usuário possa ver todos."
- When the living-scenes library is ready, the landing site gets a catalog (e.g. `site/catalog/` or a section) showing EVERY item: character presets per era, creatures, backgrounds (with palettes), props/objects, animals, scene presets, effects — each with its name (pt-BR/en), id to use in a script, and a preview image (animated where useful).
- Generated from core's real data (a `gizzy catalog` build step that renders stills/thumbnails from the rig/background/prop registries), never maintained by hand, so it can't drift; filters/search by type and era; light enough (webp thumbnails, lazy loading).
