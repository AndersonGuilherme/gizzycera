import type { SceneLibrary } from '../../src/application/ports/SceneLibrary.ts';
import type { AnimalFacts, PropFacts } from '../../src/domain/stage/ElementFacts.ts';

const BOX = { x: 0, y: 0, width: 100, height: 100 };
const GROUND = { x: 50, y: 100 };
const names = (portuguese: string, english: string) => ({ 'pt-BR': portuguese, en: english });
const tags = (portuguese: string, english: string) => ({ 'pt-BR': [portuguese], en: [english] });

const PROPS: readonly PropFacts[] = [
  {
    id: 'ball', names: names('bola', 'ball'), group: 'toys', tags: tags('bola', 'ball'), size: 0.2, viewBox: BOX, ground: GROUND,
    anchors: { grip: { x: 50, y: 50 } }, colors: { main: '#e05a4f' }, motions: {}, layer: 'front',
  },
  {
    id: 'door', names: names('porta', 'door'), group: 'home', tags: tags('porta', 'door'), size: 1, viewBox: BOX, ground: GROUND,
    anchors: {}, colors: {}, motions: { open: { parts: ['leaf'], squeeze: 0.15 } }, layer: 'behind',
  },
  {
    id: 'kite', names: names('pipa', 'kite'), group: 'toys', tags: tags('pipa', 'kite'), size: 0.45, viewBox: BOX, ground: GROUND,
    anchors: { grip: { x: 50, y: 95 } }, colors: {}, motions: { flutter: { parts: ['tail'] } }, wind: 'flutter', layer: 'front',
  },
  {
    id: 'umbrella', names: names('guarda-chuva', 'umbrella'), group: 'home', tags: tags('chuva', 'rain'), size: 0.9, viewBox: BOX, ground: GROUND,
    anchors: { grip: { x: 50, y: 95 } }, colors: {}, motions: {}, layer: 'front', cover: { x: 0, y: 0, width: 100, height: 30 },
  },
];

const ANIMALS: readonly AnimalFacts[] = [
  {
    id: 'cat', names: names('gato', 'cat'), group: 'quadruped', tags: tags('gato', 'cat'), rig: 'test-animal', parameters: {},
    motions: ['idle', 'walk'], travel: 'walk', colors: ['coat'],
  },
];

/** Four props (`ball`, `kite` and `umbrella` can be held, `door` opens behind; only the umbrella's canopy covers) and one animal, `cat`, on the rig `test-animal`. */
export class FakeSceneLibrary implements SceneLibrary {
  prop(id: string): PropFacts | undefined {
    return PROPS.find((prop) => prop.id === id);
  }

  animal(id: string): AnimalFacts | undefined {
    return ANIMALS.find((animal) => animal.id === id);
  }

  props(): readonly PropFacts[] {
    return PROPS;
  }

  animals(): readonly AnimalFacts[] {
    return ANIMALS;
  }
}
