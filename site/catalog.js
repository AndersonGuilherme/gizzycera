// Gizzycera catalog page: every ready item of the library, from catalog/catalog.json (written by `gizzy catalog`).
// Search, filters by type and by group or era (a track's mood), the id to copy into a script, a short preview of each
// sound and music track, and the same language toggle as the
// landing page (pt-BR in the HTML, English here). No dependencies, no trackers.
'use strict';

const LANG_KEY = 'gizzycera-lang';
const INDEX_URL = 'catalog/catalog.json';
const KINDS = ['character', 'creature', 'animal', 'prop', 'background', 'scene', 'interaction', 'effect', 'sound', 'music'];
const WIDE = new Set(['background', 'scene', 'interaction', 'effect']);
// Heard, not seen: a sound effect and a music track have an audio preview instead of a thumbnail.
const HEARD = new Set(['sound', 'music']);

// The English text of the page. The Portuguese text is the HTML itself, read once at start.
const EN = {
  'skip': 'Skip to content',
  'nav.label': 'Sections',
  'nav.flow': 'How it works',
  'nav.catalog': 'Catalog',
  'nav.download': 'Download',
  'cat.title': 'Catalog',
  'cat.sub': 'Everything that comes ready in Gizzycera. Copy an item’s id and use it in your script: the character in the cast, the prop or the animal in the scene, the scenario as the background, the sound on a line, the music under the video.',
  'cat.filters': 'Catalog filters',
  'cat.search': 'Search',
  'cat.searchHint': 'kite, cat, rain, robot…',
  'cat.group': 'Group or era',
  'cat.kind': 'Type',
  'social.title': 'Follow Gizzycera',
  'social.yt': 'Gizzycera on YouTube',
  'social.ig': 'Gizzycera on Instagram',
  'social.tt': 'Gizzycera on TikTok',
  'cat.footer': 'Open source under the MIT license. The catalog is generated from Gizzycera’s own library.',
};

// Text built at run time, in both languages.
const DYN = {
  'pt-BR': {
    title: 'Catálogo — Gizzycera',
    all: 'Todos',
    allGroups: 'Todos os grupos',
    kinds: { character: 'Personagens', creature: 'Criaturas', animal: 'Animais', prop: 'Objetos', background: 'Cenários', scene: 'Cenas prontas', interaction: 'Interações', effect: 'Efeitos', sound: 'Sons', music: 'Músicas' },
    kind: { character: 'personagem', creature: 'criatura', animal: 'animal', prop: 'objeto', background: 'cenário', scene: 'cena pronta', interaction: 'interação', effect: 'efeito', sound: 'som', music: 'música' },
    count: (shown, total) => (shown === total ? `${total} itens` : `${shown} de ${total} itens`),
    none: 'Nada encontrado. Tente outra palavra ou limpe os filtros.',
    copy: (id) => `Copiar o id ${id} para usar no roteiro`,
    copied: (id) => `Id ${id} copiado`,
    copyLabel: 'copiar',
    copiedLabel: 'copiado!',
    motions: 'movimentos',
    colors: 'cores',
    size: (size) => `${formatNumber(size, 'pt-BR')}× a altura de uma pessoa`,
    moods: 'clima',
    audiences: 'para',
    audience: { general: 'geral', kids: 'infantil' },
    length: 'duração',
    preview: (name) => `Ouvir ${name}`,
    previewNote: 'prévia de 20 s',
    own: 'feito pelo Gizzycera',
    error: 'Não foi possível carregar o catálogo agora. Tente recarregar a página.',
    toggle: 'Read in English',
    toggleShort: 'EN',
    toggleLang: 'en',
  },
  en: {
    title: 'Catalog — Gizzycera',
    all: 'All',
    allGroups: 'All groups',
    kinds: { character: 'Characters', creature: 'Creatures', animal: 'Animals', prop: 'Props', background: 'Scenarios', scene: 'Ready scenes', interaction: 'Interactions', effect: 'Effects', sound: 'Sounds', music: 'Music' },
    kind: { character: 'character', creature: 'creature', animal: 'animal', prop: 'prop', background: 'scenario', scene: 'ready scene', interaction: 'interaction', effect: 'effect', sound: 'sound', music: 'music track' },
    count: (shown, total) => (shown === total ? `${total} items` : `${shown} of ${total} items`),
    none: 'Nothing found. Try another word or clear the filters.',
    copy: (id) => `Copy the id ${id} to use in a script`,
    copied: (id) => `Id ${id} copied`,
    copyLabel: 'copy',
    copiedLabel: 'copied!',
    motions: 'motions',
    colors: 'colours',
    size: (size) => `${formatNumber(size, 'en')}× a person’s height`,
    moods: 'mood',
    audiences: 'for',
    audience: { general: 'general', kids: 'kids' },
    length: 'length',
    preview: (name) => `Listen to ${name}`,
    previewNote: '20 s preview',
    own: 'made by Gizzycera',
    error: 'The catalog could not be loaded right now. Try reloading the page.',
    toggle: 'Ler em português',
    toggleShort: 'PT',
    toggleLang: 'pt-BR',
  },
};

