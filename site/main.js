// Gizzycera landing page: language toggle (pt-BR in the HTML, English here), the visitor's installer in the hero,
// the latest release's version and file sizes from the GitHub API, and the videos (the cartoon in the page
// language, muted until the visitor asks for sound).
// No dependencies, no trackers; the page works without this file (pt-BR, every download link in place).
'use strict';

const REPO = 'AndersonGuilherme/gizzycera';
const RELEASES_URL = `https://github.com/${REPO}/releases`;
const API_LATEST = `https://api.github.com/repos/${REPO}/releases/latest`;
const CACHE_KEY = 'gizzycera-release-v1';
const CACHE_MS = 10 * 60 * 1000;
const LANG_KEY = 'gizzycera-lang';

// The English text. The Portuguese text is the HTML itself, read once at start.
const EN = {
  'skip': 'Skip to content',
  'nav.label': 'Sections',
  'nav.flow': 'How it works',
  'nav.cast': 'Characters',
  'nav.catalog': 'Catalog',
  'nav.download': 'Download',
  'hero.eyebrow': 'A free, open-source app',
  'hero.name': 'Say it like <b>“giz de cera”</b>, Portuguese for crayon. On purpose: your videos come out doodled with love.',
  'hero.tagline': 'Animated videos from a script',
  'hero.lead': 'Write a story or a lesson, pick who speaks and where, and Gizzycera animates it all to the rhythm of the voices: mouths, gestures, scenes and captions.',
  'hero.download': 'Download Gizzycera',
  'hero.other': 'Other platforms',
  'hero.highlights': 'Highlights',
  'hero.chip.free': 'Free',
  'hero.chip.offline': 'Works offline',
  'hero.chip.os': 'Windows · macOS · Linux',
  'video.title': 'A cartoon made with Gizzycera',
  'video.caption': 'Made with Gizzycera: <b>“Fofo’s Big Sneeze”</b>, a 96-second cartoon with three characters, voices and word-by-word captions.',
  'video.transcript': 'Read the video’s script',
  'video.yt': 'Gizzycera on YouTube',
  'video.yt.href': 'https://www.youtube.com/@Gizzycera',
  'video.lines': '<li><b>Narrator:</b> This is Fofo. He has a secret.</li><li><b>Fofo:</b> Shhh! My sneezes knock everything over!</li><li><b>Narrator:</b> At the market, one sneeze sent the apples flying!</li><li><b>Fofo:</b> So now I hold them all in. Every single one!</li><li><b>Narrator:</b> Today is Kite Day. There’s just one problem.</li><li><b>Pino:</b> Wind: zero. No kite is going up.</li><li><b>Nina:</b> Zero? I worked on my kite all week!</li><li><b>Fofo:</b> I could help. But what if I knock everything over?</li><li><b>Nina:</b> Fofo, what if your sneeze is a superpower?</li><li><b>Narrator:</b> Nina tickled his nose with a little flower.</li><li><b>Fofo:</b> Oh no, oh no! Here it comes!</li><li><b>Fofo:</b> ACHOOO!</li><li><b>Narrator:</b> Then came a huge gust! Every kite flew up at once!</li><li><b>Pino:</b> Wiiind! Sooo much wind! A new record!</li><li><b>Nina:</b> See, Fofo? Nobody sneezes like you!</li><li><b>Narrator:</b> That night, the kites were still dancing near the stars.</li><li><b>Nina:</b> Will you play with us again tomorrow?</li><li><b>Fofo:</b> Sure! But first, can somebody lend me a tissue?</li>',
  'flow.title': 'From script to video',
  'flow.sub': 'Six steps along the top bar. Every change is checked and saved on its own, and the animation follows the audio: nothing is timed by hand.',
  'flow.idea': 'Idea',
  'flow.idea.text': 'Format, aspect ratio, topic and tone.',
  'flow.idea.alt': 'New project screen: story format, 9:16 ratio, topic and tone.',
  'flow.script': 'Script',
  'flow.script.text': 'Lines with pose, expression and scene; by hand or with AI.',
  'flow.script.alt': 'Script editor with the lines collapsed, one per row.',
  'flow.cast': 'Cast',
  'flow.cast.text': 'Who speaks, with which face and voice.',
  'flow.cast.alt': 'Cast step: the character Bia’s sheet with the animated preview beside it.',
  'flow.scen': 'Scenarios',
  'flow.scen.text': 'A background for each scene.',
  'flow.scen.alt': 'Scenarios step: one card per scene, with a vector background, an uploaded or a generated image.',
  'flow.voice': 'Voices',
  'flow.voice.text': 'Each line becomes audio; only what changed is redone.',
  'flow.voice.alt': 'Voices step: the list of lines with the Generate and Record my voice buttons.',
  'flow.video': 'Video',
  'flow.video.text': 'Preview, MP4 render and captions.',
  'flow.video.alt': 'Video step: the whole video’s preview and the finished render.',
  'cast.title': 'A cast for every story',
  'cast.sub': 'Build characters from scratch (body, colors, clothes, expression and voice) or start from a ready-made cast. They talk, gesture and react.',
  'cast.past': 'Past',
  'cast.present': 'Present',
  'cast.future': 'Future',
  'cast.creature': 'Creature',
  'cast.catalog': 'See everything that comes ready in the catalog: characters, animals, props, scenarios and effects',
  'cast.sigrid': 'Sigrid, a Viking navigator in a horned helmet',
  'cast.marina': 'Marina, a pirate captain in a tricorn hat',
  'cast.bia': 'Bia, a streamer in a purple hoodie and headphones',
  'cast.helena': 'Helena, a scientist in a lab coat and glasses',
  'cast.nova': 'Nova, an astronaut in a space suit',
  'cast.kai': 'Kai, a hacker with a visor and a mohawk',
  'cast.lua': 'Lua, a vampire in a cape',
  'cast.bip': 'Bip, a robot with an antenna',
  'scen.title': 'Scenarios your way',
  'scen.vector': '<b>42 vector backgrounds</b> ready to use, from ancient Egypt to a space station.',
  'scen.photo': '<b>Your own photo</b>, cropped to the scene’s framing.',
  'scen.ai': '<b>Or generated by AI</b>, with the cost shown before you confirm.',
  'scen.thumbs': 'Some ready-made backgrounds',
  'scen.castle': 'Medieval castle',
  'scen.station': 'Space station',
  'scen.diner': '1950s diner',
  'scen.egypt': 'Ancient Egypt',
  'scen.ship': 'Pirate ship',
  'scen.sky': 'Night sky',
  'scen.crop.alt': 'Scene framing window: the uploaded image with the crop rectangle and the zoom.',
  'voice.title': 'Voices',
  'tag.free': 'free',
  'tag.paid': 'optional',
  'tag.mic': 'microphone',
  'voice.local': 'Local',
  'voice.local.text': 'Qwen3-TTS on your computer, on the GPU or the CPU.',
  'voice.paid': 'Paid',
  'voice.paid.text': 'ElevenLabs, Fish Audio or Gemini, with your own key.',
  'voice.rec': 'Your voice',
  'voice.rec.text': 'Record each line right in the app.',
  'voice.alt': 'Voices step: pending lines with the Generate and Record my voice buttons, and Generate all pending.',
  'ai.title': 'AI is optional',
  'ai.sub': 'Bring your own key (Claude, OpenAI, Gemini or fal) to draft scripts and generate scenarios. Before anything is spent, the app shows the estimate and asks you to confirm.',
  'ai.alt': 'Generate the script with AI window: an estimate of up to US$ 0.30 for the first call, with the Cancel and Generate script buttons.',
  'ai.free': 'All free and local is possible.',
  'fmt.title': 'Vertical or horizontal',
  'fmt.916': 'Reels, Shorts, TikTok',
  'fmt.169': 'YouTube and lessons',
  'fmt.916.alt': 'A clip of a vertical story, “24 hours without internet”, without sound.',
  'fmt.169.alt': 'A horizontal frame of a lesson, with two presenters and a code snippet.',
  'fmt.srt': 'SRT captions',
  'fmt.langs': 'Portuguese and English',
  'fmt.same': 'One project, both ratios',
  'oss.title': 'Open source, MIT license',
  'oss.sub': 'Read it, change it, share it. The same engine also runs from the command line, for those who prefer the terminal.',
  'oss.repo': 'See the code on GitHub',
  'oss.cli': 'Command-line guide',
  'oss.term': 'Commands to install from the command line',
  'dl.title': 'Download Gizzycera',
  'dl.sub': 'Pick the file for your system. On first run, a wizard downloads the voice model (5.9 GB, only once); after that everything works offline.',
  'dl.yours': 'Your system',
  'dl.win.req': 'Windows 10 or 11, 64-bit',
  'dl.win.btn': 'Download the installer',
  'dl.win.note': 'On the “Windows protected your PC” screen, click <b>More info → Run anyway</b>.',
  'dl.mac.req': 'Apple Silicon (M1 or newer)',
  'dl.mac.btn': 'Download the .dmg',
  'dl.mac.note': 'Drag it to Applications. On macOS 15 (Sequoia), if it won’t open: <b>System Settings → Privacy &amp; Security → Open Anyway</b>.',
  'dl.deb.req': '64-bit (amd64)',
  'dl.deb.btn': 'Download the .deb',
  'dl.deb.note': 'Install with <code>sudo apt install ./gizzycera-linux-amd64.deb</code>. On Ubuntu 24.04 or newer, <b>use the .deb</b>.',
  'dl.app.distros': 'other distributions',
  'dl.app.req': '64-bit (x64), with FUSE',
  'dl.app.btn': 'Download the AppImage',
  'dl.app.note': 'Run <code>chmod +x</code> and open it. It needs <code>libfuse2</code>. On Ubuntu 24.04 or newer, use the .deb.',
  'dl.zip.sub': 'no install',
  'dl.zip.req': '64-bit (x64), portable',
  'dl.zip.btn': 'Download the .zip',
  'dl.zip.note': 'Unzip it into a folder of yours and open the <code>gizzycera</code> program.',
  'dl.unsigned': 'The installers <b>are not signed yet</b>, so your system warns you the first time. That is expected.',
  'dl.readme': 'Step by step in the README, Install section',
  'dl.all': 'All versions',
  'social.title': 'Follow Gizzycera',
  'social.yt': 'Gizzycera on YouTube',
  'social.ig': 'Gizzycera on Instagram',
  'social.tt': 'Gizzycera on TikTok',
  'footer.text': 'Open source under the MIT license. Videos are rendered with <a class="link" href="https://www.remotion.dev/license" rel="noopener">Remotion</a>, free for individuals and companies of up to 3 people.',
};

