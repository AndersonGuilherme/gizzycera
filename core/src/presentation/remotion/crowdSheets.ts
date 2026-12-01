import { CROWD_PRESETS, type CrowdJson, type CrowdPreset } from '../../domain/crowd/CrowdPresets.ts';
import type { Rectangle } from '../../domain/layout/Box.ts';
import type { AspectRatioText } from '../../domain/values/AspectRatio.ts';

/** One scene of the sheet: a crowd over a background, in one aspect. */
export type CrowdPanel = Readonly<{ crowd: CrowdJson; background: string; aspect: AspectRatioText }>;
export type PlacedPanel = CrowdPanel & Rectangle;

/** `festival`: the festival crowd sad and cheering in both aspects; `presets`: every preset in `aspect` (default 16:9). */
export type CrowdSheetProps = Readonly<{ sheet: 'festival' | 'presets'; aspect?: AspectRatioText }>;
export type CrowdSheetPlan = Readonly<{ width: number; height: number; panels: readonly PlacedPanel[] }>;

// Where each preset belongs: a class, the stands, the bus, the square and the festival field.
const PRESET_BACKGROUNDS: Readonly<Record<CrowdPreset, string>> = {
  classroom: 'classroom', audience: 'stadium-stands', bus: 'bus-interior', street: 'town-square', festival: 'field',
};
const SHEETS: Readonly<Record<CrowdSheetProps['sheet'], (aspect: AspectRatioText) => CrowdPanel[]>> = {
  festival: () => (['16:9', '9:16'] as const).flatMap((aspect) =>
    (['sad', 'cheering'] as const).map((mood) => ({ crowd: { preset: 'festival', mood }, background: 'field', aspect }))),
  presets: (aspect) => CROWD_PRESETS.map((preset) => ({ crowd: { preset }, background: PRESET_BACKGROUNDS[preset], aspect })),
};

const GAP = 24;
const WIDE = { width: 960, height: 540 } as const;
const TALL_HEIGHT = 960;
const even = (value: number) => 2 * Math.ceil(value / 2);

// The 16:9 panels in a grid on the left (one column when 9:16 panels stand beside them), the 9:16 panels in a row on the
// right, as tall as the grid.
function placed(panels: readonly CrowdPanel[]): PlacedPanel[] {
  const wide = panels.filter(({ aspect }) => aspect === '16:9');
  const tall = panels.filter(({ aspect }) => aspect === '9:16');
  const columns = tall.length > 0 || wide.length < 2 ? 1 : 2;
  const rows = Math.ceil(wide.length / columns);
  const left = wide.length > 0 ? columns * (WIDE.width + GAP) : 0;
  const tallHeight = wide.length > 0 ? rows * WIDE.height + (rows - 1) * GAP : TALL_HEIGHT;
  const tallWidth = Math.round((tallHeight * 9) / 16);
  const wideAt = (index: number) => ({ x: GAP + (index % columns) * (WIDE.width + GAP), y: GAP + Math.floor(index / columns) * (WIDE.height + GAP), ...WIDE });
  const tallAt = (index: number) => ({ x: GAP + left + index * (tallWidth + GAP), y: GAP, width: tallWidth, height: tallHeight });
  return panels.map((panel) => ({ ...panel, ...(panel.aspect === '16:9' ? wideAt(wide.indexOf(panel)) : tallAt(tall.indexOf(panel))) }));
}

/** The sheet's panels and the canvas around them. */
export function crowdSheet(props: CrowdSheetProps): CrowdSheetPlan {
  const panels = placed(SHEETS[props.sheet](props.aspect ?? '16:9'));
  const width = even(Math.max(...panels.map(({ x, width: wide }) => x + wide)) + GAP);
  const height = even(Math.max(...panels.map(({ y, height: tall }) => y + tall)) + GAP);
  return { width, height, panels };
}
