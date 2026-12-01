import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deliveryStyle } from '../../../src/domain/speech/LineDelivery.ts';
import { Language } from '../../../src/domain/values/Language.ts';

type More = { expression?: string; pose?: string; direction?: string };
const line = (text: string, more: More = {}) =>
  ({ text: () => text, expression: () => more.expression, pose: () => more.pose, direction: () => more.direction }) as never;
const fofo = { style: 'Fale em português do Brasil, com voz doce e tímida', personality: 'monstrinho tímido' };

test('a direction is the primary instruction of the line, right after the character style', () => {
  const style = deliveryStyle(line('Melhor eu ficar em casa.', { direction: 'desanimado, evitando olhar para a Nina; pequena pausa antes' }), fofo, Language.PORTUGUESE);
  assert.equal(style, 'Fale em português do Brasil, com voz doce e tímida. Nesta fala: desanimado, evitando olhar para a Nina; pequena pausa antes.');
});

test('after a direction only the rising question of a line ending in "?" follows; the pose hint does not', () => {
  const style = deliveryStyle(line('Mesmo se eu espirrar?', { direction: 'inseguro, mas começando a recuperar a esperança', pose: 'shrug' }), fofo, Language.PORTUGUESE);
  assert.equal(style, 'Fale em português do Brasil, com voz doce e tímida. Nesta fala: inseguro, mas começando a recuperar a esperança. Também: perguntando, com curiosidade, subindo o tom no fim.');
});

test('a hint never contradicts the direction: no "baixinho" when the direction is loud, no emphasis when it is soft', () => {
  const loud = deliveryStyle(line('Psiu! Vem cá!', { pose: 'hands-on-mouth', direction: 'gritando de longe, bem alto' }), fofo, Language.PORTUGUESE);
  assert.doesNotMatch(loud, /baixinho/);
  assert.match(loud, /gritando de longe, bem alto/);
  const soft = deliveryStyle(line('Eu só atrapalho todo mundo!', { expression: 'happy', direction: 'voz baixa, triste, quase desistindo' }), fofo, Language.PORTUGUESE);
  assert.doesNotMatch(soft, /ênfase|alegria/);
  const english = deliveryStyle(line('Shh! Come here!', { pose: 'hands-on-mouth', direction: 'shouting, loud and excited' }), {}, Language.ENGLISH);
  assert.doesNotMatch(english, /softly/);
  assert.match(english, /In this line: shouting, loud and excited\./);
});

test('without a direction the style is exactly as before', () => {
  assert.equal(deliveryStyle(line('Psiu! O meu espirro derruba tudo.', { pose: 'hands-on-mouth', expression: 'worried' }), fofo, Language.PORTUGUESE),
    'Fale em português do Brasil, com voz doce e tímida. Nesta fala: com preocupação, baixinho, como quem conta um segredo, com ênfase.');
});

test('a paced speaker with a direction gets no lively-pace phrase: the direction sets the pace (the pace target still speeds it)', () => {
  const style = deliveryStyle(line('Eu só atrapalho todo mundo.', { direction: 'voz baixa, triste, quase desistindo' }), { ...fofo, paced: true }, Language.PORTUGUESE);
  assert.equal(style, 'Fale em português do Brasil, com voz doce e tímida. Nesta fala: voz baixa, triste, quase desistindo.');
  assert.doesNotMatch(deliveryStyle(line('Fine.', { direction: 'deflated' }), { paced: true }, Language.ENGLISH), /lively/);
});

test('under a direction no expression or pose hint is added, nor the emphasis; only the rising question, unless the direction speaks of it', () => {
  const happy = line('Ainda bem! Eu gosto de você!', { expression: 'excited', pose: 'celebrate', direction: 'carinhosa, suave e sincera' });
  assert.equal(deliveryStyle(happy, fofo, Language.PORTUGUESE), 'Fale em português do Brasil, com voz doce e tímida. Nesta fala: carinhosa, suave e sincera.');
  const looking = line('Olha ali!', { expression: 'happy', pose: 'hands-on-mouth', direction: 'olhando para a Nina' });
  assert.equal(deliveryStyle(looking, fofo, Language.PORTUGUESE), 'Fale em português do Brasil, com voz doce e tímida. Nesta fala: olhando para a Nina.');
  const asked = line('Você vem?', { direction: 'perguntando baixinho, sem subir o tom' });
  assert.doesNotMatch(deliveryStyle(asked, fofo, Language.PORTUGUESE), /subindo o tom no fim/);
  const plain = line('Você vem?', { expression: 'worried', direction: 'esperançoso' });
  assert.equal(deliveryStyle(plain, fofo, Language.PORTUGUESE), 'Fale em português do Brasil, com voz doce e tímida. Nesta fala: esperançoso. Também: perguntando, com curiosidade, subindo o tom no fim.');
});
