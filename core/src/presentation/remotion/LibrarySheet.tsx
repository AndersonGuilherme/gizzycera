import type { CSSProperties, FC, ReactNode } from 'react';
import { AbsoluteFill } from 'remotion';
import { GalleryGrid } from '../../domain/layout/GalleryGrid.ts';
import { Placement } from '../../domain/scenario/Placement.ts';
import { ElementPlacement } from '../../domain/stage/ElementPlacement.ts';
import { PropFrame } from '../../domain/stage/PropFrame.ts';
import { AspectRatio } from '../../domain/values/AspectRatio.ts';
import type { PropAsset } from '../props/PropArt.ts';
import { propAsset } from '../props/propLibrary.ts';
import { PropView } from '../props/PropView.tsx';
import { rigModels } from '../rigs/rigModels.ts';
import { shade } from '../rigs/svg.ts';
import { AnimalCard } from './AnimalCard.tsx';
import { BOARD, FONT, INK, stillState } from './sheetParts.tsx';

/** A contact sheet of library items (`ids`), props or animals, each beside a Gizzy for scale. */
export type LibrarySheetProps = Readonly<{ title: string; kind: 'props' | 'animals'; ids: readonly string[] }>;

const SIZE = { width: 1920, height: 1080 };
const MARGIN = { side: 32, top: 92, bottom: 24 };
const GAP = 16;
// Room for the caption, its last line wrapped in a narrow card.
const TEXT_HEIGHT = 124;
const SIDE_ROOM = 16;
// The smallest gap between the items and the Gizzy (two of them across a card).
const LEAST_GAP = 24;
// The rig frame (Stance STANDARD): 630 units tall, the soles at 590 from a top at -30; chalk 6 units wide.
const RIG = { width: 520, height: 630, soles: 620, chalk: 6 };
// A one-item sheet would draw a giant Gizzy: the rig stays at most this tall in a card.
const TALLEST_RIG = 760;
const WIDE = AspectRatio.of('16:9');
const DARKER = -0.35;

const MUTED = '#a9c2b8';
const CARD = '#33423f';
const text = (size: number, color: string): CSSProperties => ({ fontFamily: FONT, fontSize: size, color, textAlign: 'center', lineHeight: 1.25 });

type Size = Readonly<{ width: number; height: number }>;
type Scale = Readonly<{ rig: number; floor: number; chalk: number }>;

const darker = (colors: Readonly<Record<string, string>>) => Object.fromEntries(Object.entries(colors).map(([slot, hex]) => [slot, shade(hex, DARKER)]));

/** The prop's height in the card: its size × a drawn person's height in a 16:9 frame, scaled as the Gizzy beside it is. */
const propHeight = (asset: PropAsset, rig: number) =>
  (asset.size * ElementPlacement.characterHeight(WIDE) * rig) / Placement.soloHeightOf(WIDE);

const Placed: FC<Readonly<{ left: number; top: number; children: ReactNode }>> = ({ left, top, children }) => (
  <div style={{ position: 'absolute', left, top }}>{children}</div>
);

const Item: FC<Readonly<{ asset: PropAsset; scale: Scale; x: number; colors?: Readonly<Record<string, string>>; seed: string }>> = (props) => {
  const height = propHeight(props.asset, props.scale.rig);
  const box = PropFrame.of(props.asset).rectangleFor({ x: props.x, y: props.scale.floor }, height);
  return (
    <Placed left={box.x} top={box.y}>
      <PropView asset={props.asset} height={height} seed={props.seed} chalk={props.scale.chalk} colors={props.colors} />
    </Placed>
  );
};

const Scaled: FC<Readonly<{ scale: Scale; x: number }>> = ({ scale, x }) => {
  const model = rigModels.get('gizzy');
  const width = (scale.rig * RIG.width) / RIG.height;
  return (
    <Placed left={x - width / 2} top={scale.floor - (scale.rig * RIG.soles) / RIG.height}>
      <model.Component state={stillState({})} parameters={{}} height={scale.rig} side={-1} id="library-sheet" />
    </Placed>
  );
};

