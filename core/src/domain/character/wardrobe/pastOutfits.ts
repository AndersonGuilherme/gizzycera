import { BARE_LEGS, type OutfitDesign } from './OutfitDesign.ts';

/**
 * Period clothes, from the stone age to the 1950s (generic archetypes), then the Bologna of 1250: a borrowed undyed tunic
 * over a grey hoodie (jeans and sneakers under it), a gown with a linen apron under a dark mantle (the mantle is the main
 * color, so a cast file can darken it), a metalworker's leather bib apron over a work gown with rolled sleeves, and a
 * physician's dark ankle-length robe with wide sleeves and its hood on the shoulders, a Dominican friar's white habit
 * (tunic, scapular and hood) under a black open cloak (the accent), and a boy's knee tunic belted over hose.
 */
export const PAST_OUTFITS = {
  caveman: { era: 'past', sleeve: 'bare', palette: { main: '#a8763e', accent: '#5e3d1f', secondary: '#a8763e', legs: BARE_LEGS, shoes: '#6b4a2e' } },
  'ancient-egypt': { era: 'past', sleeve: 'bare', palette: { main: '#f1e9d2', accent: '#d9a730', secondary: '#f1e9d2', legs: BARE_LEGS, shoes: '#c08a3e' } },
  toga: { era: 'past', sleeve: 'bare', palette: { main: '#f3efe2', accent: '#8e3b5a', secondary: '#f3efe2', legs: BARE_LEGS, shoes: '#8a5a32' } },
  viking: { era: 'past', sleeve: 'long', palette: { main: '#5f7a5a', accent: '#b08452', secondary: '#5f7a5a', legs: '#5a4a3a', shoes: '#4a3424' } },
  knight: { era: 'past', sleeve: 'long', palette: { main: '#2f5c9e', accent: '#f2c14e', secondary: '#a7b1b9', legs: '#8f99a1', shoes: '#6c757d' } },
  commoner: { era: 'past', sleeve: 'long', palette: { main: '#8a6f4e', accent: '#5a4030', secondary: '#8a6f4e', legs: '#4a3f36', shoes: '#6b4a2e' } },
  renaissance: { era: 'past', sleeve: 'long', palette: { main: '#7a2e3b', accent: '#e8c872', secondary: '#c9a25a', legs: '#2f2a40', shoes: '#3a2c22' } },
  pirate: { era: 'past', sleeve: 'long', palette: { main: '#8c2f2f', accent: '#d9b34a', secondary: '#8c2f2f', legs: '#3a3245', shoes: '#2b2420' } },
  victorian: { era: 'past', sleeve: 'long', palette: { main: '#4a5a8c', accent: '#efe6d2', secondary: '#4a5a8c', legs: '#2f2a33', shoes: '#2b2420' } },
  '1920s': { era: 'past', sleeve: 'bare', palette: { main: '#c9a64b', accent: '#2b2833', secondary: '#c9a64b', legs: BARE_LEGS, shoes: '#2b2833' } },
  '1950s': { era: 'past', sleeve: 'short', palette: { main: '#e06a7a', accent: '#f3efe2', secondary: '#f3efe2', legs: BARE_LEGS, shoes: '#2b2833' } },
  'tunic-over-hoodie': {
    era: 'past', sleeve: 'long', oversleeve: 'elbow', palette: { main: '#c9b994', accent: '#6b5640', secondary: '#8d9196', legs: '#3d5a8a', shoes: '#f1efe9' },
  },
  'mantle-dress': { era: 'past', sleeve: 'long', palette: { main: '#4a423c', accent: '#e8dfcb', secondary: '#5d6f86', legs: '#4a3f36', shoes: '#5a3e28' } },
  'leather-apron': {
    era: 'past', sleeve: 'short', oversleeve: 'rolled', palette: { main: '#7b4f30', accent: '#3e3833', secondary: '#a89a7c', legs: '#4f4438', shoes: '#4a3424' },
  },
  'scholar-robe': { era: 'past', sleeve: 'long', oversleeve: 'bell', palette: { main: '#2f3347', accent: '#a39a86', secondary: '#2f3347', legs: '#2b2833', shoes: '#2b2420' } },
  'dominican-habit': {
    era: 'past', sleeve: 'long', oversleeve: 'bell', palette: { main: '#efe9dc', accent: '#26242a', secondary: '#efe9dc', legs: '#d8d0c0', shoes: '#5a3e28' },
  },
  'short-tunic': { era: 'past', sleeve: 'long', palette: { main: '#7a8a5a', accent: '#5a4030', secondary: '#7a8a5a', legs: '#6b5a48', shoes: '#5a3e28' } },
} as const satisfies Readonly<Record<string, OutfitDesign>>;
