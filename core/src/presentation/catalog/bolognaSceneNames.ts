import type { CatalogNames } from '../../application/ports/Catalog.ts';

// The catalog names of the Bologna settings ("A cópia de 1250"), beside `catalogNames.ts`: the backgrounds in both
// languages and the English names of their scene presets.

const names = (portuguese: string, english: string): CatalogNames => ({ 'pt-BR': portuguese, en: english });

export const BOLOGNA_BACKGROUND_NAMES = {
  'bologna-square': names('praça de Bolonha', 'Bologna square'),
  'workshop-school': names('oficina-escola', 'workshop school'),
  'well-courtyard': names('pátio do poço', 'well courtyard'),
  'ditch-lane': names('rua da vala', 'ditch lane'),
  'convent-hall': names('sala capitular do convento', 'convent chapter room'),
  'field-plots': names('campo de oito canteiros', 'eight-bed field'),
  'field-pair': names('campo de dois canteiros', 'two-bed field'),
  'grain-shed': names('galpão de grãos', 'grain shed'),
  'archive-room': names('arquivo municipal', 'municipal archive'),
} as const;

export const BOLOGNA_SCENE_NAMES_EN = {
  'bologna-portico-rain': 'Bologna portico in the rain',
  'square-market-morning': 'Bologna square on market morning',
  'square-after-market': 'Bologna square after market',
  'house-tanners-day': 'tanners’ house by daylight',
  'workshop-noon': 'workshop at noon',
  'workshop-night': 'workshop at night',
  'school-1260-evening': 'workshop school in 1260 at dusk',
  'school-1260-night': 'workshop school in 1260 at night',
  'school-1280-day': 'workshop school in 1280 by daylight',
  'school-1280-night': 'workshop school in 1280 at night',
  'courtyard-dawn': 'well courtyard at dawn',
  'ditch-lane-summer': 'ditch lane in summer',
  'ditch-lane-spring': 'ditch lane in spring',
  'convent-hall-day': 'convent chapter room by daylight',
  'field-march': 'field in March',
  'field-1280-morning': 'field in 1280 by morning light',
  'grain-shed-summer': 'grain shed in summer',
  'archive-day': 'municipal archive by daylight',
  'archive-reading': 'archive reading room',
  'lab-dawn': 'laboratory at dawn',
  'bologna-notary-portico': 'notary under the Bologna portico',
  'bologna-booksellers': 'Bologna booksellers’ street',
} as const;