// As tall as the card allows, and shorter when the two items, their gaps and the Gizzy would not fit across it.
function rigFor(asset: PropAsset, size: Size): number {
  const itemPerRig = (propHeight(asset, 1) * asset.viewBox.width) / asset.viewBox.height;
  const across = (size.width - 2 * SIDE_ROOM - 2 * LEAST_GAP) / (2.5 * itemPerRig + (0.7 * RIG.width) / RIG.height);
  return Math.min(TALLEST_RIG, size.height - TEXT_HEIGHT - 24, across);
}

/** Default colours, recoloured darker, then the Gizzy, side by side on one floor line. */
const Stage: FC<Readonly<{ asset: PropAsset; size: Size }>> = ({ asset, size }) => {
  const rig = rigFor(asset, size);
  const scale: Scale = { rig, floor: size.height - TEXT_HEIGHT - 8, chalk: (rig * RIG.chalk) / RIG.height };
  const item = (propHeight(asset, rig) * asset.viewBox.width) / asset.viewBox.height;
  const rigWidth = (rig * RIG.width) / RIG.height;
  const gap = Math.max(LEAST_GAP, item * 0.25);
  const left = (size.width - (2 * item + rigWidth * 0.6 + 2 * gap)) / 2;
  return (
    <>
      <Item asset={asset} scale={scale} x={left + item / 2} seed={`${asset.id}/sheet`} />
      <Item asset={asset} scale={scale} x={left + item * 1.5 + gap} colors={darker(asset.colors)} seed={`${asset.id}/sheet/darker`} />
      <Scaled scale={scale} x={left + 2 * item + 2 * gap + rigWidth * 0.3} />
    </>
  );
};

const Caption: FC<Readonly<{ asset: PropAsset }>> = ({ asset }) => (
  <div style={{ position: 'absolute', left: 14, right: 14, bottom: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
    <div style={{ ...text(30, INK), fontWeight: 700 }}>{asset.id}</div>
    <div style={text(19, INK)}>{asset.names['pt-BR']} · {asset.names.en}</div>
    <div style={text(15, MUTED)}>movimentos: {Object.keys(asset.motions).join(', ') || 'nenhum'} · tamanho {asset.size} × pessoa</div>
  </div>
);

const PropCard: FC<Readonly<{ id: string; size: Size }>> = ({ id, size }) => {
  const asset = propAsset(id);
  return (
    <>
      {asset && <Stage asset={asset} size={size} />}
      {asset ? <Caption asset={asset} /> : <div style={{ ...text(26, INK), marginTop: size.height / 2 - 20 }}>"{id}" não está na biblioteca</div>}
    </>
  );
};

const CARDS: Readonly<Record<LibrarySheetProps['kind'], FC<Readonly<{ id: string; size: Size }>>>> = { props: PropCard, animals: AnimalCard };
const SHELVES: Readonly<Record<LibrarySheetProps['kind'], string>> = { props: 'biblioteca de objetos', animals: 'biblioteca de animais' };

const Card: FC<Readonly<{ id: string; size: Size; kind: LibrarySheetProps['kind'] }>> = ({ id, size, kind }) => {
  const Inside = CARDS[kind];
  return (
    <div style={{ ...size, background: CARD, borderRadius: 22, position: 'relative', overflow: 'hidden', boxShadow: '0 3px 8px rgba(0,0,0,0.3)' }}>
      <Inside id={id} size={size} />
    </div>
  );
};

/** A gallery of library items for review: each at its default and a recolour, beside a Gizzy for scale (animals also walk). */
export const LibrarySheet: FC<LibrarySheetProps> = ({ title, kind, ids }) => {
  const area = { width: SIZE.width - 2 * MARGIN.side, height: SIZE.height - MARGIN.top - MARGIN.bottom };
  const { columns, card } = GalleryGrid.for(Math.max(1, ids.length), area, GAP);
  return (
    <AbsoluteFill style={{ background: BOARD, padding: `24px ${MARGIN.side}px ${MARGIN.bottom}px` }}>
      <div style={{ fontFamily: FONT, fontSize: 36, fontWeight: 700, color: INK, height: MARGIN.top - 24 }}>
        Gizzycera <span style={{ fontWeight: 400, color: MUTED }}>· {SHELVES[kind]} · {title}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, ${card.width}px)`, gap: GAP }}>
        {ids.map((id) => <Card key={id} id={id} size={card} kind={kind} />)}
      </div>
    </AbsoluteFill>
  );
};
