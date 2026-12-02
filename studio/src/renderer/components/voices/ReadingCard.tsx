import type { VoiceLine } from '../../../shared/voices.ts';
import { useTranslate } from '../../i18n.ts';
import { labelOf } from '../../labels.ts';
import { readAloudText } from '../../media/takeReview.ts';
import { SpeakerFace } from '../editor/SpeakerFace.tsx';

/** How a line should be said, from the script: its direction and its expression (either may be absent). */
export type LineHow = Readonly<{ direction?: string; expression?: string }>;

const TIPS = ['ux.take.tip1', 'ux.take.tip2', 'ux.take.tip3', 'ux.take.tip4'] as const;

/** While recording a line and listening to the take: what to read, big; who says it; how; and tips for saying it. */
export function ReadingCard({ line, how }: Readonly<{ line: VoiceLine; how: LineHow }>) {
  const translate = useTranslate();
  return (
    <div className="reading-card" data-testid={`reading-${line.lineId}`}>
      <p className="reading-who"><SpeakerFace speaker={line.speaker} name={line.speakerName} color={null} size={36} /> {translate('ux.take.who', { name: line.speakerName })}</p>
      <p className="reading-text" data-testid={`reading-text-${line.lineId}`}>“{readAloudText(line.text)}”</p>
      <p className="reading-how"><b>{translate('ux.take.how')}</b> {how.direction ?? translate('ux.take.noDirection')}{how.expression && ` · ${translate('ux.take.feeling', { feeling: labelOf(translate, 'expression', how.expression) })}`}</p>
      <details className="fold"><summary>{translate('ux.take.tipsTitle')}</summary><ul>{TIPS.map((tip) => <li key={tip}>{translate(tip)}</li>)}</ul></details>
    </div>
  );
}
