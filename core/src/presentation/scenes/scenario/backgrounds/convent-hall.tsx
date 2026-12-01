import type { FC } from 'react';
import { CandleStand, HallBench, type HallColors, HallDoor, Lancet, Lectern, LecternBook, Vault, WallBench } from './conventHallParts.tsx';
import { Patches } from './medievalParts.tsx';
import { Fill, Placed } from './parts.tsx';
import { FloorLines, FloorRows } from './sceneryParts.tsx';
import type { LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Layer = LayerProps<HallColors>;

// The chapter room of the preachers' convent in Bologna, 1250, Gizzy style: plain limewashed walls under a ribbed vault,
// two narrow lancets with their daylight on the floor, a stone bench along the wall, a side door, the lectern with an
// open book (no writing) and a plain candle stand on the left, simple benches on the right. Sober: no figures, no
// images. The stage centre stays clear for the speakers and the audience crowd.

const Back: FC<Layer> = (layer) => {
  const { width, unit, backdrop: { horizon }, colors } = layer;
  return (
    <>
      <Fill id="convent-limewash" layer={layer} stops={[[0, colors.vault], [1, colors.lime]]} to={horizon} />
      <Vault {...layer} />
      <Patches layer={layer} span={[horizon - 330 * unit, horizon]} tones={[colors.rib, colors.reveal]} />
      <rect x={-width * 0.1} y={horizon - 26 * unit} width={width * 1.2} height={30 * unit} fill={colors.base} />
      <Placed x={width * 0.1} y={horizon} scale={unit}><WallBench colors={colors} span={width / unit} /></Placed>
      <Placed x={width * 0.06} y={horizon} scale={unit * 0.9}><HallDoor colors={colors} /></Placed>
      <Placed x={width * 0.43} y={horizon - 200 * unit} scale={unit * 0.82}><Lancet colors={colors} /></Placed>
      <Placed x={width * 0.57} y={horizon - 200 * unit} scale={unit * 0.82}><Lancet colors={colors} /></Placed>
    </>
  );
};

const Middle: FC<Layer> = (layer) => {
  const { width, unit, backdrop: { horizon }, colors } = layer;
  return (
    <>
      <Fill id="convent-flags" layer={layer} stops={[[0, colors.floorFar], [1, colors.floor]]} from={horizon} />
      <FloorLines layer={layer} color={colors.seam} count={9} opacity={0.26} />
      <FloorRows layer={layer} color={colors.seam} count={7} opacity={0.31} />
      <path d={[0.43, 0.57].map((x) => `M ${width * x - 26 * unit} ${horizon} h ${52 * unit} l ${150 * unit} ${360 * unit} h ${-110 * unit} Z`).join(' ')} fill={colors.daylight} opacity={0.22} />
      <Placed x={width * 0.21} y={horizon + 45 * unit} scale={unit * 0.92}><Lectern colors={colors} /><g transform="translate(0 -152) rotate(-8)"><LecternBook colors={colors} /></g></Placed>
      <Placed x={width * 0.12} y={horizon + 60 * unit} scale={unit * 0.9}><CandleStand colors={colors} /></Placed>
      <Placed x={width * 0.91} y={horizon + 70 * unit} scale={unit * 0.76} flip><HallBench colors={colors} /></Placed>
      <Placed x={width * 0.93} y={horizon + 134 * unit} scale={unit * 0.91} flip><HallBench colors={colors} /></Placed>
      <Placed x={width * 0.95} y={horizon + 209 * unit} scale={unit * 1.07} flip><HallBench colors={colors} /></Placed>
    </>
  );
};

export const conventHall: VectorBackgroundModel<HallColors> = { layers: [Back, Middle, () => null] };
