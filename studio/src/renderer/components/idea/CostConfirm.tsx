import type { ReactNode } from 'react';
import type { ScriptEstimate } from '../../../shared/projects.ts';
import { formatDollars } from '../../format.ts';
import { useTranslate } from '../../i18n.ts';
import { serviceName } from '../../labels.ts';
import { useSetup } from '../../state/SetupContext.ts';
import { PriceNote } from '../setup/PriceNote.tsx';

type Props = Readonly<{ estimate: ScriptEstimate; confirm: string; onCancel: () => void; onConfirm: () => void; children?: ReactNode }>;

/** Before a text AI run: the service and model, the first call and the worst case, then cancel or confirm. */
export function CostConfirm({ estimate, confirm, onCancel, onConfirm, children }: Props) {
  const translate = useTranslate();
  const { language } = useSetup().settings;
  const cost = (dollars: number | null) => (dollars === null ? translate('idea.costUnknown') : formatDollars(dollars, language));
  return (
    <div data-testid="generate-estimate">
      <p>{translate('idea.estimateService', { provider: serviceName(estimate.provider), model: estimate.model })}</p>
      <dl className="facts costs">
        <div><dt>{translate('idea.firstCall')}</dt><dd>{translate('idea.upTo', { cost: cost(estimate.firstCall) })}</dd></div>
        <div><dt>{translate('idea.worstCase', { calls: estimate.calls, repairs: estimate.repairs })}</dt><dd data-testid="worst-case">{translate('idea.upTo', { cost: cost(estimate.maximum) })}</dd></div>
      </dl>
      <p className="muted small">{translate('idea.estimateNote', { provider: serviceName(estimate.provider) })}</p><PriceNote task="text" />
      {children}
      <div className="dialog-actions">
        <button type="button" className="chalk-button quiet" onClick={onCancel}>{translate('common.cancel')}</button>
        <button type="button" className="chalk-button primary" data-testid="generate-confirm" onClick={onConfirm}>{confirm}</button>
      </div>
    </div>
  );
}