// Text built at run time, in both languages.
const DYN = {
  'pt-BR': {
    title: 'Gizzycera — vídeos animados a partir de um roteiro',
    downloadFor: (os) => `Baixar para ${os}`,
    mobile: 'Disponível para Windows, macOS e Linux',
    version: (tag, date) => `Versão ${tag}${date ? `, de ${date}` : ''}`,
    latest: 'mais recente',
    soonPill: 'Em breve',
    soon: 'A primeira versão ainda não foi publicada. Acompanhe em ',
    soonBtn: 'Em breve',
    releases: 'Releases',
    unknown: 'Os links baixam a versão mais recente. Veja também ',
    pause: 'Pausar o vídeo',
    play: 'Tocar o vídeo',
    soundOn: 'Ativar som',
    soundOff: 'Desativar som',
    toggle: 'Read in English',
    toggleShort: 'EN',
    toggleLang: 'en',
  },
  en: {
    title: 'Gizzycera — animated videos from a script',
    downloadFor: (os) => `Download for ${os}`,
    mobile: 'Available for Windows, macOS and Linux',
    version: (tag, date) => `Version ${tag}${date ? `, released ${date}` : ''}`,
    latest: 'latest',
    soonPill: 'Coming soon',
    soon: 'The first version has not been published yet. Follow along on ',
    soonBtn: 'Coming soon',
    releases: 'Releases',
    unknown: 'The links download the latest version. See also ',
    pause: 'Pause the video',
    play: 'Play the video',
    soundOn: 'Sound on',
    soundOff: 'Sound off',
    toggle: 'Ler em português',
    toggleShort: 'PT',
    toggleLang: 'pt-BR',
  },
};

