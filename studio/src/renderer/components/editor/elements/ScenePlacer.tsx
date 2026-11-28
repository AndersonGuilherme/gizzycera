import { useMemo, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { Thumbnail } from '@remotion/player';
import { ScenePreview, type ScenePreviewProps } from 'gizzycera-core/src/presentation/studio/index.ts';
import type { LineJson } from '../../../../shared/script.ts';
import { useTranslate } from '../../../i18n.ts';
import { nudged, placerSceneOf, placerTrouble, sceneRunOf } from '../../../editor/placerScene.ts';
import type { SceneJson } from '../../../editor/sceneTemplates.ts';
import { namesLanguageOf, positionFromPointer } from '../../../editor/sceneElements.ts';
import { useEditorTools } from '../EditorContext.ts';
import { usePlacerCast } from './PlacerCast.tsx';

type Point = Readonly<{ x: number; y: number }>;
type Aspect = '9:16' | '16:9';
/** `name`/`point`: the chosen element and where it stands now (a point of the frame); `place` moves it. */
type Props = Readonly<{ index: number; name?: string; point?: Point; place: (point: Point) => void }>;

const SIZES: Readonly<Record<Aspect, Readonly<{ width: number; height: number }>>> = { '9:16': { width: 1080, height: 1920 }, '16:9': { width: 1920, height: 1080 } };
const SHAPES: Readonly<Record<Aspect, string>> = { '9:16': 'tall', '16:9': 'wide' };

// The lines the preview depends on, the same array while none of them changed (an edit elsewhere draws nothing again).
function useSceneRun(lines: readonly LineJson[], index: number): readonly LineJson[] {
  const kept = useRef<readonly LineJson[]>([]);
  const run = sceneRunOf(lines, index);
  const same = run.length === kept.current.length && run.every((line, at) => line === kept.current[at]);
  if (!same) kept.current = run;
  return kept.current;
}

// While the button is down, each move puts the element under the pointer; the arrow keys nudge it.
function useControls({ point, place }: Props) {
  const follow = (event: PointerEvent<HTMLDivElement>) => place(positionFromPointer(event.currentTarget.getBoundingClientRect(), { x: event.clientX, y: event.clientY }));
  const nudge = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = point && nudged(point, event);
    if (!next) return;
    event.preventDefault();
    place(next);
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => [event.currentTarget.setPointerCapture(event.pointerId), follow(event)],
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => void (event.currentTarget.hasPointerCapture(event.pointerId) && follow(event)),
    onKeyDown: nudge,
  };
}

function usePreviewProps(index: number): ScenePreviewProps | undefined {
  const { document, script } = useEditorTools();
  const cast = usePlacerCast();
  const run = useSceneRun(script.lines, index);
  const aspect: Aspect = document.aspect === '16:9' ? '16:9' : '9:16';
  return useMemo(() => {
    const placer = placerSceneOf(run, run.length - 1);
    // The scene JSON as written: core's check reports what is wrong with it, the preview draws what it can.
    return placer && { scene: placer.scene as ScenePreviewProps['scene'], events: placer.events, aspect, language: namesLanguageOf(document.language), frames: 1, cast, states: {} };
  }, [run, aspect, document.language, cast]);
}

// The still, or why there is none: a scene with more characters than the aspect holds is said in words (core cannot
// place them); a drawing that fails says so inside the still, scaled down from the video size, so its text is sized up.
function PlacerStill({ index, inputProps }: Readonly<{ index: number; inputProps: ScenePreviewProps }>) {
  const translate = useTranslate();
  const { width, height } = SIZES[inputProps.aspect];
  if (placerTrouble(inputProps.scene as SceneJson, inputProps.aspect) === 'crowded') return <p className="placer-note" data-testid={`placer-crowded-${index}`}>⚠ {translate('editor.placerCrowded', { aspect: inputProps.aspect })}</p>;
  const broken = () => <span className="placer-broken" style={{ fontSize: Math.round(width / 12) }}>{translate('editor.placerBroken')}</span>;
  return <Thumbnail component={ScenePreview} inputProps={inputProps} frameToDisplay={0} durationInFrames={1} compositionWidth={width} compositionHeight={height} fps={30} style={{ width: '100%', height: '100%' }} errorFallback={broken} />;
}

/** A small still of the line's scenario at its first frame, with its elements; dragging (or the arrow keys) places the chosen element. */
export function ScenePlacer(props: Props) {
  const translate = useTranslate();
  const { index, name } = props;
  const controls = useControls(props);
  const inputProps = usePreviewProps(index);
  if (!inputProps) return <p className="muted small">{translate('editor.placerEmpty')}</p>;
  const label = name ? translate('editor.placerLabel', { name }) : translate('editor.placerIdle');
  return (
    <figure className={`scene-placer ${SHAPES[inputProps.aspect]}`}>
      <div className="placer-frame" data-testid={`scene-placer-${index}`} role="application" aria-label={label} tabIndex={name ? 0 : -1} {...(name ? controls : {})}>
        <PlacerStill index={index} inputProps={inputProps} />
      </div>
      {name && <figcaption className="small muted">{translate('editor.dragToPlace', { name })}</figcaption>}
    </figure>
  );
}
