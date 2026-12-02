import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { importComponent, renderHtml } from '../doubles/renderComponent.ts';

type BannerModule = typeof import('../../src/renderer/components/UpdateBanner.tsx');
const bannerPath = new URL('../../src/renderer/components/UpdateBanner.tsx', import.meta.url).href;
const quiet = { dismiss: () => undefined, download: () => undefined };

test('a newer version shows in Portuguese with what changed, "Baixar atualização" and "Lembrar depois"', async () => {
  const { UpdateBanner } = await importComponent<BannerModule>(bannerPath);
  const html = await renderHtml(createElement(UpdateBanner, { notice: { version: '0.3.0', notes: ['Visual de giz de cera.', 'Texto nos objetos.'] }, ...quiet }));
  assert.match(html, /Nova versão 0\.3\.0 disponível/);
  assert.match(html, /O que mudou:/);
  assert.match(html, /<li>Visual de giz de cera\.<\/li><li>Texto nos objetos\.<\/li>/);
  assert.match(html, /data-testid="update-download"[^>]*>Baixar atualização</);
  assert.match(html, /data-testid="update-later"[^>]*>Lembrar depois</);
});

test('no notice (none newer, offline, or "Lembrar depois" already chosen): nothing is drawn', async () => {
  const { UpdateBanner } = await importComponent<BannerModule>(bannerPath);
  assert.equal(await renderHtml(createElement(UpdateBanner, { notice: null, ...quiet })), '');
});
