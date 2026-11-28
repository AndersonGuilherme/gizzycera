import type { FC } from 'react';
import type { ProgressPart, ProgressState } from '../../domain/video/ChapterProgress.ts';
import type { NameTag } from '../../domain/video/NameTags.ts';
import type { OverlayDrawing } from '../../domain/video/OverlayLayout.ts';
import { FittedText } from '../scenes/lesson/FittedText.tsx';
import { FRAME_COLORS, placed, THEME } from '../scenes/lesson/theme.ts';

// The motor's chapter bar: the chapters done in the brand color, the current one in the gradient, the next ones faint.
const BAR_COLORS: Readonly<Record<ProgressState, string>> = { done: THEME.brand, current: THEME.gradient, next: THEME.line };

const Progress: FC<Readonly<{ parts: readonly ProgressPart[] }>> = ({ parts }) => (
  <>
    {parts.map((part, index) => (
      <div key={index}>
        <div style={{ ...placed(part.bar), borderRadius: part.bar.height / 2, background: BAR_COLORS[part.state] }} />
        {part.label && <FittedText block={part.label} weight={800} style={{ color: part.state === 'current' ? FRAME_COLORS.current : FRAME_COLORS.other, letterSpacing: 1 }} />}
      </div>
    ))}
  </>
);

const Tags: FC<Readonly<{ tags: readonly NameTag[] }>> = ({ tags }) => (
  <>
    {tags.map((tag) => <FittedText key={tag.id} block={tag.block} weight={900} style={{ textAlign: 'center', color: tag.speaking ? FRAME_COLORS.current : FRAME_COLORS.other }} />)}
  </>
);

/**
 * The lesson frame over the scene, as the motor's lesson: brand, title and chapter at the top of the left column, the
 * presenters' name tags and the chapter progress at the base; where each goes comes from `OverlayLayout`.
 */
export const Overlay: FC<Readonly<{ drawing: OverlayDrawing }>> = ({ drawing }) => (
  <>
    {drawing.brand && (
      <FittedText block={drawing.brand} weight={900} style={{ background: THEME.gradient, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }} />
    )}
    {drawing.title && <FittedText block={drawing.title} weight={700} style={{ color: THEME.muted }} />}
    {drawing.chapter && <FittedText block={drawing.chapter} weight={900} style={{ color: THEME.brand }} />}
    {drawing.tags && <Tags tags={drawing.tags} />}
    {drawing.progress && <Progress parts={drawing.progress} />}
  </>
);
