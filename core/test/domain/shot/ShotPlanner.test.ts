import { test } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { planShots } from '../../../src/domain/shot/ShotPlanner.ts';
import { cutPointsOf, isSafeCut } from '../../../src/domain/shot/CutPoints.ts';
import { PACE_PRESETS } from '../../../src/domain/shot/Pacing.ts';
import type { PlannedShot, ShotInput, ShotLine } from '../../../src/domain/shot/ShotInput.ts';
import type { SegmentJson } from '../../../src/domain/timeline/VideoProps.ts';

// 30 s of speech: a line every 90 frames, 7 words of 12 frames back to back (spoken 84), speakers a/b alternating.
const segmentsOf = (count: number, every = 90, words = 7): SegmentJson[] =>
  Array.from({ length: count }, (_, i) => ({
    start: i * every,
    lineDuration: words * 12,
    totalDuration: every,
    words: Array.from({ length: words }, (__, k) => ({ text: 'w', start: 12 * k, end: 12 * k + 12 })),
  }) as SegmentJson);
const linesOf = (segments: SegmentJson[]): ShotLine[] =>
  segments.map((s, i) => ({ start: s.start, spokenEnd: s.start + s.lineDuration, end: s.start + s.totalDuration, sceneKey: 0, speaker: i % 2 ? 'b' : 'a', onStage: ['a', 'b'], question: false, named: [] }));
const SEGMENTS = segmentsOf(10);
const LINES = linesOf(SEGMENTS);
const inputOf = (over: Partial<ShotInput> = {}): ShotInput => ({
  runs: [{ sceneKey: 0, from: 0, to: 900, blocked: false }],
  lines: LINES,
  points: cutPointsOf(SEGMENTS),
  focuses: [],
  preset: PACE_PRESETS.tv.standard,
  present: () => true,
  ...over,
});
const gaps = (shots: PlannedShot[]) => shots.slice(1).map((s, i) => s.from - shots[i].from);
const brief = (shots: PlannedShot[]) => shots.map((s) => `${s.type}${s.who.length ? ' ' + s.who.join('+') : ''}@${s.from}`);

test('tv: 9 to 14 cuts, 36 to 120 frames apart, all on safe points, opening wide at 0', () => {
  const shots = planShots(inputOf());
  assert.ok(shots.length >= 9 && shots.length <= 14, `${shots.length} cuts`);
  assert.ok(gaps(shots).every((gap) => gap >= 36 && gap <= 120), String(gaps(shots)));
  assert.ok(shots.every((s) => isSafeCut(SEGMENTS, s.from)));
  assert.deepEqual([shots[0].type, shots[0].from, shots[0].who], ['wide', 0, []]);
});

test('lively standard: 6 to 9 cuts; lively gentle: 3 to 6 cuts, at least 105 frames apart', () => {
  const standard = planShots(inputOf({ preset: PACE_PRESETS.lively.standard }));
  assert.ok(standard.length >= 6 && standard.length <= 9, `${standard.length} cuts`);
  const gentle = planShots(inputOf({ preset: PACE_PRESETS.lively.gentle }));
  assert.ok(gentle.length >= 3 && gentle.length <= 6, `${gentle.length} cuts`);
  assert.ok(gaps(gentle).every((gap) => gap >= 105), String(gaps(gentle)));
});

test('calm without a named shot: exactly one wide per run', () => {
  const runs = [{ sceneKey: 0, from: 0, to: 450, blocked: false }, { sceneKey: 1, from: 450, to: 900, blocked: false }];
  assert.deepEqual(brief(planShots(inputOf({ preset: undefined, runs }))), ['wide@0', 'wide@450']);
});

test('calm with a named close on b at line 3: wide, the close, then wide again at line 4', () => {
  const lines = LINES.map((l, i) => (i === 3 ? { ...l, named: [{ frame: l.start, request: { type: 'close' as const, who: 'b' } }] } : l));
  const shots = planShots(inputOf({ preset: undefined, lines }));
  assert.deepEqual(brief(shots), ['wide@0', 'close b@270', 'wide@360']);
  assert.equal(shots[1].named, true);
});

test('a blocked run gets one wide', () => {
  assert.deepEqual(brief(planShots(inputOf({ runs: [{ sceneKey: 0, from: 0, to: 900, blocked: true }] }))), ['wide@0']);
});

