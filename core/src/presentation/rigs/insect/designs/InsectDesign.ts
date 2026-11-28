import type { Rectangle } from '../../../../domain/layout/Box.ts';
import type { Point } from '../../../../domain/script/SceneElements.ts';
import type { FaceSpot } from '../../animals/animalLook.ts';

/** The patches on a wing, in the wing's own units: `spots` in the accent colour, `tips` a darker band at its edge. */
export type WingMarks = Readonly<{ spots: readonly string[]; tips: readonly string[] }>;

/**
 * One flying insect, drawn in the shared rig frame from the front (its ground point at the feet, y 590), each part one
 * closed SVG outline (M, L, H, V, C, Q, Z: the chalk line traces it). It hovers well above its ground point: it has no
 * feet. `body` and `headPath` are drawn in place; `stripes` are paler bands over the body. The wings are the right-hand
 * pair, each drawn from its root at (0, 0) and placed at `joints.foreRoot` / `joints.hindRoot`: the rig mirrors them
 * for the left pair and draws them `scaleX = wingOpen` around the root. `antenna` is the right antenna (also mirrored):
 * its line from its base at `joints.antennaBase`, and the round tip at `tip` on it, `size` units across. `headBox` is the head with
 * its antennae, in every pose and moment (what no text may cover); `center` is where the whole body tilts around.
 * `colors.coat` paints the wings, `colors.body` the head and the body. `lineScale` is how fine its chalk line is against
 * the other animals' (its parts are much smaller, so a full-width line would weigh too much on them).
 */
export type InsectDesign = Readonly<{
  body: string;
  headPath: string;
  stripes: readonly string[];
  foreWing: string;
  hindWing: string;
  foreMarks: WingMarks;
  hindMarks: WingMarks;
  antenna: Readonly<{ path: string; tip: Point; size: number }>;
  colors: Readonly<{ coat: string; accent: string; eyeColor: string; body: string }>;
  face: FaceSpot;
  joints: Readonly<{ foreRoot: Point; hindRoot: Point; antennaBase: Point; center: Point }>;
  headBox: Rectangle;
  lineScale: number;
}>;