const storage = {
  get(key) { try { return window.localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { window.localStorage.setItem(key, value); } catch { /* private mode: fine */ } },
};

const state = { lang: 'pt-BR', items: [], kind: '', group: '', query: '' };
const PT = { text: new Map(), attr: new Map() };
const $ = (id) => document.getElementById(id);

function formatNumber(value, lang) {
  return new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(value);
}

// ---------- Language ----------
function attrPairs(el) {
  return el.dataset.i18nAttr.split(';').map((pair) => pair.split(':').map((s) => s.trim())).filter((p) => p.length === 2);
}

function capturePortuguese() {
  document.querySelectorAll('[data-i18n]').forEach((el) => PT.text.set(el, el.textContent));
  document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    PT.attr.set(el, Object.fromEntries(attrPairs(el).map(([attr]) => [attr, el.getAttribute(attr)])));
  });
}

function applyLanguage(lang) {
  state.lang = lang;
  const en = lang === 'en';
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    el.textContent = en && EN[key] ? EN[key] : PT.text.get(el);
  });
  document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    const original = PT.attr.get(el);
    for (const [attr, key] of attrPairs(el)) el.setAttribute(attr, en && EN[key] ? EN[key] : original[attr]);
  });
  const t = DYN[lang];
  document.title = t.title;
  const toggle = $('lang-toggle');
  toggle.textContent = t.toggleShort;
  toggle.setAttribute('aria-label', t.toggle);
  toggle.setAttribute('lang', t.toggleLang);
  render();
}

// ---------- Filters ----------
// Lower case, without accents: "robo" finds "robô", "cao" finds "cão".
const fold = (text) => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function searchText(item) {
  const words = [item.id, item.names['pt-BR'], item.names.en, item.groupNames['pt-BR'], item.groupNames.en,
    ...item.tags['pt-BR'], ...item.tags.en, ...(item.motions || []), DYN['pt-BR'].kind[item.kind], DYN.en.kind[item.kind],
    ...(item.audiences || []).flatMap((audience) => [DYN['pt-BR'].audience[audience], DYN.en.audience[audience]])];
  return fold(words.join(' '));
}

function matches(item) {
  if (state.kind && item.kind !== state.kind) return false;
  if (state.group && item.group !== state.group) return false;
  const words = fold(state.query).split(/\s+/).filter(Boolean);
  return words.every((word) => item.search.includes(word));
}

function renderKinds() {
  const t = DYN[state.lang];
  const list = $('kinds');
  const counts = Object.fromEntries(KINDS.map((kind) => [kind, state.items.filter((item) => item.kind === kind).length]));
  const options = [['', t.all, state.items.length], ...KINDS.filter((kind) => counts[kind] > 0).map((kind) => [kind, t.kinds[kind], counts[kind]])];
  list.replaceChildren(...options.map(([kind, label, count]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'kind';
    button.dataset.kind = kind;
    button.setAttribute('aria-pressed', String(state.kind === kind));
    const name = document.createElement('span');
    name.textContent = label;
    const number = document.createElement('span');
    number.className = 'kind-count';
    number.textContent = count;
    button.append(name, number);
    return button;
  }));
}

