/**
 * What a motion does to one part at one moment: a turn (degrees, around the part's pivot), a lift (`dy`, in drawing
 * units), a horizontal squeeze and a fade. The part `''` is the whole item, turned around its ground point.
 */
export type PartPose = Readonly<{ rotate?: number; dy?: number; scaleX?: number; opacity?: number }>;
export type PartPoses = Readonly<Record<string, PartPose>>;
