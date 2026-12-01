import type { RigFrame } from '../character/ArmOverride.ts';
import { Box, type Rectangle } from '../layout/Box.ts';
import type { Point } from '../script/SceneElements.ts';
import type { Spot } from './Placement.ts';

/**
 * Where a rig draws: its SVG view box and the point between the soles, both in the rig's own units; `top` is the highest
 * point this character draws (a tall hat or a floating ghost may go above the view box), when the rig knows it; `head`
 * is the face and skull, without what goes above them (absent: the head of the standard frame); `bottom` is the lowest
 * point a figure that hovers draws (a butterfly, a fish: no legs, nothing down to its ground point; absent: it stands).
 * `cover` is all the figure draws in any pose and moment, in rig units (an animal: far narrower than its view box, and a
 * flyer's well above its ground point); absent: the whole box.
 */
export type StanceData = Readonly<{ viewBox: Rectangle; feet: Point; top?: number; head?: Rectangle; bottom?: number; cover?: Rectangle }>;

// The frame every rig shares (Gizzy's): a 520 × 630 view box, the soles at y 590 and a head 256 units wide (radius 128).
const STANDARD: StanceData = { viewBox: { x: -60, y: -30, width: 520, height: 630 }, feet: { x: 200, y: 590 }, head: { x: 72, y: 37, width: 256, height: 256 } };

/** Turns a spot on the scene floor into the rectangle the rig's SVG takes, so the soles rest on the ground line. */
export class Stance {
  readonly #data: StanceData;

  private constructor(data: StanceData) {
    this.#data = data;
  }

  static of(data: StanceData): Stance {
    return new Stance(data);
  }

  /** The shared frame of the rigs: where a character stands when its rig is not known (the layouts keep clear of it). */
  static standard(): Stance {
    return new Stance(STANDARD);
  }

  /** `spot.height` is the height of the whole SVG; the rectangle is in video pixels. */
  rectangleFor(spot: Spot): Rectangle {
    const { viewBox, feet } = this.#data;
    const scale = spot.height / viewBox.height;
    const left = spot.x - (feet.x - viewBox.x) * scale;
    const top = spot.y - (feet.y - viewBox.y) * scale;
    return { x: left, y: top, width: viewBox.width * scale, height: spot.height };
  }

  /** A point of the rig's drawing (rig units) in video pixels; a character facing left draws mirrored around its feet. */
  pointFor(spot: Spot, point: Point): Point {
    const { viewBox, feet } = this.#data;
    const scale = spot.height / viewBox.height;
    return { x: spot.x + (point.x - feet.x) * scale * spot.side, y: spot.y - (feet.y - point.y) * scale };
  }

  /** How the rig's drawing sits on the spot: its feet in rig units, px per rig unit and the side it faces. */
  frameFor(spot: Spot): RigFrame {
    const { viewBox, feet } = this.#data;
    return { feet, unit: spot.height / viewBox.height, side: spot.side };
  }

  /** From the top of the drawing down to the soles (a hovering figure: its lowest point); the shadow may spill below. */
  boxFor(spot: Spot): Box {
    const { viewBox, feet, top = viewBox.y } = this.#data;
    const rectangle = this.rectangleFor(spot);
    const scale = spot.height / viewBox.height;
    const highest = spot.y - (feet.y - top) * scale;
    return Box.of(`personagem ${spot.character}`, { ...rectangle, y: highest, height: this.bottomFor(spot) - highest });
  }

  /** What the figure draws on the spot, mirrored around the feet when it faces left: what can hide a face or a text. */
  coverFor(spot: Spot): Box {
    const { cover } = this.#data;
    if (cover === undefined) return this.boxFor(spot);
    const [near, far] = [this.pointFor(spot, cover), this.pointFor(spot, { x: cover.x + cover.width, y: cover.y + cover.height })];
    return Box.of(`personagem ${spot.character}`, { x: Math.min(near.x, far.x), y: near.y, width: Math.abs(far.x - near.x), height: far.y - near.y });
  }

  /** Whether the figure hovers above its ground point (no legs): its drawing ends above the soles. */
  hovers(): boolean {
    return this.#data.bottom !== undefined;
  }

  /** The lowest point the figure draws, in video pixels: the soles, or a hovering figure's lowest point. */
  bottomFor(spot: Spot): number {
    const { viewBox, feet, bottom = feet.y } = this.#data;
    return spot.y - (feet.y - bottom) * (spot.height / viewBox.height);
  }

  /** The head (and what it wears above it: hair, a hat) in video pixels: what no text should cover. */
  headBoxFor(spot: Spot): Box {
    const { feet, head = this.#standardHead(), top = head.y } = this.#data;
    const scale = spot.height / this.#data.viewBox.height;
    const sides = [head.x - feet.x, head.x + head.width - feet.x].map((offset) => offset * scale * spot.side);
    const highest = spot.y - (feet.y - Math.min(top, head.y)) * scale;
    const chin = spot.y - (feet.y - head.y - head.height) * scale;
    return Box.of(`cabeça de ${spot.character}`, { x: spot.x + Math.min(...sides), y: highest, width: Math.abs(sides[1]! - sides[0]!), height: chin - highest });
  }

  // Without a declared head: the standard frame's head, in the same place of this rig's view box.
  #standardHead(): Rectangle {
    const [from, to] = [STANDARD.viewBox, this.#data.viewBox];
    const head = STANDARD.head!;
    const [horizontal, vertical] = [to.width / from.width, to.height / from.height];
    const x = to.x + (head.x - from.x) * horizontal;
    return { x, y: to.y + (head.y - from.y) * vertical, width: head.width * horizontal, height: head.height * vertical };
  }
}
