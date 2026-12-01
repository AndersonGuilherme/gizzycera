import type { FC } from 'react';
import { BoxShelves, CeilingLamp, ReadingTable, WallClock } from './archiveRoomParts.tsx';
import { type ArchiveColors, ArchiveWindow } from './archiveWindow.tsx';
import { Fill, Placed } from './parts.tsx';
import { FloorLines, FloorRows } from './sceneryParts.tsx';
import type { LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Layer = LayerProps<ArchiveColors>;

const Back: FC<Layer> = (layer) => {
  const { colors, width, unit, backdrop: { horizon, focus } } = layer;
  const windowScale = unit * 0.94;
  const windowTop = Math.min(focus.y - 195 * windowScale, horizon - 426 * unit);
  return (
    <>
      <Fill id="archive-wall" layer={layer} stops={[[0, colors.wallTop], [1, colors.wall]]} to={horizon} />
      <path d={`M ${-0.1 * width} ${horizon - 14 * unit} H ${width * 1.1}`} stroke={colors.seam} strokeWidth={12 * unit} opacity={0.48} />
      <Placed x={focus.x - 360 * windowScale} y={windowTop} scale={windowScale}><ArchiveWindow colors={colors} /></Placed>
      <Placed x={width * 0.12 - 93 * unit} y={horizon - 306 * unit} scale={unit * 0.76}><BoxShelves colors={colors} /></Placed>
      <Placed x={width * 0.12} y={horizon - 400 * unit} scale={unit}><WallClock colors={colors} /></Placed>
      <Placed x={width * 0.3} y={-20 * unit} scale={unit}><CeilingLamp colors={colors} /></Placed>
      <Placed x={width * 0.7} y={-20 * unit} scale={unit}><CeilingLamp colors={colors} /></Placed>
      <Placed x={width * 0.88 - 93 * unit} y={horizon - 306 * unit} scale={unit * 0.76}><BoxShelves colors={colors} /></Placed>
    </>
  );
};

const Middle: FC<Layer> = (layer) => {
  const { colors, width, unit, backdrop: { horizon } } = layer;
  return (
    <>
      <Fill id="archive-floor" layer={layer} stops={[[0, colors.floorFar], [1, colors.floor]]} from={horizon} />
      <FloorRows layer={layer} color={colors.seam} count={7} opacity={0.23} />
      <FloorLines layer={layer} color={colors.seam} count={9} opacity={0.17} />
      <Placed x={width * 0.51} y={horizon + 69 * unit} scale={unit * 1.08}><ReadingTable colors={colors} /></Placed>
    </>
  );
};

export const archiveRoom: VectorBackgroundModel<ArchiveColors> = { layers: [Back, Middle, () => null] };
