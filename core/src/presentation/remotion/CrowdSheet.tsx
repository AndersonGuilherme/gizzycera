import type { FC } from 'react';
import { AbsoluteFill, useCurrentFrame, type CalculateMetadataFunction } from 'remotion';
import type { Expression, Pose } from '../../domain/cast/PoseAndExpression.ts';
import { CROWD_LOOK_NAMES, CROWD_MOOD_NAMES, CROWD_PRESET_NAMES } from '../../domain/crowd/crowdNames.ts';
import type { ScenarioScene } from '../../domain/script/Scene.ts';
import { AspectRatio } from '../../domain/values/AspectRatio.ts';
import { Language } from '../../domain/values/Language.ts';
import { Frame } from '../../domain/values/Time.ts';
import type { CastMember } from '../scenes/SceneRegistry.ts';
import { ScenarioView } from '../scenes/scenario/ScenarioView.tsx';
import { TEXT_FONT } from '../scenes/fonts.ts';
import { useBundledFonts } from './bundledFonts.ts';
import { crowdSheet, type CrowdSheetProps, type PlacedPanel } from './crowdSheets.ts';
import { previewState } from './previewState.ts';

/** The canvas fits the sheet's panels; 120 frames, so the cycles can be seen moving. */
export const crowdSheetMetadata: CalculateMetadataFunction<CrowdSheetProps> = ({ props }) => {
  const { width, height } = crowdSheet(props);
  return { width, height, durationInFrames: 120 };
};

// A trio of the house cast in front (two in 9:16), so the sheet shows the crowd where it lives: behind them.
const CAST: readonly CastMember[] = [
  { id: 'nina', rig: 'gizzy', parameters: { outfitColor: '#f2b134', skin: 'brown', headShape: 'oval', hair: 'ponytail', hairColor: '#2a1a12', freckles: true } },
  { id: 'fofo', rig: 'gizzy', parameters: { species: 'werewolf', outfit: 'hoodie', outfitColor: '#5fb3c9', hair: 'curly', hairColor: '#8a5a3c', eyeScale: 1.25 } },
  { id: 'pino', rig: 'gizzy', parameters: { species: 'robot', outfit: 'robot-armor', outfitColor: '#e8735a', hair: 'bald', headwear: 'top-hat', headwearColor: '#3d6fb0' } },
];
const POSITIONS = ['left', 'center', 'right'] as const;
const FEELING: Readonly<Record<string, Readonly<{ expression: Expression; pose: Pose }>>> = {
  sad: { expression: 'worried', pose: 'neutral' }, cheering: { expression: 'excited', pose: 'celebrate' }, calm: { expression: 'happy', pose: 'neutral' },
};

function sceneOf(panel: PlacedPanel): ScenarioScene {
  const cast = panel.aspect === '9:16' ? CAST.slice(0, 2) : CAST;
  const characters = cast.map(({ id }, index) => ({ character: id, position: POSITIONS[cast.length === 2 ? index * 2 : index]! }));
  const hud = panel.crowd.preset === 'festival' ? { hud: { fields: [{ label: 'VENTO', value: panel.crowd.mood === 'cheering' ? '99' : '0' }] } } : {};
  return { type: 'scenario', background: { vector: panel.background }, characters, crowd: panel.crowd, ...hud };
}

const lookName = ({ look }: PlacedPanel['crowd']): string[] => (look ? [CROWD_LOOK_NAMES[look]['pt-BR']] : []);
const labelOf = ({ crowd, aspect }: PlacedPanel) =>
  [CROWD_PRESET_NAMES[crowd.preset]['pt-BR'], CROWD_MOOD_NAMES[crowd.mood ?? 'calm']['pt-BR'], ...lookName(crowd), aspect].join(' · ');

// One panel: the whole scenario at its own size, scaled into its place, with its label.
const Panel: FC<Readonly<{ panel: PlacedPanel; frame: number }>> = ({ panel, frame }) => {
  const aspect = AspectRatio.of(panel.aspect);
  const scene = sceneOf(panel);
  const feeling = FEELING[panel.crowd.mood ?? 'calm']!;
  return (
    <div style={{ position: 'absolute', left: panel.x, top: panel.y, width: panel.width, height: panel.height, overflow: 'hidden', borderRadius: 12 }}>
      <div style={{ width: aspect.width(), height: aspect.height(), transform: `scale(${panel.width / aspect.width()})`, transformOrigin: '0 0', position: 'relative' }}>
        <ScenarioView scene={scene} aspect={aspect} language={Language.PORTUGUESE} progress={0} camera={{ frame, frames: 120 }} cast={CAST}
          stateOf={(id) => previewState(id, feeling, Frame.of(frame))} stage={{ base: scene, events: [], frame }} />
      </div>
      <div style={{ position: 'absolute', left: 12, bottom: 12, padding: '6px 14px', borderRadius: 999, background: 'rgba(18, 11, 7, 0.72)', color: '#f3efe2', fontFamily: TEXT_FONT, fontSize: 26, fontWeight: 700 }}>
        {labelOf(panel)}
      </div>
    </div>
  );
};

/** The crowd presets over their backgrounds behind the cast, the festival crowd sad and cheering, or a period look's crowds, in both aspects. */
export const CrowdSheet: FC<CrowdSheetProps> = (props) => {
  useBundledFonts();
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#1d1712' }}>
      {crowdSheet(props).panels.map((panel, index) => <Panel key={index} panel={panel} frame={frame} />)}
    </AbsoluteFill>
  );
};
