import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kokoroPhonemes } from '../../../../src/infrastructure/voice/kokoro/kokoroPhonemes.ts';

test('espeak phonemes (units split by _) become Kokoro symbols: affricates and diphthongs as one letter, as misaki does', () => {
  // "forte que" and "gente" as the pt-br espeak of the core prints them ('y' and 'æ' are its unstressed e and a).
  assert.equal(kokoroPhonemes([{ ipa: 'f_ˈɔ_ɾ_ə_tʃ_y k_y', punctuation: '' }]), 'fˈɔɾəʧɪ kɪ');
  assert.equal(kokoroPhonemes([{ ipa: 'ʒ_ˈeɪ_ŋ_dʒ_y ˌæ_m_ɐ̃', punctuation: '?' }]), 'ʒˈAŋʤɪ ˌɐmɐ̃?');
});

test('clauses keep their punctuation and are joined by a space; several espeak lines are one clause', () => {
  const clauses = [{ ipa: 'p_s_ˈiʊ', punctuation: '!' }, { ipa: 'ʊ m_eʊ\nk_y', punctuation: '...' }];
  assert.equal(kokoroPhonemes(clauses), 'psˈiʊ! ʊ meʊ kɪ…');
});
