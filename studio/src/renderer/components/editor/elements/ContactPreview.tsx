import { useMemo } from 'react';
import { Thumbnail } from '@remotion/player';
import { ScenePreview, type ScenePreviewProps } from 'gizzycera-core/src/presentation/studio/index.ts';
import { useTranslate } from '../../../i18n.ts';
import { labelOf } from '../../../labels.ts';
import type { Contact } from '../../../editor/contactChanges.ts';
import { placerSceneOf, placerTrouble, type PlacerEvent } from '../../../editor/placerScene.ts';
import { namesLanguageOf } from '../../../editor/sceneElements.ts';
import type { SceneJson } from '../../../editor/sceneTemplates.ts';
import { useEditorTools } from '../EditorContext.ts';
import { usePlacerCast } from './PlacerCast.tsx';
import { SHAPES, SIZES, useSceneRun } from './ScenePlacer.tsx';

type Props = Readonly<{ index: number; kind: Contact; value: unknown }>;

const FPS = 30;
// The still shows the contact about 1.2 s in: the reach has eased in (0.4 s) after a short approach.
const SHOWN = Math.round(1.2 * FPS);
const FRAMES = SHOWN + 1;

// The line's stage (as the elements preview draws it) with the contact starting at frame 0.
function usePreviewProps({ index, kind, value }: Props): ScenePreviewProps | undefined {
  const { document, script } = useEditorTools();
  const cast = usePlacerCast();
  const run = useSceneRun(script.lines, index);
  const aspect = document.aspect === '16:9' ? '16:9' : '9:16';
  return useMemo(() => {
    const placer = placerSceneOf(run, run.length - 1);
    const contact: PlacerEvent = { frame: 0, changes: { [kind]: value } as PlacerEvent['changes'] };
    return placer && { scene: placer.scene as ScenePreviewProps['scene'], events: [...placer.events, contact], aspect, language: namesLanguageOf(document.language), frames: FRAMES, cast, states: {} };
  }, [run, aspect, document.language, cast, kind, value]);
}

/** A small still of the line's scene 1.2 s into the contact, beside its row (none for a crowded scene: its note says why). */
export function ContactPreview(props: Props) {
  const translate = useTranslate();
  const inputProps = usePreviewProps(props);
  if (!inputProps || placerTrouble(inputProps.scene as SceneJson, inputProps.aspect) === 'crowded') return null;
  const { width, height } = SIZES[inputProps.aspect];
  const label = translate('editor.contactPreview', { name: labelOf(translate, 'interaction', props.kind) });
  const broken = () => <span className="placer-broken" style={{ fontSize: Math.round(width / 12) }}>{translate('editor.placerBroken')}</span>;
  return (
    <figure className={`contact-preview ${SHAPES[inputProps.aspect]}`} aria-label={label} data-testid={`contact-preview-${props.kind}-${props.index}`}>
      <Thumbnail component={ScenePreview} inputProps={inputProps} frameToDisplay={SHOWN} durationInFrames={FRAMES} compositionWidth={width} compositionHeight={height} fps={FPS} style={{ width: '100%', height: '100%' }} errorFallback={broken} />
    </figure>
  );
}
