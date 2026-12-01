import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ERAS } from '../../../../src/domain/character/wardrobe/OutfitDesign.ts';
import { OUTFITS, Wardrobe } from '../../../../src/domain/character/wardrobe/Wardrobe.ts';

const HEX = /^#[0-9a-f]{6}$/;
const AUTO = { main: 'auto', accent: 'auto' };

test('the wardrobe by era', () => {
  assert.deepEqual(Wardrobe.ofEra('past'), [
    'caveman', 'ancient-egypt', 'toga', 'viking', 'knight', 'commoner', 'renaissance', 'pirate', 'victorian', '1920s', '1950s',
    'tunic-over-hoodie', 'mantle-dress', 'leather-apron', 'scholar-robe', 'dominican-habit', 'short-tunic',
  ]);
  assert.deepEqual(Wardrobe.ofEra('present'), [
    'casual', 'hoodie', 'dress', 'suit', 'school-uniform', 'lab-coat', 'scrubs', 'chef', 'athlete', 'hi-vis', 'office-badge',
  ]);
  assert.deepEqual(Wardrobe.ofEra('future'), ['spacesuit', 'cyber', 'robot-armor', 'utopian']);
  assert.equal(OUTFITS.length, ERAS.flatMap((era) => Wardrobe.ofEra(era)).length, 'every outfit has one era');
  assert.equal(Wardrobe.DEFAULT, 'casual');
});

test('every outfit has a full palette of its own (legs may be bare skin)', () => {
  const colors = OUTFITS.flatMap((outfit) => Object.entries(Wardrobe.palette(outfit, AUTO)).map(([name, color]) => ({ outfit, name, color })));
  for (const { outfit, name, color } of colors) {
    assert.ok(HEX.test(color) || (name === 'legs' && color === 'skin'), `${outfit}.${name} = ${color}`);
  }
  assert.equal(Wardrobe.palette('toga', AUTO).legs, 'skin');
});

test('the palettes differ: no two outfits share the same main and accent', () => {
  const pairs = OUTFITS.map((outfit) => { const { main, accent } = Wardrobe.palette(outfit, AUTO); return `${main}/${accent}`; });
  assert.equal(new Set(pairs).size, OUTFITS.length);
});

test('a chosen color replaces the main or the accent; the parts sharing the main color follow it', () => {
  const scrubs = Wardrobe.palette('scrubs', { main: '#223344', accent: 'auto' });
  assert.deepEqual([scrubs.main, scrubs.secondary, scrubs.legs], ['#223344', '#223344', '#223344']);
  const knight = Wardrobe.palette('knight', { main: '#aa0000', accent: '#00aa00' });
  assert.deepEqual([knight.main, knight.accent], ['#aa0000', '#00aa00']);
  assert.equal(knight.secondary, Wardrobe.palette('knight', AUTO).secondary, 'the armored sleeves keep their metal');
  assert.equal(knight.shoes, Wardrobe.palette('knight', AUTO).shoes);
});

test('sleeves by outfit: bare arms in a toga, elbow sleeves in a t-shirt, long ones in a suit', () => {
  assert.equal(Wardrobe.sleeve('toga'), 'bare');
  assert.equal(Wardrobe.sleeve('casual'), 'short');
  assert.equal(Wardrobe.sleeve('suit'), 'long');
});

test('only a long sleeve covers the forearm: short sleeves and bare arms show a skin forearm', () => {
  assert.equal(Wardrobe.coversForearm('long'), true);
  assert.equal(Wardrobe.coversForearm('short'), false);
  assert.equal(Wardrobe.coversForearm('bare'), false);
});

test('sleeve length down the upper arm: none bare, about half when short (never past the elbow), past the elbow when long', () => {
  assert.equal(Wardrobe.sleeveLength('bare', 88, 88), 0);
  assert.ok(Math.abs(Wardrobe.sleeveLength('short', 88, 88) - 46) < 0.5);
  assert.equal(Wardrobe.sleeveLength('short', 88, 30), 30, 'a foreshortened arm keeps the short sleeve above the elbow');
  assert.ok(Math.abs(Wardrobe.sleeveLength('long', 88, 88) - 100) < 0.5);
  assert.ok(Math.abs(Wardrobe.sleeveLength('long', 88, 30) - 42) < 0.5, 'past the visible elbow by the same overlap');
});

test('bare legs and bare feet are rules of the palette', () => {
  assert.equal(Wardrobe.bareLegs(Wardrobe.palette('toga', AUTO)), true);
  assert.equal(Wardrobe.bareLegs(Wardrobe.palette('suit', AUTO)), false);
  assert.equal(Wardrobe.bareFeet(Wardrobe.palette('suit', AUTO)), false);
  assert.equal(Wardrobe.bareFeet({ ...Wardrobe.palette('suit', AUTO), shoes: 'skin' }), true);
});

// Bologna, 1250: a sleeve over a sleeve (a tunic's over a hoodie's), wide sleeves that open at the wrist, rolled ones.
test('over-sleeves: the tunic over the hoodie to the elbow, the scholar\'s wide sleeve, the smith\'s rolled one', () => {
  assert.equal(Wardrobe.oversleeve('tunic-over-hoodie'), 'elbow');
  assert.equal(Wardrobe.oversleeve('scholar-robe'), 'bell');
  assert.equal(Wardrobe.oversleeve('leather-apron'), 'rolled');
  assert.equal(Wardrobe.oversleeve('mantle-dress'), undefined);
  assert.equal(Wardrobe.oversleeve('commoner'), undefined);
  assert.deepEqual(['tunic-over-hoodie', 'mantle-dress', 'scholar-robe'].map((outfit) => Wardrobe.sleeve(outfit as 'commoner')), ['long', 'long', 'long']);
  assert.equal(Wardrobe.sleeve('leather-apron'), 'short');
});

test('the tunic over the hoodie keeps the hoodie: grey sleeves, jeans and sneakers under an undyed tunic', () => {
  const { main, secondary, legs, shoes } = Wardrobe.palette('tunic-over-hoodie', AUTO);
  assert.equal(secondary, '#8d9196');
  assert.deepEqual([legs, shoes], [Wardrobe.palette('hoodie', AUTO).legs, Wardrobe.palette('hoodie', AUTO).shoes]);
  assert.notEqual(main, secondary);
  assert.equal(Wardrobe.palette('tunic-over-hoodie', { main: '#aa8866', accent: 'auto' }).secondary, '#8d9196', 'a recoloured tunic keeps the grey hoodie');
});

test('the mantle is the main colour (a cast file can darken it), the gown and its sleeves the secondary, the apron the accent', () => {
  const dress = Wardrobe.palette('mantle-dress', { main: '#2a2622', accent: 'auto' });
  assert.equal(dress.main, '#2a2622');
  assert.equal(dress.secondary, Wardrobe.palette('mantle-dress', AUTO).secondary);
});

test('the friar\'s habit has wide sleeves, the boy\'s tunic long plain ones, the badge shirt rolled short ones', () => {
  assert.deepEqual([Wardrobe.sleeve('dominican-habit'), Wardrobe.oversleeve('dominican-habit')], ['long', 'bell']);
  assert.deepEqual([Wardrobe.sleeve('short-tunic'), Wardrobe.oversleeve('short-tunic')], ['long', undefined]);
  assert.deepEqual([Wardrobe.sleeve('office-badge'), Wardrobe.oversleeve('office-badge')], ['short', 'rolled']);
  assert.notEqual(Wardrobe.palette('short-tunic', AUTO).legs, Wardrobe.palette('short-tunic', AUTO).main, 'hose under the tunic');
});