const OS_INFO = {
  windows: { name: 'Windows', file: 'gizzycera-windows-x64-setup.exe', card: 'windows' },
  macos: { name: 'macOS', file: 'gizzycera-macos-arm64.dmg', card: 'macos' },
  linux: { name: 'Linux', file: 'gizzycera-linux-amd64.deb', card: 'linux' },
};

const storage = {
  get(store, key) { try { return window[store].getItem(key); } catch { return null; } },
  set(store, key, value) { try { window[store].setItem(key, value); } catch { /* private mode: fine */ } },
};

const state = { lang: 'pt-BR', os: null, release: null /* {status: 'ok'|'none'|'unknown', tag, date, sizes} */ };
const PT = { text: new Map(), attr: new Map() };

function capturePortuguese() {
  document.querySelectorAll('[data-i18n]').forEach((el) => PT.text.set(el, el.textContent));
  document.querySelectorAll('[data-i18n-html]').forEach((el) => PT.text.set(el, el.innerHTML));
  document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    PT.attr.set(el, Object.fromEntries(attrPairs(el).map(([attr]) => [attr, el.getAttribute(attr)])));
  });
}

function attrPairs(el) {
  return el.dataset.i18nAttr.split(';').map((pair) => pair.split(':').map((s) => s.trim())).filter((p) => p.length === 2);
}

