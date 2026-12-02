import type { CatalogNames } from '../../application/ports/Catalog.ts';
import type { VectorBackground } from '../../domain/scenario/BackgroundSource.ts';
import type { EffectLayer } from '../../domain/scenario/EffectLayers.ts';
import type { EFFECT_TYPES } from '../../domain/script/SceneElements.ts';
import type { BodyPlan, PropGroup } from '../../domain/stage/ElementFacts.ts';
import { BOLOGNA_BACKGROUND_NAMES, BOLOGNA_SCENE_NAMES_EN } from './bolognaSceneNames.ts';

// The catalog's names in both languages. The typed tables do not compile when a registry grows without a name here.
const names = (portuguese: string, english: string): CatalogNames => ({ 'pt-BR': portuguese, en: english });

/** The vector backgrounds (the same names as the Studio's). */
export const BACKGROUND_NAMES: Readonly<Record<VectorBackground, CatalogNames>> = {
  room: names('sala', 'room'),
  street: names('rua ao entardecer', 'street at dusk'),
  field: names('campo', 'field'),
  'night-sky': names('céu estrelado', 'starry sky'),
  lab: names('laboratório', 'lab'),
  village: names('vila de manhã', 'village in the morning'),
  'play-bakery': names('padaria da turma', 'the kids\' play bakery'),
  cave: names('caverna', 'cave'),
  'ancient-egypt': names('Egito antigo', 'ancient Egypt'),
  'ancient-rome': names('Roma antiga', 'ancient Rome'),
  'medieval-castle': names('castelo medieval', 'medieval castle'),
  'pirate-ship': names('navio pirata', 'pirate ship'),
  'victorian-street': names('rua vitoriana', 'Victorian street'),
  'fifties-diner': names('lanchonete anos 50', 'fifties diner'),
  classroom: names('sala de aula', 'classroom'),
  office: names('escritório', 'office'),
  'city-night': names('cidade à noite', 'city at night'),
  'space-station': names('estação espacial', 'space station'),
  'cyber-city': names('cidade cyber', 'cyber city'),
  graveyard: names('cemitério', 'graveyard'),
  'haunted-house': names('casarão assombrado', 'haunted house'),
  kitchen: names('cozinha', 'kitchen'),
  bathroom: names('banheiro', 'bathroom'),
  'bus-interior': names('dentro do ônibus', 'inside a bus'),
  'bus-stop': names('ponto de ônibus', 'bus stop'),
  'town-square': names('praça', 'town square'),
  'bologna-street': names('rua de Bolonha', 'Bologna street'),
  'medieval-house': names('casa medieval', 'medieval house'),
  'medieval-workshop': names('oficina medieval', 'medieval workshop'),
  'medieval-study': names('sala de estudo medieval', 'medieval study'),
  ...BOLOGNA_BACKGROUND_NAMES,
  'sports-court': names('quadra', 'sports court'),
  'stadium-stands': names('arquibancada', 'stadium stands'),
  'tv-studio': names('estúdio de TV', 'TV studio'),
  arcade: names('fliperama', 'arcade'),
};

export const EFFECT_NAMES: Readonly<Record<(typeof EFFECT_TYPES)[number], CatalogNames>> = {
  vignette: names('vinheta', 'vignette'),
  glow: names('brilho', 'glow'),
  particles: names('partículas', 'particles'),
  fire: names('fogo', 'fire'),
  rain: names('chuva', 'rain'),
  snow: names('neve', 'snow'),
  tint: names('tom de cor', 'colour tint'),
};

export const EFFECT_LAYER_NAMES: Readonly<Record<EffectLayer, CatalogNames>> = {
  behindCharacters: names('atrás dos personagens', 'behind the characters'),
  world: names('na frente dos personagens', 'in front of the characters'),
  screen: names('sobre a tela', 'over the screen'),
};

