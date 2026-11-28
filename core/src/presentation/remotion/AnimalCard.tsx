import type { CSSProperties, FC } from 'react';
import { CharacterState } from '../../domain/character/CharacterState.ts';
import { QUADRUPED_GAITS, type QuadrupedGaitName } from '../../domain/character/gait/QuadrupedGait.ts';
import type { AnimalFacts } from '../../domain/stage/ElementFacts.ts';
import type { AnimalMotion } from '../../domain/script/StageElements.ts';
import { SCENE_LIBRARY } from '../props/SceneLibraryFromCatalog.ts';
import type { RigModel } from '../rigs/RigModel.ts';
import { rigModels } from '../rigs/rigModels.ts';
import { FONT, INK, stillState } from './sheetParts.tsx';

type Size = Readonly<{ width: number; height: number }>;

// Every rig shares the 520 × 630 frame with the soles at 590 (620 from the top): an animal drawn at a person's height
// keeps its true size beside the Gizzy.
const RIG = { width: 520, height: 630, soles: 620, feet: 260 };
const TEXT_HEIGHT = 124;
const FRAMES_PER_CYCLE = 4;
// The share of the frame a four-legged animal takes across (for fitting the motion frames).
const ANIMAL_WIDTH = 0.6;
// A recolour shown beside the default colours, by colour slot.
const RECOLOUR: Readonly<Record<string, string>> = { coat: '#6f7480', accent: '#f1ede4', eyeColor: '#d9a63a' };
const MUTED = '#a9c2b8';
const text = (size: number, color: string): CSSProperties => ({ fontFamily: FONT, fontSize: size, color, lineHeight: 1.25 });

type Drawn = Readonly<{ model: RigModel; facts: AnimalFacts }>;
type FigureProps = Drawn & Readonly<{ x: number; floor: number; height: number; state: CharacterState; colors?: Readonly<Record<string, string>>; gait?: AnimalMotion }>;

/** A rig drawn with its soles at (`x`, `floor`). */
const Figure: FC<FigureProps> = ({ model, facts, x, floor, height, state, colors, gait }) => {
  const scale = height / RIG.height;
  return (
    <div style={{ position: 'absolute', left: x - RIG.feet * scale, top: floor - RIG.soles * scale }}>
      <model.Component state={state} parameters={{ ...facts.parameters, ...colors }} height={height} side={1} id={`${facts.id}/sheet`} moving={gait !== undefined} gait={gait} />
    </div>
  );
};

const walking = (seconds: number) => CharacterState.of({
  pose: 'neutral', expression: 'happy', look: 'camera', speaking: false, viseme: 'X', opening: 0, blink: 0, body: { y: 0, rotation: 0, scale: 1 }, seconds,
});

const recolour = (facts: AnimalFacts) => Object.fromEntries(facts.colors.flatMap((slot) => (RECOLOUR[slot] ? [[slot, RECOLOUR[slot]]] : [])));

/** At its default colours and recoloured, then a Gizzy, all at their true sizes on one floor. */
const Scale: FC<Drawn & Readonly<{ size: Size }>> = ({ model, facts, size }) => {
  const floor = size.height * 0.48;
  const height = Math.min((floor - 12) / (RIG.soles / RIG.height), (size.width / 3) * (RIG.height / RIG.width));
  const gizzy = rigModels.get('gizzy');
  const still = stillState({ expression: 'happy' });
  return (
    <>
      <Figure model={model} facts={facts} x={size.width * 0.2} floor={floor} height={height} state={still} />
      <Figure model={model} facts={facts} x={size.width * 0.45} floor={floor} height={height} state={still} colors={recolour(facts)} />
      <Figure model={gizzy} facts={{ ...facts, parameters: {} }} x={size.width * 0.78} floor={floor} height={height} state={stillState({})} />
    </>
  );
};

/** Each travelling motion as frames through one cycle, in a row along the bottom of the card. */
const Cycles: FC<Drawn & Readonly<{ size: Size }>> = ({ model, facts, size }) => {
  const moving = facts.motions.filter((motion) => motion !== 'idle');
  const frames = moving.flatMap((motion) => Array.from({ length: FRAMES_PER_CYCLE }, (_empty, index) => ({ motion, index })));
  const floor = size.height - TEXT_HEIGHT - 16;
  const step = size.width / Math.max(1, frames.length);
  const height = Math.min((floor - size.height * 0.52 - 30) / 0.4, (step * RIG.height) / (RIG.width * ANIMAL_WIDTH));
  return (
    <>
      {frames.map(({ motion, index }, order) => {
        const hertz = QUADRUPED_GAITS[motion as QuadrupedGaitName]?.hertz ?? 1;
        const seconds = index / (FRAMES_PER_CYCLE * hertz);
        return <Figure key={`${motion}${index}`} model={model} facts={facts} x={step * (order + 0.5)} floor={floor} height={height} state={walking(seconds)} gait={motion} />;
      })}
      <div style={{ ...text(17, MUTED), position: 'absolute', left: 16, top: size.height * 0.52 }}>
        {moving.map((motion) => `${motion}: ${FRAMES_PER_CYCLE} quadros por ciclo`).join(' · ')}
      </div>
    </>
  );
};

const Caption: FC<Readonly<{ facts: AnimalFacts }>> = ({ facts }) => (
  <div style={{ position: 'absolute', left: 14, right: 14, bottom: 12, display: 'flex', flexDirection: 'column', gap: 4, textAlign: 'center' }}>
    <div style={{ ...text(30, INK), fontWeight: 700 }}>{facts.id}</div>
    <div style={text(19, INK)}>{facts.names['pt-BR']} · {facts.names.en} · {facts.group}</div>
    <div style={text(15, MUTED)}>movimentos: {facts.motions.join(', ')} · anda com {facts.travel} · cores: {facts.colors.join(', ')}</div>
  </div>
);

/** A library animal: its true size beside a Gizzy (default colours and a recolour), its motion cycles and its facts. */
export const AnimalCard: FC<Readonly<{ id: string; size: Size }>> = ({ id, size }) => {
  const facts = SCENE_LIBRARY.animal(id);
  const model = rigModels.all().find((rig) => rig.id === facts?.rig);
  if (!facts || !model) return <div style={{ ...text(26, INK), textAlign: 'center', marginTop: size.height / 2 - 20 }}>"{id}" não está na biblioteca</div>;
  return (
    <>
      <Scale model={model} facts={facts} size={size} />
      <Cycles model={model} facts={facts} size={size} />
      <Caption facts={facts} />
    </>
  );
};
