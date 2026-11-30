import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BodyAnchor } from '../../../src/domain/character/BodyAnchors.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { CharacterInScene, ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { PairJson } from '../../../src/domain/script/StageElements.ts';
import type { Posture } from '../../../src/domain/stage/Postures.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { meetingPoint, palmAt } from '../../../src/domain/stage/contactPairs.ts';
import type { FigureBody } from '../../../src/domain/stage/contactReach.ts';
import { contactPops } from '../../../src/domain/stage/contactWindows.ts';
import { fastSteps } from '../../../src/domain/stage/stageSpeeds.ts';
import type { AnchorResolver, StageContext } from '../../../src/domain/stage/StageView.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

// Task 8: a high-five walks `between[0]` into reach, both face each other and ease their facing hands, open, onto one
// meeting point above and between them; the hands meet at the peak (a pop there when asked) and both ease back: ~0.8 s.
const WIDE = AspectRatio.of('16:9');
const at = (character: string, x: number): CharacterInScene => ({ character, position: { x, y: 0.76 } });
const sceneOf = (characters: CharacterInScene[]): ScenarioScene => ({ type: 'scenario', background: { vector: 'field' }, characters, props: [] });
const APART = sceneOf([at('nina', 0.2), at('fofo', 0.8)]);

// A same-size fake body, px from the feet when facing right (x mirrors with the side): the arms hang 330 px up, 200 long.
const PARTS: Readonly<Partial<Record<BodyAnchor, Point>>> = { 'shoulder-left': { x: -40, y: -330 }, 'shoulder-right': { x: 40, y: -330 }, 'nose': { x: 20, y: -450 } };
const HAND = { x: 60, y: -260 };

function contextOf(scene: ScenarioScene): StageContext {
  const spots = Placement.for(scene.characters, WIDE);
  const spotOf = (character: string) => spots.find((item) => item.character === character);
  const placed = (character: string, posture: Posture, point: Point) => {
    const spot = spotOf(character)!;
    return { x: spot.x + point.x * (posture.side ?? spot.side), y: spot.y + point.y };
  };
  const bodyOf = (character: string, posture: Posture): FigureBody | undefined => {
    if (spotOf(character) === undefined) return undefined;
    const box = ({ x: left, y: top, width, height }: { x: number; y: number; width: number; height: number }) => {
      const [one, other] = [placed(character, posture, { x: left, y: top }), placed(character, posture, { x: left + width, y: top })];
      return { x: Math.min(one.x, other.x), y: one.y, width, height };
    };
    const arm = (name: 'left' | 'right') => ({ shoulder: placed(character, posture, PARTS[`shoulder-${name}`]!), length: 200 });
    const anchor = (name: BodyAnchor) => (PARTS[name] === undefined ? undefined : placed(character, posture, PARTS[name]!));
    const head = box({ x: -100, y: -600, width: 200, height: 200 });
    return { rig: 'fake', anchor, arms: { left: arm('left'), right: arm('right') }, width: 160, height: 600, head: 200, headBox: head, skull: head, fullHead: head, face: box({ x: -30, y: -500, width: 100, height: 120 }) };
  };
  const anchorOf: AnchorResolver = (character, _anchor, posture) => {
    const spot = spotOf(character);
    if (spot === undefined) return undefined;
    const hand = placed(character, posture, HAND);
    const reach = (posture.arms ?? []).filter((arm) => arm.arm === 'right' && 'toward' in arm).at(-1);
    if (reach === undefined || !('toward' in reach)) return hand;
    const target = { x: spot.x + reach.toward.x, y: spot.y + reach.toward.y };
    return { x: hand.x + (target.x - hand.x) * reach.blend, y: hand.y + (target.y - hand.y) * reach.blend };
  };
  return { aspect: WIDE, motion: 'standard', facts: new FakeSceneLibrary(), anchorOf, bodyOf };
}

const pairOf = (pair: Partial<PairJson> = {}): PairJson => ({ between: ['nina', 'fofo'], ...pair });
function framesOf(pair: PairJson, scene = APART) {
  return StageFrames.of({ base: scene, events: [{ frame: 0, changes: { highFive: pair } }], ends: [150, 300] }, contextOf(scene));
}

/** A body drawn `by` px along x from its spot (only its arms: what the meeting point reads). */
const shifted = (body: FigureBody, by: number): FigureBody => ({
  ...body, arms: { left: { ...body.arms!.left, shoulder: { x: body.arms!.left.shoulder.x + by, y: body.arms!.left.shoulder.y } }, right: { ...body.arms!.right, shoulder: { x: body.arms!.right.shoulder.x + by, y: body.arms!.right.shoulder.y } } },
});

test('a high-five far apart walks Nina (between[0]) into reach alone, within the speed caps', () => {
  const frames = framesOf(pairOf());
  assert.deepEqual(frames.moves().map(({ who }) => who), ['nina']);
  assert.deepEqual(fastSteps(frames, { aspect: WIDE, motion: 'standard', until: 200 }), []);
  const windows = frames.contacts();
  assert.deepEqual(windows.map(({ kind, actor, target, arm, side }) => [kind, actor, target, arm, side]), [['high-five', 'nina', 'fofo', 'right', 1], ['high-five', 'fofo', 'nina', 'right', -1]]);
});