export const PROP_GROUP_NAMES: Readonly<Record<PropGroup, CatalogNames>> = {
  home: names('casa', 'home'),
  'school-office': names('escola e escritório', 'school and office'),
  toys: names('brinquedos e lazer', 'toys and leisure'),
  food: names('comida', 'food'),
  nature: names('natureza', 'nature'),
  transport: names('transporte', 'transport'),
  eras: names('épocas', 'eras'),
  inserts: names('detalhes em tela cheia', 'full-frame inserts'),
};

export const BODY_PLAN_NAMES: Readonly<Record<BodyPlan, CatalogNames>> = {
  quadruped: names('quatro patas', 'four legs'),
  bird: names('aves', 'birds'),
  swimmer: names('nadadores', 'swimmers'),
  insect: names('insetos', 'insects'),
};

export const ERA_NAMES: Readonly<Record<'past' | 'present' | 'future', CatalogNames>> = {
  past: names('passado', 'past'),
  present: names('presente', 'present'),
  future: names('futuro', 'future'),
};

/** The background palettes' families (`domain/scenario/palettes`). */
export const BACKGROUND_GROUP_NAMES: Readonly<Record<string, CatalogNames>> = {
  everyday: names('dia a dia', 'everyday'),
  past: names('passado', 'past'),
  'present-future': names('presente e futuro', 'present and future'),
  spooky: names('assustador', 'spooky'),
  routine: names('cotidiano', 'daily life'),
};

export const SPECIES_NAMES: Readonly<Record<string, CatalogNames>> = {
  human: names('humano', 'human'),
  zombie: names('zumbi', 'zombie'),
  vampire: names('vampiro', 'vampire'),
  werewolf: names('lobisomem', 'werewolf'),
  mummy: names('múmia', 'mummy'),
  ghost: names('fantasma', 'ghost'),
  robot: names('robô', 'robot'),
  alien: names('alienígena', 'alien'),
  'slime-monster': names('monstro de gosma', 'slime monster'),
};

/** The English names of the scene presets (their files carry only the Portuguese one); a new preset falls back to its id. */
export const SCENE_NAMES_EN: Readonly<Record<string, string>> = {
  'castle-rain': 'castle in the rain',
  'cave-campfire': 'cave by the campfire',
  'city-night-walk': 'city at night',
  'classroom-morning': 'classroom in the morning',
  'cyber-night': 'cyber city at night',
  'deck-storm': 'ship deck in a storm',
  'desert-noon': 'desert at noon',
  'diner-evening': 'fifties diner',
  'forum-noon': 'forum at noon',
  'graveyard-fog': 'graveyard in the fog',
  'haunted-candlelight': 'haunted house by candlelight',
  'bathroom-morning': 'bathroom in the morning',
  'kitchen-morning': 'kitchen in the morning',
  'kitchen-night': 'late-night snack',
  'bus-morning': 'bus in the morning',
  'bus-stop-rain': 'bus stop in the rain',
  'town-square-evening': 'town square at dusk',
  'town-square-night': 'town square at night',
  'bologna-market-morning': 'Bologna market in the morning',
  'house-evening': 'house at dusk',
  'workshop-glow': 'workshop by forge light',
  'study-day': 'study room by daylight',
  'court-afternoon': 'court in the afternoon',
  'stands-game-day': 'stands on game day',
  'tv-studio-live': 'live TV studio',
  'arcade-night': 'arcade at night',
  'office-late': 'office in the late afternoon',
  'starry-camp': 'camping under the stars',
  'station-alert': 'space station on alert',
  'victorian-fog': 'Victorian street in the fog',
  'village-morning': 'village in the morning',
  'play-bakery-morning': 'the kids\' play bakery',
  ...BOLOGNA_SCENE_NAMES_EN,
};

/** A name from a table, or the id itself in both languages (a new species, a new group). */
export const nameOr = (table: Readonly<Record<string, CatalogNames>>, id: string): CatalogNames => table[id] ?? names(id, id);
