import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BodyAnchor } from '../../../src/domain/character/BodyAnchors.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { CharacterInScene, ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { PairJson, StageChanges } from '../../../src/domain/script/StageElements.ts';
import { hugDistance, touchingDistance } from '../../../src/domain/character/HugPoses.ts';
import type { Posture } from '../../../src/domain/stage/Postures.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { meetingPoint, palmAt } from '../../../src/domain/stage/contactPairs.ts';
import type { FigureBody } from '../../../src/domain/stage/contactReach.ts';
import { contactPops } from '../../../src/domain/stage/contactWindows.ts';
import { fastSteps } from '../../../src/domain/stage/stageSpeeds.ts';
import type { AnchorResolver, StageContext } from '../../../src/domain/stage/StageView.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { SceneRuns } from '../../../src/domain/video/SceneRuns.ts';
import { VideoClock } from '../../../src/domain/video/VideoClock.ts';
import { props, segment } from '../video/videoFixtures.ts';

// Task 8: a high-five walks `between[0]` into reach, both face each other and ease their facing hands, open, onto one
// meeting point above and between them; the hands meet at the peak (a pop there when asked) and both ease back: ~0.8 s.
const WIDE = AspectRatio.of('16:9');
const at = (character: string, x: number): CharacterInScene => ({ character, position: { x, y: 0.76 } });
const sceneOf = (characters: CharacterInScene[]): ScenarioScene => ({ type: 'scenario', background: { vector: 'field' }, characters, props: [] });
const APART = sceneOf([at('nina', 0.2), at('fofo', 0.8)]);

// A same-size fake body, px from the feet when facing right (x mirrors with the side): the arms hang 330 px up, 200 long.
const HAND = { x: 60, y: -260 };
const PARTS: Readonly<Partial<Record<BodyAnchor, Point>>> = {
  'shoulder-left': { x: -40, y: -330 }, 'shoulder-right': { x: 40, y: -330 }, 'nose': { x: 20, y: -450 }, 'hand-right': HAND, 'hand-left': { x: -60, y: -260 },
};

