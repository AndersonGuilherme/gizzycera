import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkScene, rigsWithHands, scriptVocabulary } from '../../../src/presentation/cli/composition/editing.ts';

test('the editor vocabulary comes from the domain lists', () => {
  const vocabulary = scriptVocabulary();
  assert.ok(vocabulary.poses.includes('hands-on-mouth'));
  assert.deepEqual(vocabulary.looks, ['camera', 'other', 'content']);
  assert.ok(vocabulary.sounds.includes('whoosh'));
  assert.ok(vocabulary.backgrounds.includes('haunted-house'));
  assert.equal(vocabulary.sceneTypes[0], 'scenario');
  assert.ok(vocabulary.elementPositions.includes('sky-left'));
  assert.ok(vocabulary.paths.includes('fly-across'));
  assert.deepEqual([vocabulary.lights, vocabulary.propLayers, vocabulary.windSides], [['on', 'dim', 'off'], ['behind', 'front'], ['left', 'right']]);
  assert.deepEqual(vocabulary.touchKinds, ['tickle', 'poke', 'touch', 'pat']);
  assert.ok(vocabulary.bodyAnchors.includes('head-top'));
  assert.deepEqual([vocabulary.shotTypes, vocabulary.pacings], [['wide', 'close', 'medium', 'two', 'insert', 'reaction'], ['calm', 'lively', 'tv']]);
  assert.deepEqual([vocabulary.crowdPresets, vocabulary.crowdMoods], [['classroom', 'audience', 'bus', 'street', 'festival'], ['calm', 'sad', 'cheering']]);
});

test('the rigs whose characters have hands (to hold, give and throw): the people, not the animal body plans', () => {
  const rigs = rigsWithHands();
  assert.ok(rigs.includes('gizzy'));
  assert.equal(['quadruped', 'bird', 'swimmer', 'insect'].some((rig) => rigs.includes(rig)), false);
});

test('checkScene answers the scene problems', () => {
  assert.deepEqual(checkScene({ type: 'quote', text: '' }), [{ file: 'scene', path: 'text', message: 'não pode ser vazio' }]);
});
