/** An awning's size: half its width, the top and the edge's y, how many stripes and how far each scallop droops. */
export type AwningSize = Readonly<{ half: number; top: number; edge: number; stripes: number; droop: number }>;

/**
 * The awning's chalk outline, once around its edge: along the top (a little wider than the stripes), down the right
 * side, back along the scalloped edge from right to left (one scallop per stripe) and up the left side.
 */
export function awningOutline({ half, top, edge, stripes, droop }: AwningSize): string {
  const width = (2 * half) / stripes;
  const starts = Array.from({ length: stripes }, (_unused, index) => half - (index + 1) * width);
  const scallops = starts.map((x) => `Q ${x + width / 2} ${edge + droop} ${x} ${edge}`).join(' ');
  return `M ${-half - 10} ${top} L ${half + 10} ${top} L ${half} ${edge} ${scallops} Z`;
}
