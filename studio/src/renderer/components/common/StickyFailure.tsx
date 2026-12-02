import { useEffect, useState } from 'react';
import type { Failure } from '../../../shared/contract.ts';
import { useTranslate } from '../../i18n.ts';
import { FailurePanel } from '../FailurePanel.tsx';

/**
 * A failure that stays on screen until the person closes it: a later reload (a job's end reads the document again and
 * clears the stage's failure) no longer makes it vanish before it is read.
 */
export function StickyFailure({ failure }: Readonly<{ failure: Failure | null }>) {
  const translate = useTranslate();
  const [shown, setShown] = useState<Failure | null>(failure);
  useEffect(() => void (failure && setShown(failure)), [failure]);
  if (!shown) return null;
  return (
    <div className="sticky-failure" data-testid="sticky-failure">
      <FailurePanel failure={shown} />
      <button type="button" className="chalk-button small quiet dismiss" data-testid="sticky-failure-dismiss" onClick={() => setShown(null)}>{translate('ux.failure.dismiss')}</button>
    </div>
  );
}
