import type { FC } from 'react';
import { Species } from '../../../../domain/character/species/Species.ts';
import type { Oversleeve } from '../../../../domain/character/wardrobe/OutfitDesign.ts';
import { Wardrobe } from '../../../../domain/character/wardrobe/Wardrobe.ts';
import { Silhouette } from '../../../../domain/drawing/Silhouette.ts';
import { shade } from '../../svg.ts';
import { Chalked } from '../Chalked.tsx';
import { ARM } from '../measures.ts';
import { outfitPaletteOf, type Look } from '../parameters.ts';

/** The look's over-sleeve: none for a creature without clothes. */
const oversleeveOf = (look: Look): Oversleeve | undefined => (Species.isClothed(look.species) ? Wardrobe.oversleeve(look.outfit) : undefined);

type Piece = Readonly<{ look: Look; side: -1 | 1; path: string; color: string; part: string }>;

const Piece: FC<Piece> = ({ look, side, path, color, part }) => (
  <g>
    <path d={path} fill={color} />
    <Chalked look={look} outline={Silhouette.parse(path)} part={part} side={side} width={4.5} />
  </g>
);

type Box = Readonly<{ x: number; y: number; width: number; height: number }>;
const rect = ({ x, y, width, height }: Box) => `M${x},${y} H${x + width} V${y + height} H${x} Z`;

type UpperProps = Readonly<{ look: Look; side: -1 | 1; length: number; sleeve: number }>;

// Drawn on the upper arm (shoulder at 0, the elbow `length` down it): a tunic's sleeve to the elbow with a hem, or the
// roll at the end of a short sleeve.
const UPPER: Readonly<Partial<Record<Oversleeve, FC<UpperProps>>>> = {
  elbow: ({ look, side, length }) => {
    const main = outfitPaletteOf(look).main;
    const half = ARM.thickness / 2 + 4;
    return (
      <g>
        <rect x={-half} y={-18} width={2 * half} height={length + 8} rx={16} fill={main} />
        <Chalked look={look} outline={Silhouette.roundedRect({ x: -half, y: -18, width: 2 * half, height: length + 8 }, 16)} part="oversleeve" side={side} />
        <rect x={-half} y={length - 6} width={2 * half} height={8} rx={4} fill={shade(main, -0.2)} />
      </g>
    );
  },
  rolled: ({ look, side, sleeve }) => (
    <Piece look={look} side={side} path={rect({ x: -ARM.thickness / 2 - 5, y: sleeve - 9, width: ARM.thickness + 10, height: 13 })} color={shade(outfitPaletteOf(look).secondary, -0.12)} part="roll" />
  ),
};

/** What an outfit draws over the sleeve of the upper arm (nothing for most). */
export const UpperOversleeve: FC<UpperProps> = (props) => {
  const over = oversleeveOf(props.look);
  const Drawn = over && UPPER[over];
  return Drawn ? <Drawn {...props} /> : null;
};

// A wide sleeve opening toward the wrist along the forearm (elbow at 0, the wrist at ARM.fore), with its dark opening.
const BELL = `M-17,22 L17,22 L32,${ARM.fore - 10} Q0,${ARM.fore + 2} -32,${ARM.fore - 10} Z`;

/** A wide sleeve's bell on the forearm, under the hand (nothing for the other outfits). */
export const ForeOversleeve: FC<Readonly<{ look: Look; side: -1 | 1 }>> = ({ look, side }) => {
  if (oversleeveOf(look) !== 'bell') return null;
  const color = outfitPaletteOf(look).secondary;
  return (
    <g>
      <Piece look={look} side={side} path={BELL} color={color} part="bell" />
      <ellipse cx={0} cy={ARM.fore - 7} rx={24} ry={6} fill={shade(color, -0.4)} />
    </g>
  );
};