// The groups of the chosen type (an era, a body plan, a prop group…), in the catalog's order.
function renderGroups() {
  const t = DYN[state.lang];
  const select = $('group');
  const groups = new Map();
  state.items.filter((item) => item.kind === state.kind).forEach((item) => groups.set(item.group, item.groupNames[state.lang]));
  if (!groups.has(state.group)) state.group = '';
  const all = new Option(t.allGroups, '');
  select.replaceChildren(all, ...[...groups].map(([group, name]) => new Option(name, group)));
  select.value = state.group;
  select.disabled = !state.kind || groups.size < 2;
}

// ---------- Cards ----------
function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function thumb(item) {
  const img = document.createElement('img');
  img.src = `catalog/${item.thumb}`;
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.width = WIDE.has(item.kind) ? 427 : 240;
  img.height = 240;
  const frame = element('div', `card-thumb${WIDE.has(item.kind) ? ' is-wide' : ''}`);
  frame.append(img);
  return frame;
}

// A sound or a track: a note (or a speaker) over the player of its preview, loaded only when played.
function player(item) {
  const t = DYN[state.lang];
  const frame = element('div', `card-listen card-listen-${item.kind}`);
  const audio = document.createElement('audio');
  audio.controls = true;
  audio.preload = 'none';
  audio.src = `catalog/${item.audio}`;
  audio.setAttribute('aria-label', t.preview(item.names[state.lang]));
  const mark = element('span', 'card-listen-mark', item.kind === 'music' ? '♪' : '✶');
  mark.setAttribute('aria-hidden', 'true');
  frame.append(mark, audio);
  return frame;
}

// "CC0 — FreePD" for a track of the pack; our own sounds say who made them.
function licenceLine(item) {
  if (item.licence === 'own') return DYN[state.lang].own;
  return `${String(item.licence).replace(/-1\.0$/, '')} — ${item.source}`;
}

function minutes(seconds) {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function audioDetails(item, box) {
  const t = DYN[state.lang];
  if (item.moods) box.append(element('p', 'card-line', `${t.moods}: ${item.moods[state.lang].join(', ')}`));
  if (item.audiences) box.append(element('p', 'card-line', `${t.audiences}: ${item.audiences.map((audience) => t.audience[audience] || audience).join(', ')}`));
  if (item.seconds !== undefined) box.append(element('p', 'card-line', `${t.length}: ${minutes(item.seconds)} · ${t.previewNote}`));
  if (item.licence) box.append(element('p', 'card-line card-licence', licenceLine(item)));
}

function copyButton(item) {
  const t = DYN[state.lang];
  const button = element('button', 'card-copy');
  button.type = 'button';
  button.dataset.copy = item.id;
  button.setAttribute('aria-label', t.copy(item.id));
  button.title = t.copy(item.id);
  button.append(element('code', 'card-id', item.id), element('span', 'card-copy-label', t.copyLabel));
  return button;
}

function swatches(item) {
  const list = element('ul', 'swatches');
  list.setAttribute('aria-label', DYN[state.lang].colors);
  for (const slot of item.colors) {
    const li = element('li');
    const color = item.palette && item.palette[slot];
    li.title = color ? `${slot} ${color}` : slot;
    if (color) {
      const dot = element('span', 'swatch');
      dot.dataset.color = color;
      li.append(dot);
    }
    li.append(element('span', 'swatch-name', slot));
    list.append(li);
  }
  return list;
}

function details(item) {
  const t = DYN[state.lang];
  const box = element('div', 'card-details');
  if (item.motions && item.motions.length) box.append(element('p', 'card-line', `${t.motions}: ${item.motions.join(', ')}`));
  if (item.size !== undefined) box.append(element('p', 'card-line', t.size(item.size)));
  if (item.colors.length) box.append(swatches(item));
  audioDetails(item, box);
  return box;
}

function card(item) {
  const t = DYN[state.lang];
  const wide = WIDE.has(item.kind) || HEARD.has(item.kind);
  const li = element('li', `card card-${item.kind}${wide ? ' card-wide' : ''}`);
  const head = element('div', 'card-head');
  head.append(element('h2', 'card-name', item.names[state.lang]), element('p', 'card-kind', `${t.kind[item.kind]} · ${item.groupNames[state.lang]}`));
  li.append(HEARD.has(item.kind) ? player(item) : thumb(item), head, copyButton(item), details(item));
  return li;
}

// Colours come from the JSON: set through the style property (the CSP allows no inline style attributes).
function paintSwatches(root) {
  root.querySelectorAll('.swatch[data-color]').forEach((dot) => {
    if (/^#[0-9a-f]{6}$/i.test(dot.dataset.color)) dot.style.backgroundColor = dot.dataset.color;
  });
}

function render() {
  if (!state.items.length) return;
  const t = DYN[state.lang];
  renderKinds();
  renderGroups();
  const shown = state.items.filter(matches);
  const grid = $('grid');
  grid.replaceChildren(...shown.map(card));
  paintSwatches(grid);
  $('count').textContent = shown.length ? t.count(shown.length, state.items.length) : t.none;
  saveToUrl();
}

// ---------- Copy ----------
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.className = 'sr-only';
    document.body.append(field);
    field.select();
    const done = document.execCommand && document.execCommand('copy');
    field.remove();
    return !!done;
  }
}

