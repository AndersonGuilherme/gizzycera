import { Boxes } from '../layout/Boxes.ts';
import type { Box } from '../layout/Box.ts';
import { LessonPresenters } from '../lesson/LessonPresenters.ts';
import { Font } from '../layout/Font.ts';
import { SafeArea } from '../layout/SafeArea.ts';
import { TextBlock } from '../lesson/TextBlock.ts';
import type { Format } from '../project/Project.ts';
import type { Scene } from '../script/Scene.ts';
import type { VideoProps } from '../timeline/VideoProps.ts';
import { AspectRatio } from '../values/AspectRatio.ts';
import { ChapterProgress, type ProgressPart } from './ChapterProgress.ts';
import { NameTags, type NameTag, type Presenter } from './NameTags.ts';
import type { SceneOnScreen } from './SceneRuns.ts';

/** The lesson frame's own content: the chapters with the current one (from 1), the presenters and who speaks. */
export type LessonFrameContent = Readonly<{ chapters: readonly string[]; chapter: number; presenters: readonly Presenter[]; speaker?: string }>;

/**
 * What the frame may show: the project brand (only when declared) and the current chapter name; `sceneType` is the scene
 * on screen (the `check`, without it, measures the frame as it is beside the content). With `frame` (the lesson frame,
 * on by default in a lesson), also the `title`, the chapter progress and the presenters' name tags, as the motor did.
 */
export type OverlayContent = Readonly<{ brand?: string; title?: string; chapter?: string; sceneType?: Scene['type']; frame?: LessonFrameContent }>;

// The motor's lesson header (`motor/src/Lesson.tsx`): brand at 58 px, chapter at 32 px below it, in the left column
// (x from the safe area to 40 px before the content column at x 600, as the motor's 470 px).
const BRAND_FONT = Font.of({ family: 'text', size: 58, lineHeight: 1.1, maximumLines: 1 });
const TITLE_FONT = Font.of({ family: 'text', size: 26, lineHeight: 1.25, maximumLines: 2 });
const CHAPTER_FONT = Font.of({ family: 'text', size: 32, lineHeight: 1.2, maximumLines: 2 });
const COLUMN_END = 560;
const GAP = 12;

const NOTHING = { brand: undefined, chapter: undefined, boxes: () => Boxes.empty() } as const;

/** The blocks of the frame drawn over the scene, and their boxes for the `check`. */
export type OverlayDrawing = Readonly<{
  brand?: TextBlock; title?: TextBlock; chapter?: TextBlock; progress?: readonly ProgressPart[]; tags?: readonly NameTag[]; boxes: () => Boxes;
}>;

type Blocks = Readonly<{ brand?: TextBlock; title?: TextBlock; chapter?: TextBlock }>;
type Place = Readonly<{ x: number; y: number; width: number }>;

const below = (block: TextBlock | undefined, place: Place): Place => ({ ...place, y: block ? block.bottom() + GAP : place.y });

// The lesson title shows only with the lesson frame, and not on a title scene (it says the title itself) nor over a
// scenario (nothing behind it to read on). A title too long for the column is left out: the frame is an extra.
const WITHOUT_TITLE: ReadonlySet<Scene['type'] | undefined> = new Set(['title', 'scenario']);

function titleOf(content: OverlayContent, place: Place): TextBlock | undefined {
  if (!content.frame || content.title === undefined || WITHOUT_TITLE.has(content.sceneType)) return undefined;
  const title = TextBlock.at('título', place, { text: content.title, font: TITLE_FONT });
  return title.fit.fits ? title : undefined;
}

// Brand, then the title (with the lesson frame), then the chapter, one under the other.
function stacked(content: OverlayContent, place: Place): Blocks {
  const brand = content.brand === undefined ? undefined : TextBlock.at('marca', place, { text: content.brand, font: BRAND_FONT });
  const title = titleOf(content, below(brand, place));
  // On the talk stage the presenters take the screen: the chapter hides, as in the motor.
  if (content.chapter === undefined || content.sceneType === 'talk') return { brand, title };
  return { brand, title, chapter: TextBlock.at('capítulo', below(title ?? brand, place), { text: content.chapter, font: CHAPTER_FONT }) };
}

// The progress row at the base of the safe area, under the caption; over a scenario only the bars (the names would
// have nothing behind them to read on).
function progressOf(frame: LessonFrameContent, sceneType: Scene['type'] | undefined, safeArea: Box): ProgressPart[] {
  const y = safeArea.y + safeArea.height - ChapterProgress.height();
  const parts = ChapterProgress.for(frame.chapters, frame.chapter, { x: safeArea.x, y, width: safeArea.width });
  return sceneType === 'scenario' ? parts.map(({ bar, state }) => ({ bar, state })) : parts;
}

// The presenters stand beside the content, or on the stage in `talk`; a scenario draws its own characters, without tags.
function tagsOf(frame: LessonFrameContent, sceneType: Scene['type'] | undefined, safeArea: Box): NameTag[] {
  if (sceneType === 'scenario' || frame.presenters.length > LessonPresenters.MAXIMUM) return [];
  const ids = frame.presenters.map((presenter) => presenter.id);
  const spots = sceneType === 'talk' ? LessonPresenters.onStage(ids, AspectRatio.HORIZONTAL) : LessonPresenters.beside(ids, AspectRatio.HORIZONTAL);
  return NameTags.for(frame.presenters, spots, { area: safeArea, speaker: frame.speaker });
}

function boxesOf(blocks: Blocks, progress: readonly ProgressPart[], tags: readonly NameTag[]): Boxes {
  const texts = [blocks.brand, blocks.title, blocks.chapter, ...progress.map((part) => part.label), ...tags.map((tag) => tag.block)];
  return Boxes.of(texts.filter((block) => block !== undefined).map((block) => block.box()));
}

/**
 * The brand and chapter frame. Only the 16:9 lesson has room for it (the left column, above the presenters). In 9:16 the
 * lesson content starts at the top of the safe area and above it the Reels/Shorts interface covers the screen, and a
 * story keeps the scene clean, like short story videos: both have no frame.
 */
export class OverlayLayout {
  static for(aspect: AspectRatio, format: Format, content: OverlayContent): OverlayDrawing {
    if (aspect.vertical() || format !== 'lesson') return NOTHING;
    const safeArea = SafeArea.for(aspect);
    const blocks = stacked(content, { x: safeArea.x, y: safeArea.y, width: COLUMN_END - safeArea.x });
    const { frame } = content;
    if (!frame) return { ...blocks, boxes: () => boxesOf(blocks, [], []) };
    const [progress, tags] = [progressOf(frame, content.sceneType, safeArea), tagsOf(frame, content.sceneType, safeArea)];
    return { ...blocks, progress, tags, boxes: () => boxesOf(blocks, progress, tags) };
  }

  /** The frame of a video frame: the brand of the video, the chapter of the segment on screen and its scene type. */
  static forVideo(props: VideoProps, onScreen: SceneOnScreen): OverlayDrawing {
    const aspect = AspectRatio.ofSize(props.width, props.height);
    const content = { brand: props.brand, title: props.title, chapter: props.chapters[onScreen.chapter - 1], sceneType: onScreen.scene.type };
    if (!props.lessonFrame) return OverlayLayout.for(aspect, props.format, content);
    const presenters = props.cast.filter((member) => member.rig !== undefined).map(({ id, name }) => ({ id, name }));
    const frame = { chapters: props.chapters, chapter: onScreen.chapter, presenters, speaker: onScreen.speaker };
    return OverlayLayout.for(aspect, props.format, { ...content, frame });
  }
}