function applyLanguage(lang) {
  state.lang = lang;
  const en = lang === 'en';
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    el.textContent = en && EN[key] ? EN[key] : PT.text.get(el);
  });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    const key = el.dataset.i18nHtml;
    el.innerHTML = en && EN[key] ? EN[key] : PT.text.get(el); // trusted, static strings from this file or the page
  });
  document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    const original = PT.attr.get(el);
    for (const [attr, key] of attrPairs(el)) el.setAttribute(attr, en && EN[key] ? EN[key] : original[attr]);
  });
  const t = DYN[lang];
  document.title = t.title;
  const toggle = document.getElementById('lang-toggle');
  toggle.textContent = t.toggleShort;
  toggle.setAttribute('aria-label', t.toggle);
  toggle.setAttribute('lang', t.toggleLang);
  renderHero();
  renderRelease();
  setCartoonLanguage(lang);
  renderPlayer();
}

// ---------- Operating system ----------
function detectOS() {
  const uaPlatform = navigator.userAgentData && navigator.userAgentData.platform;
  const ua = `${uaPlatform || ''} ${navigator.platform || ''} ${navigator.userAgent || ''}`.toLowerCase();
  if (/android|iphone|ipad|ipod|mobile/.test(ua)) return 'mobile';
  if (/windows|win32|win64|wow64/.test(ua)) return 'windows';
  if (/mac|darwin/.test(ua)) return 'macos';
  if (/linux|x11|cros|ubuntu|fedora/.test(ua)) return 'linux';
  return null;
}

function renderHero() {
  const t = DYN[state.lang];
  const link = document.getElementById('hero-download');
  const label = document.getElementById('hero-download-label');
  const file = document.getElementById('hero-download-file');
  const info = OS_INFO[state.os];
  if (!info) {
    // Unknown or a phone: the button goes to the download list.
    link.href = '#download';
    label.textContent = state.lang === 'en' ? EN['hero.download'] : PT.text.get(label);
    file.textContent = state.os === 'mobile' ? t.mobile : 'Windows · macOS · Linux';
    return;
  }
  const soon = state.release && state.release.status === 'none';
  link.href = soon ? RELEASES_URL : downloadUrl(info.file);
  label.textContent = soon ? `${t.soonBtn} · ${info.name}` : t.downloadFor(info.name);
  const size = state.release && state.release.sizes && state.release.sizes[info.file];
  file.textContent = [info.file, size && formatSize(size)].filter(Boolean).join(' · ');
}

function markYourCard() {
  const info = OS_INFO[state.os];
  document.querySelectorAll('.dl-card').forEach((card) => card.classList.toggle('is-yours', !!info && card.dataset.os === info.card));
  if (!info) return;
  // The visitor's card goes first in the list.
  const card = document.querySelector(`.dl-card[data-os="${info.card}"]`);
  if (card && card.parentElement.firstElementChild !== card) card.parentElement.prepend(card);
}

const downloadUrl = (file) => `https://github.com/${REPO}/releases/latest/download/${file}`;

// ---------- Latest release ----------
function formatSize(bytes) {
  const mb = bytes / (1024 * 1024);
  const n = new Intl.NumberFormat(state.lang, { maximumFractionDigits: mb < 10 ? 1 : 0 }).format(mb);
  return `${n} MB`;
}

function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat(state.lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
  } catch { return ''; }
}