async function onCopy(button) {
  const t = DYN[state.lang];
  const id = button.dataset.copy;
  if (!(await copyText(id))) return;
  const label = button.querySelector('.card-copy-label');
  label.textContent = t.copiedLabel;
  button.classList.add('is-copied');
  $('count').textContent = t.copied(id);
  setTimeout(() => {
    label.textContent = DYN[state.lang].copyLabel;
    button.classList.remove('is-copied');
  }, 1600);
}

// ---------- Address ----------
// The filters live in the address (?type=prop&group=toys&q=kite), so a filtered view can be shared.
function readUrl() {
  const params = new URLSearchParams(location.search);
  const kind = params.get('type') || '';
  state.kind = KINDS.includes(kind) ? kind : '';
  state.group = params.get('group') || '';
  state.query = params.get('q') || '';
  $('search').value = state.query;
}

function saveToUrl() {
  const url = new URL(location.href);
  const set = (key, value) => (value ? url.searchParams.set(key, value) : url.searchParams.delete(key));
  set('type', state.kind);
  set('group', state.group);
  set('q', state.query.trim());
  history.replaceState(null, '', url);
}

// ---------- Start ----------
function initialLanguage() {
  const param = new URLSearchParams(location.search).get('lang');
  if (param === 'en' || param === 'pt-BR' || param === 'pt') return param === 'en' ? 'en' : 'pt-BR';
  return storage.get(LANG_KEY) === 'en' ? 'en' : 'pt-BR';
}

function listen() {
  $('filters').addEventListener('submit', (event) => event.preventDefault());
  $('search').addEventListener('input', (event) => {
    state.query = event.target.value;
    render();
  });
  $('group').addEventListener('change', (event) => {
    state.group = event.target.value;
    render();
  });
  $('kinds').addEventListener('click', (event) => {
    const button = event.target.closest('.kind');
    if (!button) return;
    state.kind = button.dataset.kind;
    state.group = '';
    render();
  });
  // One preview at a time: starting one pauses the others.
  $('grid').addEventListener('play', (event) => {
    document.querySelectorAll('#grid audio').forEach((audio) => { if (audio !== event.target) audio.pause(); });
  }, true);
  $('grid').addEventListener('click', (event) => {
    const button = event.target.closest('.card-copy');
    if (button) onCopy(button);
  });
  $('lang-toggle').addEventListener('click', () => {
    const next = state.lang === 'en' ? 'pt-BR' : 'en';
    storage.set(LANG_KEY, next);
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
    applyLanguage(next);
  });
}

async function loadItems() {
  try {
    const response = await fetch(INDEX_URL, { credentials: 'same-origin' });
    if (!response.ok) throw new Error(String(response.status));
    const items = await response.json();
    return items.map((item) => ({ ...item, search: searchText(item) }));
  } catch {
    const error = $('catalog-error');
    error.textContent = DYN[state.lang].error;
    error.hidden = false;
    return [];
  }
}

async function start() {
  document.documentElement.classList.replace('no-js', 'js');
  capturePortuguese();
  readUrl();
  listen();
  applyLanguage(initialLanguage());
  state.items = await loadItems();
  render();
}

start();
