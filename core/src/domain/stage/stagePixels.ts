import type { Pose } from '../cast/PoseAndExpression.ts';
import type { ArmSide } from '../character/BodyAnchors.ts';
import type { Point } from '../script/SceneElements.ts';
import { CHARACTER_ANCHORS, isPosition, type Attachment, type CharacterAnchor, type PropInScene, type Target } from '../script/StageElements.ts';
import { GRIP, type PropFacts } from './ElementFacts.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import { PropFrame } from './PropFrame.ts';
import { extraIn, kindIn, propIn, type StageScene } from './elementList.ts';
import type { Posture } from './Postures.ts';
import { spotOf } from './stagePlaces.ts';
import type { StageContext } from './StageView.ts';

/**
 * A stage state with what it is drawn with. `cast` is the state with every character of the base scene still in it (those
 * gone keep their base place), so the ones who stay keep their spots when another walks off. `shiftOf` is how far a
 * character's feet are from its spot in the base scene, where `anchorOf` finds its anchors: a held prop follows its
 * holder's walk. `postureOf` is a character's posture with the arms its contacts reach with (worked out once a frame);
 * `poseOf` only its pose, for what needs no reach; `carryOf` the arm whose hand holds what it holds in its hand now.
 */
export type Where = Readonly<{
  stage: StageScene; cast: StageScene; context: StageContext; shiftOf: (character: string) => Point;
  postureOf: (character: string) => Posture; poseOf: (character: string) => Pose; carryOf: (character: string) => ArmSide;
}>;

/** `stage` with the characters of `base` that have left put back in their base place, for laying out the others. */
export function castOf(stage: StageScene, base: StageScene): StageScene {
  const now = new Map(stage.scene.characters.map((character) => [character.character, character]));
  const characters = base.scene.characters.map((character) => now.get(character.character) ?? character);
  return { ...stage, scene: { ...stage.scene, characters } };
}

// A prop held by a prop held by …: deeper than this is a loop in the script, and the prop is not drawn.
const HOLD_DEPTH = 4;

/** facts.size × a drawn person's height × scale. */
export const propHeight = (where: Where, prop: PropInScene, facts: PropFacts): number =>
  facts.size * ElementPlacement.characterHeight(where.context.aspect) * (prop.scale ?? 1);

export function characterFeet(where: Where, id: string): Point | undefined {
  const spot = kindIn(where.stage.scene, id) === 'character' ? spotOf(where.cast, id) : undefined;
  return spot === undefined ? undefined : { x: spot.x, y: spot.y };
}

export const anchorName = (anchor: string | undefined): CharacterAnchor =>
  (CHARACTER_ANCHORS as readonly string[]).includes(anchor ?? '') ? (anchor as CharacterAnchor) : 'hand';

function holderOf(where: Where, id: string): Readonly<{ holder: PropInScene; facts: PropFacts }> | undefined {
  const holder = propIn(where.stage.scene, id);
  const facts = holder === undefined ? undefined : where.context.facts.prop(holder.prop);
  return holder === undefined || facts === undefined ? undefined : { holder, facts };
}

/** The point of a prop holder (`of`) that holds: its anchor, or its ground when it has none. */
function propAnchor(where: Where, attachment: Attachment, depth: number): Point | undefined {
  const found = holderOf(where, attachment.of);
  const ground = found === undefined ? undefined : propGround(where, found.holder, depth + 1);
  if (found === undefined || ground === undefined) return undefined;
  const local = found.facts.anchors[attachment.anchor ?? GRIP] ?? found.facts.ground;
  return PropFrame.of(found.facts).pointFor(ground, propHeight(where, found.holder, found.facts), local);
}

type HandAt = (where: Where, character: string, posture: Posture) => Point | undefined;
const facingHand: HandAt = (where, character, posture) => where.context.anchorOf(character, 'hand', posture);

// The hand a held prop is in: the facing one (the `hand` anchor), or the far one while the facing one holds hands.
const CARRYING: Readonly<Record<ArmSide, HandAt>> = {
  right: facingHand,
  left: (where, character, posture) => where.context.bodyOf?.(character, posture)?.anchor('hand-left') ?? facingHand(where, character, posture),
};

/** A character's anchor in its posture now (px, on its base spot); its hand, the one that holds what it holds now. */
function anchorNow(where: Where, attachment: Attachment): Point | undefined {
  const [name, posture] = [anchorName(attachment.anchor), where.postureOf(attachment.of)];
  if (name === 'hand') return CARRYING[where.carryOf(attachment.of)](where, attachment.of, posture);
  return where.context.anchorOf(attachment.of, name, posture);
}

function characterAnchor(where: Where, attachment: Attachment): Point | undefined {
  const anchor = anchorNow(where, attachment);
  if (anchor === undefined) return characterFeet(where, attachment.of);
  const shift = where.shiftOf(attachment.of);
  return { x: anchor.x + shift.x, y: anchor.y + shift.y };
}

/** Where an attachment holds, in px: a character's anchor (its feet if it is not drawn), a prop's anchor, an extra's feet. */
export function attachmentPoint(where: Where, attachment: Attachment, depth = 0): Point | undefined {
  const kind = kindIn(where.stage.scene, attachment.of);
  if (kind === 'character') return characterAnchor(where, attachment);
  if (kind === 'extra') return extraFeet(where, attachment.of);
  return depth >= HOLD_DEPTH ? undefined : propAnchor(where, attachment, depth);
}

/** The ground point of a prop hung by its grip where its `at` holds it (by its ground point when it has no grip). */
export function heldGround(where: Where, prop: PropInScene & Readonly<{ at: Attachment }>, depth = 0): Point | undefined {
  const facts = where.context.facts.prop(prop.prop);
  const point = attachmentPoint(where, prop.at, depth);
  if (facts === undefined || point === undefined || facts.anchors[GRIP] === undefined) return point;
  return PropFrame.of(facts).groundFor(GRIP, point, propHeight(where, prop, facts));
}

/** A prop's ground point: its place, or where its holder holds it. */
export function propGround(where: Where, prop: PropInScene, depth = 0): Point | undefined {
  if (prop.position !== undefined) return ElementPlacement.pointOf(prop.position, where.context.aspect);
  return prop.at === undefined ? undefined : heldGround(where, { ...prop, at: prop.at }, depth);
}

function extraFeet(where: Where, id: string): Point | undefined {
  const extra = extraIn(where.stage.scene, id);
  return extra === undefined ? undefined : ElementPlacement.pointOf(extra.position, where.context.aspect);
}

/** Where an element stands, in px: a character's feet, an extra's feet, a prop's ground. */
export function elementPoint(where: Where, id: string): Point | undefined {
  const kind = kindIn(where.stage.scene, id);
  if (kind === 'character') return characterFeet(where, id);
  if (kind === 'extra') return extraFeet(where, id);
  const prop = propIn(where.stage.scene, id);
  return prop === undefined ? undefined : propGround(where, prop);
}

/** A target in px: a place on the frame, or the point of the element it names. */
export function targetPoint(where: Where, target: Target): Point | undefined {
  if (typeof target === 'object' || isPosition(target)) return ElementPlacement.pointOf(target, where.context.aspect);
  return elementPoint(where, target);
}