test('a contact focus gets a two-shot cut at the latest safe point before it, and no cut inside it', () => {
  const shots = planShots(inputOf({ focuses: [{ from: 200, to: 320, kind: 'contact', who: ['a', 'b'] }] }));
  const latest = cutPointsOf(SEGMENTS).filter((p) => p.frame <= 200).at(-1)!.frame;
  const cut = shots.find((s) => s.from === latest);
  assert.deepEqual([cut?.type, cut?.who], ['two', ['a', 'b']], brief(shots).join(' '));
  assert.ok(shots.every((s) => !(s.from > 194 && s.from < 320)), brief(shots).join(' '));
});

test('a cut in the last third of a question line is a reaction on the next speaker', () => {
  // A long question by a (180 frames, spoken 168), then b answers: the tv pace cuts inside its last third.
  const segments = [segmentsOf(1, 180, 14)[0], segmentsOf(3)[2]];
  const lines = linesOf(segments).map((l, i) => ({ ...l, speaker: i === 1 ? 'b' : 'a', question: i === 0 }));
  const shots = planShots(inputOf({ runs: [{ sceneKey: 0, from: 0, to: 270, blocked: false }], lines, points: cutPointsOf(segments) }));
  const cut = shots.find((s) => s.from >= 112 && s.from < 180);
  assert.deepEqual([cut?.type, cut?.who], ['reaction', ['b']], brief(shots).join(' '));
});

test('a prop focus gets exactly one insert, never two inserts back to back', () => {
  const shots = planShots(inputOf({ focuses: [{ from: 100, to: 160, kind: 'prop', who: ['kite'] }] }));
  assert.deepEqual(shots.filter((s) => s.type === 'insert').map((s) => s.who), [['kite']]);
  assert.ok(shots.every((s, i) => i === 0 || s.type !== 'insert' || shots[i - 1].type !== 'insert'));
});

test('a speaker missing at the cut is not framed: the next rule is used', () => {
  const plain = planShots(inputOf());
  const cut = plain.filter((s) => s.type === 'close' && s.who[0] === 'b').at(-1)!;
  const shots = planShots(inputOf({ present: (who, frame) => !(who === 'b' && frame === cut.from) }));
  const at = shots.find((s) => s.from === cut.from);
  assert.ok(at, brief(shots).join(' '));
  assert.ok(!at.who.includes('b'), brief(shots).join(' '));
});

test('no two consecutive shots are equal (type and who)', () => {
  const focuses = [{ from: 300, to: 600, kind: 'hold-hands' as const, who: ['a', 'b'] }];
  [inputOf(), inputOf({ focuses }), inputOf({ preset: PACE_PRESETS.lively.standard })].forEach((input) => {
    const shots = planShots(input);
    assert.ok(shots.every((s, i) => i === 0 || s.type !== shots[i - 1].type || s.who.join() !== shots[i - 1].who.join()), brief(shots).join(' '));
  });
});

test('a run shorter than min keeps its opening shot; no automatic cut lands within min of a scene change', () => {
  assert.deepEqual(brief(planShots(inputOf({ runs: [{ sceneKey: 0, from: 0, to: 30, blocked: false }] }))), ['wide@0']);
  const runs = [{ sceneKey: 0, from: 0, to: 450, blocked: false }, { sceneKey: 1, from: 450, to: 900, blocked: false }];
  const shots = planShots(inputOf({ runs }));
  assert.ok(shots.some((s) => s.from === 450 && s.sceneKey === 1 && s.type === 'wide'));
  assert.ok(shots.every((s) => s.from === 450 || Math.abs(s.from - 450) >= 36), brief(shots).join(' '));
});

test('a 10-minute input plans in under 100 ms', () => {
  const segments = segmentsOf(150, 120, 10);
  const input = inputOf({ runs: [{ sceneKey: 0, from: 0, to: 18000, blocked: false }], lines: linesOf(segments), points: cutPointsOf(segments) });
  assert.equal(input.points.length, 1500);
  planShots(input);
  const started = performance.now();
  const shots = planShots(input);
  assert.ok(performance.now() - started < 100, `${performance.now() - started} ms`);
  assert.ok(shots.length > 100);
});

const namedAt = (index: number, frame: number, request: { type: 'close' | 'medium'; who: string }) =>
  LINES.map((l, i) => (i === index ? { ...l, named: [...l.named, { frame, request }] } : l));
const minApart = (shots: PlannedShot[], min: number) => gaps(shots).every((gap) => gap >= min);

