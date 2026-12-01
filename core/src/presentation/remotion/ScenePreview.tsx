import { useMemo, type FC } from 'react';
import { useCurrentFrame, type CalculateMetadataFunction } from 'remotion';
import { AspectRatio } from '../../domain/values/AspectRatio.ts';
import { Language } from '../../domain/values/Language.ts';
import { Words } from '../../domain/speech/Words.ts';
import { Frame } from '../../domain/values/Time.ts';
import { CaptionView } from '../captions/captionRegistry.tsx';
import { sceneRegistry } from '../scenes/scenes.ts';
import { stillTrack, type StageTrack } from '../../domain/stage/StageTrack.ts';
import type { StageEventJson } from '../../domain/stage/StageEvents.ts';
import type { ScenePreviewProps } from './previewScene.ts';
import { useBundledFonts } from './bundledFonts.ts';
import { previewState } from './previewState.ts';
import { InsertView } from '../scenes/insert/InsertView.tsx';
import type { InsertOnScreen } from '../../domain/insert/insertTrack.ts';
import type { InsertJson } from '../../domain/script/Insert.ts';

/** Size and length come from the props: `aspect` picks 1080×1920 or 1920×1080, `frames` the duration. */
export const previewMetadata: CalculateMetadataFunction<ScenePreviewProps> = ({ props }) => {
  const aspect = AspectRatio.of(props.aspect);
  return { width: aspect.width(), height: aspect.height(), durationInFrames: props.frames };
};

// Without recorded times, the caption spreads the words over the preview by letters (the fallback of old voices).
const PreviewCaption: FC<Readonly<{ caption: NonNullable<ScenePreviewProps['caption']>; aspect: AspectRatio; frames: number; frame: number }>> = ({ caption, aspect, frames, frame }) => {
  const words = Words.fromText(caption.text).texts().map((text) => ({ text, start: 0, end: 0 }));
  return <CaptionView style={caption.style} format={caption.format} words={words} lineDuration={frames} aspect={aspect} frame={Frame.of(frame)} />;
};

const NO_EVENTS: readonly StageEventJson[] = [];

// A scenario's stage in the preview: the scene as it is, with the preview's events (none: it stays still) and the poses
// the preview gives its characters; built once, so the stage is planned once.
function usePreviewTrack({ scene, events, states, ends }: ScenePreviewProps): Omit<StageTrack, 'frame'> | undefined {
  return useMemo(() => {
    if (scene.type !== 'scenario') return undefined;
    const poses = Object.entries(states).map(([character, state]) => ({ frame: 0, character, pose: state.pose ?? 'neutral' }));
    return { ...stillTrack(scene, 0), events: events ?? NO_EVENTS, poses, ...(ends !== undefined && { ends }) };
  }, [scene, events, states, ends]);
}

// The preview's insert from its first frame; a document changed from `insertBefore` writes its new words on.
const previewInsert = ({ insertBefore }: ScenePreviewProps, insert: InsertJson): InsertOnScreen => ({ insert, since: 0, ...(insertBefore ? { before: insertBefore } : {}) });

/** One scene JSON alone, for N frames, with fixed character states (no audio): for checking a scene by eye. */
export const ScenePreview: FC<ScenePreviewProps> = (props) => {
  const { scene, aspect, language = 'pt-BR', frames, cast, states, caption, insert } = props;
  useBundledFonts();
  const frame = useCurrentFrame();
  const { Component } = sceneRegistry.get(scene.type);
  const stateOf = (characterId: string) => previewState(characterId, states[characterId] ?? {}, Frame.of(frame));
  const progress = frames > 1 ? frame / (frames - 1) : 0;
  const ratio = AspectRatio.of(aspect);
  const track = usePreviewTrack(props);
  return (
    <>
      <Component scene={scene} aspect={ratio} language={Language.of(language)} progress={progress} camera={{ frame, frames }} cast={cast} stateOf={stateOf} stage={track && { ...track, frame }} />
      {insert && <InsertView onScreen={previewInsert(props, insert)} aspect={ratio} frame={frame} />}
      {caption && <PreviewCaption caption={caption} aspect={ratio} frames={frames} frame={frame} />}
    </>
  );
};
