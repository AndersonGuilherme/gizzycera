import type { DocumentPage, InsertDocument } from '../../../src/domain/insert/Document.ts';

/** The closing: the Day 1 parchment, three hands filling its four columns (the last one checked by another hand). */
export const DAY_ONE: InsertDocument = {
  title: 'Dia 1 · o que vimos',
  columns: ['Data', 'O que aconteceu', 'Quantos', 'Conferido por'],
  rows: [
    { cells: [{ text: 'Dia 1', hand: 1 }, { text: 'Febre na casa do curtidor', hand: 1 }, { text: '3', hand: 1 }, { text: 'Agnese', hand: 2 }] },
    { cells: [{ text: 'Dia 1', hand: 1 }, { text: 'Água do poço turva', hand: 1 }, { text: '1 poço', hand: 1 }, { text: 'Ivo', hand: 3 }] },
    { cells: [{ text: 'Dia 2', hand: 2 }, { text: 'Mais dois de cama', hand: 2 }, { text: '2', hand: 2 }, { blank: true }] },
  ],
  lines: [{ text: 'Ninguém sabe ainda por quê.', hand: 3 }],
};

// Ivo's sum (his hand; the 0 he wrote, or the 6 the notary's clerk puts in its place) and the notary's (print).
const sums = (lost: '0' | '6'): readonly [DocumentPage, DocumentPage] => [
  {
    title: 'Conta de Ivo',
    rows: [{ cells: [{ text: 'Sacos', hand: 1 }, { text: '12', hand: 1 }] }, { cells: [{ text: 'Perdidos', hand: 1 }, { text: lost, hand: lost === '6' ? 2 : 1 }] }],
    lines: [{ text: 'Total: doze menos seis', hand: 1 }],
  },
  { title: 'Conta do notário', rows: [{ cells: [{ text: 'Sacos' }, { text: '12' }] }, { cells: [{ text: 'Perdidos' }, { text: '6' }] }], lines: [{ text: 'Total: seis sacos' }] },
];

/** P8: two sums side by side; a beat turns Ivo's 0 into a 6 (in another hand). */
export const P8_BEFORE: InsertDocument = { pages: sums('0') };
export const P8_AFTER: InsertDocument = { pages: sums('6') };
