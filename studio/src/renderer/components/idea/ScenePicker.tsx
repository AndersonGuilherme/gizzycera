import { BackgroundStill } from 'gizzycera-core/src/presentation/studio/index.ts';
import type { Aspect } from '../../../shared/contract.ts';
import type { Presets } from '../../../shared/projects.ts';
import { useTranslate } from '../../i18n.ts';
import { toggled, type IdeaDraft } from '../../idea/ideaDraft.ts';
import { labelOf } from '../../labels.ts';
import { Carousel } from '../common/Carousel.tsx';
import { LazyStill } from '../common/LazyStill.tsx';

type Props = Readonly<{ draft: IdeaDraft; change: (patch: Partial<IdeaDraft>) => void; presets: Presets | null }>;
type Card = Readonly<{ id: string; name: string; description?: string; vector?: string }>;
type CardsProps = Readonly<{ cards: readonly Card[]; chosen: readonly string[]; toggle: (id: string) => void; aspect: Aspect; label: string; testId: string }>;

// A thumbnail of the same shape as the video, about as tall as a card allows.
const sizeOf = (aspect: Aspect) => (aspect === '9:16' ? { width: 90, height: 160 } : { width: 176, height: 99 });

function Thumb({ vector, aspect }: Readonly<{ vector?: string; aspect: Aspect }>) {
  const size = sizeOf(aspect);
  if (!vector) return <div className="lazy-still empty" style={size} />;
  return <LazyStill {...size} look={vector}><BackgroundStill vector={vector as never} aspect={aspect} width={size.width} /></LazyStill>;
}

/** Cards with a thumbnail each, any number chosen (a click chooses or takes it out). */
function Cards({ cards, chosen, toggle, aspect, label, testId }: CardsProps) {
  return (
    <Carousel label={label} testId={testId}>
      {cards.map(({ id, name, description, vector }) => (
        <button key={id} type="button" className={`thumb-card${chosen.includes(id) ? ' on' : ''}`} aria-pressed={chosen.includes(id)} data-testid={`scene-${id}`} title={description} onClick={() => toggle(id)}>
          <Thumb vector={vector} aspect={aspect} />
          <span className="thumb-name">{chosen.includes(id) && <b className="thumb-order">{chosen.indexOf(id) + 1}</b>}{name}</span>
        </button>
      ))}
    </Carousel>
  );
}

/** The optional ready scenes and vector backgrounds, as cards with their picture (a story opens on the first one chosen). */
export function ScenePicker({ draft, change, presets }: Props) {
  const translate = useTranslate();
  if (!presets || draft.format === 'lesson') return null;
  const toggle = (id: string) => change({ scenes: toggled(draft.scenes, id) });
  const common = { chosen: draft.scenes, toggle, aspect: draft.aspect };
  const backgrounds = presets.backgrounds.map((id) => ({ id, name: labelOf(translate, 'background', id), vector: id }));
  return (
    <section className="card form-card" data-testid="scene-picker">
      <h3>{translate('idea.scenes')} <span className="muted small">{translate('common.optional')}</span></h3>
      <p className="muted small">{translate('ux.scenesHint')}</p>
      <h4>{translate('idea.scenePresets')}</h4>
      <Cards cards={presets.scenes} label={translate('idea.scenePresets')} testId="scene-presets" {...common} />
      <h4>{translate('idea.backgrounds')}</h4>
      <Cards cards={backgrounds} label={translate('idea.backgrounds')} testId="scene-backgrounds" {...common} />
    </section>
  );
}
