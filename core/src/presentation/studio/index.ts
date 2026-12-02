// What the Studio's window draws with core (a web page: React and Remotion only, nothing of Node). The Studio's
// renderer imports this module and nothing else of core.
export { CharacterPreview } from './CharacterPreview.tsx';
export { previewStateAt, speechFromText, type CharacterPreviewProps, type PreviewSpeech } from './previewState.ts';
export { RigStill } from './RigStill.tsx';
export { PropStill } from './PropStill.tsx';
export { BackgroundStill } from './BackgroundStill.tsx';
export { EmblemDrawing } from '../scenes/series/EmblemShape.tsx';
export { VideoPreview, type VideoPreviewProps } from './VideoPreview.tsx';
export { ScenePreview } from '../remotion/ScenePreview.tsx';
export type { ScenePreviewProps } from '../remotion/previewScene.ts';
export { LIBRARY_ENTRIES, PROP_GROUPS, type LibraryEntry } from './libraryEntries.ts';
export { characterLimitOf, characterPositionOf, ELEMENT_POSITIONS, positionPointOf } from './stagePlaces.ts';
export { videoMarks, type ChapterMark, type LineMark, type VideoMarks } from './videoMarks.ts';
export { cropStyle } from '../scenes/scenario/cropStyle.ts';
export { IMAGE_BLEED } from '../../domain/scenario/ScenarioImageFrame.ts';
export { CROP_LIMITS, type ImageCropJson } from '../../domain/scenario/ImageCrop.ts';
export { linePauseOf, pauseAfter } from '../../domain/timeline/LinePause.ts';