test('the window lasts about 0.8 s after Nina arrives: the hands meet at the peak, then ease back', () => {
  const frames = framesOf(pairOf());
  const move = frames.moves()[0]!;
  const arrival = move.start + move.frames;
  for (const window of frames.contacts()) {
    assert.ok(Math.abs(window.end - arrival - 24) <= 2, `${window.actor}: ends ${window.end - arrival} frames after the arrival`);
    assert.equal(window.peak, window.reached);
    assert.equal(window.end - window.reached, 24 - (window.rise ?? 12), 'the hands stay together for what the rise leaves of 0.8 s');
  }
  const [first] = frames.contacts();
  assert.deepEqual(frames.at(first!.end + (first!.rise ?? 12)).reaches, [], 'eased back after its rise');
});

test('at the peak both facing hands are open, fully blended, within 2 px of the meeting point, half a palm each side of it', () => {
  const scene = APART;
  const frames = framesOf(pairOf(), scene);
  const peak = frames.contacts()[0]!.peak!;
  const reaches = frames.at(peak).reaches;
  assert.deepEqual(reaches.map(({ character, side }) => [character, side]), [['nina', 1], ['fofo', -1]]);
  const context = contextOf(scene);
  const spots = Placement.for(scene.characters, WIDE);
  const bodyAt = (character: string, side: -1 | 1) => {
    const body = context.bodyOf!(character, { pose: 'neutral', side })!;
    return shifted(body, frames.feet(peak).get(character)!.x - spots.find((spot) => spot.character === character)!.x);
  };
  const bodies = { nina: bodyAt('nina', 1), fofo: bodyAt('fofo', -1) };
  const meeting = meetingPoint(bodies.nina, bodies.fofo);
  const hands = reaches.map((reach) => {
    const [arm] = reach.arms;
    assert.ok(arm !== undefined && 'toward' in arm);
    assert.deepEqual([arm.arm, arm.blend, arm.hand], ['right', 1, 'open']);
    const feet = frames.feet(peak).get(reach.character)!;
    const hand = { x: feet.x + arm.toward.x, y: feet.y + arm.toward.y };
    const [own, other] = reach.character === 'nina' ? [bodies.nina, bodies.fofo] : [bodies.fofo, bodies.nina];
    const palm = palmAt(own, other, meeting);
    assert.ok(Math.hypot(hand.x - palm.x, hand.y - palm.y) <= 2, `${reach.character}: ${JSON.stringify(hand)} vs ${JSON.stringify(palm)}`);
    assert.ok(Math.abs(Math.hypot(palm.x - meeting.x, palm.y - meeting.y) - 0.09 * 200) < 1e-9, 'half a palm (9 % of the head) short');
    return hand;
  });
  assert.ok(hands[0]!.x < meeting.x && meeting.x < hands[1]!.x, 'Nina\'s palm on her side, Fofo\'s on his');
  assert.deepEqual(frames.at(peak).responses, [], 'no target response');
});

const faceless = (body: FigureBody): FigureBody => ({ ...body, face: undefined });

test('the meeting point is midway between the facing shoulders, 0.6 of the shorter arm above the higher one', () => {
  const context = contextOf(sceneOf([at('nina', 0.45), at('fofo', 0.55)]));
  const [nina, fofo] = [faceless(context.bodyOf!('nina', { pose: 'neutral', side: 1 })!), faceless(context.bodyOf!('fofo', { pose: 'neutral', side: -1 })!)];
  const meeting = meetingPoint(nina, fofo);
  assert.equal(meeting.x, (nina.arms!.right.shoulder.x + fofo.arms!.right.shoulder.x) / 2);
  assert.equal(meeting.y, nina.arms!.right.shoulder.y - 120);
  assert.deepEqual(meetingPoint(fofo, nina), meeting);
});

test('the meeting point comes down until both arms reach it (inside 85 % of each)', () => {
  const context = contextOf(sceneOf([at('nina', 0.45), at('fofo', 0.55)]));
  const [nina, fofo] = [context.bodyOf!('nina', { pose: 'neutral', side: 1 })!, context.bodyOf!('fofo', { pose: 'neutral', side: -1 })!];
  const far = shifted(fofo, 200);
  const meeting = meetingPoint(nina, far);
  for (const shoulder of [nina.arms!.right.shoulder, far.arms!.right.shoulder]) {
    assert.ok(Math.hypot(meeting.x - shoulder.x, meeting.y - shoulder.y) <= 0.85 * 200 + 1e-6, `reaches ${JSON.stringify(meeting)}`);
  }
  assert.ok(meeting.y > nina.arms!.right.shoulder.y - 120);
});

test('a palm that would lie beside its own face brings the meeting point under that face', () => {
  const context = contextOf(sceneOf([at('nina', 0.45), at('fofo', 0.55)]));
  const nina = context.bodyOf!('nina', { pose: 'neutral', side: 1 })!;
  const fofo = context.bodyOf!('fofo', { pose: 'neutral', side: -1 })!;
  const wide = { ...fofo, face: { ...fofo.face!, x: fofo.face!.x - 60, width: fofo.face!.width + 60 } };
  const meeting = meetingPoint(nina, wide);
  assert.ok(meeting.y >= wide.face!.y + wide.face!.height + 36 - 1e-9, `under the face: ${meeting.y}`);
});

test('pop: true plays one pop at the peak; without it, none', () => {
  const popping = framesOf(pairOf({ pop: true }));
  assert.deepEqual(contactPops(popping.contacts()), [popping.contacts()[0]!.peak]);
  assert.deepEqual(contactPops(framesOf(pairOf()).contacts()), []);
});
