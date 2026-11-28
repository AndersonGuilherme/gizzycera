import type { FC } from 'react';
import { AbsoluteFill } from 'remotion';
import { EXPRESSIONS, POSES } from '../../domain/cast/PoseAndExpression.ts';
import { Species } from '../../domain/character/species/Species.ts';
import type { Point } from '../../domain/script/SceneElements.ts';
import type { Viseme } from '../../domain/speech/Visemes.ts';
import type { RigModel, ValidatedParameters } from '../rigs/RigModel.ts';
import { rigModels } from '../rigs/rigModels.ts';
import { BOARD, Card, FONT, INK, Placed, Section, stillState } from './sheetParts.tsx';
import { sheetFrameOf, type SheetFrame } from './sheetFrames.ts';
import { VARIATIONS } from './sheetVariations.ts';

export type CharacterSheetProps = Readonly<{ rig: string; character?: string; parameters?: ValidatedParameters }>;

const EXPRESSION_LABELS = ['neutra', 'feliz', 'animada', 'surpresa', 'confusa', 'pensativa', 'cética', 'preocupada', 'brava', 'assustada'];
const POSE_LABELS = ['neutra', 'explicar', 'apontar', 'acenar', 'levantar', 'pensar', 'ombros', 'comemorar', 'mão na cabeça', 'mãos na boca'];
const VISEMES: readonly (readonly [Viseme, string])[] = [
  ['X', 'X repouso'], ['M', 'M  m b p'], ['A', 'A  a'], ['E', 'E  e é'], ['I', 'I  i'],
  ['O', 'O  o ó'], ['U', 'U  u'], ['F', 'F  f v'], ['C', 'C  consoante'],
];

type Sheet = Readonly<{ model: RigModel; parameters: ValidatedParameters; frame: SheetFrame }>;

// The rig's view box starts at (-60, -30) units and is 630 tall: where to put a drawing `height` tall so that its
// point `focus` (rig units) lands on (`x`, `y`) of the card.
function placeOf(focus: Point, height: number, at: Point) {
  const scale = height / 630;
  return { left: at.x - (focus.x + 60) * scale, top: at.y - (focus.y + 30) * scale };
}

const Expressions: FC<Sheet> = ({ model, parameters, frame }) => {
  const [height, card] = [340 * frame.zoom, { width: 176, height: 196 }];
  const place = placeOf(frame.face, height, { x: card.width / 2, y: card.height * 0.56 });
  return (
    <Section title="EXPRESSÕES">
      {EXPRESSIONS.map((expression, index) => (
        <Card key={expression} {...card} label={EXPRESSION_LABELS[index] ?? expression} clip>
          <Placed {...place}>
            <model.Component state={stillState({ expression })} parameters={parameters} height={height} side={1} />
          </Placed>
        </Card>
      ))}
    </Section>
  );
};

const Poses: FC<Sheet> = ({ model, parameters, frame }) => {
  const [height, card] = [258 * frame.figure, { width: 176, height: 270 }];
  const place = placeOf(frame.feet, height, { x: card.width / 2, y: card.height - 4 });
  return (
    <Section title="POSES">
      {POSES.map((pose, index) => (
        <Card key={pose} {...card} label={POSE_LABELS[index] ?? pose}>
          <Placed {...place}>
            <model.Component state={stillState({ pose })} parameters={parameters} height={height} side={1} />
          </Placed>
        </Card>
      ))}
    </Section>
  );
};

const Visemes: FC<Sheet> = ({ model, parameters, frame }) => {
  const [height, card] = [400 * frame.zoom, { width: 170, height: 124 }];
  const place = placeOf(frame.mouth, height, { x: card.width / 2, y: card.height / 2 });
  return (
    <Section title="VISEMAS (BOCA NA FALA)" style={{ width: 910 }} wrap>
      {VISEMES.map(([viseme, label]) => (
        <Card key={viseme} {...card} label={label} clip>
          <Placed {...place}>
            <model.Component state={stillState({ viseme })} parameters={parameters} height={height} side={1} />
          </Placed>
        </Card>
      ))}
    </Section>
  );
};

// A creature keeps its own skin, so its variation cards name only the head shape.
const isCreature = (parameters: ValidatedParameters) => parameters.species !== undefined && parameters.species !== Species.DEFAULT;

const Variations: FC<Sheet> = ({ model, parameters, frame }) => {
  const [height, card] = [282 * frame.figure, { width: 214, height: 300 }];
  const place = placeOf(frame.feet, height, { x: card.width / 2, y: card.height - 4 });
  const creature = isCreature(parameters);
  return (
    <Section title="VARIAÇÕES (PARÂMETROS)" style={{ width: 920 }}>
      {(VARIATIONS[model.id] ?? []).map((variation) => (
        <Card key={variation.label} {...card} label={creature ? variation.head ?? variation.label : variation.label}>
          <Placed {...place}>
            <model.Component state={stillState(variation)} parameters={{ ...parameters, ...variation.parameters }} height={height} side={variation.side} id={variation.label} />
          </Placed>
        </Card>
      ))}
    </Section>
  );
};

/** The character sheet: every expression, pose and viseme, plus outfit and hair variations, on one 1920×1080 frame. */
export const CharacterSheet: FC<CharacterSheetProps> = ({ rig, parameters = {} }) => {
  const model = rigModels.get(rig);
  const sheet = { model, parameters, frame: sheetFrameOf(model, parameters) };
  return (
    <AbsoluteFill style={{ background: BOARD, padding: '18px 32px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontFamily: FONT, fontSize: 32, fontWeight: 700, color: INK }}>
        {sheet.model.name['pt-BR']} <span style={{ fontWeight: 400, color: '#a9c2b8' }}>· ficha do personagem</span>
      </div>
      <Expressions {...sheet} />
      <Poses {...sheet} />
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <Visemes {...sheet} />
        <Variations {...sheet} />
      </div>
    </AbsoluteFill>
  );
};
