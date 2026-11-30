import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MusicChange } from '../../../src/domain/music/MusicSettings.ts';
import { recutChanges } from '../../../src/domain/music/recutMusic.ts';

const RANGE = { from: 180, to: 360, cutEnd: 270 } as const;
const change = (frame: number, track: string, volume?: number): MusicChange => ({ frame, choice: { track, ...(volume === undefined ? {} : { volume }) } });

test('the change in force at the part start plays from the cut start; the later ones inside the part are rebased', () => {
  const changes = [change(0, 'a'), change(90, 'b', 1.2), change(250, 'c'), change(400, 'd')];
  assert.deepEqual(recutChanges(changes, RANGE), [change(0, 'b', 1.2), change(70, 'c')]);
});

test('a change exactly at the part start is the one in force; one exactly at its end is left out', () => {
  assert.deepEqual(recutChanges([change(0, 'a'), change(180, 'b'), change(360, 'c')], RANGE), [change(0, 'b')]);
});

test('a "false" in force stays in force (the cut starts silent)', () => {
  const silent: MusicChange = { frame: 100, choice: false };
  assert.deepEqual(recutChanges([change(0, 'a'), silent, change(300, 'b')], RANGE), [{ frame: 0, choice: false }, change(120, 'b')]);
});

test('of two changes on the same frame the later wins, as in the full render', () => {
  assert.deepEqual(recutChanges([change(0, 'project'), change(0, 'line')], RANGE), [change(0, 'line')]);
});

test('nothing before the part: only the changes inside it (an audience default then fills frame 0, as in the full render)', () => {
  assert.deepEqual(recutChanges([change(200, 'a')], RANGE), [change(20, 'a')]);
  assert.deepEqual(recutChanges([], RANGE), []);
});