test('a beat shot a few frames after the line shot replaces it, still named', () => {
  const lines = namedAt(3, 270, { type: 'medium', who: 'a' }).map((l, i) => (i === 3 ? { ...l, named: [...l.named, { frame: 282, request: { type: 'close' as const, who: 'b' } }] } : l));
  [undefined, PACE_PRESETS.tv.standard].forEach((preset) => {
    const shots = planShots(inputOf({ preset, lines }));
    assert.ok(!shots.some((s) => s.from === 270), brief(shots).join(' '));
    assert.deepEqual(shots.filter((s) => s.from === 282).map((s) => [s.type, s.who, s.named]), [['close', ['b'], true]]);
    assert.ok(minApart(shots, 36), brief(shots).join(' '));
  });
});

test('a named shot just after the scene opening is delayed to opening + min', () => {
  [undefined, PACE_PRESETS.tv.standard].forEach((preset) => {
    const shots = planShots(inputOf({ preset, lines: namedAt(0, 12, { type: 'close', who: 'b' }) }));
    assert.deepEqual(brief(shots).slice(0, 2), ['wide@0', 'close b@36']);
    assert.ok(minApart(shots, 36), brief(shots).join(' '));
  });
});

test('a named shot near the run end comes back to min before the next scene', () => {
  const runs = [{ sceneKey: 0, from: 0, to: 450, blocked: false }, { sceneKey: 1, from: 450, to: 900, blocked: false }];
  [undefined, PACE_PRESETS.tv.standard].forEach((preset) => {
    const shots = planShots(inputOf({ preset, runs, lines: namedAt(4, 438, { type: 'close', who: 'b' }) }));
    const named = shots.find((s) => s.named);
    assert.ok(named && named.from <= 414 && named.type === 'close', brief(shots).join(' '));
    assert.ok(minApart(shots, 36), brief(shots).join(' '));
  });
});

test('a named shot with no safe point after it is dropped, never cut mid-word', () => {
  assert.deepEqual(brief(planShots(inputOf({ preset: undefined, lines: namedAt(9, 885, { type: 'close', who: 'b' }) }))), ['wide@0']);
});

test('a contact pull never lands just before the contact nor past max', () => {
  for (let from = 120; from <= 400; from += 2) {
    const shots = planShots(inputOf({ focuses: [{ from, to: from + 60, kind: 'contact', who: ['a', 'b'] }] }));
    const label = `contact ${from}: ${brief(shots).join(' ')}`;
    assert.ok(shots.every((s) => !(s.from > from - 6 && s.from < from + 60)), label);
    assert.ok(shots.slice(1).every((s, i) => s.from - shots[i].from <= 120 || (shots[i].from < from && s.from >= from + 60)), label);
  }
});

test('a cut that merges into an equal shot passes its name on', () => {
  const lines = LINES.map((l, i) => (i === 3 ? { ...l, named: [{ frame: l.start, request: { type: 'wide' as const } }] } : l));
  const shots = planShots(inputOf({ preset: undefined, lines }));
  assert.deepEqual(shots.map((s) => [s.type, s.from, s.named]), [['wide', 0, true]]);
});

// I2: the reported hole. A named insert opens line 3, a contact starts 14 frames later and outlasts the run.
test('with a pace, a named shot lasts to its line end: the next line start cuts, the rules choosing there', () => {
  const lines = LINES.map((l, i) => (i === 3 ? { ...l, named: [{ frame: l.start, request: { type: 'insert' as const, who: 'flower' } }] } : l));
  const shots = planShots(inputOf({ lines }));
  const at = shots.find((s) => s.from === 360);
  assert.ok(at && !at.named && at.type !== 'insert', brief(shots).join(' '));
  assert.ok(minApart(shots, 36), brief(shots).join(' '));
});

test('a contact starting just after a named insert is cut into at the first safe point min after it: the two, not 3 s later', () => {
  const lines = LINES.map((l, i) => (i === 3 ? { ...l, named: [{ frame: l.start, request: { type: 'insert' as const, who: 'flower' } }] } : l));
  const focuses = [{ from: 284, to: 890, kind: 'contact' as const, who: ['a', 'b'] }];
  const shots = planShots(inputOf({ lines, focuses }));
  assert.deepEqual(brief(shots).filter((one) => /@(270|306)$/.test(one)), ['insert flower@270', 'two a+b@306'], brief(shots).join(' '));
  assert.ok(minApart(shots, 36), brief(shots).join(' '));
});

