import { useTranslate } from '../../i18n.ts';
import { phaseNeighbours, phaseNumberOf } from '../../project/phaseNav.ts';
import type { GoToStage, WorkStage } from './ProjectScreen.tsx';

type Props = Readonly<{ stages: readonly WorkStage[]; stage: WorkStage; onStage: GoToStage }>;

/** At the foot of every phase: back to the phase before and on to the next one, each named with its number. */
export function PhaseNav({ stages, stage, onStage }: Props) {
  const translate = useTranslate();
  const { previous, next } = phaseNeighbours(stages, stage);
  const name = (each: WorkStage) => `${phaseNumberOf(stages, each)} ${translate(`stage.${each}`)}`;
  return (
    <nav className="phase-nav" aria-label={translate('ux.phase.nav')} data-testid="phase-nav">
      {previous ? <button type="button" className="chalk-button" data-testid="phase-previous" onClick={() => onStage(previous)}>← {translate('ux.phase.previous', { name: name(previous) })}</button> : <span />}
      <span className="muted small">{translate('ux.phase.here', { name: name(stage), total: stages.length + 1 })}</span>
      {next ? <button type="button" className="chalk-button primary" data-testid="phase-next" onClick={() => onStage(next)}>{translate('ux.phase.next', { name: name(next) })} →</button> : <span />}
    </nav>
  );
}