// `rigs`: a rig per character (default 'fake'); a quadruped has no arms. `face`: the face box, px from the feet facing right.
const FACE = { x: -30, y: -500, width: 100, height: 120 };
function contextOf(scene: ScenarioScene, rigs: Readonly<Record<string, string>> = {}, face = FACE): StageContext {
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
    const [rig, ghost] = (rigs[character] ?? 'fake').split(':');
    const arms = rig === 'quadruped' ? {} : { arms: { left: arm('left'), right: arm('right') } };
    // A see-through ('<rig>:ghost') body's hair reaches 40 px past its head on each side.
    const hair = ghost === undefined ? { fullHead: head } : { fullHead: { ...head, x: head.x - 40, width: head.width + 80 }, seeThrough: true };
    return { rig: rig!, anchor, ...arms, width: 160, height: 600, head: 200, headBox: head, skull: head, ...hair, face: box(face) };
  };
  const anchorOf: AnchorResolver = (character, anchor, posture) => {
    const spot = spotOf(character);
    if (spot === undefined) return undefined;
    const side = (anchor as string) === 'hand-left' ? 'left' : 'right';
    const hand = placed(character, posture, PARTS[`hand-${side}`]!);
    const reach = (posture.arms ?? []).filter((arm) => arm.arm === side && 'toward' in arm).at(-1);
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

test('a character touching someone in a line is not free for a high-five in that line: only the touch is drawn, one override per arm', () => {
  const touch = { by: 'nina', target: 'fofo', kind: 'touch' } as const;
  const both = StageFrames.of({ base: APART, events: [{ frame: 0, changes: { touch, highFive: pairOf({ pop: true }) } }], ends: [150, 300] }, contextOf(APART));
  const alone = StageFrames.of({ base: APART, events: [{ frame: 0, changes: { touch } }], ends: [150, 300] }, contextOf(APART));
  assert.deepEqual(both.contacts(), alone.contacts());
  assert.deepEqual(both.moves(), alone.moves());
  assert.deepEqual(contactPops(both.contacts()), []);
  const frames = [0, 30, 60, 149];
  for (const frame of frames) assert.deepEqual(both.at(frame).reaches, alone.at(frame).reaches, `frame ${frame}`);
  const overrides = frames.flatMap((frame) => both.at(frame).reaches.map(({ arms }) => arms.map(({ arm }) => arm)));
  assert.ok(overrides.length > 0 && overrides.every((arms) => new Set(arms).size === arms.length), 'one override per arm');
});

test('in a scenario run that starts after frame 0, the pop is at the run frame the hands meet (the scene plays it from its run start)', () => {
  const video = props([
    segment({ lineId: '1', start: 0, totalDuration: 60, scene: { type: 'talk' }, sceneKey: 0 }),
    segment({ lineId: '2', start: 60, totalDuration: 200, scene: APART, sceneKey: 1, events: [{ frame: 5, changes: { highFive: pairOf({ pop: true }) } }] }),
  ]);
  const clock = VideoClock.of(video.totalFrames);
  const runs = SceneRuns.of(video, clock);
  const run = runs.each()[1]!;
  assert.ok(run.from > 0, 'the scenario run starts later in the video');
  const stage = runs.sceneAt(run, 0).stage!;
  const frames = StageFrames.of(stage, contextOf(APART));
  const [window] = frames.contacts();
  const eventInRun = clock.toVideo(60 + 5) - run.from;
  assert.equal(window!.start, eventInRun, 'the event lands in run frames');
  assert.deepEqual(frames.at(0).pops, [window!.peak]);
  assert.equal(run.from + window!.peak!, clock.toVideo(60 + 5) + (window!.peak! - window!.start), 'pop in the video: run start + its run frame');
  assert.equal(runs.sceneAt(run, window!.peak!).stage!.frame, window!.peak, 'the scene\'s frame is the run frame its <Sequence from> counts in');
});

// Task 9: holding hands. Nina walks into reach of Fofo, both take hands (fist) at one point between them, low; at frame
// 40 Nina walks right and Fofo walks with her, side by side; at 150 a release lets go and both arms ease back.
const HOLD_PAIR = { between: ['nina', 'fofo'] as const };
const NEAR = sceneOf([at('nina', 0.2), at('fofo', 0.4)]);
const RELEASE = 150;
function holdingFrames(scene = NEAR) {
  const events = [
    { frame: 0, changes: { holdHands: HOLD_PAIR } },
    { frame: 40, changes: { moves: [{ who: 'nina', path: 'points' as const, points: [{ x: 0.5, y: 0.76 }] }] } },
    { frame: RELEASE, changes: { release: ['nina', 'fofo'] as const } },
  ];
  return StageFrames.of({ base: scene, events, ends: [100, 200, 300] }, contextOf(scene));
}

/** Where each holding hand aims at `frame` (px), and how far that is from its shoulder (the fake arm is 200 long). */
function holdingHands(frames: StageFrames, frame: number, scene = NEAR) {
  const context = contextOf(scene);
  const spots = Placement.for(scene.characters, WIDE);
  return frames.at(frame).reaches.map((reach) => {
    const arm = reach.arms.find((one) => 'toward' in one && one.hand === 'fist');
    assert.ok(arm !== undefined && 'toward' in arm, `${reach.character} holds at ${frame}`);
    const feet = frames.feet(frame).get(reach.character)!;
    const hand = { x: feet.x + arm.toward.x, y: feet.y + arm.toward.y };
    const body = context.bodyOf!(reach.character, { pose: 'neutral', side: reach.side })!;
    const shift = feet.x - spots.find((spot) => spot.character === reach.character)!.x;
    const shoulder = body.arms![arm.arm].shoulder;
    return { character: reach.character, arm: arm.arm, blend: arm.blend, hand, reach: Math.hypot(hand.x - shoulder.x - shift, hand.y - shoulder.y) };
  });
}

test('holding hands: two windows, fist, lasting until the release event', () => {
  const windows = holdingFrames().contacts();
  assert.deepEqual(windows.map(({ kind, actor, target }) => [kind, actor, target]), [['hold-hands', 'nina', 'fofo'], ['hold-hands', 'fofo', 'nina']]);
  for (const window of windows) assert.equal(window.end, RELEASE);
});

test('both near hands are within 2 px of each other at every frame from reached until the release, while Nina walks too', () => {
  const frames = holdingFrames();
  const reached = Math.max(...frames.contacts().map(({ reached }) => reached));
  const walk = frames.moves().filter(({ start }) => start === 40);
  assert.deepEqual(walk.map(({ who }) => who).sort(), ['fofo', 'nina'], 'Fofo walks with Nina');
  for (let frame = reached; frame <= RELEASE; frame += 1) {
    const hands = holdingHands(frames, frame);
    assert.equal(hands.length, 2, `frame ${frame}`);
    const [one, other] = hands;
    assert.ok(Math.hypot(one!.hand.x - other!.hand.x, one!.hand.y - other!.hand.y) <= 2, `frame ${frame}: ${JSON.stringify(hands)}`);
    assert.ok(hands.every((hand) => hand.blend === 1 && hand.reach <= 200 + 1e-6), `frame ${frame}: ${JSON.stringify(hands)}`);
  }
});

test('while they walk right both face the walk (Fofo holds with his left hand); still, they face each other', () => {
  const frames = holdingFrames();
  const walk = frames.moves().find(({ who, start }) => who === 'nina' && start === 40)!;
  const sides = (frame: number) => Object.fromEntries(holdingHands(frames, frame).map(({ character, arm }) => [character, arm]));
  const facing = (frame: number) => Object.fromEntries(frames.at(frame).reaches.map(({ character, side }) => [character, side]));
  assert.deepEqual(facing(39), { nina: 1, fofo: -1 });
  assert.deepEqual(sides(39), { nina: 'right', fofo: 'right' });
  assert.deepEqual(facing(41), { nina: 1, fofo: 1 });
  assert.deepEqual(sides(41), { nina: 'right', fofo: 'left' });
  assert.deepEqual(facing(walk.start + walk.frames + 1), { nina: 1, fofo: -1 });
});

test('holding hands and walking stay within the speed caps', () => {
  assert.deepEqual(fastSteps(holdingFrames(), { aspect: WIDE, motion: 'standard', until: 200 }), []);
});

test('0.4 s after the release no override remains', () => {
  const frames = holdingFrames();
  assert.ok(frames.at(RELEASE + 11).reaches.length > 0, 'still easing back');
  assert.deepEqual(frames.at(RELEASE + 12).reaches, []);
});

test('an exit while holding hands: both leave in step, the hands within 2 px until both are off screen', () => {
  const events = [
    { frame: 0, changes: { holdHands: HOLD_PAIR } },
    { frame: 40, changes: { moves: [{ who: 'nina', path: 'exit-right' as const }] } },
  ];
  const frames = StageFrames.of({ base: NEAR, events, ends: [100, 200, 300] }, contextOf(NEAR));
  const exits = frames.moves().filter(({ start }) => start === 40);
  assert.deepEqual(exits.map(({ who }) => who).sort(), ['fofo', 'nina']);
  assert.equal(exits[0]!.frames, exits[1]!.frames, 'same timing');
  const off = 40 + exits[0]!.frames;
  for (const window of frames.contacts()) assert.equal(window.end, off, 'they let go once both are off');
  const reached = Math.max(...frames.contacts().map(({ reached }) => reached));
  for (let frame = reached; frame <= off; frame += 1) {
    const [one, other] = holdingHands(frames, frame);
    assert.ok(Math.hypot(one!.hand.x - other!.hand.x, one!.hand.y - other!.hand.y) <= 2, `frame ${frame}`);
  }
  const feet = frames.feet(off);
  assert.ok([...feet.values()].every(({ x }) => x > WIDE.width() + 100), `both off: ${JSON.stringify([...feet])}`);
  assert.deepEqual(fastSteps(frames, { aspect: WIDE, motion: 'standard', until: 200 }), []);
});

test('a holdHands of one busy in the line\'s high-five plans no hold; a chain plans no second hold', () => {
  const pino = sceneOf([at('nina', 0.2), at('fofo', 0.4), at('pino', 0.7)]);
  const busy = StageFrames.of({ base: pino, events: [{ frame: 0, changes: { highFive: { between: ['fofo', 'pino'] as const }, holdHands: HOLD_PAIR } }], ends: [100, 200] }, contextOf(pino));
  assert.deepEqual(busy.contacts().map(({ kind }) => kind), ['high-five', 'high-five']);
  const chain = StageFrames.of({ base: pino, events: [{ frame: 0, changes: { holdHands: HOLD_PAIR } }, { frame: 50, changes: { holdHands: { between: ['fofo', 'pino'] as const } } }], ends: [100, 200] }, contextOf(pino));
  assert.deepEqual(chain.contacts().map(({ actor, target }) => [actor, target]), [['nina', 'fofo'], ['fofo', 'nina']]);
  assert.deepEqual(chain.moves().filter(({ start }) => start === 50), [], 'no walk toward a hold the stage did not keep');
});

test('an entrance while holding hands: both come in side by side, in step, the hands within 2 px from on screen to arrival', () => {
  // Standing within reach (no walk to take hands), Fofo walks in from the left and Nina with him, 0.11 behind.
  const scene = sceneOf([at('nina', 0.2), at('fofo', 0.31)]);
  const events = [{ frame: 0, changes: { holdHands: HOLD_PAIR, moves: [{ who: 'fofo', path: 'enter-left' as const, to: { x: 0.7, y: 0.76 } }] } }];
  const frames = StageFrames.of({ base: scene, events, ends: [150, 300] }, contextOf(scene));
  const entries = frames.moves();
  assert.deepEqual(entries.map(({ who, start }) => [who, start]), [['fofo', 0], ['nina', 0]]);
  assert.equal(entries[0]!.frames, entries[1]!.frames, 'same timing');
  const arrival = entries[0]!.frames;
  const onScreen = (frame: number) => [...frames.feet(frame).values()].some(({ x }) => x >= 0);
  const first = Math.max(frames.contacts()[0]!.reached, Array.from({ length: arrival }, (_empty, index) => index).find(onScreen)!);
  assert.ok(first < arrival - 10, `held while they walk in: from ${first} to ${arrival}`);
  for (let frame = first; frame <= arrival; frame += 1) {
    const [one, other] = holdingHands(frames, frame, scene);
    assert.ok(Math.hypot(one!.hand.x - other!.hand.x, one!.hand.y - other!.hand.y) <= 2, `frame ${frame}: ${JSON.stringify([one, other])}`);
  }
  const feet = frames.feet(arrival);
  assert.ok(Math.abs(feet.get('fofo')!.x - feet.get('nina')!.x - 0.11 * WIDE.width()) < 1, 'side by side, the pair offset apart');
  assert.deepEqual(fastSteps(frames, { aspect: WIDE, motion: 'standard', until: 200 }), []);
});

test('a line that moves only one of the pair (a bounce is not copied) still walks into reach to take hands', () => {
  const scene = sceneOf([at('nina', 0.2), at('fofo', 0.6)]);
  const events = [{ frame: 0, changes: { holdHands: HOLD_PAIR, moves: [{ who: 'nina', path: 'bounce' as const, to: { x: 0.3, y: 0.76 } }] } }];
  const frames = StageFrames.of({ base: scene, events, ends: [150, 300] }, contextOf(scene));
  assert.ok(frames.moves().length > 0 && frames.moves().every(({ who }) => who === 'nina'), 'only Nina moves');
  const reached = Math.max(...frames.contacts().map(({ reached }) => reached));
  assert.ok(reached > 12, `the hold starts once she arrives (${reached})`);
  for (let frame = reached; frame <= reached + 30; frame += 1) {
    const [one, other] = holdingHands(frames, frame, scene);
    assert.ok(Math.hypot(one!.hand.x - other!.hand.x, one!.hand.y - other!.hand.y) <= 2, `frame ${frame}: ${JSON.stringify([one, other])}`);
  }
});

// Task 10: a hug. Nina (between[0], the front one) walks in to hugging distance, both take the authored paired pose
// (both arms, fixed angles) to the line's end, then ease apart in 0.4 s while Nina steps back to where the heads touch.
const GIZZIES = { nina: 'gizzy', fofo: 'gizzy' };
const HUG_PAIR = { between: ['nina', 'fofo'] as const };
const HUG_END = 150;
// A face narrower than the fake's own: at hugging distance the front head stays clear of it, the heads tilted in.
const NARROW = { x: -10, y: -500, width: 40, height: 120 };
function huggingFrames(changes: StageChanges = { hug: HUG_PAIR }, rigs: Readonly<Record<string, string>> = GIZZIES, face = NARROW) {
  return StageFrames.of({ base: APART, events: [{ frame: 0, changes }], ends: [HUG_END, 300] }, contextOf(APART, rigs, face));
}
const apartAt = (frames: StageFrames, frame: number): number => Math.abs(frames.feet(frame).get('fofo')!.x - frames.feet(frame).get('nina')!.x);
const fakeBody = (character: string, side: -1 | 1) => contextOf(APART, GIZZIES).bodyOf!(character, { pose: 'neutral', side })!;

test('a hug: two windows to the line\'s end, Nina walks in alone within the speed caps', () => {
  const frames = huggingFrames();
  assert.deepEqual(frames.contacts().map(({ kind, actor, target, side }) => [kind, actor, target, side]), [['hug', 'nina', 'fofo', 1], ['hug', 'fofo', 'nina', -1]]);
  for (const window of frames.contacts()) assert.equal(window.end, HUG_END);
  assert.deepEqual(frames.moves().filter(({ start }) => start === 0).map(({ who }) => who), ['nina']);
  assert.deepEqual(fastSteps(frames, { aspect: WIDE, motion: 'standard', until: 300 }), []);
});

test('at reached both hold two angle overrides at blend 1, Nina in front of Fofo, the centres hugDistance apart', () => {
  const frames = huggingFrames();
  const reached = Math.max(...frames.contacts().map((window) => window.reached));
  const view = frames.at(reached);
  assert.deepEqual(view.reaches.map(({ character }) => character).sort(), ['fofo', 'nina']);
  for (const reach of view.reaches) {
    assert.deepEqual(reach.arms.map(({ arm }) => arm).sort(), ['left', 'right'], reach.character);
    assert.ok(reach.arms.every((arm) => 'angles' in arm && arm.blend === 1), `${reach.character}: ${JSON.stringify(reach.arms)}`);
    assert.ok(reach.headTilt !== undefined && reach.headTilt !== 0, `${reach.character} tilts its head toward the other`);
  }
  assert.deepEqual(view.front, [{ front: 'nina', back: 'fofo' }]);
  const wanted = hugDistance(fakeBody('nina', 1), fakeBody('fofo', -1));
  assert.ok(Math.abs(apartAt(frames, reached) - wanted) <= 2, `${apartAt(frames, reached)} vs ${wanted}`);
});

test('0.4 s after the line\'s end no override remains and Nina stands back where the heads just touch', () => {
  const frames = huggingFrames();
  assert.ok(frames.at(HUG_END + 11).reaches.length > 0, 'still easing apart');
  assert.deepEqual(frames.at(HUG_END + 12).reaches, []);
  const wanted = touchingDistance(fakeBody('nina', 1), fakeBody('fofo', -1));
  assert.ok(Math.abs(apartAt(frames, HUG_END + 12) - wanted) <= 2, `${apartAt(frames, HUG_END + 12)} vs ${wanted}`);
  assert.deepEqual(fastSteps(frames, { aspect: WIDE, motion: 'standard', until: 300 }), []);
});

test('a run without a hug draws nobody in front', () => {
  assert.deepEqual(framesOf(pairOf()).at(40).front, []);
});

test('a hug with a quadruped (armless) plans nothing: no window, no walk', () => {
  const frames = huggingFrames({ hug: HUG_PAIR }, { nina: 'gizzy', fofo: 'quadruped' });
  assert.deepEqual(frames.contacts(), []);
  assert.deepEqual(frames.moves(), []);
  assert.deepEqual(frames.at(40).front, []);
});

test('a character busy in the line\'s touch, high-five or holding hands skips that line\'s hug', () => {
  const pino = sceneOf([at('nina', 0.2), at('fofo', 0.6), at('pino', 0.9)]);
  const rigs = { ...GIZZIES, pino: 'gizzy' };
  const busy: StageChanges[] = [
    { touch: { by: 'nina', target: 'pino', kind: 'touch' }, hug: HUG_PAIR },
    { highFive: { between: ['fofo', 'pino'] }, hug: HUG_PAIR },
    { holdHands: { between: ['pino', 'fofo'] }, hug: HUG_PAIR },
  ];
  for (const changes of busy) {
    const frames = StageFrames.of({ base: pino, events: [{ frame: 0, changes }], ends: [HUG_END, 300] }, contextOf(pino, rigs));
    assert.ok(frames.contacts().every(({ kind }) => kind !== 'hug'), JSON.stringify(changes));
  }
});

test('a face the front head would cover at hugging distance keeps them farther apart: the head box off it, tilted in', () => {
  const frames = huggingFrames({ hug: HUG_PAIR }, GIZZIES, FACE);
  const reached = Math.max(...frames.contacts().map((window) => window.reached));
  // The fake head reaches 100 px to the side, the face 70 px to the other; each head tilts 4° in at 100 px above the neck.
  const wanted = 100 + 70 + 2 * 100 * Math.sin((4 * Math.PI) / 180);
  assert.ok(wanted > hugDistance(fakeBody('nina', 1), fakeBody('fofo', -1)));
  assert.ok(Math.abs(apartAt(frames, reached) - wanted) <= 2, `${apartAt(frames, reached)} vs ${wanted}`);
});

test('a see-through front one keeps its whole head, hair too, off the other face (it draws its back hair whole)', () => {
  const reachedApart = (frames: StageFrames) => apartAt(frames, Math.max(...frames.contacts().map((window) => window.reached)));
  const solid = huggingFrames();
  const ghost = huggingFrames({ hug: HUG_PAIR }, { nina: 'gizzy:ghost', fofo: 'gizzy' });
  assert.ok(Math.abs(reachedApart(ghost) - (100 + 40 + 30 + 2 * 100 * Math.sin((4 * Math.PI) / 180))) <= 2, `${reachedApart(ghost)} vs solid ${reachedApart(solid)}`);
});

test('hugging the one you hold hands with: only Nina walks in (Fofo is not dragged along), and they keep holding hands', () => {
  const events = [{ frame: 0, changes: { holdHands: HOLD_PAIR } }, { frame: 60, changes: { hug: HUG_PAIR } }];
  const frames = StageFrames.of({ base: NEAR, events, ends: [150, 300] }, contextOf(NEAR, GIZZIES, NARROW));
  const walks = frames.moves().filter(({ start }) => start === 60);
  assert.deepEqual(walks.map(({ who }) => who), ['nina'], 'a walk of one holding hands would take the other along');
  const hug = frames.contacts().find(({ kind }) => kind === 'hug')!;
  const wanted = hugDistance(fakeBody('nina', 1), fakeBody('fofo', -1));
  assert.ok(Math.abs(apartAt(frames, hug.reached) - wanted) <= 2, `${apartAt(frames, hug.reached)} vs ${wanted}`);
  // A hug between the two partners keeps their hands held (Task 9): the hold lasts to the run's last end.
  assert.ok(frames.contacts().filter(({ kind }) => kind === 'hold-hands').every(({ end }) => end > HUG_END));
});

// Free hand: each of the pair holds a kite. Holding hands takes the hand on the partner's side, so while they hold hands
// the kite is in the other one (the fake hands hang 60 px either side of the feet; facing each other, Fofo faces left);
// once the arm has eased back it is in the facing hand again, as it is in a run without the hold (both face right).
const KITES: ScenarioScene = { ...NEAR, props: [{ prop: 'kite', id: 'nina-kite', at: { of: 'nina' } }, { prop: 'kite', id: 'fofo-kite', at: { of: 'fofo' } }] };

/** How far each kite's grip is from its holder's feet along x at `frame` (px; the fake kite's grip is over its ground). */
function kiteOffsets(frames: StageFrames, frame: number): Readonly<Record<string, number>> {
  const [props, feet] = [frames.at(frame).props, frames.feet(frame)];
  return Object.fromEntries(['nina', 'fofo'].map((id) => [id, Math.round(props.find((prop) => prop.id === `${id}-kite`)!.ground.x - feet.get(id)!.x)]));
}

test('free hand: holding hands, each kite is in the hand away from the partner, still and walking side by side', () => {
  const frames = holdingFrames(KITES);
  const unheld = StageFrames.of({ base: KITES, events: [], ends: [100, 200, 300] }, contextOf(KITES));
  assert.deepEqual(kiteOffsets(unheld, 30), { nina: 60, fofo: 60 }, 'no hold: the facing hand, as before (both face right)');
  assert.deepEqual(kiteOffsets(frames, 0), { nina: -60, fofo: 60 }, 'from the event on, in the far hand');
  assert.deepEqual(kiteOffsets(frames, 30), { nina: -60, fofo: 60 });
  // Walking right Fofo faces the walk and holds with his left hand: his kite stays in his right, still away from Nina.
  assert.deepEqual(kiteOffsets(frames, 41), { nina: -60, fofo: 60 });
});

test('free hand: the kite is not drawn with the arm that holds hands', () => {
  const fronts = holdingFrames(KITES).at(30).fronts;
  assert.deepEqual(fronts.map(({ character, arm, hand }) => [character, arm, hand]), [['nina', 'right', []], ['fofo', 'right', []]]);
});

test('free hand: once the hands are let go and the arm has eased back, the kite is back in the facing hand', () => {
  const frames = holdingFrames(KITES);
  assert.deepEqual(kiteOffsets(frames, RELEASE + 11), { nina: -60, fofo: 60 }, 'still easing back');
  assert.deepEqual(kiteOffsets(frames, RELEASE + 12), { nina: 60, fofo: 60 }, 'facing their own way again');
  assert.deepEqual(frames.at(RELEASE + 12).fronts.find(({ character }) => character === 'nina')?.hand, ['nina-kite']);
});
