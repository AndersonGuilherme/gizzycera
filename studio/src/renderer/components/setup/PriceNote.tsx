import type { AiTask } from '../../../shared/settings.ts';
import { useTranslate } from '../../i18n.ts';

/**
 * Next to a price: it is an estimate, a subscription does not pay for it (the provider's API bills each call), and the
 * free way of doing the same task. `task` absent: every free option.
 */
export function PriceNote({ task }: Readonly<{ task?: AiTask }>) {
  const translate = useTranslate();
  return (
    <div className="price-note" data-testid="price-note">
      <p className="muted small">{translate('price.estimate')} {translate('price.subscriptions')}</p>
      <p className="muted small">{translate(task ? `price.free.${task}` : 'price.free.all')}</p>
    </div>
  );
}