async function loadRelease() {
  const cached = storage.get('sessionStorage', CACHE_KEY);
  if (cached) {
    try {
      const data = JSON.parse(cached);
      if (Date.now() - data.at < CACHE_MS) return data.release;
    } catch { /* ignore a broken cache */ }
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  let release;
  try {
    const res = await fetch(API_LATEST, { headers: { Accept: 'application/vnd.github+json' }, signal: controller.signal, credentials: 'omit' });
    if (res.status === 404) {
      release = { status: 'none' }; // no published release yet (a draft does not count)
    } else if (res.ok) {
      const json = await res.json();
      const sizes = {};
      for (const asset of json.assets || []) sizes[asset.name] = asset.size;
      release = { status: 'ok', tag: String(json.tag_name || ''), date: json.published_at || '', url: json.html_url || RELEASES_URL, sizes };
    } else {
      release = { status: 'unknown' }; // rate limit or an outage: the stable links still work
    }
  } catch {
    release = { status: 'unknown' };
  } finally {
    clearTimeout(timer);
  }
  if (release.status !== 'unknown') storage.set('sessionStorage', CACHE_KEY, JSON.stringify({ at: Date.now(), release }));
  return release;
}

function releasesLink(text, href = RELEASES_URL) {
  const a = document.createElement('a');
  a.className = 'link';
  a.href = href;
  a.rel = 'noopener';
  a.textContent = text;
  return a;
}

function renderRelease() {
  const t = DYN[state.lang];
  const status = document.getElementById('release-status');
  const release = state.release;
  status.replaceChildren();
  document.querySelectorAll('.dl-card').forEach((card) => {
    const link = card.querySelector('.dl-link');
    const size = card.querySelector('.dl-size');
    const file = card.dataset.file;
    const soon = release && release.status === 'none';
    link.href = soon ? RELEASES_URL : downloadUrl(file);
    const bytes = release && release.sizes && release.sizes[file];
    size.textContent = bytes ? `· ${formatSize(bytes)}` : '';
  });
  if (!release) return;
  if (release.status === 'ok') {
    const pill = document.createElement('span');
    pill.className = 'pill';
    pill.textContent = t.latest;
    status.append(pill, `${t.version(release.tag, formatDate(release.date))} · `, releasesLink(t.releases, release.url));
  } else if (release.status === 'none') {
    const pill = document.createElement('span');
    pill.className = 'pill pill-soon';
    pill.textContent = t.soonPill;
    status.append(pill, t.soon, releasesLink(t.releases), '.');
  } else {
    status.append(t.unknown, releasesLink(t.releases), '.');
  }
}

// ---------- Videos ----------
// The hero cartoon (16:9, one file per language, muted until the visitor turns the sound on) and the 9:16 loop in
// the formats tile. Both play muted only while on screen, never with prefers-reduced-motion, and each has a pause button.
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const CARTOON_ID = 'cartoon';
const videos = new Map(); // id -> { el, userPaused, inView, engaged (sound turned on: the visitor drives it now), resumeAt }

// File version per language: the pt-BR hero is the full episode (v7); the English one is still the short v6.
const CARTOON_VERSION = { 'pt-BR': 'v7', en: 'v6' };
const cartoonFiles = (lang) => ({
  webm: `assets/video/sneeze-kite-${lang}-${CARTOON_VERSION[lang] ?? 'v6'}.webm`,
  mp4: `assets/video/sneeze-kite-${lang}-${CARTOON_VERSION[lang] ?? 'v6'}.mp4`,
  poster: `assets/img/cartoon-poster-${lang}.webp`,
});

function playVideo(video) {
  const p = video.play();
  if (p && p.catch) p.catch(() => renderPlayer());
}

function syncVideo(v) {
  if (v.engaged) return;
  const shouldPlay = !motion.matches && !v.userPaused && v.inView && !document.hidden;
  if (shouldPlay && v.el.paused) playVideo(v.el);
  else if (!shouldPlay && !v.el.paused) v.el.pause();
}

const syncVideos = () => videos.forEach(syncVideo);

function renderPlayer() {
  const t = DYN[state.lang];
  document.querySelectorAll('.video-toggle[data-video]').forEach((toggle) => {
    const v = videos.get(toggle.dataset.video);
    if (!v) return;
    const paused = v.el.paused;
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.querySelector('.video-toggle-label').textContent = paused ? t.play : t.pause;
  });
  const cartoon = videos.get(CARTOON_ID);
  const sound = document.getElementById('sound-toggle');
  if (!cartoon || !sound) return;
  const on = !cartoon.el.muted;
  sound.setAttribute('aria-pressed', String(on));
  document.getElementById('sound-toggle-label').textContent = on ? t.soundOff : t.soundOn;
}

// Shows the cartoon in the page language. Only that language's file is fetched (metadata first); switching keeps
// the time and whether it was playing.
function setCartoonLanguage(lang) {
  const v = videos.get(CARTOON_ID);
  if (!v || v.el.dataset.lang === lang) return;
  const video = v.el;
  const first = !video.dataset.lang;
  const at = video.currentTime;
  const wasPlaying = !video.paused;
  const files = cartoonFiles(lang);
  video.dataset.lang = lang;
  video.poster = files.poster;
  const [webm, mp4] = video.querySelectorAll('source');
  webm.src = files.webm;
  mp4.src = files.mp4;
  video.load(); // before raising preload: raising it first would resume the file chosen at parse time
  video.preload = 'metadata';
  v.resumeAt = first ? 0 : at;
  if (v.resumeAt > 0) {
    video.addEventListener('loadedmetadata', () => {
      if (v.resumeAt > 0) video.currentTime = Math.min(v.resumeAt, Math.max(0, video.duration - 1));
      v.resumeAt = 0;
    }, { once: true });
  }
  if (wasPlaying) playVideo(video);
  else syncVideo(v);
}

function toggleSound() {
  const v = videos.get(CARTOON_ID);
  const video = v.el;
  if (!video.muted) {
    video.muted = true;
    return;
  }
  // The first time the sound comes on, the story starts over and the native controls appear (seek, volume, fullscreen).
  if (!v.engaged) {
    v.engaged = true;
    video.loop = false;
    video.controls = true;
    v.resumeAt = 0; // a language switch still loading must not jump back to where it was
    video.currentTime = 0;
  }
  video.muted = false;
  v.userPaused = false;
  playVideo(video);
}

function manageVideo(id) {
  const el = document.getElementById(id);
  if (!el) return null;
  const v = { el, userPaused: false, inView: false, engaged: false, resumeAt: 0 };
  videos.set(id, v);
  el.addEventListener('play', renderPlayer);
  el.addEventListener('pause', renderPlayer);
  el.addEventListener('volumechange', renderPlayer);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      v.inView = entries.some((e) => e.isIntersecting);
      syncVideo(v);
    }, { threshold: 0.25 }).observe(el);
  } else {
    v.inView = true;
  }
  return v;
}

