import { useEffect, useMemo, useState, type PointerEvent } from 'react';
import { Thumbnail } from '@remotion/player';
import { ScenePreview, type ScenePreviewProps } from 'gizzycera-core/src/presentation/studio/index.ts';
import type { GizzyApi } from '../../../../shared/GizzyApi.ts';
import { drawableParameters } from '../../../cast/characterDraft.ts';
import { useTranslate } from '../../../i18n.ts';
import { placerSceneOf } from '../../../editor/placerScene.ts';
import { positionFromPointer } from '../../../editor/sceneElements.ts';
import { useEditorTools } from '../EditorContext.ts';

type Cast = ScenePreviewProps['cast'];
type Point = Readonly<{ x: number; y: number }>;
type Props = Readonly<{ index: number; name?: string; place: (point: Point) => void }>;

const SIZES = { '9:16': { width: 1080, height: 1920 }, '16:9': { width: 1920, height: 1080 } } as const;

// The project's characters with a body, drawn with what their rig can draw (read once per project).
function useCast(api: GizzyApi, folder: string): Cast {
  const [cast, setCast] = useState<Cast>([]);
  useEffect(() => void Promise.all([api.cast.read(folder), api.cast.catalog()]).then(([document, catalog]) => {
    if (!document.ok || !catalog.ok) return;
    const drawn = document.value.members.flatMap(({ file }) => catalog.value.rigs.filter(({ id }) => id === file.rig).map((rig) => ({ id: file.id, rig: rig.id, parameters: drawableParameters(file, rig).parameters })));
    setCast(drawn);
  }), [api, folder]);
  return cast;
}

// While the button is down, each move puts the element under the pointer.
function useDrag(place: (point: Point) => void) {
  const follow = (event: PointerEvent<HTMLDivElement>) => place(positionFromPointer(event.currentTarget.getBoundingClientRect(), { x: event.clientX, y: event.clientY }));
  return {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => [event.currentTarget.setPointerCapture(event.pointerId), follow(event)],
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => void (event.currentTarget.hasPointerCapture(event.pointerId) && follow(event)),
  };
}

/** A small still of the line's scenario at its first frame, with its elements; dragging on it places the chosen element. */
export function ScenePlacer({ index, name, place }: Props) {
  const translate = useTranslate();
  const { api, document, script } = useEditorTools();
  const cast = useCast(api, document.folder);
  const drag = useDrag(place);
  const aspect = document.aspect === '16:9' ? '16:9' : '9:16';
  const placer = useMemo(() => placerSceneOf(script.lines, index), [script.lines, index]);
  const inputProps = useMemo(() => placer && ({ scene: placer.scene, events: placer.events, aspect, language: document.language === 'en' ? 'en' : 'pt-BR', frames: 1, cast, states: {} }) as unknown as ScenePreviewProps, [placer, aspect, document.language, cast]);
  if (!inputProps) return <p className="muted small">{translate('editor.placerEmpty')}</p>;
  const { width, height } = SIZES[aspect];
  return (
    <figure className={`scene-placer ${aspect === '16:9' ? 'wide' : 'tall'}`}>
      <div className="placer-frame" data-testid={`scene-placer-${index}`} {...(name ? drag : {})}>
        <Thumbnail component={ScenePreview} inputProps={inputProps} frameToDisplay={0} durationInFrames={1} compositionWidth={width} compositionHeight={height} fps={30} style={{ width: '100%', height: '100%' }} errorFallback={() => <span className="placer-broken">⚠</span>} />
      </div>
      {name && <figcaption className="small muted">{translate('editor.dragToPlace', { name })}</figcaption>}
    </figure>
  );
}
