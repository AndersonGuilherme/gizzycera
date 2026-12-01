import type { Line } from '../../../domain/script/Line.ts';
import type { StoryScreen } from '../../../domain/script/StoryScreens.ts';
import type { LineRule } from './CheckRule.ts';

// What an off (dark) phone hides: everything it would show on its glass but the status.
const HIDDEN = ['owner', 'notification', 'bubbles', 'video', 'photo', 'sheet'] as const;

// The line's scene's screen, then each beat's, with where it is (a beat by its position, from 1).
function screensOf(line: Line): Readonly<{ where: string; screen?: StoryScreen }>[] {
  const scene = line.scene();
  const own = { where: '', screen: scene?.type === 'scenario' ? scene.screen : undefined };
  return [own, ...line.beats().map((beat, order) => ({ where: `beat ${order + 1}: `, screen: beat.screen as StoryScreen | undefined }))];
}

function hiddenOf(screen: StoryScreen | undefined): string[] {
  if (screen?.kind !== 'phone' || !screen.status?.dark) return [];
  return HIDDEN.filter((key) => screen[key] !== undefined);
}

/** An off phone (`status.dark`) shows its black glass alone: whatever else it was given would never be seen (a warning). */
export const darkScreenRule: LineRule = ({ line }) => screensOf(line).flatMap(({ where, screen }) => {
  const hidden = hiddenOf(screen);
  return hidden.length === 0 ? [] : [`${where}telefone apagado (status.dark) não mostra ${hidden.join(', ')}: tire esses campos ou acenda a tela`];
});