test('without a pace the named shot still gives way to a wide at the next line start', () => {
  const lines = LINES.map((l, i) => (i === 3 ? { ...l, named: [{ frame: l.start, request: { type: 'insert' as const, who: 'flower' } }] } : l));
  assert.deepEqual(brief(planShots(inputOf({ preset: undefined, lines }))), ['wide@0', 'insert flower@270', 'wide@360']);
});

test('a contact starting under min after a cut, on a shot that does not frame its pair, gets one cut into it: the two', () => {
  // Lines of 180 frames: a named close on a at 180, a contact 200–330 inside the same line (the next line starts at 360).
  const segments = segmentsOf(5, 180, 14);
  const lines = linesOf(segments).map((l, i) => (i === 1 ? { ...l, named: [{ frame: 180, request: { type: 'close' as const, who: 'a' } }] } : l));
  const focuses = [{ from: 200, to: 330, kind: 'contact' as const, who: ['a', 'b'] }];
  const shots = planShots(inputOf({ lines, focuses, points: cutPointsOf(segments) }));
  const inside = shots.filter((s) => s.from > 194 && s.from < 330);
  assert.deepEqual(brief(inside), ['two a+b@216'], brief(shots).join(' '));
  assert.ok(minApart(shots, 36), brief(shots).join(' '));
  assert.ok(shots.every((s) => isSafeCut(segments, s.from)));
});

test('a contact already framed by the shot in effect (a wide, or the two of its pair) gets no cut into it', () => {
  const segments = segmentsOf(5, 180, 14);
  const lines = linesOf(segments).map((l, i) => (i === 1 ? { ...l, named: [{ frame: 180, request: { type: 'two' as const, who: ['a', 'b'] } }] } : l));
  const focuses = [{ from: 200, to: 330, kind: 'contact' as const, who: ['a', 'b'] }];
  const shots = planShots(inputOf({ lines: lines as ShotLine[], focuses, points: cutPointsOf(segments) }));
  assert.deepEqual(shots.filter((s) => s.from > 194 && s.from < 330), [], brief(shots).join(' '));
});

test('a contact whose next cut comes within min of the earliest cut into it gets no cut into it: that cut is soon enough', () => {
  // Named close on a at 180 and a named medium on b at 240; a contact 200–330. The earliest cut into it (216) is 24 frames before 240.
  const segments = segmentsOf(5, 180, 14);
  const named = [{ frame: 180, request: { type: 'close' as const, who: 'a' } }, { frame: 240, request: { type: 'medium' as const, who: 'b' } }];
  const lines = linesOf(segments).map((l, i) => (i === 1 ? { ...l, named } : l));
  const focuses = [{ from: 200, to: 330, kind: 'contact' as const, who: ['a', 'b'] }];
  const shots = planShots(inputOf({ lines, focuses, points: cutPointsOf(segments) }));
  assert.deepEqual(brief(shots.filter((s) => s.from > 180 && s.from < 330)), ['medium b@240'], brief(shots).join(' '));
});

// Restraint: a touch, a hug or holding hands is not cut while it runs. One cut into it, when the shot does not frame its pair.
const cutsInside = (shots: PlannedShot[], from: number, to: number): string[] => brief(shots.filter((s) => s.from > from - 6 && s.from < to));

test('a hug that runs on past its line (a named close ends there) gets no automatic cut inside it: the cut into it, then none', () => {
  const lines = LINES.map((l, i) => (i === 2 ? { ...l, named: [{ frame: l.start, request: { type: 'close' as const, who: 'a' } }] } : l));
  const shots = planShots(inputOf({ lines, focuses: [{ from: 200, to: 600, kind: 'contact', who: ['a', 'b'] }] }));
  assert.deepEqual(cutsInside(shots, 200, 600), ['two a+b@216'], brief(shots).join(' '));
  assert.ok(shots.some((s) => s.from >= 600), brief(shots).join(' '));
});

test('holding hands is a contact too: no automatic cut while the pair holds hands', () => {
  const shots = planShots(inputOf({ focuses: [{ from: 300, to: 600, kind: 'hold-hands', who: ['a', 'b'] }] }));
  assert.deepEqual(cutsInside(shots, 300, 600), [], brief(shots).join(' '));
  const at = shots.filter((s) => s.from <= 300).at(-1)!;
  assert.deepEqual([at.type, at.who], ['two', ['a', 'b']], brief(shots).join(' '));
});