function setupVideos() {
  const cartoon = manageVideo(CARTOON_ID);
  manageVideo('story-loop');
  if (cartoon) {
    cartoon.el.controls = false; // the page's own buttons until the sound comes on
    document.getElementById('player-bar').hidden = false;
    document.getElementById('sound-toggle').addEventListener('click', toggleSound);
  }
  document.querySelectorAll('.video-toggle[data-video]').forEach((toggle) => {
    const v = videos.get(toggle.dataset.video);
    if (!v) return;
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      v.userPaused = !v.el.paused;
      if (v.userPaused) v.el.pause();
      else playVideo(v.el);
    });
  });
  if (motion.addEventListener) motion.addEventListener('change', syncVideos);
  document.addEventListener('visibilitychange', syncVideos);
}

// ---------- Start ----------
function initialLanguage() {
  const param = new URLSearchParams(location.search).get('lang');
  if (param === 'en' || param === 'pt-BR' || param === 'pt') return param === 'en' ? 'en' : 'pt-BR';
  const saved = storage.get('localStorage', LANG_KEY);
  return saved === 'en' ? 'en' : 'pt-BR';
}

function start() {
  document.documentElement.classList.replace('no-js', 'js');
  capturePortuguese();
  state.os = detectOS();
  markYourCard();
  setupVideos();
  applyLanguage(initialLanguage());
  document.getElementById('lang-toggle').addEventListener('click', () => {
    const next = state.lang === 'en' ? 'pt-BR' : 'en';
    storage.set('localStorage', LANG_KEY, next);
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
    applyLanguage(next);
  });
  loadRelease().then((release) => {
    state.release = release;
    renderHero();
    renderRelease();
  });
}

start();
