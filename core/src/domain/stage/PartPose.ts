/**
 * What a motion does to one part at one moment: a turn (degrees, around the part's pivot), a lift (`dy`, in drawing
 * units), a horizontal squeeze and a fade. The part `''` is the whole item, turned around its pivot (`PropFrame.pivot`: the sidecar `pivot`, else the ground point).
 *
 * Composition (PropView, and T10 when it draws the poses): nested. The whole item's pose is applied first, around its
 * pivot, and each part's pose inside it, around the part's pivot. The turn a viewer sees on a part is therefore
 * `poses[''].rotate + poses[part].rotate`; `PropMotions` caps the wind lean of that sum at 12° (6° gentle). Parts that
 * sway or flutter are siblings under the whole item, never nested in one another, so this sum is the whole turn.
 */
export type PartPose = Readonly<{ rotate?: number; dy?: number; scaleX?: number; opacity?: number }>;
export type PartPoses = Readonly<Record<string, PartPose>>;
