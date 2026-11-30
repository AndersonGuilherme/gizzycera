import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box } from '../../../src/domain/layout/Box.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import { ScreenLayout, screenOptionsOf } from '../../../src/domain/scenario/ScreenLayout.ts';
import { Stance } from '../../../src/domain/scenario/Stance.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { StoryScreen } from '../../../src/domain/script/StoryScreens.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const VERTICAL = AspectRatio.of('9:16');
const SIXTY = 'x'.repeat(60);
const PHONE: StoryScreen = {
  kind: 'phone', owner: 'Vovó Lia', notification: { app: 'Recado', text: SIXTY }, video: { title: 'A pipa mais alta' },
  bubbles: (['them', 'me', 'them', 'me'] as const).map((from) => ({ from, text: SIXTY })),
};
const NEWS: StoryScreen = { kind: 'news', source: 'Jornal do Bairro', headline: 'Pipa gigante assusta passarinhos e alegra o parque'.slice(0, 80) };
const CASTS: Readonly<Record<string, ScenarioScene['characters']>> = {
  one: [{ character: 'ana', position: 'center' }],
  two: [{ character: 'ana', position: 'left' }, { character: 'beto', position: 'right' }],
};

const sceneOf = (screen: StoryScreen, characters: ScenarioScene['characters']): ScenarioScene => ({ type: 'scenario', background: { vector: 'field' }, characters, screen });
const headsOf = (scene: ScenarioScene): Box[] => Placement.for(scene.characters, VERTICAL, scene.together).map((spot) => Stance.standard().headBoxFor(spot));

const SCREENS = [['phone', PHONE], ['news', NEWS]] as const;
const CASES = SCREENS.flatMap(([name, screen]) => Object.entries(CASTS).map(([cast, characters]) => ({ name, screen, cast, characters })));

for (const { name, screen, cast, characters } of CASES) {
  test(`9:16: the ${name} screen with ${cast} character(s) is clear of every head`, () => {
    const scene = sceneOf(screen, characters);
    const { panel, boxes } = ScreenLayout.for(screen, VERTICAL, screenOptionsOf(scene, VERTICAL));
    const frame = Box.of('painel', panel);
    assert.deepEqual(headsOf(scene).filter((head) => head.overlaps(frame)), []);
    assert.deepEqual(boxes().overflowingTexts(), []);
  });
}

test('9:16: a screen that cannot clear the heads even shrunk is an error-level problem naming the kind', () => {
  const flagged = ScreenLayout.for(NEWS, VERTICAL, { hud: true, ceiling: 500 }).boxes().overflowingTexts();
  assert.deepEqual(flagged.map((box) => box.label), ['tela (notícia: sem espaço acima das cabeças)']);
});

test('9:16: a phone short of room drops its tile, then its oldest bubbles, and keeps the newest', () => {
  const room = ScreenLayout.for(PHONE, VERTICAL, { ceiling: 800 });
  const texts = room.items.filter((item) => item.role.startsWith('bubble')).length;
  assert.ok(texts < 4 && !room.items.some((item) => item.role === 'tile'), `${texts}`);
  assert.deepEqual(room.boxes().overflowingTexts(), []);
});

test('16:9 ignores the heads: the same panel as without them', () => {
  const horizontal = AspectRatio.of('16:9');
  const scene = sceneOf(PHONE, CASTS.two!);
  assert.deepEqual(ScreenLayout.for(PHONE, horizontal, screenOptionsOf(scene, horizontal)).panel, ScreenLayout.for(PHONE, horizontal).panel);
});
