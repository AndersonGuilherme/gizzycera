import type { ProviderChoices } from '../../../shared/settings.ts';
import { useTranslate } from '../../i18n.ts';
import { useSetup } from '../../state/SetupContext.ts';
import { AI_CHOICES, aiSwitchPatch, type AiChoice } from './aiChoices.ts';
import { providerName } from './providers.ts';

type Provider = ProviderChoices[AiChoice['task']];

// The chosen service has no key yet: say so next to the choice (the local voice needs none).
function MissingKey({ chosen }: Readonly<{ chosen: Provider }>) {
  const translate = useTranslate();
  const { status } = useSetup().accounts;
  if (chosen === 'qwen' || !status || status.keys[chosen] !== null) return null;
  return <span className="warning-text" data-testid={`missing-key-${chosen}`}>{translate('accounts.noKeyFor', { name: providerName(chosen) })}</span>;
}

function Services({ task, label, options }: AiChoice) {
  const translate = useTranslate();
  const { settings, actions } = useSetup();
  const chosen = settings.providers[task];
  return (
    <>
      <div className="segmented" role="radiogroup" aria-label={translate(label)}>
        {options.map((option) => (
          <button key={option} type="button" role="radio" aria-checked={chosen === option} className={chosen === option ? 'on' : ''} onClick={() => actions.update({ providers: { [task]: option } })}>{providerName(option)}</button>
        ))}
      </div>
      {chosen === 'qwen' ? <span className="muted small">{translate('accounts.chooseService')}</span> : <MissingKey chosen={chosen} />}
    </>
  );
}

// One task: its box (off: the free path, said in words) and, on, the service that does it.
function AiSwitch(choice: AiChoice) {
  const translate = useTranslate();
  const { settings, actions } = useSetup();
  const { task, label } = choice;
  const on = settings.aiUse[task];
  return (
    <div className="choice">
      <label className="choice-label choice-switch">
        <input type="checkbox" data-testid={`ai-${task}`} checked={on} onChange={(event) => actions.update(aiSwitchPatch(task, event.target.checked, settings.providers))} />
        {translate(label)}
      </label>
      {on ? <Services {...choice} /> : <span className="muted" data-testid={`ai-off-${task}`}>{translate(`accounts.off.${task}`)}</span>}
    </div>
  );
}

/** "Usar IA para": one box per task (text, images, voices); each can be off, all of them too ("no AI" is a choice). */
export function AiSwitches() {
  const translate = useTranslate();
  return (
    <>
      <p className="muted small">{translate('accounts.switchHint')}</p>
      <div className="choices">{AI_CHOICES.map((choice) => <AiSwitch key={choice.task} {...choice} />)}</div>
    </>
  );
}
